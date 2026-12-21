import { useEffect, useRef } from "react";
import { useReducedMotion } from "@mantine/hooks";

const colors = ["#ff365a", "#ffc327", "#00c99c", "#438aff", "#b864ff", "#ff678f"];
const ink = "#183955";
const turn = Math.PI * 2;

function oval(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: string,
) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, turn);
  ctx.fillStyle = color;
  ctx.fill();
}

function garland(ctx: CanvasRenderingContext2D, width: number, time: number, row: number) {
  const loops = Math.max(2, Math.round(width / 260)) + row;
  const count = loops * 9;
  const height = (i: number) =>
    4 + row * 5 + (row ? 31 : 17) * Math.sin((Math.PI * i) / 9 + row * 0.9) ** 2;

  ctx.strokeStyle = "#154750";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i <= count; i++) ctx.lineTo((width * i) / count, height(i));
  ctx.stroke();

  for (let i = 0; i <= count; i++) {
    ctx.save();
    ctx.translate((width * i) / count, height(i));
    ctx.rotate(0.35 * Math.sin(time * 2 + i * 0.6));
    ctx.fillStyle = ink;
    ctx.fillRect(-3, 0, 6, 6);
    const color = colors[(i + row * 3) % colors.length];
    const glow = 0.5 + 0.5 * Math.sin(time * 3 - i * 0.8 + row);
    ctx.globalAlpha = 0.12 + glow * 0.2;
    oval(ctx, 0, 10, 10 + glow * 6, 12 + glow * 6, color);
    ctx.globalAlpha = 0.7 + glow * 0.3;
    oval(ctx, 0, 11, 5, 7, color);
    oval(ctx, -1, 10, 1.6, 3, "#fffad9");
    ctx.restore();
  }
}

function snowman(ctx: CanvasRenderingContext2D, beat: number, color: string) {
  const sway = Math.sin(beat);
  const hop = Math.abs(Math.cos(beat));
  oval(ctx, 0, 0, 32, 5, "#3182b956");
  ctx.save();
  ctx.translate(6 * sway, -12 * hop);
  ctx.rotate(sway * 0.18);
  ctx.lineWidth = 2;
  ctx.strokeStyle = ink;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 18, -36);
    ctx.rotate(-side * 0.45 + sway * 0.85);
    ctx.fillStyle = "#80452a";
    ctx.fillRect(side < 0 ? -23 : 0, -2, 23, 4);
    oval(ctx, side * 23, 0, 7, 6, color);
    oval(ctx, side * 20, -5, 3, 3, color);
    ctx.restore();
    oval(ctx, side * 15, -3 - Math.max(0, sway * side * 9), 11, 5, ink);
  }
  for (const [y, radius] of [
    [-25, 26],
    [-63, 21],
  ]) {
    oval(ctx, 0, y, radius, radius, "#bdeaff");
    ctx.stroke();
    oval(ctx, -2, y - 2, radius - 3, radius - 3, "#fff");
  }
  for (const side of [-1, 1]) {
    oval(ctx, side * 8, -65, 2.4, 3, ink);
    oval(ctx, side * 13, -58, 4, 2, "#ffb2b6");
  }
  ctx.beginPath();
  ctx.arc(0, -60, 7, 0.4, Math.PI - 0.4);
  ctx.stroke();
  ctx.fillStyle = "#ff812c";
  ctx.beginPath();
  ctx.moveTo(-2, -63);
  ctx.lineTo(13, -60);
  ctx.lineTo(-2, -57);
  ctx.fill();
  for (const y of [-30, -19, -9]) oval(ctx, 0, y, 2.6, 2.6, ink);
  ctx.fillStyle = color;
  ctx.fillRect(10, -45, 9, 21);
  oval(ctx, 0, -45, 20, 6, color);
  ctx.rotate(sway * 0.05);
  oval(ctx, 0, -77, 20, 16, color);
  oval(ctx, 0, -75, 23, 5, ink);
  oval(ctx, 6, -94, 7, 7, "#fff");
  ctx.stroke();
  ctx.restore();
}

interface WinterOptions {
  snow: boolean;
  snowmen: boolean;
  garlands: boolean;
  snowdrifts: boolean;
  frost: boolean;
}

