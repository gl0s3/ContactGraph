import { SHORT_TEXT_LIMIT, SHORT_TEXT_ERROR } from "@/shared/model/limits";
import { DeleteButton } from "@/shared/ui/DeleteButton";
import { playActionEffect } from "@/shared/ui/arcade-effects";
import { useState } from "react";
import { Alert, Switch, Button, Group, Modal, Stack, Text, TextInput } from "@mantine/core";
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
  const isMethod = path === "/contact-method-types";
  const [unique, setUnique] = useState(false);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [touched, setTouched] = useState(false);
  const duplicate = types.items.some((item) => item.name.toLowerCase() === name.trim().toLowerCase());
  function validateName() {
    if (!name.trim()) return "Введите название";
    if (name.length > SHORT_TEXT_LIMIT) return SHORT_TEXT_ERROR;
    if (duplicate) return "Такой тип уже существует";
  }
  const nameError = validateName();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  function label(item: NamedType) {
    return path === "/contact-method-types" ? methodLabel(item.name) : item.name;
  }

  async function toggle(item: NamedType) {
    setBusy(true);
    setError("");
    try {
      const { data } = await api.put<NamedType>(path + "/" + item.id, {
        name: item.name,
        isUnique: !item.isUnique,
      });
      playActionEffect("success");
      types.setItems((current) => current.map((t) => (t.id === item.id ? data : t)));
    } catch (error) {
      setError(error instanceof Error ? error.message : "Не удалось изменить тип");
    } finally {
      setBusy(false);
    }
  }

  async function change(item?: NamedType) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (item) {
        await api.delete(`${path}/${item.id}`);
        types.setItems((current) => current.filter((t) => t.id !== item.id));
        playActionEffect("delete");
        onRemove?.(item.id);
      } else {
        if (nameError) return;
        const { data } = await api.post<NamedType>(path, {
          name: name.trim(),
          ...(isMethod ? { isUnique: unique } : {}),
        });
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
          setTouched(false);
          setUnique(false);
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
        <Stack className="live-validation">
          {(error || types.error) && (
            <Alert role="alert" color="red">
              {error || types.error}
            </Alert>
          )}
          {isMethod && (
            <Text size="sm" c="dimmed">
              У разных людей не может быть одинакового значения уникального типа.
            </Text>
          )}
          {types.items.map((item) => (
            <Group key={item.id} justify="space-between">
              <Text size="sm">{label(item)}</Text>
              {isMethod && (
                <Switch
                  label="Уникальный"
                  aria-label={`Уникальный тип ${label(item)}`}
                  checked={!!item.isUnique}
                  disabled={busy}
                  onChange={() => void toggle(item)}
                />
              )}
              {item.isDefault ? (
                <Text size="xs" c="dimmed">
                  Стандартный тип
                </Text>
              ) : (
                <DeleteButton
                  size="compact-xs"
                  disabled={busy}
                  question={`Удалить тип «${label(item)}»?`}
                  onConfirm={() => void change(item)}
                />
              )}
            </Group>
          ))}
          <TextInput
            label="Название нового типа"
            maxLength={SHORT_TEXT_LIMIT}
            value={name}
            error={touched && nameError}
            onBlur={() => setTouched(true)}
            onChange={(e) => {
              setTouched(true);
              setError("");
              setName(e.currentTarget.value);
            }}
          />
          {isMethod && (
            <Switch
              label="Уникальный новый тип"
              checked={unique}
              onChange={(e) => setUnique(e.currentTarget.checked)}
            />
          )}
          <Button disabled={busy || !!nameError} onClick={() => void change()}>
            Создать тип
          </Button>
        </Stack>
      </Modal>
    </>
  );
}
