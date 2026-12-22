import type { CategoryType } from "@/entities/category";
import { methodLabel, type Contact } from "@/entities/contact";
import type { Relation } from "@/entities/relation";

export interface Vertex {
  id: number | string;
  label: string;
  colors: string[];
  detail?: string;
  initials?: string;
  x?: number;
  y?: number;
  fx?: number;
  fy?: number;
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

export interface Layout {
  width: number;
  height: number;
}

export function buildGraph(
  contacts: Contact[],
  people: Map<number, string>,
  selfId: number,
  categories: CategoryType[] | null,
  dark: boolean,
  visible: Relation[],
  layout: Layout = { width: 1100, height: 550 },
) {
  const nodes: Vertex[] = [];
  const edges: (Omit<Edge, "color"> & { source: Vertex["id"]; target: Vertex["id"] })[] = [];
  const categoryNodes = new Map(categories?.map((cat) => [cat.id, cat]));
  const fallback = dark ? "#b3b5c5" : "#747889";

  const cx = layout.width / 2;
  const cy = layout.height / 2;

  // Контакты без категорий — по широкому эллипсу вокруг «Я»
  const rx = Math.max(260, layout.width * 0.38);
  const ry = Math.max(150, layout.height * 0.32);

  // 1. Категории (только если переключатель включён)
  if (categories) {
    const catList = [...categoryNodes.values()];
    catList.forEach((cat, i) => {
      const angle = (i / Math.max(1, catList.length)) * Math.PI * 2 - Math.PI / 2;
      const x = cx + Math.cos(angle) * rx;
      const y = cy + Math.sin(angle) * ry;
      nodes.push({
        id: "category-" + cat.id,
        label: cat.name,
        colors: [cat.color],
        x,
        y,
        fx: x,
        fy: y,
      });
    });
  }

  // 2. «Я» в центре
  nodes.push({
    id: selfId,
    label: "Я",
    colors: ["#7950f2"],
    x: cx,
    y: cy,
    fx: cx,
    fy: cy,
  });

  // 3. Контакты
  const perCategory = new Map<string, number>();
  contacts.forEach((contact, index) => {
    const anchorId = categories && contact.categories[0]
      ? "category-" + contact.categories[0].id
      : "__center__";
    const anchor = anchorId !== "__center__"
      ? nodes.find((n) => n.id === anchorId)
      : null;

    const idx = perCategory.get(anchorId) ?? 0;
    perCategory.set(anchorId, idx + 1);

    let x: number;
    let y: number;

    if (anchor && anchor.x != null && anchor.y != null) {
      // вокруг своей категории
      const orbit = 95 + idx * 22;
      const angle = (idx * 2 * Math.PI) / 6;
      x = anchor.x + Math.cos(angle) * orbit;
      y = anchor.y + Math.sin(angle) * orbit;
    } else {
      // вокруг «Я» (когда категории выключены или у контакта их нет)
      const count = Math.max(contacts.length, 1);
      const angle = (index / count) * Math.PI * 2 - Math.PI / 2;
      const orbit = Math.max(140, Math.min(rx, ry) * 0.9) + (idx % 2) * 30;
      x = cx + Math.cos(angle) * orbit;
      y = cy + Math.sin(angle) * orbit * 0.85;
    }

    const pad = 70;
    x = Math.min(layout.width - pad, Math.max(pad, x));
    y = Math.min(layout.height - pad, Math.max(pad, y));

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
      x,
      y,
    });

    // Связь «Я» → контакт (всегда, цветная — цветом контакта)
    edges.push({
      source: selfId,
      target: contact.id,
      label: "",
      category: false,
      curve: 0,
    });

    // Связи с категориями (только если категории включены)
    if (categories) {
      for (const cat of contact.categories) {
        categoryNodes.set(cat.id, cat);
        edges.push({
          source: contact.id,
          target: "category-" + cat.id,
          label: cat.name,
          category: true,
          curve: 0,
        });
      }
    }
  });

  // Связи «Я» → категории (только если категории включены)
  if (categories) {
    for (const cat of categoryNodes.values()) {
      edges.push({
        source: selfId,
        target: "category-" + cat.id,
        label: cat.name,
        category: true,
        curve: 0,
      });
    }
  }

  // Ручные связи между контактами (всегда)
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