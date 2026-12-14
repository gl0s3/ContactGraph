import { buildGraph } from "../model/buildGraph";
import { useEffect, useMemo, useRef, useState } from "react";
import ForceGraph2D from "react-force-graph-2d";
import {
  Box,
  Alert,
  Button,
  Paper,
  Switch,
  Title,
  useComputedColorScheme,
  useMantineTheme,
} from "@mantine/core";
import type { Contact } from "@/entities/contact";
import { fetchRelations, type Relation } from "@/entities/relation";

interface Props {
  onView: (contact: Contact) => void;
  contacts: Contact[];
  selfId: number;
  relationsVersion: number;
}

function tooltip(text: string) {
  const element = document.createElement("span");
  element.textContent = text;
  return element.innerHTML;
}

export function ContactGraph({ contacts, selfId, relationsVersion, onView }: Props) {
  const [relations, setRelations] = useState<Relation[]>([]);
  const [showCategories, setShowCategories] = useState(false);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [width, setWidth] = useState(600);
  const containerRef = useRef<HTMLDivElement>(null);
  const dark = useComputedColorScheme("light") === "dark";
  const theme = useMantineTheme();
  const ink = dark ? theme.colors.gray[2] : theme.colors.gray[9];

  useEffect(() => {
    let active = true;
    fetchRelations()
      .then((items) => {
        if (active) {
          setRelations(items);
          setError("");
        }
      })
      .catch((error) => {
        if (active) setError(error.message);
      });
    return () => {
      active = false;
    };
  }, [contacts, relationsVersion, revision]);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    if (containerRef.current) observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const people = useMemo(
    () =>
      new Map([
        [selfId, "Я"] as const,
        ...contacts.map(
          (c) => [c.id, [c.name, c.secondName, c.lastName].filter(Boolean).join(" ")] as const,
        ),
      ]),
    [contacts, selfId],
  );
  const visible = useMemo(
    () => relations.filter((r) => people.has(r.id1) && people.has(r.id2)),
    [people, relations],
  );

  const graphData = useMemo(
    () => buildGraph(contacts, people, selfId, showCategories, visible, dark),
    [contacts, people, selfId, showCategories, visible, dark],
  );

  return (
    <Paper className="winter-panel" withBorder p="lg" radius="md" my="lg">
      <Title order={2} size="h4" mb="md">
        Граф связей
      </Title>
      <Switch
        label="Показать связи с категориями"
        checked={showCategories}
        onChange={(event) => setShowCategories(event.currentTarget.checked)}
      />
      {error && (
        <Alert color="red" role="alert">
          {error}{" "}
          <Button variant="subtle" onClick={() => setRevision((v) => v + 1)}>
            Повторить
          </Button>
        </Alert>
      )}
      <Box data-cg-graph="" ref={containerRef} style={{ overflow: "hidden" }}>
        <ForceGraph2D
          graphData={graphData}
          onNodeClick={(node) => {
            const person = contacts.find((c) => c.id === node.id);
            if (person) onView(person);
          }}
          width={width}
          height={440}
          nodeLabel={(node) => tooltip(node.detail ?? node.label)}
          linkLabel={(edge) => tooltip(edge.label)}
          linkColor="color"
          linkCurvature="curve"
          linkLineDash={(l) => (l.category ? [3, 2] : [])}
          linkDirectionalArrowLength={(l) => (l.category ? 0 : 4)}
          linkDirectionalArrowRelPos={0.85}
          nodeCanvasObject={(node, ctx, scale) => {
            const { x = 0, y = 0 } = node;
            const colors = node.colors.length ? node.colors : ["#868e96"];
            const radius = node.id === selfId ? 7 : 5;
            if (typeof node.id === "string") {
              ctx.fillStyle = colors[0];
              ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
            } else {
              colors.forEach((color, index) => {
                ctx.fillStyle = color;
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.arc(
                  x,
                  y,
                  radius,
                  (2 * Math.PI * index) / colors.length,
                  (2 * Math.PI * (index + 1)) / colors.length,
                );
                ctx.fill();
              });
            }
            ctx.font = `${12 / scale}px system-ui`;
            ctx.textAlign = "center";
            ctx.textBaseline = "top";
            ctx.fillStyle = ink;
            ctx.fillText(node.label, x, y + radius + 2 / scale);
          }}
        />
      </Box>
    </Paper>
  );
}
