import { after, test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

const server = await createServer({
  server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
after(() => server.close());
const { api } = await server.ssrLoadModule("/src/shared/api/index.ts");
const { importContacts, parseContacts } = await server.ssrLoadModule(
  "/src/features/contact-transfer/contactTransfer.ts",
);

const red = { name: "test", color: "#FF0000" };
const row = { name: "Анна", categories: [red] };
const method = { type: "Office", value: "123", isUnique: false };
const keep = { action: "keep" };
const rename = { action: "rename", name: "Другой" };
const skip = { action: "skip" };

async function run(rows, choices, existing = []) {
  const calls = [],
    prompts = [],
    progress = [];
  const db = {
    "/contacts": existing,
    "/category-types": [{ id: 1, name: "test", color: "#ffffff" }],
    "/contact-method-types": [{ id: 2, name: "Office", isUnique: 1 }],
    "/important-date-types": [{ id: 3, name: "ДР" }],
  };
  api.defaults.adapter = async ({ url, method, data }) => {
    if (method === "get") return { data: db[url] };
    const body = JSON.parse(data);
    calls.push({ url, ...body });
    return {
      data: {
        ...body,
        id: calls.length + 10,
        contactMethods: body.contactMethods?.map((m) => ({
          ...m,
          type: db["/contact-method-types"].find((t) => t.id === m.typeId),
        })),
        categories: body.categoryIds?.map((id) => ({
          category: db["/category-types"].find((c) => c.id === id),
        })),
      },
    };
  };
  const result = await importContacts(
    parseContacts(JSON.stringify(rows)),
    (n) => progress.push(n),
    async (conflict) => {
      prompts.push(conflict.kind);
      return choices[prompts.length - 1];
    },
  );
  assert.deepEqual(result.errors, []);
  assert.deepEqual(
    progress,
    rows.map((_, i) => i + 1),
  );
  assert.equal(prompts.length, choices.length);
  return { calls, prompts, result };
}

test("keep existing color without changing the dictionary", async () => {
  const { calls } = await run([row], [keep]);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].categoryIds, [1]);
});

test("rename once and reuse only for the same color", async () => {
  const { calls, result } = await run(
    [row, { ...row, name: "Иван" }, { name: "Пётр", categories: [{ ...red, color: "#0000ff" }] }],
    [{ ...rename, repeat: true }, skip],
  );
  assert.deepEqual(calls[0], { url: "/category-types", name: "Другой", color: red.color });
  assert.deepEqual(
    calls.slice(1).map((c) => c.categoryIds),
    [[11], [11]],
  );
  assert.equal(result.skipped, 1);
});

test("skip after a second conflict makes no writes", async () => {
  const { calls, prompts, result } = await run(
    [{ ...row, contactMethods: [method] }],
    [rename, skip],
  );
  assert.deepEqual(prompts, ["category", "method"]);
  assert.deepEqual(calls, []);
  assert.equal(result.skipped, 1);
});

test("preserve explicit false when creating a method type", async () => {
  const { calls } = await run([{ name: "А", contactMethods: [method] }], [rename]);
  assert.deepEqual(calls[0], { url: "/contact-method-types", name: "Другой", isUnique: false });
  assert.equal(calls[1].contactMethods[0].typeId, 11);
});

test("same color and unspecified uniqueness need no decision", async () => {
  const { result } = await run(
    [
      {
        ...row,
        categories: [{ ...red, color: "#FFFFFF" }],
        contactMethods: [{ ...method, isUnique: undefined }],
      },
    ],
    [],
  );
  assert.equal(result.created, 1);
});

test("date name case conflict", async () => {
  const { prompts } = await run(
    [{ name: "А", importantDates: [{ type: "др", value: "2025-02-12" }] }],
    [keep],
  );
  assert.deepEqual(prompts, ["date"]);
});

test("resolve before duplicate detection", async () => {
  const existing = [
    { name: row.name, categories: [{ category: { name: "test", color: "#ffffff" } }] },
  ];
  assert.equal((await run([row], [keep], existing)).result.skipped, 1);
  assert.equal((await run([row], [rename], existing)).result.created, 1);
});

test("repeat skip is scoped to the current file", async () => {
  const rows = [row, { ...row, name: "Б" }];
  assert.equal((await run(rows, [{ ...skip, repeat: true }])).result.skipped, 2);
  assert.equal((await run(rows, [keep, skip])).result.created, 1);
});

test("conflict with a category created earlier in this file", async () => {
  const first = { name: "Новая", color: "#abcd12" };
  const { calls, prompts } = await run(
    [
      { name: "А", categories: [first] },
      { name: "Б", categories: [{ ...first, color: "#123456" }] },
    ],
    [keep],
  );
  assert.deepEqual(prompts, ["category"]);
  assert.deepEqual(
    calls.map((c) => c.url),
    ["/category-types", "/contacts", "/contacts"],
  );
  assert.deepEqual(calls[2].categoryIds, [11]);
});

test("preserve true when existing method allows duplicates", async () => {
  const loose = { ...method, type: "Extra" };
  const { calls, prompts } = await run(
    [
      { name: "А", contactMethods: [loose] },
      { name: "Б", contactMethods: [{ ...loose, isUnique: true }] },
    ],
    [rename],
  );
  assert.deepEqual(prompts, ["method"]);
  assert.equal(calls[2].isUnique, true);
});

test("reject occupied name before any writes", async () => {
  let writes = 0;
  api.defaults.adapter = async ({ url, method }) => {
    if (method !== "get") writes++;
    return { data: url === "/category-types" ? [{ id: 1, name: "test", color: "#ffffff" }] : [] };
  };
  const result = await importContacts(
    parseContacts(JSON.stringify([row])),
    () => {},
    async () => ({ ...rename, name: " TEST " }),
  );
  assert.match(result.errors[0], /свободное название/);
  assert.equal(writes, 0);
});
