import { methodLabel, type Contact } from "@/entities/contact";
import type { Relation } from "@/entities/relation";
interface Vertex {
  id: number | string;
  label: string;
  colors: string[];
  detail?: string;
}

interface Edge {
  source: number | string;
  target: number | string;
  label: string;
  color: string;
  category: boolean;
  curve: number;
}

export function buildGraph(
  contacts: Contact[],
  people: Map<number, string>,
  selfId: number,
  showCategories: boolean,
  visible: Relation[],
  dark: boolean,
) {
  const nodes: Vertex[] = [{ id: selfId, label: "Я", colors: ["#7950f2"] }];
  const links: Edge[] = [];
  const categories = new Set<number>();
  for (const contact of contacts) {
    nodes.push({
      id: contact.id,
      label: people.get(contact.id)!,
      detail: [
        people.get(contact.id),
        ...contact.categories.map((cat) => cat.name),
        ...contact.contactMethods.map((m) => `${methodLabel(m.type.name)} · ${m.value}`),
      ]
        .filter(Boolean)
        .join(" · "),
      colors: contact.categories.map((cat) => cat.color),
    });
    if (!showCategories) continue;
    for (const cat of contact.categories) {
      const id = "category-" + cat.id;
      if (!categories.has(cat.id)) {
        nodes.push({ id, label: cat.name, colors: [cat.color] });
        categories.add(cat.id);
      }
      links.push({
        source: contact.id,
        target: id,
        label: cat.name,
        color: cat.color,
        category: true,
        curve: 0,
      });
    }
  }
  const parallel = new Map<string, number>();
  for (const r of visible) {
    const pair = [r.id1, r.id2].sort((a, b) => a - b).join("/");
    const index = parallel.get(pair) ?? 0;
    parallel.set(pair, index + 1);
    const bend = Math.ceil(index / 2) * (index % 2 ? 0.24 : -0.24);
    links.push({
      source: r.id1,
      target: r.id2,
      label: r.type.name,
      color: dark ? "#74c0fc" : "#1971c2",
      category: false,
      curve: r.id1 < r.id2 ? bend : -bend,
    });
  }
  return { nodes, links };
}
