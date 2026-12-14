import { UserPlusIcon, MagnifyingGlassIcon, ArrowsClockwiseIcon } from "@phosphor-icons/react";
import { useState } from "react";
import {
  Group,
  Badge,
  Button,
  Paper,
  Select,
  SimpleGrid,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import type { Contact } from "@/entities/contact";
import { ContactCard } from "./ContactCard";

interface ContactListProps {
  contacts: Contact[];
  loading: boolean;
  error: string;
  onAdd: () => void;
  onRefresh: () => void;
  onView: (contact: Contact) => void;
  onEdit: (contact: Contact) => void;
  onDelete: (id: number) => void;
}

export function ContactList({
  contacts,
  loading,
  error,
  onAdd,
  onRefresh,
  onView,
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
      <Group mb="md" justify="space-between">
        <Group gap="xs">
          <Title order={2} size="h4">
            Контакты
          </Title>
          <Badge variant="light">
            {visibleContacts.length} / {contacts.length}
          </Badge>
        </Group>
        <Button leftSection={<UserPlusIcon size={18} />} onClick={onAdd}>
          Добавить контакт
        </Button>
      </Group>

      {error && (
        <Text c="red" role="alert" mb="md">
          {error}
        </Text>
      )}

      <Group align="end" mb="md">
        <TextInput
          flex="2 1 16rem"
          miw={0}
          leftSection={<MagnifyingGlassIcon />}
          label="Поиск контактов"
          placeholder="Имя, адрес или способ связи"
          value={search}
          onChange={(event) => setSearch(event.currentTarget.value)}
        />
        <Select
          flex="1 1 12rem"
          miw={0}
          label="Категория"
          placeholder="Все категории"
          clearable
          data={[...options].map(([value, label]) => ({ value, label }))}
          value={options.has(category ?? "") ? category : null}
          onChange={setCategory}
        />
        <Button
          variant="default"
          leftSection={<ArrowsClockwiseIcon />}
          onClick={onRefresh}
          loading={loading}
        >
          Обновить список
        </Button>
      </Group>

      {loading && !contacts.length ? (
        <Text c="dimmed">Загрузка контактов...</Text>
      ) : visibleContacts.length === 0 ? (
        <Text c="dimmed">{query || category ? "Контакты не найдены." : "Контактов пока нет."}</Text>
      ) : (
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 3, xl: 4 }}>
          {visibleContacts.map((contact) => (
            <ContactCard
              key={contact.id}
              contact={contact}
              onView={onView}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </SimpleGrid>
      )}
    </Paper>
  );
}
