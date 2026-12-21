import { useEffect, useMemo, useRef, useState } from "react";
import ForceGraph2D from "react-force-graph-2d";
import {
  Button,
  Group,
  Paper,
  Text,
  Title,
  useComputedColorScheme,
  useMantineTheme,
} from "@mantine/core";
import type { CategoryType } from "@/entities/category";
import type { Contact } from "@/entities/contact";
import { fetchRelations, type Relation } from "@/entities/relation";

interface ContactGraphProps {
  contacts: Contact[];
  categories: CategoryType[];
  relationsVersion: number;
  selfName?: string;
  onAddContact?: () => void;
  onAddRelation?: () => void;
}

interface GraphNode {
  id: number | "self";
  label: string;
  phone?: string | null;
  colors: string[];
  categoryIds: number[];
  categoryNames: string[];
  isSelf?: boolean;
  groupId?: string;
  x?: number;
  y?: number;
  vx?: number;
  vy?: number;
  fx?: number;
  fy?: number;
}

interface GraphLink {
  source: number | "self";
  target: number | "self";
  label: string;
  curvature: number;
  color: string;
  dashed: boolean;
}

const HEIGHT = 700;
const SELF_RADIUS = 24;
const NODE_RADIUS = 10;
const NODE_FONT_SIZE = 14;
const CLOUD_PADDING = 30;
const SELF_ID = "self" as const;

const RELATION_COLORS = [
  "#4dabf7", "#51cf66", "#ffd43b", "#cc5de8",
  "#ff922b", "#20c997", "#f06595", "#ff6b6b",
];

