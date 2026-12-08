import explosionUrl from "./explosion.png";
import "./action-effects.css";

type Kind = "focus" | "select" | "submit" | "portal" | "error" | "theme" | "graph" | "success" | "delete";
const styles: Record<Kind, [string, string]> = {
  focus: ["", "#62d9ff"], select: ["SELECTED!", "#c084fc"],
  submit: ["LAUNCH!", "#fbbf24"], portal: ["PORTAL OPEN!", "#a78bfa"],
  error: ["SYSTEM ERROR", "#ff526f"], theme: ["DIMENSION SHIFT", "#38bdf8"],
  graph: ["NODE POWER!", "#22d3ee"], success: ["MISSION COMPLETE!", "#4ade80"],
  delete: ["OBLITERATED!", "#fb923c"],
};

export function installActionEffects(layer: HTMLElement, motion: MediaQueryList) {
  const active = new Map<HTMLElement, number>();
  const seen = new WeakSet<Element>();
  let last = 0;
  function remove(el: HTMLElement) {
    window.clearTimeout(active.get(el)); active.delete(el); el.remove();
  }
  function clear() { for (const el of active.keys()) remove(el); }
  function emit(kind: Kind, target?: Element, point?: [number, number]) {
    if (motion.matches || target?.closest('[data-cg-fx-ignore]')) return;
    const now = performance.now();
    if (kind === "focus" && now - last < 120) return;
    last = now;
    if (active.size >= 6) { const first = active.keys().next().value; if (first) remove(first); }
    const rect = target?.getBoundingClientRect();
    const x = point?.[0] ?? (rect ? rect.left + rect.width / 2 : innerWidth / 2);
    const y = point?.[1] ?? (rect ? rect.top + rect.height / 2 : innerHeight / 2);
    const [label, color] = styles[kind];
    const el = document.createElement("div");
    el.className = `cg-action cg-action-${kind}`;
    el.style.setProperty("--fx", color);
    el.style.left = `${Math.max(0, Math.min(innerWidth, x))}px`;
    el.style.top = `${Math.max(0, Math.min(innerHeight, y))}px`;
    for (let i = 0; i < 3; i++) {
      const ring = document.createElement("i"); ring.className = "cg-action-ring";
      ring.style.setProperty("--delay", `${i * 85}ms`); el.append(ring);
    }
    const count = kind === "focus" ? 5 : 20;
    for (let i = 0; i < count; i++) {
      const p = document.createElement("i"); p.className = "cg-action-spark";
      const a = i / count * Math.PI * 2; const r = 65 + Math.random() * 105;
      p.style.setProperty("--dx", `${Math.cos(a) * r}px`);
      p.style.setProperty("--dy", `${Math.sin(a) * r}px`);
      p.style.setProperty("--angle", `${a}rad`); el.append(p);
    }
    if (kind === "delete" || kind === "submit" || kind === "graph") {
      const img = document.createElement("img"); img.src = explosionUrl; img.alt = "";
      img.className = "cg-action-sprite"; el.append(img);
    }
    if (label) { const word = document.createElement("b"); word.className = "cg-action-label"; word.textContent = label; el.append(word); }
    layer.append(el); active.set(el, window.setTimeout(() => remove(el), 1100));
  }
  function focus(e: FocusEvent) { if (e.target instanceof Element && e.target.matches('input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"]), textarea, [role="combobox"]')) emit("focus", e.target); }
  function change(e: Event) { if (e.target instanceof Element && e.target.matches('select, input[type="checkbox"], input[type="radio"]')) emit("select", e.target); }
  function click(e: MouseEvent) {
    if (!(e.target instanceof Element)) return;
    const option = e.target.closest('[role="option"], [role="menuitem"]');
    if (option) emit("select", option);
    if (e.target instanceof HTMLCanvasElement) emit("graph", e.target, [e.clientX, e.clientY]);
  }
  function submit(e: Event) { if (e.target instanceof HTMLFormElement) emit("submit", e.target.querySelector('[type="submit"]') ?? e.target); }
  function semantic(e: Event) {
    if (!(e instanceof CustomEvent)) return;
    if (e.detail === "success" || e.detail === "delete" || e.detail === "error") emit(e.detail);
  }
  const selectors = '[role="dialog"], [role="alert"]';
  document.querySelectorAll(selectors).forEach(el => seen.add(el));
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === "attributes") { emit("theme"); continue; }
      for (const node of Array.from(record.addedNodes)) {
        if (!(node instanceof Element) || layer.contains(node)) continue;
        const candidates = [...(node.matches(selectors) ? [node] : []), ...Array.from(node.querySelectorAll(selectors))];
        for (const el of candidates) {
          if (seen.has(el)) continue; seen.add(el);
          emit(el.matches('[role="dialog"]') ? "portal" : "error", el);
        }
      }
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-mantine-color-scheme"] });
  const motionChange = () => { if (motion.matches) clear(); };
  motion.addEventListener("change", motionChange);
  document.addEventListener("focusin", focus);
  document.addEventListener("change", change);
  document.addEventListener("click", click, true);
  document.addEventListener("submit", submit, true);
  document.addEventListener("cg-action-effect", semantic);
  return () => {
    observer.disconnect(); clear(); motion.removeEventListener("change", motionChange);
    document.removeEventListener("focusin", focus); document.removeEventListener("change", change);
    document.removeEventListener("click", click, true); document.removeEventListener("submit", submit, true);
    document.removeEventListener("cg-action-effect", semantic);
  };
}
