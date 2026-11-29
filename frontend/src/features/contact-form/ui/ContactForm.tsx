import { useState, type FormEvent } from "react";
import { Button, Group, Paper, SimpleGrid, TextInput, Title } from "@mantine/core";
import type { ContactFormValues } from "@/entities/contact";

interface ContactFormProps {
  initialValues: ContactFormValues;
  isEditing: boolean;
  saving: boolean;
  onSubmit: (values: ContactFormValues) => void;
  onCancel: () => void;
}

const fields: { key: keyof ContactFormValues; placeholder: string; required?: boolean }[] = [
  { key: "name", placeholder: "Имя *", required: true },
  { key: "lastName", placeholder: "Фамилия" },
  { key: "address", placeholder: "Адрес" },
  { key: "notes", placeholder: "Заметки" },
];

// Форма сбрасывается через key в родителе: при смене key компонент пересоздаётся
export function ContactForm({ initialValues, isEditing, saving, onSubmit, onCancel }: ContactFormProps) {
  const [values, setValues] = useState(initialValues);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!values.name.trim()) return;
    onSubmit(values);
  }

  return (
    <Paper withBorder shadow="xs" radius="md" p="lg" mb="lg">
      <Title order={2} size="h4" mb="md">
        {isEditing ? "Редактировать контакт" : "Добавить контакт"}
      </Title>

      <form onSubmit={handleSubmit}>
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
          {fields.map(({ key, placeholder, required }) => (
            <TextInput
              key={key}
              placeholder={placeholder}
              required={required}
              value={values[key]}
              onChange={(e) => {
                const newValue = e.currentTarget.value;
                setValues((prev) => ({ ...prev, [key]: newValue }));
              }}
            />
          ))}
        </SimpleGrid>

        <Group mt="md">
          <Button type="submit" disabled={saving}>
            {saving ? "Сохранение..." : isEditing ? "Сохранить" : "Добавить"}
          </Button>

          {isEditing && (
            <Button type="button" variant="default" onClick={onCancel}>
              Отмена
            </Button>
          )}
        </Group>
      </form>
    </Paper>
  );
}