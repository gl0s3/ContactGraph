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
    { name: "x".repeat(41) },
    { importantDates: [{ typeId: 1, value: "2020-01-01", notes: "x".repeat(41) }] },
    { lastName: "я".repeat(41) },
    { secondName: "я".repeat(41) },
    { email: "a".repeat(36) + "@b.ru" },
    { categoryIds: Array(101).fill(1) },
    { notes: "a".repeat(4001) },
    { importantDates: Array(51).fill({ typeId: 1, value: "2026-01-01" }) },
  ]) {
    await request("/contacts", 400, auth, { name: "Test", ...fields });
  }
  const name = "я".repeat(40);
  const { data } = await request("/contacts", 201, auth, { name, notes: name + "!" });
  await request("/contacts/" + data.id, 400, auth, { name: name + "!" }, "PUT");
  const category = await request("/category-types", 201, auth, { name });
  await request("/category-types/" + category.data.id, 400, auth, { name: name + "!" }, "PUT");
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

test("Telegram validation, normalized uniqueness and toggling", async () => {
  const auth = await register("telegram");
  const { id: typeId, isUnique } = (await request("/contact-method-types", 200, auth)).data.find(
    (t) => t.name === "Telegram",
  );
  assert.equal(isUnique, 1);
  const contact = (value) => ({ name: "Test", contactMethods: [{ typeId, value }] });
  await request("/contacts", 400, auth, contact("@bad!"));
  const { data: first } = await request("/contacts", 201, auth, contact("https://t.me/Example"));
  assert.equal(first.contactMethods[0].value, "https://t.me/Example");
  await request("/contacts/" + first.id, 200, auth, contact("example"), "PUT");
  await request(
    "/contacts/" + first.id,
    200,
    auth,
    {
      contactMethods: [
        { typeId, value: "example" },
        { typeId, value: "@Example" },
        { typeId, value: "second_name" },
      ],
    },
    "PUT",
  );
  await request("/contacts", 409, auth, contact("@EXAMPLE"));
  const path = "/contact-method-types/" + typeId;
  await request(path, 200, auth, { name: "Telegram", isUnique: false }, "PUT");
  await request("/contacts", 201, auth, contact("@EXAMPLE"));
  await request(path, 409, auth, { name: "Telegram", isUnique: true }, "PUT");
});

test("relation edits are scoped and atomic", async () => {
  const auth = await register("edges");
  const id1 = (await request("/contacts", 201, auth, { name: "One" })).data.id;
  const id2 = (await request("/contacts", 201, auth, { name: "Two" })).data.id;
  const typeId = (await request("/relation-types", 200, auth)).data[0].id;
  const otherType = (await request("/relation-types", 200, auth)).data[1].id;
  const edge = { id1, id2, typeId };
  const reverse = { id1: id2, id2: id1, typeId };
  await request("/relations", 400, auth, { ...edge, bidirectional: true });
  await request("/relations", 201, auth, { ...edge, bidirectional: false });
  const path = `/relations/${id1}/${id2}/${typeId}`;
  await request(path, 404, await register("otheredges"), reverse, "PUT");
  await request(path, 400, auth, { ...reverse, bidirectional: true }, "PUT");
  await request(`/relations/${id2}/${id1}/${typeId}`, 204, auth, reverse, "PUT");
  await request("/relations", 409, auth, edge);
  await request("/relations", 409, auth, reverse);
  await request("/relations", 201, auth, { ...reverse, typeId: otherType });
  await request(`/relations/${id2}/${id1}/${otherType}`, 204, auth, undefined, "DELETE");
  const third = (await request("/contacts", 201, auth, { name: "Three" })).data.id;
  await request("/relations", 201, auth, { ...edge, id2: third });
  await request(`/relations/${id1}/${third}/${typeId}`, 409, auth, edge, "PUT");
  assert.equal((await request("/relations", 200, auth)).data.length, 2);
});

test("full contact form saves and standard methods are unique per address book", async () => {
  const auth = await register("addressbook");
  const methods = (await request("/contact-method-types", 200, auth)).data;
  const entries = Object.fromEntries(methods.map((m) => [m.name, m]));
  for (const name of ["Phone", "Email", "Telegram"]) assert.equal(entries[name].isUnique, 1);
  const category = (await request("/category-types", 200, auth)).data[0];
  const date = (await request("/important-date-types", 200, auth)).data[0];
  const payload = {
    name: "Мария",
    lastName: "",
    secondName: "",
    address: "",
    notes: "",
    categoryIds: [category.id],
    importantDates: [{ typeId: date.id, value: "2000-01-02", notes: "" }],
    contactMethods: [
      { typeId: entries.Phone.id, value: "+14155552671" },
      { typeId: entries.Email.id, value: "contact@example.org" },
      { typeId: entries.Telegram.id, value: "t.me/contact_example" },
    ],
  };
  await request("/contacts", 201, auth, payload);
  await request("/contacts", 409, auth, { name: "Other", phone: "+14155552671" });
  await request("/contacts", 409, auth, { name: "Other", email: "Contact@example.org" });
  const list = (await request("/contacts", 200, auth)).data;
  assert.equal(list.length, 1);
  assert.equal(list[0].contactMethods.length, 3);
  assert.equal(list[0].importantDate.length, 1);
  assert.equal(list[0].categories.length, 1);
  await request(
    "/contact-method-types/" + entries.Phone.id,
    200,
    auth,
    { name: "Phone", isUnique: false },
    "PUT",
  );
  await request("/contacts", 201, auth, { name: "Other", phone: "+14155552671" });
});
