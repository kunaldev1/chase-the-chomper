import { useEffect, useRef, useState } from "react";
import { useQuality } from "@/lib/quality";

/** A small frames-per-second counter, shown when it is switched on in the settings. */
export function FpsMeter() {
  const { showFps } = useQuality();
  const [fps, setFps] = useState(0);
  const frames = useRef(0);

  useEffect(() => {
    if (!showFps) return;
    let id = 0;
    let last = performance.now();
    const loop = (now: number) => {
      frames.current += 1;
      if (now - last >= 500) {
        setFps(Math.round((frames.current * 1000) / (now - last)));
        frames.current = 0;
        last = now;
      }
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [showFps]);

  if (!showFps) return null;
  return (
    <div
      className={`pointer-events-none fixed bottom-2 left-2 z-50 rounded bg-black/70 px-2 py-0.5 font-mono text-xs ${
        fps < 30 ? "text-red-400" : fps < 50 ? "text-amber-300" : "text-emerald-300"
      }`}
    >
      {fps} FPS
    </div>
  );
}
