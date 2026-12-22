import { DeleteButton } from "@/shared/ui/DeleteButton";
import { playActionEffect } from "@/shared/ui/arcade-effects";
import { useEffect, useState, type SubmitEvent } from "react";
import { Button, Group, Modal, Select, SimpleGrid, Text } from "@mantine/core";
import { contactName, type Contact } from "@/entities/contact";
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
  onClose: () => void;
  onChanged: () => void;
}

export function RelationForm({ contacts, selfId, onChanged, onClose }: RelationFormProps) {
  const [editing, setEditing] = useState<Relation | null>(null);
  const [id1, setId1] = useState<string | null>(null);
  const [id2, setId2] = useState<string | null>(null);
  const [typeId, setTypeId] = useState<string | null>(null);
  const types = useTypes("/relation-types");
  const [touched, setTouched] = useState({ first: false, second: false, type: false });
  function touch(field: keyof typeof touched) {
    setTouched((current) => ({ ...current, [field]: true }));
    setError("");
  }
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [opened, setOpened] = useState(false);
  const [relations, setRelations] = useState<Relation[]>([]);
  const [listError, setListError] = useState("");
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const contactOptions = [
    { value: String(selfId), label: "Я" },
    ...contacts.map((contact) => ({
      value: String(contact.id),
      label: contactName(contact),
    })),
  ];

  const people = new Map(contactOptions.map((option) => [Number(option.value), option.label]));
  const visible = relations.filter((r) => people.has(r.id1) && people.has(r.id2));
  useEffect(() => {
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
  }, [revision]);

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

  const duplicate = relations.some(
    (r) =>
      r !== editing &&
      r.typeId === Number(typeId) &&
      r.id1 === Math.min(Number(id1), Number(id2)) &&
      r.id2 === Math.max(Number(id1), Number(id2)),
  );
  const canSave = !loading && id1 && id2 && typeId && id1 !== id2 && !duplicate;

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave || saving) return;

    setSaving(true);
    setError("");
    try {
      const data = {
        id1: Number(id1),
        id2: Number(id2),
        typeId: Number(typeId),
      };
      if (editing) await updateRelation(editing, data);
      else await createRelation(data);
      playActionEffect("success");
      onChanged();
      onClose();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Не удалось сохранить связь");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      opened
      size="xl"
      classNames={{ content: "winter-panel" }}
      title={editing ? "Изменить связь" : "Добавить связь"}
      onClose={() => {
        if (!saving && !busy) onClose();
      }}
    >
      <form className="live-validation" noValidate onSubmit={handleSubmit}>
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
          <Select
            label="Первый контакт"
            placeholder="Выберите контакт"
            data={contactOptions}
            value={id1}
            error={touched.first && !id1 && "Выберите контакт"}
            onBlur={() => touch("first")}
            onChange={(value) => {
              touch("first");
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
            error={touched.second && !id2 && "Выберите контакт"}
            onBlur={() => touch("second")}
            onChange={(value) => {
              touch("second");
              setId2(value);
            }}
            searchable
            required
            disabled={saving}
          />

          <Select
            label="Тип связи"
            placeholder="Выберите тип"
            nothingFoundMessage="Типы связей не найдены"
            error={types.error || (touched.type && !typeId && "Выберите тип связи")}
            onBlur={() => touch("type")}
            data={types.items.map((type) => ({
              value: String(type.id),
              label: type.name,
            }))}
            value={typeId}
            onChange={(value) => {
              touch("type");
              setTypeId(value);
            }}
            searchable
            required
            disabled={saving}
          />

          <Text size="sm" c="dimmed" style={{ alignSelf: "end" }}>
            Порядок контактов не важен.
          </Text>
        </SimpleGrid>

        {duplicate && (
          <Text c="red" role="alert" size="sm" mt="sm">
            У этих контактов уже есть связь выбранного типа.
          </Text>
        )}
        {error && (
          <Text c="red" role="alert" size="sm" mt="sm">
            {error}
          </Text>
        )}

        <Group mt="md">
          <Button type="submit" loading={saving} disabled={!canSave}>
            {editing ? "Сохранить связь" : "Добавить связь"}
          </Button>
          {editing ? (
            <Button
              disabled={saving}
              variant="default"
              onClick={() => {
                setTouched({ first: false, second: false, type: false });
                setEditing(null);
                setId1(null);
                setId2(null);
                setTypeId(null);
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
                setRevision((value) => value + 1);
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
              {people.get(r.id1)} — {people.get(r.id2)} · {r.type.name}
            </Text>
            <Button
              variant="light"
              disabled={busy}
              onClick={() => {
                setEditing(r);
                setId1(String(r.id1));
                setId2(String(r.id2));
                setTypeId(String(r.typeId));
                setError("");
                setOpened(false);
              }}
            >
              Изменить
            </Button>
            <DeleteButton
              disabled={busy}
              question={`Удалить связь «${people.get(r.id1)} — ${people.get(r.id2)} · ${r.type.name}»?`}
              onConfirm={() => void remove(r)}
            >
              Удалить связь
            </DeleteButton>
          </Group>
        ))}
      </Modal>
    </Modal>
  );
}
