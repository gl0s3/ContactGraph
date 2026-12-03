import { useEffect, useMemo, useRef, useState } from "react";
import ForceGraph2D from "react-force-graph-2d";
import { Paper, Text, Title, useComputedColorScheme, useMantineTheme } from "@mantine/core";
import type { Contact } from "@/entities/contact";
import { fetchRelations, type Relation } from "@/entities/relation";

interface ContactGraphProps {
  contacts: Contact[];
  relationsVersion: number;
}

const HEIGHT = 500;
const CURVATURE_STEP = 0.45;

export function ContactGraph({ contacts, relationsVersion }: ContactGraphProps) {
  const [relations, setRelations] = useState<Relation[]>([]);
  const [width, setWidth] = useState(600);
  const containerRef = useRef<HTMLDivElement>(null);
  const isDark = useComputedColorScheme("light") === "dark";
  const theme = useMantineTheme();
  const backgroundColor = isDark ? theme.colors.dark[7] : theme.white;
  const textColor = isDark ? theme.colors.gray[2] : theme.colors.gray[9];
  const linkColor = isDark ? theme.colors.gray[5] : theme.colors.gray[6];

  // Связи перезагружаем каждый раз, когда меняется список контактов
  useEffect(() => {
    let cancelled = false;

    fetchRelations()
      .then((data) => {
        if (!cancelled) setRelations(data);
      })
      .catch((err) => console.error("Ошибка загрузки связей:", err));

    return () => {
      cancelled = true;
    };
  }, [contacts, relationsVersion]);

  // Граф должен занимать всю ширину блока
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const graphData = useMemo(() => {
    const nodes = contacts.map((c) => ({
      id: Number(c.id),
      label: `${c.name} ${c.lastName ?? ""}`.trim(),
    }));

    const ids = new Set(nodes.map((node) => node.id));

    const relationsByPair = new Map<string, Relation[]>();
    for (const relation of relations) {
      const { id1, id2 } = relation;
      if (!ids.has(id1) || !ids.has(id2)) continue;

      const key = `${Math.min(id1, id2)}:${Math.max(id1, id2)}`;
      const pair = relationsByPair.get(key);
      if (pair) pair.push(relation);
      else relationsByPair.set(key, [relation]);
    }

    const links = Array.from(relationsByPair.values()).flatMap((pair) =>
      pair.map(({ id1, id2, type }, index) => {
        const direction = id1 <= id2 ? 1 : -1;
        const offset = index - (pair.length - 1) / 2;
        const curvature = pair.length === 1 ? 0.2 : offset * CURVATURE_STEP * direction;

        return {
          source: id1,
          target: id2,
          label: type?.name ?? "",
          curvature,
        };
      }),
    );

    return { nodes, links };
  }, [contacts, relations]);

  return (
    <Paper withBorder shadow="xs" radius="md" p="lg" mt="lg">
      <Title order={2} size="h4" mb="md">
        Граф связей
      </Title>

      <div ref={containerRef} style={{ width: "100%", height: HEIGHT, overflow: "hidden" }}>
        {contacts.length === 0 ? (
          <Text c="dimmed">Контактов пока нет.</Text>
        ) : (
          <ForceGraph2D
            graphData={graphData}
            width={width}
            height={HEIGHT}
            backgroundColor={backgroundColor}
            nodeCanvasObject={(node, ctx, globalScale) => {
              const x = node.x ?? 0;
              const y = node.y ?? 0;
              const label = String(node.label ?? "");
              const fontSize = 12 / globalScale;

              // Кружок
              ctx.beginPath();
              ctx.arc(x, y, 5, 0, 2 * Math.PI);
              ctx.fillStyle = "#4dabf7";
              ctx.fill();

              // Подпись под кружком
              ctx.font = `${fontSize}px Sans-Serif`;
              ctx.textAlign = "center";
              ctx.textBaseline = "top";
              ctx.fillStyle = textColor;
              ctx.fillText(label, x, y + 7);
            }}
            linkColor={() => linkColor}
            linkCurvature={(link) => link.curvature}
            linkCanvasObjectMode={() => "after"}
            linkCanvasObject={({ source, target, label, curvature }, ctx, globalScale) => {
              if (!label || typeof source !== "object" || typeof target !== "object") return;

              const { x: startX, y: startY } = source;
              const { x: endX, y: endY } = target;
              if (
                startX === undefined ||
                startY === undefined ||
                endX === undefined ||
                endY === undefined
              )
                return;

              const dx = endX - startX;
              const dy = endY - startY;
              const distance = Math.hypot(dx, dy);
              if (distance === 0) return;

              const side = Math.sign(curvature) || (dx < 0 ? -1 : 1);
              const labelGap = 14 / globalScale;
              // В середине квадратичной кривой учитывается половина смещения контрольной точки.
              const offset = curvature / 2 + (side * labelGap) / distance;
              const x = (startX + endX) / 2 + dy * offset;
              const y = (startY + endY) / 2 - dx * offset;
              const angle = Math.atan2(dy, dx);

              ctx.save();
              ctx.translate(x, y);
              ctx.rotate(dx < 0 ? angle + Math.PI : angle);
              ctx.font = `${11 / globalScale}px system-ui, sans-serif`;
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.lineJoin = "round";
              ctx.strokeStyle = backgroundColor;
              ctx.lineWidth = 3 / globalScale;
              ctx.strokeText(label, 0, 0);
              ctx.fillStyle = textColor;
              ctx.fillText(label, 0, 0);
              ctx.restore();
            }}
            cooldownTicks={100}
            linkDirectionalArrowLength={5}
            linkDirectionalArrowRelPos={0.8}
          />
        )}
      </div>
    </Paper>
  );
}