function animateWinter(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  reducedMotion: boolean,
  options: WinterOptions,
) {
  const scene = canvas.parentElement!;
  let pageHeight = 0;
  let width = 0;
  let height = 0;
  const flakes = Array.from({ length: 650 }, () => ({
    x: Math.random(),
    y: Math.random(),
    depth: Math.random(),
    phase: Math.random() * turn,
  }));

  function resize() {
    pageHeight = scene.clientHeight;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio, 1.5);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function draw(time: number) {
    ctx.clearRect(0, 0, width, height);
    const offset = Math.max(0, -scene.getBoundingClientRect().top);
    const count = options.snow
      ? Math.min(flakes.length, Math.ceil((width * height) / 2700) + 60)
      : 0;
    for (let i = 0; i < count; i++) {
      const { x, y, depth, phase } = flakes[i];
      const left = x * width + 24 * Math.sin(time + phase);
      // Repeat the snow field in document coordinates without allocating a page-sized bitmap.
      const period = height + 60;
      const top =
        ((y * period + time * (28 + depth * 65) + period - (offset % period)) % period) - 30;
      const radius = 1 + depth * 3;
      ctx.globalAlpha = 0.35 + depth * 0.55;
      if (i % 5 === 0) {
        ctx.save();
        ctx.translate(left, top);
        ctx.rotate(phase + time * 0.5);
        ctx.font = 14 + depth * 17 + "px sans-serif";
        ctx.fillStyle = "#69bde9";
        ctx.fillText("❄", 0, 0);
        ctx.restore();
      } else {
        oval(ctx, left, top, radius, radius, i % 2 ? "#96d6ff" : "#fff");
      }
    }
    ctx.globalAlpha = 1;
    if (options.garlands && offset < 70) {
      ctx.save();
      ctx.translate(0, -offset);
      garland(ctx, width, time, 0);
      garland(ctx, width, time, 1);
      ctx.restore();
    }
    const bottom = pageHeight - offset;
    if (bottom > height + 190) return;
    const scale = Math.min(1.35, Math.max(0.62, width / 1150));
    for (let x = 0; options.snowdrifts && x < width + 80; x += 80) {
      oval(ctx, x, bottom + 12, 72, 32 + 8 * Math.sin(x), "#c7ebff");
      oval(ctx, x, bottom + 16, 72, 32 + 8 * Math.sin(x), "#f6fcff");
    }
    const dancers = Math.max(2, Math.floor(width / (118 * scale)));
    for (let i = 0; options.snowmen && i < dancers; i++) {
      ctx.save();
      ctx.translate(((i + 0.5) * width) / dancers, bottom - 12);
      ctx.scale(scale, scale);
      snowman(ctx, time * 4 + i * 1.2, colors[i % colors.length]);
      ctx.restore();
    }
  }

  let frame: number;
  let last = -Infinity;
  function tick(now: number) {
    // Keep a still winter scene behind the editor instead of repainting the full viewport.
    if (now - last >= 1000 / 24 - 1 && !document.querySelector('[role="dialog"]')) {
      draw(now / 1000);
      last = now;
    }
    frame = requestAnimationFrame(tick);
  }
  function redraw() {
    draw(reducedMotion ? 0 : performance.now() / 1000);
  }
  const observer = new ResizeObserver(() => {
    resize();
    redraw();
  });
  observer.observe(scene);
  observer.observe(canvas);
  window.addEventListener("scroll", redraw, { passive: true });
  if (!reducedMotion) frame = requestAnimationFrame(tick);
  return () => {
    window.removeEventListener("scroll", redraw);
    observer.disconnect();
    cancelAnimationFrame(frame);
  };
}

export function WinterScene({ snow, snowmen, garlands, snowdrifts, frost }: WinterOptions) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx)
      return animateWinter(canvas, ctx, reducedMotion, {
        snow,
        snowmen,
        garlands,
        snowdrifts,
        frost,
      });
  }, [reducedMotion, snow, snowmen, garlands, snowdrifts, frost]);

  return (
    <div
      className="cg-winter"
      data-garlands={garlands}
      data-snowmen={snowmen}
      data-snowdrifts={snowdrifts}
      data-frost={frost}
      aria-hidden="true"
    >
      <canvas ref={ref} />
    </div>
  );
}
