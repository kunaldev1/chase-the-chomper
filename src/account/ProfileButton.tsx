import { useState } from "react";
import { Lock, UserRound, X } from "lucide-react";
import { GENDERS, MAX_NAME, TITLES, levelProgress, type Gender } from "./account";
import { updateProfile, useAccount } from "./store";

/** The profile icon for the corner of the main menu. It opens the profile card. */
export function ProfileButton() {
  const [open, setOpen] = useState(false);
  const account = useAccount();
  const { level } = levelProgress(account.xp);
  const title = TITLES.find((t) => t.id === account.title)?.label ?? "Rookie";
  return (
    <>
      <button
        type="button"
        aria-label="Profile"
        onClick={() => setOpen(true)}
        className="fixed left-3 top-3 z-40 flex items-center gap-2 rounded-full border border-border bg-card/90 py-1.5 pl-1.5 pr-3 text-left text-sm font-semibold text-foreground shadow backdrop-blur transition hover:bg-secondary active:scale-95"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <UserRound className="h-5 w-5" />
        </span>
        <span className="hidden leading-tight sm:block">
          <span className="block max-w-28 truncate">{account.name || "Player"}</span>
          <span className="block text-xs font-normal text-muted-foreground">
            Lv {level} · {title}
          </span>
        </span>
        <span className="rounded bg-primary/20 px-1.5 text-xs text-primary sm:hidden">{level}</span>
      </button>
      {open && <ProfilePanel onClose={() => setOpen(false)} />}
    </>
  );
}

function ProfilePanel({ onClose }: { onClose: () => void }) {
  const account = useAccount();
  const { level, into, needed } = levelProgress(account.xp);
  const s = account.stats;
  const stats: Array<[string, number]> = [
    ["Escape Hunt matches", s.escapeMatches],
    ["Team wins", s.escapeWins],
    ["Escapes", s.escapes],
    ["Towers repaired", s.towers],
    ["Survivors caught", s.kills],
    ["Monster wins", s.monsterWins],
    ["Escape coins", s.coinsEarned],
    ["Solo runs", s.soloRuns],
  ];
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4"
      role="dialog"
      aria-label="Profile"
    >
      <div className="w-full max-w-md space-y-4 rounded-2xl border border-border bg-card p-5 text-foreground shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-extrabold">Profile</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="rounded p-1 hover:bg-secondary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div>
          <div className="flex items-baseline justify-between text-sm font-semibold">
            <span>Level {level}</span>
            <span className="text-muted-foreground">
              {into} / {needed} XP
            </span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded bg-white/15">
            <div className="h-full bg-primary" style={{ width: `${(into / needed) * 100}%` }} />
          </div>
        </div>

        <label className="block text-sm font-semibold">
          Name
          <input
            value={account.name}
            maxLength={MAX_NAME}
            placeholder="Player"
            onChange={(e) => updateProfile({ name: e.target.value })}
            className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-base"
          />
        </label>

        <fieldset>
          <legend className="text-sm font-semibold">
            Gender <span className="font-normal text-muted-foreground">(optional)</span>
          </legend>
          <div className="mt-1 flex flex-wrap gap-2">
            {GENDERS.map((g) => (
              <button
                key={g.id}
                type="button"
                aria-pressed={account.gender === g.id}
                onClick={() => updateProfile({ gender: g.id as Gender })}
                className={`rounded-full border px-3 py-1 text-sm ${
                  account.gender === g.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border hover:bg-secondary"
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-semibold">Title</legend>
          <div className="mt-1 grid grid-cols-2 gap-2">
            {TITLES.map((t) => {
              const unlocked = t.unlocked(account);
              return (
                <button
                  key={t.id}
                  type="button"
                  disabled={!unlocked}
                  aria-pressed={account.title === t.id}
                  onClick={() => updateProfile({ title: t.id })}
                  className={`rounded-lg border px-2 py-1.5 text-left text-sm ${
                    account.title === t.id
                      ? "border-primary bg-primary/20"
                      : unlocked
                        ? "border-border hover:bg-secondary"
                        : "border-border opacity-55"
                  }`}
                >
                  <span className="flex items-center gap-1 font-semibold">
                    {!unlocked && <Lock className="h-3 w-3" />}
                    {t.label}
                  </span>
                  <span className="block text-xs text-muted-foreground">{t.how}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
          {stats.map(([label, value]) => (
            <div key={label} className="flex justify-between border-b border-border/50 py-0.5">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
