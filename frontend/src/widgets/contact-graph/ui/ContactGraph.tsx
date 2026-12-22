import { graphPaint } from "./graphPaint";
import {
  UserPlusIcon,
  LinkIcon,
  PlusIcon,
  MinusIcon,
  CornersOutIcon,
  MagnifyingGlassIcon,
} from "@phosphor-icons/react";
import { buildGraph, type Vertex, type Edge } from "../model/buildGraph";
import { useEffect, useMemo, useRef, useState } from "react";
import ForceGraph2D, { type ForceGraphMethods, type LinkObject } from "react-force-graph-2d";
import {
  Box,
  Alert,
  Button,
  Paper,
  Select,
  Switch,
  Title,
  useComputedColorScheme,
  Group,
  ActionIcon,
  Tooltip,
} from "@mantine/core";
import { useSessionStorage } from "@mantine/hooks";
import type { CategoryType } from "@/entities/category";
import { contactName, matchesContact, type Contact } from "@/entities/contact";
import { fetchRelations, type Relation } from "@/entities/relation";

interface Props {
  onAddContact: () => void;
  onAddRelation: () => void;
  onView: (contact: Contact) => void;
  contacts: Contact[];
  categories: CategoryType[];
  selfId: number;
  relationsVersion: number;
}

const minHeight = 300;
const maxHeight = 1000;

function clampHeight(value: number) {
  return Math.min(maxHeight, Math.max(minHeight, Math.round(value)));
}

function tooltip(text: string) {
  const element = document.createElement("span");
  element.textContent = text;
  return element.innerHTML;
}

