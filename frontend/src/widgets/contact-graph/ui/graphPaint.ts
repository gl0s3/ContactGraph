import type { LinkObject, NodeObject } from "react-force-graph-2d";
import type { Edge, Vertex } from "../model/buildGraph";

type Node = NodeObject<Vertex>;
type Link = LinkObject<Vertex, Edge>;
type Id = Vertex["id"];

function fade(scale: number, start: number, end: number) {
  const t = Math.max(0, Math.min(1, (scale - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

function id(endpoint: Link["source"]) {
  return typeof endpoint === "object" ? endpoint.id : endpoint;
}

export function graphPaint(
  dark: boolean,
  selfId: number,
  neighbors: Map<Id, Set<Id>>,
  focus: Id | null,
  hovered: Link | null,
) {
  const ink = dark ? "#e2e4ed" : "#303241";
  const halo = dark ? "#17181f" : "#fafaff";
  const accent = dark ? "#b69aff" : "#7048e8";
  const adjacent = focus === null ? undefined : neighbors.get(focus);
  const related = (node: Node) =>
    hovered
      ? node.id === id(hovered.source) || node.id === id(hovered.target)
      : node.id === focus || adjacent?.has(node.id);
  const active = (link: Link) =>
    hovered
      ? link === hovered
      : focus !== null && (focus === id(link.source) || focus === id(link.target));
  const focusing = !!hovered || !!adjacent;
  const radius = (node: Node, scale: number) => {
    const degree = neighbors.get(node.id)?.size ?? 0;
    const size = node.id === selfId ? 7 : 4 + Math.min(3, Math.log2(1 + degree));
    return size / Math.sqrt(Math.max(0.25, scale));
  };

  function nodeCanvasObject(node: Node, ctx: CanvasRenderingContext2D, scale: number) {
    const { x = 0, y = 0, colors } = node;
    const r = radius(node, scale);
    const highlight = related(node);
    const selected = node.id === focus;
    ctx.save();
    ctx.globalAlpha = focusing && !highlight ? 0.21 : 1;
    if (selected || node.id === selfId) {
      ctx.beginPath();
      ctx.arc(x, y, r + 3 / scale, 0, Math.PI * 2);
      ctx.strokeStyle = accent;
      ctx.lineWidth = (selected ? 2 : 1) / scale;
      ctx.stroke();
    }
    const base = highlight ? accent : dark ? "#b3b5c5" : "#747889";
    if (typeof node.id === "string") {
      ctx.fillStyle = colors[0] ?? base;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    } else {
      const count = Math.max(1, colors.length);
      for (let i = 0; i < count; i++) {
        ctx.fillStyle = colors[i] ?? base;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.arc(x, y, r, (2 * Math.PI * i) / count, (2 * Math.PI * (i + 1)) / count);
        ctx.fill();
      }
    }
    const alpha = selected ? 1 : fade(scale, 0.55, 1.1);
    if (alpha > 0) {
      ctx.globalAlpha *= alpha;
      ctx.font = `${highlight ? 600 : 450} ${13 / scale}px system-ui`;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.lineJoin = "round";
      ctx.strokeStyle = halo;
      ctx.lineWidth = 3 / scale;
      ctx.fillStyle = selected ? accent : ink;
      const top = y + r + 6 / scale;
      ctx.strokeText(node.label, x, top);
      ctx.fillText(node.label, x, top);
    }
    ctx.restore();
  }

  function linkCanvasObject(link: Link, ctx: CanvasRenderingContext2D, scale: number) {
    const highlighted = active(link);
    const alpha = fade(scale, 0.85, 1.45);
    if (!alpha || link.category || (focusing && !highlighted)) return;
    const { source: a, target: b } = link;
    if (
      typeof a !== "object" ||
      typeof b !== "object" ||
      a.x == null ||
      a.y == null ||
      b.x == null ||
      b.y == null
    )
      return;
    const dx = b.x - a.x,
      dy = b.y - a.y;
    // Midpoint of the quadratic curve used for parallel relations.
    const x = (a.x + b.x + dy * link.curve) / 2;
    const y = (a.y + b.y - dx * link.curve) / 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(dy, dx) + (dx < 0 ? Math.PI : 0));
    ctx.scale(1 / scale, 1 / scale);
    ctx.font = "500 11px system-ui";
    const room = (Math.hypot(dx, dy) - radius(a, scale) - radius(b, scale)) * scale;
    const width = ctx.measureText(link.label).width;
    if (width + 22 < room) {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = halo;
      ctx.fillRect(-width / 2 - 4, -7, width + 8, 14);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = highlighted ? accent : dark ? "#afb1c4" : "#67697b";
      ctx.fillText(link.label, 0, 0);
    }
    ctx.restore();
  }

  return {
    nodeCanvasObject,
    nodePointerAreaPaint(node: Node, color: string, ctx: CanvasRenderingContext2D, scale: number) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(node.x ?? 0, node.y ?? 0, radius(node, scale) + 3 / scale, 0, 2 * Math.PI);
      ctx.fill();
    },
    linkCanvasObject,
    linkColor(link: Link) {
      if (active(link)) return link.category ? link.color : accent;
      if (focusing) return dark ? "#ffffff12" : "#15162712";
      return dark ? "#a4a8c15c" : "#555b795e";
    },
    linkWidth: (link: Link) => (active(link) ? 2 : 1),
  };
}