export function ContactGraph({
  contacts = [],
  categories = [],
  relationsVersion,
  selfName = "Я",
  onAddContact,
  onAddRelation,
}: ContactGraphProps) {
  const [relations, setRelations] = useState<Relation[]>([]);
  const [width, setWidth] = useState(600);
  const [hovered, setHovered] = useState<GraphNode | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const graphRef = useRef<any>(null);

  const isDark = useComputedColorScheme("light") === "dark";
  const theme = useMantineTheme();
  const backgroundColor = isDark ? theme.colors.dark[7] : theme.white;
  const textColor = isDark ? theme.colors.gray[2] : theme.colors.gray[9];
  const mutedColor = isDark ? theme.colors.gray[5] : theme.colors.gray[6];

  useEffect(() => {
    let cancelled = false;
    fetchRelations()
      .then((data) => !cancelled && setRelations(data))
      .catch((err) => console.error("Ошибка загрузки связей:", err));
    return () => { cancelled = true; };
  }, [contacts, relationsVersion]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const selfColor = useMemo(() => {
    const usedColors = new Set(categories.map((c) => c.color.toLowerCase()));
    const fallbackPalette = ["#343a40", "#e64980", "#7950f2", "#f59f00", "#1098ad"];
    return fallbackPalette.find((c) => !usedColors.has(c)) ?? "#000000";
  }, [categories]);

  const relationTypeColor = useMemo(() => {
    const map = new Map<number, string>();
    const uniqueTypeIds = Array.from(new Set(relations.map((r) => r.type.id)));
    uniqueTypeIds.forEach((id, i) => map.set(id, RELATION_COLORS[i % RELATION_COLORS.length]));
    return map;
  }, [relations]);

  const groupColors = useMemo(() => {
    const groups: Record<string, string> = {};
    const safeContacts = Array.isArray(contacts) ? contacts : [];
    for (const c of safeContacts) {
      const sortedIds = (c.categories ?? []).map(cat => cat.id).sort((a,b)=>a-b).join("-");
      if (!groups[sortedIds] && c.categories && c.categories.length > 0) {
        groups[sortedIds] = c.categories[0].color;
      }
    }
    return groups;
  }, [contacts]);

  const graphData = useMemo(() => {
    const safeContacts = Array.isArray(contacts) ? contacts : [];
    const safeRelations = Array.isArray(relations) ? relations : [];

    const nodes: GraphNode[] = [
      { id: SELF_ID, label: selfName, colors: [], categoryIds: [], categoryNames: [], isSelf: true, fx: 0, fy: 0 },
    ];

    const contactNodesMap = new Map<number, GraphNode>();

    const uniqueGroupIds = Array.from(new Set(safeContacts.map(c => {
      const ids = (c.categories ?? []).map(cat => cat.id).sort((a,b)=>a-b);
      return ids.length > 0 ? ids.join("-") : `empty-${c.id}`;
    })));

    const groupCenters: Record<string, { x: number, y: number }> = {};
    const baseRadius = Math.max(350, Math.min(width, HEIGHT) / 2.2);

    uniqueGroupIds.forEach((groupId, index) => {
      const angle = (index * 2 * Math.PI) / uniqueGroupIds.length;
      const radius = baseRadius + (index % 2 === 0 ? 0 : 60);
      groupCenters[groupId] = {
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius,
      };
    });

    const groupCounts: Record<string, number> = {};
    safeContacts.forEach(c => {
      const ids = (c.categories ?? []).map(cat => cat.id).sort((a,b)=>a-b);
      const gid = ids.length > 0 ? ids.join("-") : `empty-${c.id}`;
      groupCounts[gid] = (groupCounts[gid] || 0) + 1;
    });

    const groupIndices: Record<string, number> = {};

    for (const c of safeContacts) {
      const list = c.categories ?? [];
      const sortedCatIds = list.map((cat) => Number(cat.id)).sort((a, b) => a - b);
      const groupId = sortedCatIds.length > 0 ? sortedCatIds.join("-") : `empty-${c.id}`;

      const count = groupCounts[groupId];
      const idx = groupIndices[groupId] || 0;
      groupIndices[groupId] = idx + 1;

      const localRadius = count > 1 ? 35 : 0;
      const localAngle = (idx * 2 * Math.PI) / Math.max(count, 1);

      const node: GraphNode = {
        id: c.id,
        label: `${c.name} ${c.lastName ?? ""}`.trim(),
        phone: c.phone,
        colors: list.map((cat) => cat.color),
        categoryIds: sortedCatIds,
        categoryNames: list.map((cat) => cat.name),
        groupId,
        fx: groupCenters[groupId].x + Math.cos(localAngle) * localRadius,
        fy: groupCenters[groupId].y + Math.sin(localAngle) * localRadius,
      };
      nodes.push(node);
      contactNodesMap.set(c.id, node);
    }

    const links: GraphLink[] = [];
    const contactPairs = new Set<string>();
    const groupPairs = new Set<string>();

    for (const r of safeRelations) {
      links.push({
        source: r.id1,
        target: r.id2,
        label: r.type.name,
        curvature: 0.2,
        color: relationTypeColor.get(r.type.id) ?? mutedColor,
        dashed: false,
      });
      contactPairs.add(`${Math.min(r.id1, r.id2)}-${Math.max(r.id1, r.id2)}`);
    }

    for (let i = 0; i < safeContacts.length; i++) {
      for (let j = i + 1; j < safeContacts.length; j++) {
        const c1 = safeContacts[i];
        const c2 = safeContacts[j];
        const n1 = contactNodesMap.get(c1.id)!;
        const n2 = contactNodesMap.get(c2.id)!;

        if (n1.groupId === n2.groupId) continue;

        const groupPairKey = [n1.groupId, n2.groupId].sort().join("-");
        if (groupPairs.has(groupPairKey)) continue;

        const pairKey = `${Math.min(c1.id, c2.id)}-${Math.max(c1.id, c2.id)}`;
        if (contactPairs.has(pairKey)) continue;

        const sharedCategoryId = n1.categoryIds.find(id => n2.categoryIds.includes(id));
        if (sharedCategoryId) {
          const sharedCategory = safeContacts
             .flatMap(c => c.categories ?? [])
             .find(cat => cat.id === sharedCategoryId);

          links.push({
            source: c1.id,
            target: c2.id,
            label: "",
            curvature: 0,
            color: sharedCategory?.color ?? mutedColor,
            dashed: false,
          });
          contactPairs.add(pairKey);
          groupPairs.add(groupPairKey);
        }
      }
    }

    const linkedGroupsToSelf = new Set<string>();
    for (const c of safeContacts) {
      const node = contactNodesMap.get(c.id)!;
      if (!linkedGroupsToSelf.has(node.groupId!)) {
        links.push({
          source: SELF_ID,
          target: c.id,
          label: "",
          curvature: 0,
          color: isDark ? theme.colors.dark[4] : theme.colors.gray[4],
          dashed: true,
        });
        linkedGroupsToSelf.add(node.groupId!);
      }
    }

    return { nodes, links };
  }, [contacts, relations, relationTypeColor, selfName, isDark, theme, width]);

  useEffect(() => {
    if (graphRef.current) {
      graphRef.current.d3Force("charge").strength(0);
      graphRef.current.d3Force("link").strength(0);
    }
  }, [graphData]);

  const getIntersection = (cx: number, cy: number, rx: number, ry: number, x1: number, y1: number, x2: number, y2: number) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const a = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry);
    const b = (2 * (x1 - cx) * dx) / (rx * rx) + (2 * (y1 - cy) * dy) / (ry * ry);
    const c = ((x1 - cx) ** 2) / (rx * rx) + ((y1 - cy) ** 2) / (ry * ry) - 1;

    const discriminant = b * b - 4 * a * c;
    if (discriminant < 0) return null;

    const t1 = (-b + Math.sqrt(discriminant)) / (2 * a);
    const t2 = (-b - Math.sqrt(discriminant)) / (2 * a);

    const validTs = [t1, t2].filter(t => t > 0.001 && t < 0.999);
    if (validTs.length === 0) return null;

    const t = Math.min(...validTs);
    return { x: x1 + t * dx, y: y1 + t * dy };
  };

  return (
    <Paper withBorder shadow="xs" radius="md" p="lg" mt="lg">
      <Group justify="space-between" mb="xs">
        <Title order={2} size="h4">Граф связей</Title>
        <Group gap="xs">
          {onAddContact && (
            <Button size="xs" variant="default" onClick={onAddContact}>
              Добавить контакт
            </Button>
          )}
          {onAddRelation && (
            <Button size="xs" onClick={onAddRelation}>
              Добавить связь
            </Button>
          )}
        </Group>
      </Group>
      <div ref={containerRef} style={{ width: "100%", height: HEIGHT, overflow: "hidden", position: "relative" }}>
        {contacts.length === 0 ? (
          <Text c="dimmed">Контактов пока нет.</Text>
        ) : (
          <ForceGraph2D
            ref={graphRef}
            graphData={graphData}
            width={width}
            height={HEIGHT}
            backgroundColor={backgroundColor}
            cooldownTicks={0}
            warmupTicks={0}
            onNodeHover={(node) => {
               setHovered((node as GraphNode) ?? null);
            }}

            onRenderFramePost={(ctx, globalScale) => {
              const groups: Record<string, GraphNode[]> = {};
              graphData.nodes.forEach((n) => {
                if (!n.isSelf && n.groupId && !n.groupId.startsWith("empty-")) {
                  if (!groups[n.groupId]) groups[n.groupId] = [];
                  groups[n.groupId].push(n as GraphNode);
                }
              });

              Object.entries(groups).forEach(([groupId, nodes]) => {
                if (nodes.length <= 1) return;

                let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
                nodes.forEach((n) => {
                  if (n.x! < minX) minX = n.x!;
                  if (n.x! > maxX) maxX = n.x!;
                  if (n.y! < minY) minY = n.y!;
                  if (n.y! > maxY) maxY = n.y!;
                });

                const cx = (minX + maxX) / 2;
                const cy = (minY + maxY) / 2;
                const rx = Math.max((maxX - minX) / 2 + CLOUD_PADDING, 50);
                const ry = Math.max((maxY - minY) / 2 + CLOUD_PADDING, 50);

                const cloudColor = groupColors[groupId] || mutedColor;

                ctx.beginPath();
                ctx.ellipse(cx, cy, rx, ry, 0, 0, 2 * Math.PI);
                ctx.fillStyle = `${cloudColor}15`;
                ctx.fill();
                ctx.strokeStyle = `${cloudColor}80`;
                ctx.lineWidth = 2 / globalScale;
                ctx.setLineDash([5 / globalScale, 5 / globalScale]);
                ctx.stroke();
                ctx.setLineDash([]);
              });
            }}

            linkCanvasObjectMode={() => "replace"}
            linkCanvasObject={(link, ctx, globalScale) => {
              const l = link as any;
              const src = l.source as GraphNode;
              const tgt = l.target as GraphNode;

              if (typeof src.x !== "number" || typeof src.y !== "number" ||
                  typeof tgt.x !== "number" || typeof tgt.y !== "number") return;

              const getBounds = (node: GraphNode) => {
                if (node.isSelf) return { cx: node.x!, cy: node.y!, rx: SELF_RADIUS, ry: SELF_RADIUS };
                if (node.groupId && !node.groupId.startsWith("empty-")) {
                  const groupNodes = graphData.nodes.filter(n => !n.isSelf && n.groupId === node.groupId) as GraphNode[];
                  if (groupNodes.length > 1) {
                    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
                    groupNodes.forEach(n => {
                      if (n.x! < minX) minX = n.x!;
                      if (n.x! > maxX) maxX = n.x!;
                      if (n.y! < minY) minY = n.y!;
                      if (n.y! > maxY) maxY = n.y!;
                    });
                    return {
                      cx: (minX + maxX) / 2,
                      cy: (minY + maxY) / 2,
                      rx: Math.max((maxX - minX) / 2 + CLOUD_PADDING, 50),
                      ry: Math.max((maxY - minY) / 2 + CLOUD_PADDING, 50)
                    };
                  }
                }
                return { cx: node.x!, cy: node.y!, rx: NODE_RADIUS + 2, ry: NODE_RADIUS + 2 };
              };

              const boundsS = getBounds(src);
              const boundsT = getBounds(tgt);

              const startInt = getIntersection(boundsS.cx, boundsS.cy, boundsS.rx, boundsS.ry, boundsS.cx, boundsS.cy, boundsT.cx, boundsT.cy);
              const endInt = getIntersection(boundsT.cx, boundsT.cy, boundsT.rx, boundsT.ry, boundsS.cx, boundsS.cy, boundsT.cx, boundsT.cy);

              let sx = src.x; let sy = src.y;
              let tx = tgt.x; let ty = tgt.y;

              if (startInt && endInt) {
                sx = startInt.x; sy = startInt.y;
                tx = endInt.x; ty = endInt.y;
              }

              ctx.beginPath();
              ctx.moveTo(sx, sy);

              if (l.curvature !== 0) {
                const dx = tx - sx;
                const dy = ty - sy;
                const mx = (sx + tx) / 2 + dy * l.curvature;
                const my = (sy + ty) / 2 - dx * l.curvature;
                ctx.quadraticCurveTo(mx, my, tx, ty);
              } else {
                ctx.lineTo(tx, ty);
              }

              ctx.strokeStyle = l.color;
              ctx.lineWidth = (l.label ? 2 : 1.5) / globalScale;
              if (l.dashed) ctx.setLineDash([5 / globalScale, 5 / globalScale]);
              else ctx.setLineDash([]);
              ctx.stroke();
              ctx.setLineDash([]);
            }}

            nodeCanvasObjectMode={() => "replace"}
            nodeCanvasObject={(node, ctx, globalScale) => {
              const n = node as any;
              const { x = 0, y = 0 } = n;
              const isHovered = hovered?.id === n.id;

              if (n.isSelf) {
                ctx.beginPath();
                ctx.arc(x, y, SELF_RADIUS, 0, 2 * Math.PI);
                ctx.fillStyle = selfColor;
                ctx.fill();
                ctx.lineWidth = 3 / globalScale;
                ctx.strokeStyle = isDark ? theme.white : theme.colors.dark[7];
                ctx.stroke();

                ctx.font = `bold ${16 / globalScale}px system-ui, sans-serif`;
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillStyle = theme.white;
                ctx.fillText(n.label, x, y);
                return;
              }

              const palette = n.colors.length > 0 ? n.colors : ["#adb5bd"];
              const radius = isHovered ? NODE_RADIUS + 3 : NODE_RADIUS;
              const step = (2 * Math.PI) / palette.length;

              palette.forEach((color: string, i: number) => {
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.arc(x, y, radius, i * step - Math.PI / 2, (i + 1) * step - Math.PI / 2);
                ctx.closePath();
                ctx.fillStyle = color;
                ctx.fill();
              });

              ctx.beginPath();
              ctx.arc(x, y, radius, 0, 2 * Math.PI);
              ctx.lineWidth = 2 / globalScale;
              ctx.strokeStyle = palette.length > 1
                ? (isDark ? theme.colors.dark[7] : theme.white)
                : (isDark ? theme.colors.dark[5] : theme.colors.gray[4]);
              ctx.stroke();

              const fontSize = NODE_FONT_SIZE / globalScale;
              ctx.font = `${fontSize}px system-ui, sans-serif`;
              ctx.textAlign = "center";
              ctx.textBaseline = "top";
              ctx.fillStyle = textColor;
              ctx.fillText(n.label, x, y + radius + 6 / globalScale);

              if (isHovered) {
                const infoLines = [];
                if (n.categoryNames.length > 0) infoLines.push(n.categoryNames.join(", "));
                if (n.phone) infoLines.push(`Тел: ${n.phone}`);

                ctx.font = `${(fontSize * 0.9)}px system-ui, sans-serif`;
                ctx.fillStyle = mutedColor;
                infoLines.forEach((line, index) => {
                  ctx.fillText(line, x, y + radius + 6 / globalScale + fontSize + (index * (fontSize + 2 / globalScale)));
                });
              }
            }}
          />
        )}
      </div>
    </Paper>
  );
}