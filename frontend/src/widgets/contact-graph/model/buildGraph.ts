import type { CategoryType } from "@/entities/category";
import { methodLabel, type Contact } from "@/entities/contact";
import type { Relation } from "@/entities/relation";
export interface Vertex {
  id: number | string;
  label: string;
  colors: string[];
  detail?: string;
  initials?: string;
}

export interface Edge {
  label: string;
  color: string;
  category: boolean;
  curve: number;
}

function averageColor(colors: string[]) {
  const channels = [1, 3, 5].map((offset) => {
    const total = colors.reduce(
      (sum, color) => sum + parseInt(color.slice(offset, offset + 2), 16),
      0,
    );
    return Math.round(total / colors.length).toString(16).padStart(2, "0");
  });
  return "#" + channels.join("");
}

export function buildGraph(
  contacts: Contact[],
  people: Map<number, string>,
  selfId: number,
  categories: CategoryType[] | null,
  dark: boolean,
  visible: Relation[],
) {
  const nodes: Vertex[] = [{ id: selfId, label: "Я", colors: ["#7950f2"] }];
  const edges: (Omit<Edge, "color"> & { source: Vertex["id"]; target: Vertex["id"] })[] = [];
  const categoryNodes = new Map(categories?.map((cat) => [cat.id, cat]));
  const fallback = dark ? "#b3b5c5" : "#747889";
  for (const contact of contacts) {
    nodes.push({
      id: contact.id,
      label: people.get(contact.id)!,
      initials: [contact.lastName, contact.name]
        .map((part) => part?.trim()[0] ?? "")
        .join("")
        .toLocaleUpperCase(),
      detail: [
        people.get(contact.id),
        ...contact.categories.map((cat) => cat.name),
        ...contact.contactMethods.map((m) => `${methodLabel(m.type.name)} · ${m.value}`),
      ]
        .filter(Boolean)
        .join(" · "),
      colors: contact.categories.length ? contact.categories.map((cat) => cat.color) : [fallback],
    });
    if (!categories) continue;
    for (const cat of contact.categories) {
      categoryNodes.set(cat.id, cat);
      addCategoryLink(contact.id, cat);
    }
  }

  function addCategoryLink(personId: number, cat: CategoryType) {
    edges.push({
      source: personId,
      target: "category-" + cat.id,
      label: cat.name,
      category: true,
      curve: 0,
    });
  }

  for (const cat of categoryNodes.values()) {
    nodes.push({ id: "category-" + cat.id, label: cat.name, colors: [cat.color] });
    addCategoryLink(selfId, cat);
  }

  const parallel = new Map<string, number>();
  for (const r of visible) {
    const pair = `${r.id1}/${r.id2}`;
    const index = parallel.get(pair) ?? 0;
    parallel.set(pair, index + 1);
    const bend = Math.ceil(index / 2) * (index % 2 ? 0.24 : -0.24);
    edges.push({
      source: r.id1,
      target: r.id2,
      label: r.type.name,
      category: false,
      curve: bend,
    });
  }
  // force-graph replaces source and target IDs with nodes during layout.
  const neighbors = new Map(nodes.map((node) => [node.id, new Set<Vertex["id"]>()]));
  const colors = new Map(nodes.map((node) => [node.id, node.colors]));
  const links = edges.map((link) => {
    const { source, target } = link;
    const color = averageColor([...colors.get(source)!, ...colors.get(target)!]);
    neighbors.get(source)?.add(target);
    neighbors.get(target)?.add(source);
    return { ...link, color };
  });
  return { nodes, links, neighbors };
}
