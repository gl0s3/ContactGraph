import { playActionEffect } from "@/shared/ui/arcade-effects";
import { Alert, Avatar, Button, Group, Menu, Modal, Text, UnstyledButton } from "@mantine/core";
import { useState } from "react";
import { deleteAccount, type User } from "@/entities/session";

interface AccountMenuProps {
  user: User;
  onSignOut: () => void;
}

export function AccountMenu({ user, onSignOut }: AccountMenuProps) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function removeAccount() {
    setDeleting(true);
    setError("");
    try {
      await deleteAccount();
      playActionEffect("delete");
      onSignOut();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Не удалось удалить аккаунт");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <Menu position="bottom-end">
        <Menu.Target>
          <UnstyledButton aria-label={`Аккаунт ${user.name}`}>
            <Avatar size={52} name={user.name} radius="xl" color="initials">
              {Array.from(user.name)[0]?.toLocaleUpperCase()}
            </Avatar>
          </UnstyledButton>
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
          <Menu.Item onClick={onSignOut}>Выйти из аккаунта</Menu.Item>
          <Menu.Item
            color="red"
            onClick={() => {
              setError("");
              setConfirming(true);
            }}
          >
            Удалить аккаунт
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
      <Modal
        opened={confirming}
        onClose={() => !deleting && setConfirming(false)}
        title="Удалить аккаунт?"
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
          <Button variant="default" disabled={deleting} onClick={() => setConfirming(false)}>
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
