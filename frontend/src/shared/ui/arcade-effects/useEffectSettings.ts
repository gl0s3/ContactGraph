import { useLocalStorage } from "@mantine/hooks";

function previousPreference() {
  try {
    return localStorage.getItem("contactgraph.arcade-effects") !== "off";
  } catch {
    return true;
  }
}

export function useEffectSettings() {
  const options = { defaultValue: previousPreference(), getInitialValueInEffect: false };
  const [explosions, setExplosions] = useLocalStorage<boolean>({
    ...options,
    key: "contactgraph.explosions",
  });
  const [winter, setWinter] = useLocalStorage<boolean>({
    ...options,
    key: "contactgraph.winter",
  });
  return { explosions, setExplosions, winter, setWinter };
}