export function ContactGraph({
  contacts,
  categories,
  selfId,
  relationsVersion,
  onView,
  onAddContact,
  onAddRelation,
}: Props) {
  const [relations, setRelations] = useState<Relation[]>([]);
  const [showCategories, setShowCategories] = useState(false);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [width, setWidth] = useState(800);
  const containerRef = useRef<HTMLDivElement>(null);

  const [height, setHeight] = useSessionStorage({
    key: `contactgraph.height.${selfId}`,
    defaultValue: clampHeight(width * 0.5),
    getInitialValueInEffect: false,
    deserialize: (raw) =>
      Number.isFinite(Number(raw)) ? clampHeight(Number(raw)) : clampHeight(width * 0.5),
  });

  const dragStart = useRef<{ y: number; height: number } | null>(null);
  const dark = useComputedColorScheme("light") === "dark";
  const graph = useRef<ForceGraphMethods<Vertex, Edge> | undefined>(undefined);
  const [focus, setFocus] = useState<Vertex["id"] | null>(null);
  const [hovered, setHovered] = useState<LinkObject<Vertex, Edge> | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const contactsById = useMemo(() => new Map(contacts.map((c) => [c.id, c])), [contacts]);
  const selected = selectedId === null ? undefined : contactsById.get(selectedId);
  const needsFit = useRef(true);

  function fit(personId?: number) {
    const api = graph.current;
    const bounds = api?.getGraphBbox(personId == null ? undefined : (node) => node.id === personId);
    if (!api || !bounds) return;
    const { x, y } = bounds;
    const spanX = Math.max(1, x[1] - x[0]);
    const spanY = Math.max(1, y[1] - y[0]);
    const fitX = (width - 140) / spanX;
    const fitY = (height - 100) / spanY;
    const scale = Math.max(0.75, Math.min(2.4, Math.min(fitX, fitY)));
    api.centerAt((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, 300);
    api.zoom(scale, 300);
  }

  function selectPerson(value: string | null) {
    const id = value === null ? null : Number(value);
    setSelectedId(id);
    setFocus(null);
    setHovered(null);
    fit(id ?? undefined);
  }

  function zoom(factor: number) {
    const api = graph.current;
    if (api) api.zoom(Math.max(0.75, Math.min(10, api.zoom() * factor)), 180);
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
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      setWidth(entry.contentRect.width);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const people = useMemo(
    () =>
      new Map([
        [selfId, "Я"] as const,
        ...contacts.map((c) => [c.id, contactName(c)] as const),
      ]),
    [contacts, selfId],
  );

  const visible = useMemo(
    () => relations.filter((r) => people.has(r.id1) && people.has(r.id2)),
    [people, relations],
  );

  const graphData = useMemo(
    () =>
      buildGraph(
        contacts,
        people,
        selfId,
        showCategories ? categories : null,
        dark,
        visible,
        { width, height },
      ),
    [contacts, people, selfId, showCategories, categories, dark, visible, width, height],
  );

  useEffect(() => {
    const api = graph.current;
    if (!api) return;
    // Отключаем физику, чтобы координаты из buildGraph не сжимались в клубок.
    api.d3Force("link", null);
    api.d3Force("charge", null);
    api.d3Force("center", null);
    // Небольшая перерисовка после обновления данных.
    api.d3ReheatSimulation();
  }, [graphData]);

  const paint = useMemo(
    () => graphPaint(dark, selfId, graphData.neighbors, focus ?? selected?.id ?? null, hovered),
    [dark, selfId, graphData, focus, selected, hovered],
  );

  return (
    <Paper className="winter-panel" withBorder p="lg" radius="md" my="lg">
      <Group justify="space-between" mb="md">
        <Title order={2} size="h4">
          Граф связей
        </Title>
        <Group gap="sm">
          <Button leftSection={<UserPlusIcon size={18} />} onClick={onAddContact}>
            Добавить контакт
          </Button>
          <Button leftSection={<LinkIcon size={18} />} onClick={onAddRelation}>
            Добавить связь
          </Button>
        </Group>
      </Group>

      <Group justify="space-between" mb="md">
        <Select
          aria-label="Поиск человека на графе"
          placeholder="Найти по ФИО, телефону или почте"
          flex="1 1 17rem"
          miw={0}
          maw="26rem"
          searchable
          clearable
          selectFirstOptionOnChange
          leftSection={<MagnifyingGlassIcon size={18} />}
          nothingFoundMessage="Контакты не найдены"
          data={contacts.map((contact) => ({
            value: String(contact.id),
            label: contactName(contact),
          }))}
          filter={({ search, options }) => {
            const query = search.trim().toLocaleLowerCase();
            return options.filter((option) => {
              if (!("value" in option)) return false;
              const contact = contactsById.get(Number(option.value));
              return contact && matchesContact(contact, query);
            });
          }}
          renderOption={({ option }) => {
            const person = contactsById.get(Number(option.value));
            return (
              <Box style={{ overflowWrap: "anywhere" }}>
                {option.label}
                <Box fz="xs" c="dimmed">
                  {person?.contactMethods.map((method) => method.value).join(" · ")}
                </Box>
              </Box>
            );
          }}
          value={selected ? String(selected.id) : null}
          onChange={selectPerson}
        />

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
            <ActionIcon
              variant="default"
              size="lg"
              aria-label="Показать весь граф"
              onClick={() => selectPerson(null)}
            >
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
          backgroundColor: dark ? "#17181f" : "#fafaff",
          backgroundImage: dark
            ? "radial-gradient(#393b49 1px, transparent 1px)"
            : "radial-gradient(#e0e1ed 1px, transparent 1px)",
          backgroundSize: "22px 22px",
        }}
      >
        <ForceGraph2D<Vertex, Edge>
          ref={graph}
          {...paint}
          minZoom={0.75}
          maxZoom={10}
          cooldownTicks={0}
          warmupTicks={0}
          enableNodeDrag={true}
          onEngineStop={() => {
            if (needsFit.current) {
              needsFit.current = false;
              fit(selected?.id);
            }
          }}
          onNodeHover={(node) => setFocus(node?.id ?? null)}
          onLinkHover={(link) => setHovered(link)}
          linkCanvasObjectMode={() => "after"}
          graphData={graphData}
          onNodeClick={(node) => {
            const person = contactsById.get(Number(node.id));
            if (person) onView(person);
          }}
          width={width}
          height={height}
          nodeLabel={(node) => tooltip(node.detail ?? node.label)}
          linkLabel={(edge) => tooltip(edge.label)}
          linkCurvature="curve"
          linkLineDash={(l) => (l.category ? [3, 2] : [])}
        />
      </Box>

      <div
        className="graph-resize"
        role="separator"
        tabIndex={0}
        aria-label="Высота графа"
        aria-valuemin={minHeight}
        aria-valuemax={maxHeight}
        aria-valuenow={height}
        aria-valuetext={`${height} пикселей`}
        title={`Высота графа · ${height} px`}
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          dragStart.current = { y: event.pageY, height };
        }}
        onPointerMove={(event) => {
          const start = dragStart.current;
          if (start && event.currentTarget.hasPointerCapture(event.pointerId)) {
            setHeight(clampHeight(start.height + event.pageY - start.y));
          }
        }}
        onLostPointerCapture={() => {
          dragStart.current = null;
        }}
        onKeyDown={(event) => {
          if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
          event.preventDefault();
          setHeight(clampHeight(height + (event.key === "ArrowUp" ? -20 : 20)));
        }}
      />
    </Paper>
  );
}