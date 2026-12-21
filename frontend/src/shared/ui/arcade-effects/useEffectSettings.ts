import { useLocalStorage } from "@mantine/hooks";

export const defaultEffects = {
  explosions: true,
  winter: true,
  snowmen: false,
  garlands: false,
  snowdrifts: false,
  frost: false,
};

function previousPreference() {
  try {
    return localStorage.getItem("contactgraph.arcade-effects") !== "off";
  } catch {
    return true;
  }
}

export function useEffectSettings() {
  const options = { getInitialValueInEffect: false };
  const [explosions, setExplosions] = useLocalStorage<boolean>({
    ...options,
    defaultValue: previousPreference(),
    key: "contactgraph.explosions",
  });
  const [winter, setWinter] = useLocalStorage<boolean>({
    ...options,
    defaultValue: previousPreference(),
    key: "contactgraph.winter",
  });
  const [snowmen, setSnowmen] = useLocalStorage<boolean>({
    ...options,
    defaultValue: defaultEffects.snowmen,
    key: "contactgraph.snowmen",
  });
  const [garlands, setGarlands] = useLocalStorage<boolean>({
    ...options,
    defaultValue: defaultEffects.garlands,
    key: "contactgraph.garlands",
  });
  const [snowdrifts, setSnowdrifts] = useLocalStorage<boolean>({
    ...options,
    defaultValue: defaultEffects.snowdrifts,
    key: "contactgraph.snowdrifts",
  });
  const [frost, setFrost] = useLocalStorage<boolean>({
    ...options,
    defaultValue: defaultEffects.frost,
    key: "contactgraph.frost",
  });
  return {
    explosions,
    setExplosions,
    winter,
    setWinter,
    snowmen,
    setSnowmen,
    garlands,
    setGarlands,
    snowdrifts,
    setSnowdrifts,
    frost,
    setFrost,
  };
}
