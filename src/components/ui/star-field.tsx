"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import type { StarFieldVariant } from "@/lib/starfield-variant";
import { normalizeStarfieldForCanvas } from "@/lib/starfield-variant";

interface Star3D {
  x: number;
  y: number;
  z: number;
  pz: number;
}

const WARP_STARS = 700;
const WARP_SPEED = 0.28;
const PARALLAX_STARS = 420;
const PARALLAX_SPEED = 0.09;
const TWINKLE_COUNT = 220;

function strokeBlue(t: number, a: number): string {
  const hue = 200 + t * 18;
  const light = 55 + t * 38;
  return `hsla(${hue}, 85%, ${light}%, ${a})`;
}

function runWarp(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D
): () => void {
  let stars: Star3D[] = [];
  let animationId = 0;

  const init = (w: number, h: number) => {
    stars = Array.from({ length: WARP_STARS }, () => ({
      x: Math.random() * w - w / 2,
      y: Math.random() * h - h / 2,
      z: Math.random() * w,
      pz: 0,
    }));
  };

  const resize = () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    init(canvas.width, canvas.height);
  };

  const step = () => {
    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    ctx.fillStyle = "rgba(3, 12, 28, 0.18)";
    ctx.fillRect(0, 0, w, h);
    for (const star of stars) {
      star.pz = star.z;
      star.z -= WARP_SPEED;
      if (star.z <= 0) {
        star.x = Math.random() * w - cx;
        star.y = Math.random() * h - cy;
        star.z = w;
        star.pz = w;
      }
      const sx = (star.x / star.z) * w + cx;
      const sy = (star.y / star.z) * h + cy;
      const px = (star.x / star.pz) * w + cx;
      const py = (star.y / star.pz) * h + cy;
      const t = 1 - star.z / w;
      const size = Math.max(0.1, t * 2.5);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(sx, sy);
      ctx.strokeStyle = strokeBlue(t, t * 0.88);
      ctx.lineWidth = size;
      ctx.stroke();
    }
    animationId = requestAnimationFrame(step);
  };

  resize();
  step();
  window.addEventListener("resize", resize);
  return () => {
    window.removeEventListener("resize", resize);
    cancelAnimationFrame(animationId);
  };
}

/** Slower, shorter streaks — calmer “depth” tunnel. */
function runParallax(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D
): () => void {
  let stars: Star3D[] = [];
  let animationId = 0;

  const init = (w: number, h: number) => {
    stars = Array.from({ length: PARALLAX_STARS }, () => ({
      x: Math.random() * w - w / 2,
      y: Math.random() * h - h / 2,
      z: Math.random() * w,
      pz: 0,
    }));
  };

  const resize = () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    init(canvas.width, canvas.height);
  };

  const step = () => {
    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    ctx.fillStyle = "rgba(8, 10, 24, 0.22)";
    ctx.fillRect(0, 0, w, h);
    for (const star of stars) {
      star.pz = star.z;
      star.z -= PARALLAX_SPEED;
      if (star.z <= 0) {
        star.x = Math.random() * w - cx;
        star.y = Math.random() * h - cy;
        star.z = w;
        star.pz = w;
      }
      const sx = (star.x / star.z) * w + cx;
      const sy = (star.y / star.z) * h + cy;
      const px = (star.x / star.pz) * w + cx;
      const py = (star.y / star.pz) * h + cy;
      const t = 1 - star.z / w;
      const size = Math.max(0.08, t * 1.35);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(sx, sy);
      const hue = 215 + t * 25;
      ctx.strokeStyle = `hsla(${hue}, 70%, ${45 + t * 40}%, ${t * 0.65})`;
      ctx.lineWidth = size;
      ctx.stroke();
    }
    animationId = requestAnimationFrame(step);
  };

  resize();
  step();
  window.addEventListener("resize", resize);
  return () => {
    window.removeEventListener("resize", resize);
    cancelAnimationFrame(animationId);
  };
}

interface TwinkleStar {
  x: number;
  y: number;
  phase: number;
  size: number;
}

function runTwinkle(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D
): () => void {
  let stars: TwinkleStar[] = [];
  let animationId = 0;
  let t0 = performance.now();

  const init = (w: number, h: number) => {
    stars = Array.from({ length: TWINKLE_COUNT }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      phase: Math.random() * Math.PI * 2,
      size: 0.35 + Math.random() * 1.15,
    }));
  };

  const resize = () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    init(canvas.width, canvas.height);
  };

  const step = (now: number) => {
    const w = canvas.width;
    const h = canvas.height;
    const t = (now - t0) * 0.001;
    ctx.fillStyle = "rgba(5, 8, 22, 0.35)";
    ctx.fillRect(0, 0, w, h);
    for (const s of stars) {
      const pulse = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * 1.4 + s.phase));
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * pulse, 0, Math.PI * 2);
      ctx.fillStyle = `hsla(210, 85%, 88%, ${0.15 + pulse * 0.55})`;
      ctx.fill();
    }
    animationId = requestAnimationFrame(step);
  };

  resize();
  animationId = requestAnimationFrame(step);
  window.addEventListener("resize", resize);
  return () => {
    window.removeEventListener("resize", resize);
    cancelAnimationFrame(animationId);
  };
}

type Props = { variant?: StarFieldVariant; className?: string };

export function StarField({ variant = "warp", className }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const mode = normalizeStarfieldForCanvas(variant);
    let teardown: () => void;
    if (mode === "twinkle") teardown = runTwinkle(canvas, ctx);
    else if (mode === "parallax") teardown = runParallax(canvas, ctx);
    else teardown = runWarp(canvas, ctx);

    return teardown;
  }, [variant]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 h-full w-full", className)}
    />
  );
}
