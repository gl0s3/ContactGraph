import { TelegramLogoIcon, PencilSimpleIcon, UserCircleIcon } from "@phosphor-icons/react";
import { DeleteButton } from "@/shared/ui/DeleteButton";
import {
  ActionIcon,
  Tooltip,
  Divider,
  Avatar,
  Badge,
  Button,
  Card,
  Group,
  Stack,
  Text,
} from "@mantine/core";
import { telegramUsername, methodLabel, type Contact } from "@/entities/contact";

interface Props {
  contact: Contact;
  onView?: (contact: Contact) => void;
  onEdit: (contact: Contact) => void;
  onDelete: (id: number) => void;
}

export function ContactCard({ contact, onView, onEdit, onDelete }: Props) {
  const name = [contact.name, contact.secondName, contact.lastName].filter(Boolean).join(" ");
  return (
    <Card withBorder={!!onView} radius="md" style={{ minWidth: 0, overflowWrap: "anywhere" }}>
      <Stack gap="xs" h="100%">
        <Group wrap="nowrap">
          <Avatar name={name} color="initials" radius="xl" />
          <Text fw={600}>{name}</Text>
        </Group>
        {!!contact.categories.length && (
          <Group gap={4}>
            {contact.categories.map((cat) => (
              <Badge key={cat.id} color={cat.color} variant="light">
                {cat.name}
              </Badge>
            ))}
          </Group>
        )}
        {contact.contactMethods.map((m, i) => {
          const username = m.type.name.toLowerCase() === "telegram" && telegramUsername(m.value);
          return (
            <Group key={i} wrap="nowrap" gap="xs">
              {username && (
                <Tooltip label={`Открыть @${username} в Telegram`}>
                  <ActionIcon
                    component="a"
                    href={`https://t.me/${username}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Открыть @${username} в Telegram`}
                    color="blue"
                    variant="light"
                    radius="xl"
                    size="lg"
                  >
                    <TelegramLogoIcon weight="fill" size={22} />
                  </ActionIcon>
                </Tooltip>
              )}
              <Text size="sm">
                <Text span c="dimmed">
                  {methodLabel(m.type.name)} ·{" "}
                </Text>
                {m.value}
              </Text>
            </Group>
          );
        })}
        {!onView && (
          <>
            {contact.address && <Text size="sm">Адрес · {contact.address}</Text>}
            {contact.importantDate.map((d, i) => (
              <Text size="sm" key={i}>
                {d.type.name} · {d.value.slice(0, 10)} {d.notes}
              </Text>
            ))}
            {contact.notes && (
              <Text size="sm" style={{ whiteSpace: "pre-wrap" }}>
                {contact.notes}
              </Text>
            )}
          </>
        )}
        <Divider mt="auto" />
        <Group gap="xs">
          {onView && (
            <Button
              size="compact-sm"
              variant="light"
              leftSection={<UserCircleIcon />}
              onClick={() => onView(contact)}
            >
              Подробнее
            </Button>
          )}
          <Button
            size="compact-sm"
            variant="default"
            leftSection={<PencilSimpleIcon />}
            onClick={() => onEdit(contact)}
          >
            Изменить
          </Button>
          <DeleteButton
            size="compact-sm"
            question={`Удалить контакт «${name}» и его связи?`}
            onConfirm={() => onDelete(contact.id)}
          />
        </Group>
      </Stack>
    </Card>
  );
}
