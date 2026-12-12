import { useState } from "react";
import { Button, Paper, Select, Table, Text, TextInput, Title } from "@mantine/core";
import type { Contact } from "@/entities/contact";
import { ContactRow } from "./ContactRow";

interface ContactListProps {
  contacts: Contact[];
  loading: boolean;
  error: string;
  onRefresh: () => void;
  onEdit: (contact: Contact) => void;
  onDelete: (id: number) => void;
}

export function ContactList({
  contacts,
  loading,
  error,
  onRefresh,
  onEdit,
  onDelete,
}: ContactListProps) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const options = new Map(
    contacts.flatMap((c) => c.categories.map((cat) => [String(cat.id), cat.name] as const)),
  );
  const query = search.trim().toLocaleLowerCase();
  const phoneQuery = /^[+\d\s()-]+$/.test(query) ? query.replace(/\D/g, "") : "";
  const visibleContacts = contacts.filter(
    (contact) =>
      (!options.has(category ?? "") ||
        contact.categories.some((cat) => String(cat.id) === category)) &&
      ([
        [contact.name, contact.secondName, contact.lastName].filter(Boolean).join(" "),
        contact.address,
        ...contact.contactMethods.map((m) => m.value),
      ].some((value) => value?.toLocaleLowerCase().includes(query)) ||
        Boolean(
          phoneQuery &&
          contact.contactMethods.some(
            (m) =>
              m.type.name.toLowerCase() === "phone" &&
              m.value.replace(/\D/g, "").includes(phoneQuery),
          ),
        )),
  );

  return (
    <Paper withBorder shadow="xs" radius="md" p="lg">
      <Title order={2} size="h4" mb="md">
        Контакты ({contacts.length})
      </Title>

      {error && (
        <Text c="red" role="alert" mb="md">
          {error}
        </Text>
      )}

      <TextInput
        label="Поиск контактов"
        placeholder="Имя, адрес или способ связи"
        value={search}
        onChange={(event) => setSearch(event.currentTarget.value)}
        mb="sm"
      />
      <Select
        label="Категория"
        placeholder="Все категории"
        clearable
        data={[...options].map(([value, label]) => ({ value, label }))}
        value={options.has(category ?? "") ? category : null}
        onChange={setCategory}
        mb="sm"
      />
      <Button variant="default" onClick={onRefresh} disabled={loading} mb="md">
        Обновить список
      </Button>

      {loading ? (
        <Text c="dimmed">Загрузка контактов...</Text>
      ) : visibleContacts.length === 0 ? (
        <Text c="dimmed">{query || category ? "Контакты не найдены." : "Контактов пока нет."}</Text>
      ) : (
        <Table.ScrollContainer minWidth={500}>
          <Table striped highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>ID</Table.Th>
                <Table.Th>Имя</Table.Th>
                <Table.Th>Способы связи</Table.Th>
                <Table.Th>Категории</Table.Th>
                <Table.Th>Важные даты</Table.Th>
                <Table.Th>Заметки</Table.Th>
                <Table.Th>Действия</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {visibleContacts.map((contact) => (
                <ContactRow
                  key={contact.id}
                  contact={contact}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
    </Paper>
  );
}
