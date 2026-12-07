import { ActionIcon, Badge, Group, Stack, Table, Text } from "@mantine/core";
import type { Contact } from "@/entities/contact";

interface ContactRowProps {
  contact: Contact;
  onEdit: (contact: Contact) => void;
  onDelete: (id: number) => void;
}

export function ContactRow({ contact, onEdit, onDelete }: ContactRowProps) {
  return (
    <Table.Tr>
      <Table.Td>{contact.id}</Table.Td>
      <Table.Td>
        {contact.name} {contact.lastName ?? ""}
      </Table.Td>
      <Table.Td>
        <Stack gap={2}>
          <Text size="sm">{contact.phone || "—"}</Text>
          {contact.email && (
            <Text size="sm" c="dimmed">
              {contact.email}
            </Text>
          )}
        </Stack>
      </Table.Td>
      <Table.Td>
        <Group gap={4}>
          {contact.categories.map(({ id, color, name }) => (
            <Badge key={id} color={color} variant="light">
              {name}
            </Badge>
          ))}
        </Group>
      </Table.Td>
      <Table.Td>{contact.notes || "—"}</Table.Td>
      <Table.Td>
        <Group gap="xs" wrap="nowrap">
          <ActionIcon variant="default" title="Редактировать" onClick={() => onEdit(contact)}>
            ✎
          </ActionIcon>
          <ActionIcon variant="default" title="Удалить" onClick={() => onDelete(contact.id)}>
            ×
          </ActionIcon>
        </Group>
      </Table.Td>
    </Table.Tr>
  );
}
