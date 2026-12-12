import { useEffect, useState } from "react";
import { QualityControl } from "@/components/QualityControl";
import { button } from "./styles";
import {
  ACTIONS,
  DEFAULT_SETTINGS,
  keyLabel,
  rebind,
  updateSettings,
  type Action,
} from "./settings";
import { useSettings } from "./useSettings";

/** Key bindings, look speed and volume. Opened from the gear button while playing. */
export function SettingsPanel({ onClose }: { onClose: () => void }) {
  const settings = useSettings();
  const [listening, setListening] = useState<Action | null>(null);

  // While waiting for a key, the next key press becomes the new binding. Escape cancels.
  useEffect(() => {
    if (!listening) return;
    const onKey = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();
      if (event.code !== "Escape") {
        updateSettings((s) => ({ ...s, bindings: rebind(s.bindings, listening, event.code) }));
      }
      setListening(null);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [listening]);

  return (
    <div
      className="absolute inset-0 z-20 flex items-center justify-center bg-black/70 p-3"
      role="dialog"
      aria-label="Settings"
    >
      <div className="max-h-full w-full max-w-md overflow-y-auto rounded-xl border border-border bg-card p-4 text-sm text-foreground">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl">Settings</h2>
          <button type="button" className={button} onClick={onClose}>
            Close
          </button>
        </div>

        <div className="mb-4">
          <QualityControl />
        </div>

        <h3 className="mb-1 font-semibold">Keys</h3>
        <p className="mb-2 text-xs text-muted-foreground">
          Click a key, then press the new one. Arrow keys always move. If a key is already used, the
          two actions swap.
        </p>
        <ul className="mb-4 grid gap-1">
          {ACTIONS.map(({ action, label, who }) => (
            <li key={action} className="flex items-center justify-between gap-2">
              <span>
                {label}
                {who !== "all" && (
                  <span className="ml-1 text-xs text-muted-foreground">({who})</span>
                )}
              </span>
              <button
                type="button"
                className={`${button} min-w-24 ${listening === action ? "bg-primary" : ""}`}
                onClick={() => setListening(listening === action ? null : action)}
              >
                {listening === action ? "Press a key…" : keyLabel(settings.bindings[action])}
              </button>
            </li>
          ))}
        </ul>

        <label className="mb-3 block">
          Look speed: {settings.sensitivity.toFixed(1)}x
          <input
            type="range"
            min={0.3}
            max={3}
            step={0.1}
            value={settings.sensitivity}
            onChange={(e) => updateSettings((s) => ({ ...s, sensitivity: Number(e.target.value) }))}
            className="mt-1 w-full"
          />
        </label>
        <label className="mb-4 block">
          Volume: {Math.round(settings.volume * 100)}%
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.volume}
            onChange={(e) => updateSettings((s) => ({ ...s, volume: Number(e.target.value) }))}
            className="mt-1 w-full"
          />
        </label>

        <button
          type="button"
          className={button}
          onClick={() => updateSettings(() => DEFAULT_SETTINGS)}
        >
          Reset everything
        </button>
      </div>
    </div>
  );
}
