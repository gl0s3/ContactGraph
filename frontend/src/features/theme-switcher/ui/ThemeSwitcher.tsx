import {
  ActionIcon,
  Alert,
  Button,
  Divider,
  Modal,
  Select,
  Stack,
  Switch,
  useMantineColorScheme,
  type MantineColorScheme,
} from "@mantine/core";
import { ContactTransfer } from "@/features/contact-transfer/ContactTransfer";
import { GearIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { defaultEffects, useEffectSettings } from "@/shared/ui/arcade-effects/useEffectSettings";

export function ThemeSwitcher({ onContactsChanged }: { onContactsChanged?: () => Promise<void> }) {
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  const effects = useEffectSettings();
  const [opened, setOpened] = useState(false);
  const [transferBusy, setTransferBusy] = useState(false);
  const [message, setMessage] = useState("");
  function resetSettings() {
    setColorScheme("auto");
    effects.setExplosions(defaultEffects.explosions);
    effects.setWinter(defaultEffects.winter);
    effects.setSnowmen(defaultEffects.snowmen);
    effects.setGarlands(defaultEffects.garlands);
    effects.setSnowdrifts(defaultEffects.snowdrifts);
    effects.setFrost(defaultEffects.frost);
    setMessage("Настройки сброшены");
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
          setMessage("");
          setOpened(true);
        }}
        data-cg-fx-ignore=""
      >
        <GearIcon size={20} />
      </ActionIcon>
      <Modal
        opened={opened}
        onClose={() => !transferBusy && setOpened(false)}
        title={onContactsChanged ? "Настройки" : "Настройки оформления"}
        closeOnEscape={!transferBusy}
        closeOnClickOutside={!transferBusy}
        withCloseButton={!transferBusy}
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
            onChange={(value) => {
              if (value) setColorScheme(value as MantineColorScheme);
            }}
          />
          {switches.map(({ label, checked, change }) => (
            <Switch
              key={label}
              label={label}
              checked={checked}
              onChange={(event) => change(event.currentTarget.checked)}
            />
          ))}
          {onContactsChanged && (
            <>
              <Divider label="Перенос контактов" />
              <ContactTransfer
                onChanged={onContactsChanged}
                busy={transferBusy}
                setBusy={setTransferBusy}
              />
            </>
          )}
          {message && <Alert role="status">{message}</Alert>}
          <Button variant="subtle" onClick={resetSettings}>
            Сбросить настройки
          </Button>
        </Stack>
      </Modal>
    </>
  );
}
