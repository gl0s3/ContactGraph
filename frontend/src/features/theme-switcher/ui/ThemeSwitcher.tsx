import {
  ActionIcon,
  Alert,
  Button,
  Divider,
  FileButton,
  Group,
  Modal,
  Select,
  Stack,
  Switch,
  useMantineColorScheme,
  type MantineColorScheme,
} from "@mantine/core";
import { GearIcon, DownloadSimpleIcon, UploadSimpleIcon } from "@phosphor-icons/react";
import { useRef, useState } from "react";
import { defaultEffects, useEffectSettings } from "@/shared/ui/arcade-effects/useEffectSettings";

type AppearanceConfig = typeof defaultEffects & {
  version: 1;
  colorScheme: MantineColorScheme;
};

function parseConfig(text: string): AppearanceConfig {
  const value: unknown = JSON.parse(text);
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Некорректный формат настроек");
  }
  const config = value as Record<string, unknown>;
  if (
    config.version !== 1 ||
    !["auto", "light", "dark"].includes(String(config.colorScheme)) ||
    typeof config.colorScheme !== "string" ||
    Object.keys(defaultEffects).some((key) => typeof config[key] !== "boolean")
  ) {
    throw new Error("Некорректный формат или версия настроек");
  }
  return config as AppearanceConfig;
}

export function ThemeSwitcher() {
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  const effects = useEffectSettings();
  const [opened, setOpened] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [importing, setImporting] = useState(false);
  const resetFile = useRef<() => void>(null);

  function apply(config: AppearanceConfig) {
    setColorScheme(config.colorScheme);
    effects.setExplosions(config.explosions);
    effects.setWinter(config.winter);
    effects.setSnowmen(config.snowmen);
    effects.setGarlands(config.garlands);
    effects.setSnowdrifts(config.snowdrifts);
    effects.setFrost(config.frost);
  }

  function exportConfig() {
    const config: AppearanceConfig = {
      version: 1,
      colorScheme,
      explosions: effects.explosions,
      winter: effects.winter,
      snowmen: effects.snowmen,
      garlands: effects.garlands,
      snowdrifts: effects.snowdrifts,
      frost: effects.frost,
    };
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "contactgraph-settings.json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function importConfig(file: File | null) {
    if (!file) return;
    setImporting(true);
    setError("");
    setMessage("");
    try {
      if (file.size > 64 * 1024) throw new Error("Файл настроек слишком большой");
      apply(parseConfig(await file.text()));
      setMessage("Настройки загружены");
    } catch (failure) {
      setError(
        failure instanceof SyntaxError
          ? "Файл содержит некорректный JSON"
          : failure instanceof Error
            ? failure.message
            : "Не удалось загрузить настройки",
      );
    } finally {
      resetFile.current?.();
      setImporting(false);
    }
  }

  const switches = [
    { label: "Снежинки", checked: effects.winter, change: effects.setWinter },
    { label: "Снеговики", checked: effects.snowmen, change: effects.setSnowmen },
    { label: "Гирлянды", checked: effects.garlands, change: effects.setGarlands },
    { label: "Сугробы", checked: effects.snowdrifts, change: effects.setSnowdrifts },
    { label: "Ледяное оформление", checked: effects.frost, change: effects.setFrost },
    { label: "Взрывы", checked: effects.explosions, change: effects.setExplosions },
  ];

  return (
    <>
      <ActionIcon
        variant="default"
        size="lg"
        aria-label="Настройки оформления"
        title="Настройки оформления"
        onClick={() => {
          setError("");
          setMessage("");
          setOpened(true);
        }}
        data-cg-fx-ignore=""
      >
        <GearIcon size={20} />
      </ActionIcon>
      <Modal
        opened={opened}
        onClose={() => !importing && setOpened(false)}
        title="Настройки оформления"
      >
        <Stack data-cg-fx-ignore="">
          <Select
            label="Цветовая тема"
            value={colorScheme}
            allowDeselect={false}
            data={[
              { value: "auto", label: "Системная" },
              { value: "light", label: "Светлая" },
              { value: "dark", label: "Тёмная" },
            ]}
            disabled={importing}
            onChange={(value) => {
              if (value) setColorScheme(value as MantineColorScheme);
            }}
          />
          {switches.map(({ label, checked, change }) => (
            <Switch
              key={label}
              label={label}
              checked={checked}
              disabled={importing}
              onChange={(event) => change(event.currentTarget.checked)}
            />
          ))}
          <Divider label="Конфигурация" />
          {error && (
            <Alert color="red" role="alert">
              {error}
            </Alert>
          )}
          {message && <Alert role="status">{message}</Alert>}
          <Group grow>
            <Button
              variant="default"
              disabled={importing}
              leftSection={<DownloadSimpleIcon />}
              onClick={exportConfig}
            >
              Скачать JSON
            </Button>
            <FileButton
              resetRef={resetFile}
              onChange={(file) => void importConfig(file)}
              accept=".json,application/json"
            >
              {(props) => (
                <Button
                  {...props}
                  variant="default"
                  loading={importing}
                  leftSection={<UploadSimpleIcon />}
                >
                  Загрузить JSON
                </Button>
              )}
            </FileButton>
          </Group>
          <Button
            variant="subtle"
            disabled={importing}
            onClick={() => {
              apply({ ...defaultEffects, version: 1, colorScheme: "auto" });
              setError("");
              setMessage("Настройки сброшены");
            }}
          >
            Сбросить настройки
          </Button>
        </Stack>
      </Modal>
    </>
  );
}
