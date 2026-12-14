import { Flex, Switch, Text, useMantineColorScheme, useComputedColorScheme } from "@mantine/core";
import { BombIcon, SnowflakeIcon, SunIcon, MoonStarsIcon } from "@phosphor-icons/react";
import { useEffectSettings } from "@/shared/ui/arcade-effects";

export function ThemeSwitcher() {
  const { setColorScheme } = useMantineColorScheme();
  const dark = useComputedColorScheme("light") === "dark";
  const { explosions, setExplosions, winter, setWinter } = useEffectSettings();

  return (
    <Flex
      align="center"
      gap={{ base: "xs", sm: "lg" }}
      wrap="nowrap"
      role="group"
      aria-label="Оформление"
    >
      <Switch
        size="md"
        color="dark.4"
        aria-label="Тёмная тема"
        title="Тёмная тема"
        label={
          <Text span style={{ whiteSpace: "nowrap" }} size="sm" visibleFrom="sm">
            Тёмная тема
          </Text>
        }
        checked={dark}
        onChange={(event) => setColorScheme(event.currentTarget.checked ? "dark" : "light")}
        onLabel={<MoonStarsIcon size={16} color="var(--mantine-color-blue-2)" />}
        offLabel={<SunIcon size={16} color="var(--mantine-color-yellow-9)" />}
      />
      <Switch
        data-cg-fx-ignore=""
        size="md"
        color="orange"
        aria-label="Взрывы"
        title="Взрывы"
        label={
          <Text span style={{ whiteSpace: "nowrap" }} size="sm" visibleFrom="sm">
            Взрывы
          </Text>
        }
        checked={explosions}
        onChange={(event) => setExplosions(event.currentTarget.checked)}
        onLabel={<BombIcon size={16} weight="fill" />}
        offLabel={<BombIcon size={16} />}
      />
      <Switch
        data-cg-fx-ignore=""
        size="md"
        color="cyan"
        aria-label="Новогодняя тема"
        title="Новогодняя тема"
        label={
          <Text span style={{ whiteSpace: "nowrap" }} size="sm" visibleFrom="sm">
            Новогодняя тема
          </Text>
        }
        checked={winter}
        onChange={(event) => setWinter(event.currentTarget.checked)}
        onLabel={<SnowflakeIcon size={16} weight="bold" />}
        offLabel={<SnowflakeIcon size={16} />}
      />
    </Flex>
  );
}
