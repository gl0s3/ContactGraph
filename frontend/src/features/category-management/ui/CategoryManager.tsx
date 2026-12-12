import { playActionEffect } from "@/shared/ui/arcade-effects";
import { Alert, Badge, Button, ColorInput, Group, Modal, Stack, TextInput } from "@mantine/core";
import { useForm } from "@mantine/form";
import { useState } from "react";
import { deleteCategory, saveCategory, type CategoryType } from "@/entities/category";

interface CategoryManagerProps {
  categories: CategoryType[];
  onChanged: () => Promise<void>;
}

const emptyCategory = { name: "", color: "#228be6" };

export function CategoryManager({ categories, onChanged }: CategoryManagerProps) {
  const [opened, setOpened] = useState(false);
  const [editing, setEditing] = useState<CategoryType | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const form = useForm({
    initialValues: emptyCategory,
    validate: {
      name: (value) => (value.trim() ? null : "Введите название"),
      color: (value) => (/^#[0-9a-f]{6}$/i.test(value) ? null : "Введите цвет в формате #RRGGBB"),
    },
  });

  function select(category: CategoryType | null) {
    setEditing(category);
    setError("");
    form.setValues(category ? { name: category.name, color: category.color } : emptyCategory);
    form.clearErrors();
  }

  async function mutate(action: () => Promise<void>, effect: "success" | "delete" = "success") {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await action();
      playActionEffect(effect);
      await onChanged();
      select(null);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Не удалось изменить категории");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button variant="default" onClick={() => setOpened(true)}>
        Управление категориями
      </Button>
      <Modal
        opened={opened}
        onClose={() => {
          if (!busy) {
            setOpened(false);
            select(null);
          }
        }}
        title="Категории"
      >
        <Stack>
          {categories.map((category) => (
            <Group key={category.id} justify="space-between">
              <Badge color={category.color} variant="light">
                {category.name}
              </Badge>
              <Group gap="xs">
                <Button
                  size="compact-xs"
                  variant="subtle"
                  disabled={busy}
                  onClick={() => select(category)}
                >
                  Изменить
                </Button>
                {!category.isDefault && (
                  <Button
                    size="compact-xs"
                    variant="subtle"
                    color="red"
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm(`Удалить категорию «${category.name}»?`)) {
                        void mutate(() => deleteCategory(category.id), "delete");
                      }
                    }}
                  >
                    Удалить
                  </Button>
                )}
              </Group>
            </Group>
          ))}
          {error && (
            <Alert color="red" role="alert">
              {error}
            </Alert>
          )}
          <form
            onSubmit={form.onSubmit((values) => mutate(() => saveCategory(values, editing?.id)))}
          >
            <Stack gap="sm">
              <TextInput label="Название" required {...form.getInputProps("name")} />
              <ColorInput label="Цвет" format="hex" required {...form.getInputProps("color")} />
              <Group>
                <Button type="submit" loading={busy}>
                  {editing ? "Сохранить" : "Добавить"}
                </Button>
                {editing && (
                  <Button variant="default" disabled={busy} onClick={() => select(null)}>
                    Отмена
                  </Button>
                )}
              </Group>
            </Stack>
          </form>
        </Stack>
      </Modal>
    </>
  );
}
