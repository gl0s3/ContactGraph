import { WinterScene } from "./WinterScene";
import { useEffectSettings } from "./useEffectSettings";
import { Box } from "@mantine/core";
import { useEffect, useRef } from "react";
import explosionUrl from "./explosion.png";
import "./arcade-effects.css";
import { installActionEffects, isEffectDisabled } from "./action-effects";

const maxBursts = 8;
const lifetime = 720;
const phrases = ["BOOM!", "POW!", "ZAP!", "BAM!"];
const colors = ["#ffb000", "#ff6534", "#ffe66d", "#60dafa", "#c8a4ff"];

function createBurst(x: number, y: number, combo: number): HTMLDivElement {
  const burst = document.createElement("div");
  burst.className = "cg-fx-burst";
  burst.style.left = `${x}px`;
  burst.style.top = `${y}px`;

  const ring = document.createElement("span");
  ring.className = "cg-fx-ring";
  burst.append(ring);

  const sprite = document.createElement("img");
  sprite.className = "cg-fx-sprite";
  sprite.src = explosionUrl;
  sprite.alt = "";
  sprite.draggable = false;
  sprite.style.setProperty("--rotation", `${Math.random() * 50 - 25}deg`);
  burst.append(sprite);

  for (let i = 0; i < 10; i++) {
    const particle = document.createElement("span");
    const angle = (i / 10) * Math.PI * 2 + Math.random() * 0.3;
    const distance = 36 + Math.random() * 46;
    particle.className = "cg-fx-particle";
    particle.style.setProperty("--dx", `${Math.cos(angle) * distance}px`);
    particle.style.setProperty("--dy", `${Math.sin(angle) * distance}px`);
    particle.style.setProperty("--spin", `${Math.random() * 300 - 150}deg`);
    particle.style.setProperty("--color", colors[i % colors.length]);
    burst.append(particle);
  }

  const text = document.createElement("span");
  text.className = "cg-fx-word";
  text.textContent =
    combo > 1 ? `COMBO ×${combo}` : phrases[Math.floor(Math.random() * phrases.length)];
  // Keep the caption away from the top of the viewport.
  if (y < 140) text.classList.add("cg-fx-word-below");
  burst.append(text);
  return burst;
}

export function ArcadeEffects() {
  const { explosions, winter, snowmen, garlands, snowdrifts, frost } = useEffectSettings();
  const layerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const layer = layerRef.current;
    if (!explosions || !layer) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const stopActionEffects = installActionEffects(layer, motion);
    const active = new Map<HTMLDivElement, number>();
    let lastClick = -Infinity;
    let combo = 0;

    function remove(burst: HTMLDivElement) {
      const timer = active.get(burst);
      if (timer !== undefined) window.clearTimeout(timer);
      active.delete(burst);
      burst.remove();
    }

    function clear() {
      for (const burst of active.keys()) remove(burst);
      lastClick = -Infinity;
      combo = 0;
    }

    function handleMotionChange() {
      if (motion.matches) clear();
    }

    function handleClick(event: MouseEvent) {
      if (motion.matches || !(event.target instanceof Element)) return;
      const control = event.target.closest<HTMLElement>(
        'button, a[href], input:not([type="hidden"]), textarea, select, summary, ' +
          '[role="button"], [role="link"], [role="switch"], [role="radio"], [role="checkbox"], ' +
          '[role="combobox"], [role="option"], [role="menuitem"], [role="slider"], [role="tab"], .mantine-MultiSelect-input',
      );
      if (!control || isEffectDisabled(control)) return;

      const rect = control.getBoundingClientRect();
      const x = event.detail === 0 ? rect.left + rect.width / 2 : event.clientX;
      const y = event.detail === 0 ? rect.top + rect.height / 2 : event.clientY;
      const now = performance.now();
      combo = now - lastClick < 500 ? Math.min(combo + 1, 99) : 1;
      lastClick = now;

      if (active.size >= maxBursts) {
        const oldest = active.keys().next().value;
        if (oldest) remove(oldest);
      }
      const burst = createBurst(x, y, combo);
      layer?.append(burst);
      active.set(
        burst,
        window.setTimeout(() => remove(burst), lifetime),
      );
    }

    document.addEventListener("click", handleClick, { capture: true, passive: true });
    motion.addEventListener("change", handleMotionChange);
    return () => {
      stopActionEffects();
      document.removeEventListener("click", handleClick, true);
      motion.removeEventListener("change", handleMotionChange);
      clear();
    };
  }, [explosions]);

  return (
    <>
      {(winter || snowmen || garlands || snowdrifts || frost) && (
        <WinterScene
          snow={winter}
          snowmen={snowmen}
          garlands={garlands}
          snowdrifts={snowdrifts}
          frost={frost}
        />
      )}
      <Box ref={layerRef} data-explosions={explosions} className="cg-fx-layer" aria-hidden="true" />
    </>
  );
}
