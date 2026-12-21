import { useEffect, useState, type SubmitEvent } from "react";
import {
  Button,
  Group,
  Modal,
  Radio,
  Select,
  SimpleGrid,
  Text,
  TextInput,
} from "@mantine/core";
import type { Contact } from "@/entities/contact";
import {
  createRelation,
  createRelationType,
  fetchRelationTypes,
  type RelationType,
} from "@/entities/relation";

interface RelationFormProps {
  contacts: Contact[];
  opened: boolean;
  onClose: () => void;
  onCreated: () => void;
}

export function RelationForm({ contacts, opened, onClose, onCreated }: RelationFormProps) {
  const [id1, setId1] = useState<string | null>(null);
  const [id2, setId2] = useState<string | null>(null);
  const [typeId, setTypeId] = useState<string | null>(null);
  const [direction, setDirection] = useState<"one-way" | "two-way">("one-way");
  const [relationTypes, setRelationTypes] = useState<RelationType[]>([]);
  const [loadingTypes, setLoadingTypes] = useState(true);
  const [loadTypesError, setLoadTypesError] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [typeFormOpen, setTypeFormOpen] = useState(false);
  const [typeName, setTypeName] = useState("");
  const [savingType, setSavingType] = useState(false);
  const [typeError, setTypeError] = useState("");

  const contactOptions = contacts.map((contact) => ({
    value: String(contact.id),
    label: `${contact.name} ${contact.lastName ?? ""}`.trim(),
  }));

  useEffect(() => {
    if (!opened) return;
    let cancelled = false;
    setLoadingTypes(true);
    setLoadTypesError("");
    fetchRelationTypes()
      .then((types) => {
        if (!cancelled) setRelationTypes(types);
      })
      .catch(() => {
        if (!cancelled) setLoadTypesError("Не удалось загрузить типы связей");
      })
      .finally(() => {
        if (!cancelled) setLoadingTypes(false);
      });

    return () => {
      cancelled = true;
    };
  }, [opened]);

  function resetForm() {
    setId1(null);
    setId2(null);
    setTypeId(null);
    setDirection("one-way");
    setError("");
  }

  function openTypeForm() {
    setTypeName("");
    setTypeError("");
    setTypeFormOpen(true);
  }

  async function handleTypeSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = typeName.trim();
    if (!name || savingType) return;

    if (relationTypes.some((type) => type.name === name)) {
      setTypeError("Тип связи с таким названием уже существует");
      return;
    }

    setSavingType(true);
    setTypeError("");
    try {
      const type = await createRelationType(name);
      setRelationTypes((types) =>
        [...types, type].sort((first, second) => first.name.localeCompare(second.name)),
      );
      setTypeId(String(type.id));
      setTypeFormOpen(false);
    } catch {
      setTypeError("Не удалось создать тип связи");
    } finally {
      setSavingType(false);
    }
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!id1 || !id2 || !typeId || id1 === id2 || saving) return;

    setSaving(true);
    setError("");
    try {
      await createRelation({
        id1: Number(id1),
        id2: Number(id2),
        typeId: Number(typeId),
        bidirectional: direction === "two-way",
      });

      onCreated();
      resetForm();
      onClose();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Не удалось сохранить связь");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Modal
        opened={opened}
        onClose={() => !saving && !savingType && onClose()}
        title="Добавить связь"
        size="lg"
        centered
      >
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
              placeholder={loadingTypes ? "Загрузка типов…" : "Выберите тип"}
              nothingFoundMessage="Типы связей не найдены"
              error={loadTypesError}
              data={relationTypes.map((type) => ({
                value: String(type.id),
                label: type.name,
              }))}
              value={typeId}
              onChange={setTypeId}
              searchable
              required
              disabled={loadingTypes || saving}
            />

            <Radio.Group
              label="Направление связи"
              value={direction}
              onChange={setDirection}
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

          <Group mt="md" justify="space-between">
            <Button
              type="button"
              variant="default"
              onClick={openTypeForm}
              disabled={loadingTypes || saving}
            >
              Новый тип связи
            </Button>
            <Group>
              <Button type="button" variant="default" onClick={onClose} disabled={saving}>
                Отмена
              </Button>
              <Button
                type="submit"
                loading={saving}
                disabled={!id1 || !id2 || !typeId || id1 === id2}
              >
                Добавить связь
              </Button>
            </Group>
          </Group>
        </form>
      </Modal>

      <Modal
        opened={typeFormOpen}
        onClose={() => setTypeFormOpen(false)}
        closeOnEscape={!savingType}
        closeOnClickOutside={!savingType}
        withCloseButton={!savingType}
        title="Новый тип связи"
        centered
      >
        <form onSubmit={handleTypeSubmit}>
          <TextInput
            label="Название типа связи"
            placeholder="Например, одноклассник"
            value={typeName}
            onChange={(event) => {
              setTypeName(event.currentTarget.value);
              setTypeError("");
            }}
            error={typeError}
            disabled={savingType}
            required
            data-autofocus
          />
          <Group mt="md">
            <Button type="submit" loading={savingType} disabled={!typeName.trim()}>
              Создать тип
            </Button>
            <Button
              type="button"
              variant="default"
              onClick={() => setTypeFormOpen(false)}
              disabled={savingType}
            >
              Отмена
            </Button>
          </Group>
        </form>
      </Modal>
    </>
  );
}