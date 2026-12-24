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
    const size = node.id === selfId ? 16 : 10 + Math.min(4, Math.log2(1 + degree));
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
    if (typeof node.id === "string") {
      ctx.fillStyle = colors[0];
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    } else {
      const count = colors.length;
      for (let i = 0; i < count; i++) {
        ctx.fillStyle = colors[i];
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.arc(x, y, r, (2 * Math.PI * i) / count, (2 * Math.PI * (i + 1)) / count);
        ctx.fill();
      }
    }
    if (typeof node.id === "number" && r * scale >= 9) {
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.79, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = selected || node.id === selfId ? accent : ink;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `700 ${r * 0.85}px system-ui`;
      ctx.fillText(node.initials ?? "Я", x, y, r * 1.36);
    }
    ctx.restore();
    const transform = ctx.getTransform();
    const cx = x * transform.a + transform.e;
    const cy = y * transform.d + transform.f;
    if (cx >= 0 && cy >= 0 && cx <= ctx.canvas.width && cy <= ctx.canvas.height) {
      frameNodes.push(node);
    }
  }

  const frameNodes: Node[] = [];

  function drawLabels(ctx: CanvasRenderingContext2D, scale: number) {
    // Work in screen pixels so text and spacing stay legible while zooming.
    ctx.save();
    ctx.scale(1 / scale, 1 / scale);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 4;
    ctx.strokeStyle = halo;
    const occupied: { x: number; y: number; w: number; h: number }[] = [];
    for (const node of frameNodes) {
      const r = radius(node, scale) * scale;
      occupied.push({ x: (node.x ?? 0) * scale, y: (node.y ?? 0) * scale, w: r, h: r });
    }
    function priority(node: Node) {
      if (node.id === focus) return 3;
      if (related(node)) return 2;
      return node.id === selfId ? 1 : 0;
    }
    frameNodes.sort((a, b) => priority(b) - priority(a));
    for (const node of frameNodes) {
      const selected = node.id === focus;
      if (focusing && !related(node)) continue;
      if (scale < 0.48 && !priority(node)) continue;
      const x = (node.x ?? 0) * scale;
      const y = (node.y ?? 0) * scale;
      const gap = radius(node, scale) * scale + 14;
      ctx.font = selected ? "bold 14px system-ui" : "500 13px system-ui";
      const label = node.label.length > 24 ? node.label.slice(0, 23) + "…" : node.label;
      const w = ctx.measureText(label).width / 2 + 5;
      const top = [y + gap, y - gap].find((cy) =>
        !occupied.some((box) => Math.abs(x - box.x) < w + box.w && Math.abs(cy - box.y) < 10 + box.h),
      );
      if (top === undefined && !selected) continue;
      const cy = top ?? y + gap;
      occupied.push({ x, y: cy, w, h: 10 });
      ctx.fillStyle = selected ? accent : ink;
      ctx.strokeText(label, x, cy);
      ctx.fillText(label, x, cy);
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
    onRenderFramePre() {
      frameNodes.length = 0;
    },
    onRenderFramePost: drawLabels,
    nodeCanvasObject,
    nodePointerAreaPaint(node: Node, color: string, ctx: CanvasRenderingContext2D, scale: number) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(node.x ?? 0, node.y ?? 0, radius(node, scale) + 3 / scale, 0, 2 * Math.PI);
      ctx.fill();
    },
    linkCanvasObject,
    linkColor(link: Link) {
      return focusing && !active(link) ? link.color + "35" : link.color;
    },
    linkWidth: (link: Link) => (active(link) ? 2.6 : 1.4),
  };
}
