import { Button, Paper, Table, Text, Title } from "@mantine/core";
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

export function ContactList({ contacts, loading, error, onRefresh, onEdit, onDelete }: ContactListProps) {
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

      <Button variant="default" onClick={onRefresh} disabled={loading} mb="md">
        Обновить список
      </Button>

      {loading ? (
        <Text c="dimmed">Загрузка контактов...</Text>
      ) : contacts.length === 0 ? (
        <Text c="dimmed">Контактов пока нет.</Text>
      ) : (
        <Table.ScrollContainer minWidth={500}>
          <Table striped highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>ID</Table.Th>
                <Table.Th>Имя</Table.Th>
                <Table.Th>Адрес</Table.Th>
                <Table.Th>Заметки</Table.Th>
                <Table.Th>Действия</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {contacts.map((contact) => (
                <ContactRow key={contact.id} contact={contact} onEdit={onEdit} onDelete={onDelete} />
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
    </Paper>
  );
}