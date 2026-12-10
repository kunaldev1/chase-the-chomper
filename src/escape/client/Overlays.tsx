import { useEffect, useRef, useState } from "react";
import type { MatchView } from "../match";
import { escapeAudio } from "./audio";

interface Toast {
  id: number;
  text: string;
  tone: "good" | "bad" | "info";
}

/** Short messages that appear when something happens to you: loot, skill checks, smashed towers. */
export function useToasts(view: MatchView, isMonster: boolean): Toast[] {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const before = useRef(view);
  const next = useRef(1);

  useEffect(() => {
    const old = before.current;
    before.current = view;
    const add = (text: string, tone: Toast["tone"]) => {
      const id = next.current++;
      setToasts((list) => [...list.slice(-3), { id, text, tone }]);
      setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 3200);
    };
    if (view.loot && view.loot.seq !== (old.loot?.seq ?? 0)) {
      const parts = [`+${view.loot.coins} coins`];
      if (view.loot.stones > 0)
        parts.push(`+${view.loot.stones} stone${view.loot.stones > 1 ? "s" : ""}`);
      if (view.loot.adrenaline) parts.push("+1 adrenaline");
      add(`Chest opened: ${parts.join(", ")}`, "good");
      escapeAudio.chime();
    }
    if (view.skillHits > old.skillHits) {
      add("Perfect! Extra repair progress", "good");
      escapeAudio.chime([1320, 1760]);
    }
    if (view.skillMisses > old.skillMisses) {
      add("Missed! The tower slipped and the monster heard it", "bad");
      escapeAudio.buzz();
    }
    if (view.towerHits.some((hits, i) => hits > (old.towerHits[i] ?? 0))) {
      add(
        isMonster ? "You smashed a tower!" : "The monster smashed a tower!",
        isMonster ? "info" : "bad",
      );
      escapeAudio.effect("slam", 1);
    }
    if (view.blackout > 0 && old.blackout <= 0) {
      add("BLACKOUT: the torches die for a few seconds", "info");
    }
  }, [view, isMonster]);

  return toasts;
}

export function ToastList({ toasts }: { toasts: Toast[] }) {
  const color = {
    good: "border-amber-400 text-amber-200",
    bad: "border-red-500 text-red-300",
    info: "border-sky-400 text-sky-200",
  };
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[26%] flex flex-col items-center gap-1 px-2">
      {toasts.map((toast) => (
        <span
          key={toast.id}
          className={`animate-in fade-in slide-in-from-bottom-2 rounded border bg-black/70 px-3 py-1 text-sm font-semibold ${color[toast.tone]}`}
        >
          {toast.text}
        </span>
      ))}
    </div>
  );
}

/** A shrinking ring while repairing: press the skill key (or tap) before it closes. */
export function SkillCheck({
  view,
  keyName,
  onPress,
}: {
  view: MatchView;
  keyName: string;
  onPress: () => void;
}) {
  if (!view.skill) return null;
  const fraction = Math.max(0, Math.min(1, view.skill.left / view.skill.window));
  return (
    <div className="absolute inset-x-0 top-[40%] flex justify-center">
      <button
        type="button"
        onPointerDown={onPress}
        className="relative flex h-28 w-28 items-center justify-center rounded-full border-4 border-amber-300 bg-black/60 text-center text-sm font-bold text-amber-200"
        aria-label="Skill check"
      >
        <span
          className="absolute rounded-full border-4 border-emerald-400"
          style={{ width: `${30 + fraction * 70}%`, height: `${30 + fraction * 70}%` }}
        />
        <span className="relative">Press {keyName}</span>
      </button>
    </div>
  );
}

/** Darkens the whole screen while the torches are out. */
export function Blackout({ view }: { view: MatchView }) {
  if (view.blackout <= 0) return null;
  return (
    <div
      className="pointer-events-none absolute inset-0 bg-black/55"
      style={{ opacity: Math.min(1, view.blackout / 1.5) }}
    />
  );
}
