import { graphPaint } from "./graphPaint";
import { PlusIcon, MinusIcon, CornersOutIcon } from "@phosphor-icons/react";
import { buildGraph, type Vertex, type Edge } from "../model/buildGraph";
import { useEffect, useMemo, useRef, useState } from "react";
import ForceGraph2D, { type ForceGraphMethods, type LinkObject } from "react-force-graph-2d";
import {
  Box,
  Alert,
  Button,
  Paper,
  Switch,
  Title,
  useComputedColorScheme,
  Group,
  ActionIcon,
  Tooltip,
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
  const graph = useRef<ForceGraphMethods<Vertex, Edge> | undefined>(undefined);
  const [focus, setFocus] = useState<Vertex["id"] | null>(null);
  const [hovered, setHovered] = useState<LinkObject<Vertex, Edge> | null>(null);
  const needsFit = useRef(true);
  function fit() {
    const api = graph.current;
    const bounds = api?.getGraphBbox();
    if (!api || !bounds) return;
    const { x, y } = bounds;
    const scale = Math.min(2.4, (width - 64) / (x[1] - x[0]), 350 / (y[1] - y[0]));
    api.centerAt((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, 300);
    api.zoom(Math.max(0.1, scale), 300);
  }
  function zoom(factor: number) {
    const api = graph.current;
    if (api) api.zoom(Math.max(0.1, Math.min(10, api.zoom() * factor)), 180);
  }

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
    () => buildGraph(contacts, people, selfId, showCategories, visible),
    [contacts, people, selfId, showCategories, visible],
  );

  useEffect(() => {
    const api = graph.current;
    api?.d3Force("link")?.distance(86);
    api?.d3Force("charge")?.strength(-145);
    needsFit.current = true;
    api?.d3ReheatSimulation();
  }, [graphData]);

  const paint = useMemo(
    () => graphPaint(dark, selfId, graphData.neighbors, focus, hovered),
    [dark, selfId, graphData, focus, hovered],
  );

  return (
    <Paper className="winter-panel" withBorder p="lg" radius="md" my="lg">
      <Group justify="space-between" mb="md">
        <Title order={2} size="h4">
          Граф связей
        </Title>
        <Group gap="sm">
          <Switch
            label="Показать связи с категориями"
            checked={showCategories}
            onChange={(event) => setShowCategories(event.currentTarget.checked)}
          />
          <ActionIcon.Group>
            <Tooltip label="Уменьшить">
              <ActionIcon
                variant="default"
                size="lg"
                aria-label="Уменьшить"
                onClick={() => zoom(1 / 1.5)}
              >
                <MinusIcon size={18} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label="Показать весь граф">
              <ActionIcon variant="default" size="lg" aria-label="Показать весь граф" onClick={fit}>
                <CornersOutIcon size={18} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label="Увеличить">
              <ActionIcon
                variant="default"
                size="lg"
                aria-label="Увеличить"
                onClick={() => zoom(1.5)}
              >
                <PlusIcon size={18} />
              </ActionIcon>
            </Tooltip>
          </ActionIcon.Group>
        </Group>
      </Group>
      {error && (
        <Alert color="red" role="alert">
          {error}{" "}
          <Button variant="subtle" onClick={() => setRevision((v) => v + 1)}>
            Повторить
          </Button>
        </Alert>
      )}
      <Box
        data-cg-graph=""
        ref={containerRef}
        style={{
          overflow: "hidden",
          borderRadius: "var(--mantine-radius-md)",
          background: dark ? "#17181f" : "#fafaff",
        }}
      >
        <ForceGraph2D<Vertex, Edge>
          ref={graph}
          {...paint}
          minZoom={0.1}
          maxZoom={10}
          cooldownTicks={75}
          warmupTicks={30}
          onEngineStop={() => {
            if (needsFit.current) {
              needsFit.current = false;
              fit();
            }
          }}
          onNodeHover={(node) => setFocus(node?.id ?? null)}
          onLinkHover={(link) => setHovered(link)}
          linkCanvasObjectMode={() => "after"}
          graphData={graphData}
          onNodeClick={(node) => {
            const person = contacts.find((c) => c.id === node.id);
            if (person) onView(person);
          }}
          width={width}
          height={440}
          nodeLabel={(node) => tooltip(node.detail ?? node.label)}
          linkLabel={(edge) => tooltip(edge.label)}
          linkCurvature="curve"
          linkLineDash={(l) => (l.category ? [3, 2] : [])}
          linkDirectionalArrowLength={(l) => (l.category ? 0 : 4)}
          linkDirectionalArrowRelPos={0.85}
        />
      </Box>
    </Paper>
  );
}
