import { SHORT_TEXT_LIMIT } from "@/shared/model/limits";
import type { PortableContact } from "./contactTransfer";

type Entry = { name: string; value: string | boolean | null };
export interface Conflict {
  kind: "category" | "method" | "date";
  contact: string;
  existing: Entry;
  incoming: Entry;
  taken: Set<string>;
}

export type Choice = { action: "keep" | "skip" | "rename"; name?: string; repeat: boolean };
export type Ask = (conflict: Conflict) => Promise<Choice>;

export function suggestedName({ incoming, taken }: Conflict) {
  for (let i = 2; ; i++) {
    const suffix = ` (${i})`;
    const name = incoming.name.slice(0, SHORT_TEXT_LIMIT - suffix.length).trimEnd() + suffix;
    if (!taken.has(name.toLowerCase())) return name;
  }
}

export function createResolver(ask: Ask) {
  const remembered = new Map<string, Choice>();

  return async function resolve(
    source: PortableContact,
    index: number,
    categories: { name: string; color: string }[],
    methods: { name: string; isUnique?: number }[],
    dates: { name: string }[],
  ) {
    // Stage all changes locally so skipping a later conflict creates no dictionary entries.
    const contact = structuredClone(source);
    const entries = {
      category: categories.map(({ name, color }) => ({ name, value: color.toLowerCase() })),
      method: methods.map(({ name, isUnique }) => ({ name, value: Boolean(isUnique) })),
      date: dates.map(({ name }) => ({ name, value: null })),
    };

    async function choose(kind: Conflict["kind"], incoming: Entry) {
      const list: Entry[] = entries[kind];
      const find = (name: string) => list.find((e) => e.name.toLowerCase() === name.toLowerCase());
      const value = incoming.value ?? (kind === "method" ? false : null);
      const existing = find(incoming.name);
      if (!existing) {
        list.push({ ...incoming, value });
        return incoming.name;
      }
      if (
        existing.name === incoming.name &&
        (incoming.value === null || existing.value === incoming.value)
      )
        return existing.name;

      const key = JSON.stringify([kind, existing, incoming]);
      const cached = remembered.get(key);
      const target = cached?.name && find(cached.name);
      if (target && target.value === value) return target.name;
      const choice =
        cached && !target
          ? cached
          : await ask({
              kind,
              existing,
              incoming,
              contact: `№${index + 1} — ${[source.name, source.secondName, source.lastName].filter(Boolean).join(" ")}`,
              taken: new Set(list.map((e) => e.name.toLowerCase())),
            });
      if (choice.repeat) remembered.set(key, choice);
      else remembered.delete(key);
      if (choice.action === "skip") return null;
      if (choice.action === "keep") return existing.name;
      const name = choice.name?.trim();
      if (!name || name.length > SHORT_TEXT_LIMIT || find(name))
        throw new Error("Укажите свободное название");
      list.push({ name, value });
      return name;
    }

    for (const item of contact.categories) {
      const name = await choose("category", { name: item.name, value: item.color.toLowerCase() });
      if (!name) return null;
      item.name = name;
    }
    for (const item of contact.contactMethods) {
      const name = await choose("method", { name: item.type, value: item.isUnique ?? null });
      if (!name) return null;
      item.type = name;
    }
    for (const item of contact.importantDates) {
      const name = await choose("date", { name: item.type, value: null });
      if (!name) return null;
      item.type = name;
    }
    return contact;
  };
}
