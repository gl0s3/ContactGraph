import { useState } from "react";
import { Button, Group, Modal, Text, type ButtonProps } from "@mantine/core";

interface Props extends ButtonProps {
  question: string;
  onConfirm: () => void;
}

export function DeleteButton({ question, onConfirm, children, ...props }: Props) {
  const [opened, setOpened] = useState(false);
  return (
    <>
      <Button type="button" color="red" variant="subtle" {...props} onClick={() => setOpened(true)}>
        {children ?? "Удалить"}
      </Button>
      <Modal
        opened={opened}
        onClose={() => setOpened(false)}
        title="Подтверждение удаления"
        centered
      >
        <Text style={{ overflowWrap: "anywhere" }}>{question}</Text>
        <Group mt="lg" justify="flex-end">
          <Button data-autofocus variant="default" onClick={() => setOpened(false)}>
            Отмена
          </Button>
          <Button
            color="red"
            onClick={() => {
              setOpened(false);
              onConfirm();
            }}
          >
            Удалить
          </Button>
        </Group>
      </Modal>
    </>
  );
}
