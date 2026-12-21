import { ActionIcon, Menu, Modal, Text, Group, Button, Alert } from "@mantine/core";
import { GearIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { deleteAccount, type User } from "@/entities/session";
import { ThemeSwitcher } from "@/features/theme-switcher";
import { CategoryManager } from "@/features/category-management";
import type { CategoryType } from "@/entities/category";

interface SettingsMenuProps {
  user: User;
  categories: CategoryType[];
  onCategoriesChanged: () => Promise<void>;
  onSignOut: () => void;
}

export function SettingsMenu({
  user,
  categories,
  onCategoriesChanged,
  onSignOut,
}: SettingsMenuProps) {
  const [categoryManagerOpen, setCategoryManagerOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function removeAccount() {
    setDeleting(true);
    setError("");
    try {
      await deleteAccount();
      onSignOut();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Не удалось удалить аккаунт");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <Menu position="bottom-end" width={240}>
        <Menu.Target>
          <ActionIcon variant="default" size="lg" aria-label="Настройки">
            <GearIcon size={18} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Label>
            <Text size="sm" fw={600}>
              {user.name}
            </Text>
            <Text size="xs" c="dimmed">
              {user.email}
            </Text>
          </Menu.Label>

          <Menu.Item component="div" closeMenuOnClick={false}>
            <Group justify="space-between" wrap="nowrap">
              <Text size="sm">Тёмная тема</Text>
              <ThemeSwitcher />
            </Group>
          </Menu.Item>

          <Menu.Item onClick={() => setCategoryManagerOpen(true)}>
            Управление категориями
          </Menu.Item>

          <Menu.Divider />

          <Menu.Item onClick={onSignOut}>Выйти из аккаунта</Menu.Item>
          <Menu.Item
            color="red"
            onClick={() => {
              setError("");
              setDeleteOpen(true);
            }}
          >
            Удалить аккаунт
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>

      <CategoryManager
        categories={categories}
        opened={categoryManagerOpen}
        onClose={() => setCategoryManagerOpen(false)}
        onChanged={onCategoriesChanged}
      />

      <Modal
        opened={deleteOpen}
        onClose={() => !deleting && setDeleteOpen(false)}
        title="Удалить аккаунт?"
        centered
      >
        <Text size="sm" mb="md">
          Ваши контакты, связи и справочники будут удалены без возможности восстановления.
        </Text>
        {error && (
          <Alert color="red" mb="md" role="alert">
            {error}
          </Alert>
        )}
        <Group justify="flex-end">
          <Button variant="default" disabled={deleting} onClick={() => setDeleteOpen(false)}>
            Отмена
          </Button>
          <Button color="red" loading={deleting} onClick={() => void removeAccount()}>
            Удалить аккаунт
          </Button>
        </Group>
      </Modal>
    </>
  );
}