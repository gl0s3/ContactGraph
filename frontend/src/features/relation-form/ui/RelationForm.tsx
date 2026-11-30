import { useState, useEffect, type FormEvent } from "react";
import { Button, Paper, SimpleGrid, Select, Title } from "@mantine/core";
import type { Contact } from "@/entities/contact";
import { createRelation, fetchRelationTypes, type RelationType, } from "@/entities/relation";

interface RelationFormProps {
  contacts: Contact[];
  onCreated: () => void;
}


export function RelationForm({ contacts, onCreated, }: RelationFormProps) {
  const [id1, setId1] = useState<string | null>(null);
  const [id2, setId2] = useState<string | null>(null);
  const [typeId, setTypeId] = useState<string | null>(null);

  const contactOptions = contacts.map((contact) => ({
    value: String(contact.id),
    label: `${contact.name} ${contact.lastName ?? ""}`.trim(),
  }));

  const [relationTypes, setRelationTypes] =
    useState<RelationType[]>([]);

  useEffect(() => {
    fetchRelationTypes()
      .then(setRelationTypes)
      .catch(console.error);
  }, []);

  async function handleSubmit() {
    if (!id1 || !id2 || !typeId || id1 === id2) return;

    try {
      await createRelation({
        id1: Number(id1),
        id2: Number(id2),
        typeId: Number(typeId),
      });

      onCreated();

      setId1(null);
      setId2(null);
      setTypeId(null);
    } catch (error) {
      console.error(error);
    }
  }

  return (
    <Paper withBorder shadow="xs" radius="md" p="lg" mb="lg">
      <Title order={2} size="h4" mb="md">
        Добавить связь
      </Title>

      <form onSubmit={handleSubmit}>
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
          <Select
            label="Первый контакт"
            placeholder="Выберите контакт"
            data={contactOptions}
            value={id1}
            onChange={setId1}
            searchable
            required
          />

          <Select
            label="Второй контакт"
            placeholder="Выберите контакт"
            data={contactOptions.filter((c) => c.value !== id1)}
            value={id2}
            onChange={setId2}
            searchable
            required
          />

          <Select
            label="Тип связи"
            placeholder="Выберите тип"
            data={relationTypes.map((type) => ({
              value: String(type.id),
              label: type.name,
            }))}
            value={typeId}
            onChange={setTypeId}
            searchable
            required
          />
        </SimpleGrid>

        <Button
          mt="md"
          onClick={handleSubmit}
          disabled={!id1 || !id2 || !typeId || id1 === id2}
        >
          Добавить связь
        </Button>
      </form>
    </Paper>
  );
}