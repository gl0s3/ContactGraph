import {
  Button,
  Checkbox,
  ColorSwatch,
  Group,
  Modal,
  Radio,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import { useState } from "react";
import { SHORT_TEXT_LIMIT } from "@/shared/model/limits";
import { suggestedName, type Choice, type Conflict } from "./importConflicts";

const titles = { category: "Категория", method: "Способ связи", date: "Тип важной даты" };

function Entry({ label, item }: { label: string; item: Conflict["incoming"] }) {
  return (
    <Group gap="xs">
      <Text size="sm">
        {label} «{item.name}»
      </Text>
      {typeof item.value === "string" && (
        <>
          <ColorSwatch color={item.value} size={18} />
          <Text size="sm">{item.value}</Text>
        </>
      )}
      {typeof item.value === "boolean" && (
        <Text size="sm">{item.value ? "Только уникальные значения" : "Повторы разрешены"}</Text>
      )}
    </Group>
  );
}

export function ConflictDialog({
  conflict,
  finish,
}: {
  conflict: Conflict;
  finish: (choice: Choice) => void;
}) {
  const [action, setAction] = useState<Choice["action"]>();
  const [repeat, setRepeat] = useState(false);
  const [name, setName] = useState(() => suggestedName(conflict));
  const error = !name.trim()
    ? "Введите название"
    : conflict.taken.has(name.trim().toLowerCase())
      ? "Название уже занято"
      : undefined;

  return (
    <Modal
      opened
      title="Конфликт при импорте"
      withCloseButton={false}
      closeOnEscape={false}
      closeOnClickOutside={false}
      onClose={() => {}}
    >
      <Stack style={{ overflowWrap: "anywhere" }}>
        <Text fw={600}>{conflict.contact}</Text>
        <Text size="sm">{titles[conflict.kind]}</Text>
        <Entry label="В справочнике" item={conflict.existing} />
        <Entry label="В файле" item={conflict.incoming} />
        <Radio.Group
          label="Как поступить?"
          value={action ?? ""}
          onChange={(value) => setAction(value as Choice["action"])}
        >
          <Stack gap="xs" mt="xs">
            <Radio value="keep" label="Использовать запись из справочника" />
            <Radio value="rename" label="Создать под другим названием" />
            {action === "rename" && (
              <TextInput
                label="Новое название"
                maxLength={SHORT_TEXT_LIMIT}
                value={name}
                error={error}
                onChange={(event) => setName(event.currentTarget.value)}
              />
            )}
            <Radio value="skip" label="Пропустить контакт" />
          </Stack>
        </Radio.Group>
        <Checkbox
          checked={repeat}
          onChange={(event) => setRepeat(event.currentTarget.checked)}
          label="Применить ко всем таким же конфликтам в этом файле"
        />
        <Button
          disabled={!action || (action === "rename" && !!error)}
          onClick={() =>
            action &&
            finish({ action, repeat, name: action === "rename" ? name.trim() : undefined })
          }
        >
          Продолжить
        </Button>
      </Stack>
    </Modal>
  );
}
