"use client";

import { useEffect, useRef } from "react";
import type { Asset } from "@/lib/manifest";
import type { ResolvedBackground } from "@/lib/backgrounds";
import { drawCharacter } from "@/lib/draw";

export function Preview({
  layers,
  background,
  compact = false,
}: {
  layers: Asset[];
  background: ResolvedBackground;
  compact?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const solid = background.kind !== "transparent";
  const layerKey = layers.map((layer) => layer.id).join("|");

  useEffect(() => {
    const box = boxRef.current;
    const canvas = canvasRef.current;
    if (!box || !canvas) return;
    let cancelled = false;
    let frame = 0;

    const draw = async () => {
      const size = Math.max(1, Math.round(box.clientWidth * (window.devicePixelRatio || 1)));
      if (canvas.width !== size || canvas.height !== size) {
        canvas.width = size;
        canvas.height = size;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx || cancelled) return;
      try {
        await drawCharacter(ctx, {
          size,
          layers,
          background,
          withBackground: true,
          quality: "preview",
        });
      } catch (error) {
        if (!cancelled) console.error(error);
      }
    };

    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!cancelled) void draw();
      });
    };

    schedule();
    const observer = new ResizeObserver(schedule);
    observer.observe(box);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [layerKey, background, layers]);

  return (
    <div className={compact ? "frame compact" : "frame"}>
      <div
        className={solid ? "canvasbox solid" : "canvasbox"}
        id={compact ? undefined : "box"}
        ref={boxRef}
        style={background.kind === "color" && background.value ? { backgroundColor: background.value } : undefined}
      >
        <canvas id={compact ? undefined : "view"} ref={canvasRef} aria-label="Character preview" />
      </div>
      {compact ? null : (
        <>
          <span className="crop tl" />
          <span className="crop tr" />
          <span className="crop bl" />
          <span className="crop br" />
        </>
      )}
    </div>
  );
}
