import { DeleteButton } from "@/shared/ui/DeleteButton";
import { playActionEffect } from "@/shared/ui/arcade-effects";
import { useEffect, useState, type SubmitEvent } from "react";
import { Button, Group, Modal, Paper, Radio, Select, SimpleGrid, Text, Title } from "@mantine/core";
import type { Contact } from "@/entities/contact";
import {
  updateRelation,
  createRelation,
  deleteRelation,
  fetchRelations,
  type Relation,
} from "@/entities/relation";

import { TypeManager } from "@/features/type-management/TypeManager";
import { useTypes } from "@/features/type-management/useTypes";

interface RelationFormProps {
  contacts: Contact[];
  selfId: number;
  onChanged: () => void;
}

export function RelationForm({ contacts, selfId, onChanged }: RelationFormProps) {
  const [editing, setEditing] = useState<Relation | null>(null);
  const [id1, setId1] = useState<string | null>(null);
  const [id2, setId2] = useState<string | null>(null);
  const [typeId, setTypeId] = useState<string | null>(null);
  const [direction, setDirection] = useState<"one-way" | "two-way">("one-way");
  const types = useTypes("/relation-types");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [opened, setOpened] = useState(false);
  const [relations, setRelations] = useState<Relation[]>([]);
  const [listError, setListError] = useState("");
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const contactOptions = [
    { value: String(selfId), label: "Я" },
    ...contacts.map((contact) => ({
      value: String(contact.id),
      label: [contact.name, contact.secondName, contact.lastName].filter(Boolean).join(" "),
    })),
  ];

  const people = new Map(contactOptions.map((option) => [Number(option.value), option.label]));
  const visible = relations.filter((r) => people.has(r.id1) && people.has(r.id2));
  useEffect(() => {
    if (!opened) return;
    let active = true;
    fetchRelations()
      .then((items) => {
        if (active) setRelations(items);
      })
      .catch((error) => {
        if (active) setListError(error.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [opened]);

  async function remove(r: Relation) {
    setListError("");
    setBusy(true);
    try {
      await deleteRelation(r);
      playActionEffect("delete");
      setRelations((current) => current.filter((item) => item !== r));
      onChanged();
    } catch (failure) {
      setListError(failure instanceof Error ? failure.message : "Не удалось удалить связь");
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!id1 || !id2 || !typeId || id1 === id2 || saving) return;

    setSaving(true);
    setError("");
    try {
      const data = {
        id1: Number(id1),
        id2: Number(id2),
        typeId: Number(typeId),
        bidirectional: direction === "two-way",
      };
      if (editing) await updateRelation(editing, data);
      else await createRelation(data);
      setEditing(null);
      playActionEffect("success");
      onChanged();

      setId1(null);
      setId2(null);
      setTypeId(null);
      setDirection("one-way");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Не удалось сохранить связь");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Paper withBorder shadow="xs" radius="md" p="lg" mb="lg">
      <Title order={2} size="h4" mb="md">
        {editing ? "Изменить связь" : "Добавить связь"}
      </Title>

      {editing && (
        <Text size="sm" mb="sm">
          Изменяется одно направление. Существующая обратная связь сохранится.
        </Text>
      )}
      <form onSubmit={handleSubmit}>
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
          <Select
            label="Первый контакт"
            placeholder="Выберите контакт"
            data={contactOptions}
            value={id1}
            onChange={(value) => {
              setId1(value);
              if (value === id2) setId2(null);
            }}
            searchable
            required
            disabled={saving}
          />

          <Select
            label="Второй контакт"
            placeholder="Выберите контакт"
            data={contactOptions.filter((c) => c.value !== id1)}
            value={id2}
            onChange={setId2}
            searchable
            required
            disabled={saving}
          />

          <Select
            label="Тип связи"
            placeholder="Выберите тип"
            nothingFoundMessage="Типы связей не найдены"
            error={types.error}
            data={types.items.map((type) => ({
              value: String(type.id),
              label: type.name,
            }))}
            value={typeId}
            onChange={setTypeId}
            searchable
            required
            disabled={saving}
          />

          <Radio.Group
            label="Направление связи"
            value={direction}
            onChange={(value) => setDirection(value === "two-way" ? value : "one-way")}
            disabled={saving}
          >
            <Group gap="sm" mt="xs">
              <Radio value="one-way" label="От первого ко второму" />
              <Radio value="two-way" label="В обе стороны" />
            </Group>
          </Radio.Group>
        </SimpleGrid>

        {error && (
          <Text c="red" role="alert" size="sm" mt="sm">
            {error}
          </Text>
        )}

        <Group mt="md">
          <Button type="submit" loading={saving} disabled={!id1 || !id2 || !typeId || id1 === id2}>
            {editing ? "Сохранить связь" : "Добавить связь"}
          </Button>
          {editing ? (
            <Button
              disabled={saving}
              variant="default"
              onClick={() => {
                setEditing(null);
                setId1(null);
                setId2(null);
                setTypeId(null);
                setDirection("one-way");
                setError("");
              }}
            >
              Отмена
            </Button>
          ) : (
            <Button
              type="button"
              variant="default"
              disabled={saving}
              onClick={() => {
                setListError("");
                setLoading(true);
                setRelations([]);
                setOpened(true);
              }}
            >
              Управление связями
            </Button>
          )}
          <TypeManager
            title="Типы связей"
            path="/relation-types"
            types={types}
            onCreate={(id) => setTypeId(String(id))}
            onRemove={(id) => {
              if (typeId === String(id)) setTypeId(null);
            }}
          />
          {types.error && (
            <Button variant="subtle" onClick={types.reload}>
              Повторить
            </Button>
          )}
        </Group>
      </form>
      <Modal
        title="Ручные связи"
        opened={opened}
        onClose={() => {
          if (!busy) setOpened(false);
        }}
        centered
      >
        {listError && (
          <Text role="alert" c="red">
            {listError}
          </Text>
        )}
        {loading && <Text>Загрузка связей…</Text>}
        {!loading && !listError && !visible.length && <Text c="dimmed">Связей пока нет.</Text>}
        {visible.map((r) => (
          <Group key={[r.id1, r.id2, r.typeId].join("/")} justify="space-between">
            <Text>
              {people.get(r.id1)} → {people.get(r.id2)} · {r.type.name}
            </Text>
            <Button
              variant="light"
              disabled={busy}
              onClick={() => {
                setEditing(r);
                setId1(String(r.id1));
                setId2(String(r.id2));
                setTypeId(String(r.typeId));
                setDirection("one-way");
                setError("");
                setOpened(false);
              }}
            >
              Изменить
            </Button>
            <DeleteButton
              disabled={busy}
              question={`Удалить связь «${people.get(r.id1)} → ${people.get(r.id2)} · ${r.type.name}»?`}
              onConfirm={() => void remove(r)}
            >
              Удалить связь
            </DeleteButton>
          </Group>
        ))}
      </Modal>
    </Paper>
  );
}
