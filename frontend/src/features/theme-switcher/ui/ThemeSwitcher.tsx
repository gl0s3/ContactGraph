import {
  Switch,
  useMantineColorScheme,
  useComputedColorScheme,
} from "@mantine/core";

import { SunIcon, MoonStarsIcon } from "@phosphor-icons/react";

export function ThemeSwitcher() {
  const { setColorScheme } = useMantineColorScheme();
  const colorScheme = useComputedColorScheme("light");

  return (
    <Switch
      size="md"
      color="dark.4"
      aria-label="Тёмная тема"
      checked={colorScheme === "dark"}
      onChange={(event) =>
        setColorScheme(event.currentTarget.checked ? "dark" : "light")
      }
      onLabel={
        <MoonStarsIcon size={16} color="var(--mantine-color-blue-2)" />
      }
      offLabel={
        <SunIcon size={16} color="var(--mantine-color-yellow-9)" />
      }
    />
  );
}
