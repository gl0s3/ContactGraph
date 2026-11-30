import { useEffect, useMemo, useRef, useState } from "react";
import ForceGraph2D from "react-force-graph-2d";
import { Paper, Text, Title } from "@mantine/core";
import type { Contact } from "@/entities/contact";
import { fetchRelations, type Relation } from "@/entities/relation";

interface ContactGraphProps {
  contacts: Contact[];
  relationsVersion: number;
}

const HEIGHT = 500;

export function ContactGraph({ contacts, relationsVersion, }: ContactGraphProps) {
  const [relations, setRelations] = useState<Relation[]>([]);
  const [width, setWidth] = useState(600);
  const containerRef = useRef<HTMLDivElement>(null);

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

    const links = relations
      .filter((r) => 
        ids.has(Number(r.id1)) &&
        ids.has(Number(r.id2))
      )
      .map((r) => ({
        source: Number(r.id1),
        target: Number(r.id2),
        typeId: r.typeId,
      }));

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
              ctx.fillStyle = "#222";
              ctx.fillText(label, x, y + 7);
            }}
            linkColor={() => "#adb5bd"}
            cooldownTicks={100}
            linkDirectionalArrowLength={5}
            linkDirectionalArrowRelPos={0.8}
            linkCurvature={0.2}
          />
        )}
      </div>
    </Paper>
  );
}