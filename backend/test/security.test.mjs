import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { once } from "node:events";

const dir = mkdtempSync(join(tmpdir(), "contactgraph-"));
let server, base;
before(async () => {
  process.env.CONTACTGRAPH_DB_PATH = join(dir, "test.db");
  process.env.JWT_SECRET = randomBytes(32).toString("hex");
  process.env.NODE_ENV = "production";
  execFileSync("npm", ["run", "db:migrate"], { stdio: "pipe" });
  const { app } = await import("../src/app.ts");
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  base = "http://127.0.0.1:" + server.address().port;
});
after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  rmSync(dir, { recursive: true, force: true });
});

async function request(path, status, headers = {}, body, method = body ? "POST" : "GET") {
  const res = await fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  assert.equal(res.status, status, method + " " + path + " " + (res.ok ? res.status : text));
  return { data: text && JSON.parse(text), headers: res.headers };
}
const credentials = (name) => ({
  name,
  email: name + "@example.org",
  password: randomBytes(16).toString("hex"),
});
async function register(name) {
  const { data } = await request("/auth/register", 201, {}, credentials(name));
  return { Authorization: "Bearer " + data.token };
}

test("private responses and anonymous access", async () => {
  const { headers } = await request("/contacts", 401);
  assert.equal(headers.get("cache-control"), "no-store");
  assert.equal(headers.get("x-content-type-options"), "nosniff");
  assert.equal(headers.has("x-powered-by"), false);
});
test("browser session requires both cookie and tab id and expires on logout", async () => {
  const mode = { "X-Session-Mode": "cookie" };
  const user = credentials("browser");
  const { data, headers } = await request("/auth/register", 201, mode, user);
  assert.equal(data.token, undefined);
  const cookie = headers.get("set-cookie");
  for (const flag of ["HttpOnly", "Secure", "SameSite=Strict", "Path=/api"])
    assert.ok(cookie.includes(flag));
  const tab = { "X-Session-Id": data.sessionId };
  const auth = { ...tab, Cookie: cookie.split(";")[0] };
  await request("/auth/me", 401, tab);
  await request("/auth/me", 401, { Cookie: auth.Cookie });
  await request("/auth/me", 200, auth);
  const result = await request("/auth/logout", 204, auth, {});
  assert.match(result.headers.get("set-cookie"), /Expires=.*1970/);
  await request("/auth/me", 401, auth);
  const login = await request("/auth/login", 200, mode, user);
  assert.notEqual(login.data.sessionId, data.sessionId);
});
test("contacts, dictionaries and graph are scoped to their owner", async () => {
  const a = await register("alice"),
    b = await register("bob");
  const { data: first } = await request("/contacts", 201, a, { name: "First" });
  const { data: second } = await request("/contacts", 201, a, { name: "Second" });
  const { data: types } = await request("/relation-types", 200, a);
  const relation = { id1: first.id, id2: second.id, typeId: types[0].id };
  await request("/relations", 201, a, relation);
  assert.equal((await request("/relations", 200, a)).data.length, 1);
  assert.deepEqual((await request("/contacts", 200, b)).data, []);
  assert.deepEqual((await request("/relations", 200, b)).data, []);
  await request("/contacts/" + first.id, 404, b, { name: "Other" }, "PUT");
  await request("/contacts/" + first.id, 404, b, undefined, "DELETE");
  await request("/relations", 404, b, relation);
  const { data: categories } = await request("/category-types", 200, a);
  await request("/contacts", 404, b, { name: "Other", categoryIds: [categories[0].id] });
  assert.deepEqual((await request("/contacts", 200, b)).data, []);
  await request("/auth/logout", 204, a, {});
  await request("/auth/me", 401, a);
});
test("request size and field limits", async () => {
  const auth = await register("limits");
  for (const fields of [
    { name: "x".repeat(121) },
    { categoryIds: Array(101).fill(1) },
    { notes: "a".repeat(4001) },
    { importantDates: Array(51).fill({ typeId: 1, value: "2026-01-01" }) },
  ]) {
    await request("/contacts", 400, auth, { name: "Test", ...fields });
  }
  await request("/contacts", 413, auth, { name: "x".repeat(65536) });
});
test("authentication throttling returns retry delay", async () => {
  const { rateLimit } = await import("../src/lib/security.ts");
  const limit = rateLimit(1, 60);
  let count = 0;
  const res = {
    set(key, value) {
      assert.equal(key, "Retry-After");
      assert.ok(Number(value) > 0);
    },
    status(code) {
      assert.equal(code, 429);
      return this;
    },
    json() {
      count++;
    },
  };
  for (const ip of ["a", "b", "a"]) limit({ ip }, res, () => {});
  assert.equal(count, 1);
});
