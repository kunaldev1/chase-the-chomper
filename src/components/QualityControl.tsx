import { PROFILES, setQuality, setShowFps, useQuality, type QualitySetting } from "@/lib/quality";

const CHOICES: Array<{ id: QualitySetting; label: string }> = [
  { id: "auto", label: "Auto" },
  { id: "low", label: "Low" },
  { id: "medium", label: "Medium" },
  { id: "high", label: "High" },
];

/** Picks the graphics quality. Lower is smoother on older phones and laptops. */
export function QualityControl() {
  const { setting, level, showFps } = useQuality();
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-sm font-semibold">
        <span>Graphics quality</span>
        <span className="text-xs font-normal text-muted-foreground">
          {setting === "auto" ? `Auto (now ${level})` : ""}
        </span>
      </div>
      <div role="radiogroup" aria-label="Graphics quality" className="grid grid-cols-4 gap-1.5">
        {CHOICES.map((c) => (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={setting === c.id}
            onClick={() => setQuality(c.id)}
            className={`rounded-lg px-2 py-1.5 text-xs font-bold ${
              setting === c.id
                ? "bg-primary text-primary-foreground"
                : "bg-secondary text-secondary-foreground"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Low turns off shadows and draws less scenery. Auto lowers it for you if the game stutters.
      </p>
      <label className="mt-2 flex items-center gap-2 text-xs">
        <input type="checkbox" checked={showFps} onChange={(e) => setShowFps(e.target.checked)} />
        Show frames per second ({Math.round(PROFILES[level].dpr[1] * 100)}% sharpness cap)
      </label>
    </div>
  );
}
