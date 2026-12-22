import { Alert, Button, FileButton, Group, Progress, Stack, Text } from "@mantine/core";
import { DownloadSimpleIcon, UploadSimpleIcon } from "@phosphor-icons/react";
import { useRef, useState } from "react";
import {
  exportContacts,
  importContacts,
  parseContacts,
  type ImportResult,
} from "./contactTransferApi";

export function ContactTransfer({
  onChanged,
  busy,
  setBusy,
}: {
  onChanged: () => Promise<void>;
  busy: boolean;
  setBusy: (busy: boolean) => void;
}) {
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState("");
  const resetFile = useRef<() => void>(null);

  async function upload(file: File | null) {
    if (!file || busy) return;
    setBusy(true);
    setResult(null);
    setError("");
    setProgress(null);
    try {
      const contacts = parseContacts(await file.text());
      setProgress({ done: 0, total: contacts.length });
      setResult(
        await importContacts(contacts, (done) => setProgress({ done, total: contacts.length })),
      );
    } catch (failure) {
      setError(
        failure instanceof SyntaxError
          ? "Файл содержит некорректный JSON"
          : failure instanceof Error
            ? failure.message
            : "Не удалось импортировать контакты",
      );
    } finally {
      try {
        await onChanged();
      } finally {
        setBusy(false);
        resetFile.current?.();
      }
    }
  }

  async function download() {
    setBusy(true);
    setError("");
    try {
      await exportContacts();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Не удалось экспортировать контакты");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Stack>
      <Text size="sm">
        Выгрузите контакты в JSON или добавьте их из файла. Совпадающие записи пропускаются,
        существующие контакты сохраняются.
      </Text>
      <Group grow>
        <FileButton
          resetRef={resetFile}
          onChange={(file) => void upload(file)}
          accept=".json,application/json"
        >
          {(props) => (
            <Button {...props} disabled={busy} leftSection={<UploadSimpleIcon />}>
              Импорт контактов
            </Button>
          )}
        </FileButton>
        <Button
          disabled={busy}
          variant="default"
          leftSection={<DownloadSimpleIcon />}
          onClick={() => void download()}
        >
          Экспорт контактов
        </Button>
      </Group>
      {busy && progress && (
        <>
          <Progress value={progress.total ? (progress.done / progress.total) * 100 : 100} />
          <Text size="sm" role="status">
            Обработано {progress.done} из {progress.total}
          </Text>
        </>
      )}
      {error && (
        <Alert color="red" role="alert">
          {error}
        </Alert>
      )}
      {result && (
        <Alert color={result.errors.length ? "yellow" : "teal"} role="status">
          Добавлено: {result.created}. Пропущено: {result.skipped}. Ошибок: {result.errors.length}.
          {result.errors.length > 0 && (
            <Stack
              gap="xs"
              mt="xs"
              mah={240}
              style={{ overflowY: "auto", overflowWrap: "anywhere" }}
            >
              {result.errors.map((message, index) => (
                <Text key={index} size="sm">
                  {message}
                </Text>
              ))}
            </Stack>
          )}
        </Alert>
      )}
    </Stack>
  );
}
