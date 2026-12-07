import { useState } from "react";
import { Button, Paper, Table, Text, TextInput, Title } from "@mantine/core";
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
  const query = search.trim().toLocaleLowerCase();
  const phoneQuery = /^[+\d\s()-]+$/.test(query) ? query.replace(/\D/g, "") : "";
  const visibleContacts = contacts.filter(
    (contact) =>
      [`${contact.name} ${contact.lastName ?? ""}`, contact.email, contact.phone].some((value) =>
        value?.toLocaleLowerCase().includes(query),
      ) || Boolean(phoneQuery && contact.phone?.replace(/\D/g, "").includes(phoneQuery)),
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
        placeholder="Имя, фамилия, телефон или почта"
        value={search}
        onChange={(event) => setSearch(event.currentTarget.value)}
        mb="sm"
      />
      <Button variant="default" onClick={onRefresh} disabled={loading} mb="md">
        Обновить список
      </Button>

      {loading ? (
        <Text c="dimmed">Загрузка контактов...</Text>
      ) : visibleContacts.length === 0 ? (
        <Text c="dimmed">{query ? "Контакты не найдены." : "Контактов пока нет."}</Text>
      ) : (
        <Table.ScrollContainer minWidth={500}>
          <Table striped highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>ID</Table.Th>
                <Table.Th>Имя</Table.Th>
                <Table.Th>Телефон и почта</Table.Th>
                <Table.Th>Категории</Table.Th>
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
