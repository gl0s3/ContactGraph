export { useEffectSettings } from "./useEffectSettings";
export { ArcadeEffects } from "./ArcadeEffects";

export function playActionEffect(detail: "success" | "delete" | "error") {
  document.dispatchEvent(new CustomEvent("cg-action-effect", { detail }));
}
