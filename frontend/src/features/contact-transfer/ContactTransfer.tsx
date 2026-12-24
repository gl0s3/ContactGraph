import { ConflictDialog } from "./ConflictDialog";
import type { Ask, Choice, Conflict } from "./importConflicts";
import { CopyButton, Alert, Button, FileButton, Group, Progress, Stack, Text } from "@mantine/core";
import { DownloadSimpleIcon, UploadSimpleIcon } from "@phosphor-icons/react";
import { useRef, useState } from "react";
import {
  exportContacts,
  importContacts,
  parseContacts,
  type ImportResult,
} from "./contactTransfer";
import styles from "./ContactTransfer.module.css";

const example = JSON.stringify(
  [{ name: "Анна", lastName: "Орлова", email: "anna@example.com" }],
  null,
  2,
);

const lines = example.split("\n");

function JsonExample() {
  return (
    <details className={styles.example}>
      <summary>Формат JSON для импорта</summary>
      <Text size="sm" my="xs">
        Сохраните массив контактов в файле .json. Для каждого контакта обязательно только поле{" "}
        <code>name</code>. Также можно загрузить файл экспорта ContactGraph версии 1.
      </Text>
      <div className={styles.file}>
        <Group justify="space-between" px="xs" py={4}>
          <Text size="xs">contacts.json</Text>
          <CopyButton value={example}>
            {({ copied, copy }) => (
              <Button size="compact-xs" variant="subtle" color="gray" onClick={copy}>
                {copied ? "Скопировано" : "Копировать"}
              </Button>
            )}
          </CopyButton>
        </Group>
        <pre>
          <code>
            {lines.map((line, index) => {
              const field = line.match(/^( +"\w+"): (".*")(,?)$/);
              return (
                <span className={styles.line} key={index}>
                  {field ? (
                    <>
                      <span className={styles.key}>{field[1]}</span>:{" "}
                      <span className={styles.value}>{field[2]}</span>
                      {field[3]}
                    </>
                  ) : (
                    line
                  )}
                  {index < lines.length - 1 && "\n"}
                </span>
              );
            })}
          </code>
        </pre>
      </div>
    </details>
  );
}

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
  const promptId = useRef(0);
  const [pending, setPending] = useState<{
    id: number;
    conflict: Conflict;
    finish: (choice: Choice) => void;
  } | null>(null);
  const ask: Ask = (conflict) =>
    new Promise((resolve) => {
      setPending({
        id: ++promptId.current,
        conflict,
        finish: (choice) => {
          setPending(null);
          resolve(choice);
        },
      });
    });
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
        await importContacts(
          contacts,
          (done) => setProgress({ done, total: contacts.length }),
          ask,
        ),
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
      {pending && <ConflictDialog key={pending.id} {...pending} />}
      <JsonExample />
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
