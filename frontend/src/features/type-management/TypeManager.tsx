import { playActionEffect } from "@/shared/ui/arcade-effects";
import { useState } from "react";
import { Alert, Button, Group, Modal, Stack, Text, TextInput } from "@mantine/core";
import { methodLabel } from "@/entities/contact";
import { api } from "@/shared/api";

import { type NamedType, type Path, type useTypes } from "./useTypes";
export function TypeManager({
  title,
  path,
  types,
  onRemove,
  onCreate,
}: {
  title: string;
  path: Path;
  types: ReturnType<typeof useTypes>;
  onCreate?: (id: number) => void;
  onRemove?: (id: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  function label(item: NamedType) {
    return path === "/contact-method-types" ? methodLabel(item.name) : item.name;
  }

  async function change(item?: NamedType) {
    if (busy || (item && !window.confirm(`Удалить тип «${label(item)}»?`))) return;
    setBusy(true);
    setError("");
    try {
      if (item) {
        await api.delete(`${path}/${item.id}`);
        types.setItems((current) => current.filter((t) => t.id !== item.id));
        playActionEffect("delete");
        onRemove?.(item.id);
      } else {
        if (types.items.some((item) => item.name.toLowerCase() === name.trim().toLowerCase())) {
          setError("Тип с таким названием уже существует");
          return;
        }
        const { data } = await api.post<NamedType>(path, { name: name.trim() });
        types.setItems((current) => [...current, data]);
        setName("");
        playActionEffect("success");
        onCreate?.(data.id);
        setOpen(false);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось изменить тип");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Button
        type="button"
        variant="default"
        onClick={() => {
          setError("");
          setName("");
          setOpen(true);
        }}
      >
        {title}
      </Button>
      <Modal
        title={title}
        opened={open}
        onClose={() => {
          if (!busy) setOpen(false);
        }}
        centered
      >
        <Stack>
          {(error || types.error) && (
            <Alert role="alert" color="red">
              {error || types.error}
            </Alert>
          )}
          {types.items.map((item) => (
            <Group key={item.id} justify="space-between">
              <span>{label(item)}</span>
              {item.isDefault ? (
                <Text size="xs" c="dimmed">
                  Стандартный тип
                </Text>
              ) : (
                <Button
                  size="compact-xs"
                  color="red"
                  variant="subtle"
                  disabled={busy}
                  onClick={() => void change(item)}
                >
                  Удалить
                </Button>
              )}
            </Group>
          ))}
          <TextInput
            label="Название нового типа"
            value={name}
            onChange={(e) => setName(e.currentTarget.value)}
          />
          <Button disabled={busy || !name.trim()} onClick={() => void change()}>
            Создать тип
          </Button>
        </Stack>
      </Modal>
    </>
  );
}
