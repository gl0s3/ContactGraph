import { ActionIcon, Badge, Group, Stack, Table, Text } from "@mantine/core";
import { methodLabel, type Contact } from "@/entities/contact";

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
        {contact.name} {contact.secondName} {contact.lastName ?? ""}
        <Text size="sm" c="dimmed">
          {contact.address}
        </Text>
      </Table.Td>
      <Table.Td>
        <Stack gap={2}>
          {contact.contactMethods.map((m, i) => (
            <Text size="sm" key={i}>
              {methodLabel(m.type.name)} · {m.value}
            </Text>
          ))}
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
      <Table.Td>
        {contact.importantDate.map((d, i) => (
          <Text size="sm" key={i}>
            {d.type.name} · {d.value.slice(0, 10)} {d.notes}
          </Text>
        ))}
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
