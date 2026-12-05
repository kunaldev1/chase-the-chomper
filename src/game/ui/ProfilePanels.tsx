import { useState, type ReactNode } from "react";
import { Check, Coins, Lock, ShoppingBag, X } from "lucide-react";
import type { PlayerProfile, PowerupKind, UpgradeKind } from "../sim/types";
import {
  CONSUMABLE_CATALOG,
  MONSTER_COSMETICS,
  PLAYER_COSMETICS,
  UPGRADE_CATALOG,
  getUpgradePrice,
  type CosmeticItemDef,
  type PurchaseResult,
} from "../sim/shop";

type ShopTab = "consumables" | "upgrades" | "player" | "monster";

interface PanelShellProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}

function PanelShell({ title, subtitle, onClose, children }: PanelShellProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-background/85 p-3 backdrop-blur-md sm:p-6 [touch-action:pan-y]">
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="my-auto flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-popover shadow-2xl"
      >
        <header className="flex items-start justify-between border-b border-border p-4 sm:px-6">
          <div>
            <h2 className="font-display text-2xl font-bold text-foreground">{title}</h2>
            {subtitle && <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          <button
            type="button"
            aria-label={`Close ${title}`}
            onClick={onClose}
            className="rounded-lg p-2 text-muted-foreground transition hover:bg-secondary hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className="overflow-y-auto p-4 sm:p-6 [touch-action:pan-y]">{children}</div>
      </section>
    </div>
  );
}

function Wallet({ amount }: { amount: number }) {
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-card px-3 py-1.5 text-sm font-bold text-torch">
      <Coins className="h-4 w-4" />
      {amount.toLocaleString()} Total Coins
    </div>
  );
}

interface ShopPanelProps {
  profile: PlayerProfile;
  onClose: () => void;
  onBuyConsumable: (kind: PowerupKind) => PurchaseResult;
  onBuyUpgrade: (kind: UpgradeKind) => PurchaseResult;
  onBuyCosmetic: (target: "player" | "monster", id: string) => PurchaseResult;
  onEquipCosmetic: (target: "player" | "monster", id: string) => void;
}

export function ShopPanel({
  profile,
  onClose,
  onBuyConsumable,
  onBuyUpgrade,
  onBuyCosmetic,
  onEquipCosmetic,
}: ShopPanelProps) {
  const [tab, setTab] = useState<ShopTab>("consumables");
  const [message, setMessage] = useState("");

  const transact = (result: PurchaseResult, success: string) => {
    setMessage(result.ok ? success : (result.reason ?? "Purchase unavailable"));
  };

  const cosmeticCard = (item: CosmeticItemDef) => {
    const owned =
      item.target === "player"
        ? profile.ownedPlayerCosmetics.includes(item.id)
        : profile.ownedMonsterCosmetics.includes(item.id);
    const equipped =
      item.target === "player"
        ? profile.equippedPlayerCosmetic === item.id
        : profile.equippedMonsterCosmetic === item.id;
    return (
      <article key={item.id} className="rounded-xl border border-border bg-card p-4">
        <div className="flex items-start gap-3">
          <div
            aria-hidden="true"
            className="h-12 w-12 shrink-0 rounded-xl border border-border"
            style={{
              background: `linear-gradient(135deg, ${item.palette.primary}, ${item.palette.secondary})`,
              boxShadow: `inset 0 0 0 5px ${item.palette.accent}`,
            }}
          />
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold text-foreground">{item.name}</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{item.description}</p>
          </div>
        </div>
        <button
          type="button"
          disabled={equipped}
          onClick={() => {
            if (owned) {
              onEquipCosmetic(item.target, item.id);
              setMessage(`${item.name} equipped`);
            } else {
              transact(onBuyCosmetic(item.target, item.id), `${item.name} purchased and equipped`);
            }
          }}
          className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-bold text-primary-foreground transition hover:brightness-110 disabled:cursor-default disabled:bg-secondary disabled:text-secondary-foreground"
        >
          {equipped ? (
            <>
              <Check className="h-4 w-4" /> Equipped
            </>
          ) : owned ? (
            "Equip"
          ) : (
            <>
              <ShoppingBag className="h-4 w-4" /> Buy for {item.price}
            </>
          )}
        </button>
      </article>
    );
  };

  const tabs: { id: ShopTab; label: string }[] = [
    { id: "consumables", label: "Consumables" },
    { id: "upgrades", label: "Permanent Upgrades" },
    { id: "player", label: "Player Cosmetics" },
    { id: "monster", label: "Monster Cosmetics" },
  ];

  return (
    <PanelShell
      title="Temple Shop"
      subtitle="Purchases and equipped cosmetics save immediately."
      onClose={onClose}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Wallet amount={profile.totalCoins} />
        <span className="text-xs text-muted-foreground">Run Coins are already included.</span>
      </div>
      <div
        role="tablist"
        aria-label="Shop categories"
        className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4"
      >
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => {
              setTab(item.id);
              setMessage("");
            }}
            className={`rounded-lg px-3 py-2 text-xs font-semibold transition sm:text-sm ${
              tab === item.id
                ? "bg-primary text-primary-foreground"
                : "bg-secondary text-secondary-foreground hover:brightness-110"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
      {message && (
        <p
          role="status"
          className="mt-4 rounded-lg border border-primary/35 bg-card px-3 py-2 text-sm text-foreground"
        >
          {message}
        </p>
      )}

      {tab === "consumables" && (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {CONSUMABLE_CATALOG.map((item) => (
            <article key={item.id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-semibold text-foreground">{item.name}</h3>
                <span className="rounded-md bg-secondary px-2 py-1 text-xs font-bold text-secondary-foreground">
                  Owned {profile.consumables[item.id]}
                </span>
              </div>
              <p className="mt-2 min-h-10 text-xs leading-relaxed text-muted-foreground">
                {item.description}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                Activate in a run with key {item.hotkey}.
              </p>
              <button
                type="button"
                onClick={() =>
                  transact(onBuyConsumable(item.id), `${item.name} added to inventory`)
                }
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-bold text-primary-foreground transition hover:brightness-110"
              >
                <Coins className="h-4 w-4" /> Buy for {item.price}
              </button>
            </article>
          ))}
        </div>
      )}

      {tab === "upgrades" && (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {UPGRADE_CATALOG.map((item) => {
            const level = profile.upgrades[item.id];
            const maxed = level >= item.maxLevel;
            const price = getUpgradePrice(item, level);
            return (
              <article key={item.id} className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-foreground">{item.name}</h3>
                  <span className="text-xs font-bold text-primary">
                    Level {level}/{item.maxLevel}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  {item.description}
                </p>
                <p className="mt-2 text-xs font-semibold text-safe">{item.effectPerLevelLabel}</p>
                <button
                  type="button"
                  disabled={maxed}
                  onClick={() =>
                    transact(onBuyUpgrade(item.id), `${item.name} upgraded to level ${level + 1}`)
                  }
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-bold text-primary-foreground transition hover:brightness-110 disabled:cursor-default disabled:bg-secondary disabled:text-secondary-foreground"
                >
                  {maxed ? (
                    <>
                      <Check className="h-4 w-4" /> Max Level
                    </>
                  ) : (
                    <>
                      <Coins className="h-4 w-4" /> Upgrade for {price}
                    </>
                  )}
                </button>
              </article>
            );
          })}
        </div>
      )}

      {(tab === "player" || tab === "monster") && (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {(tab === "player" ? PLAYER_COSMETICS : MONSTER_COSMETICS).map(cosmeticCard)}
        </div>
      )}
    </PanelShell>
  );
}

export function RecordsPanel({
  profile,
  onClose,
}: {
  profile: PlayerProfile;
  onClose: () => void;
}) {
  const records = [
    ["Highest Score", profile.records.highestScore.toLocaleString()],
    ["Longest Distance", `${profile.records.longestDistance.toLocaleString()} m`],
    ["Best Survival Time", `${profile.records.bestSurvivalTime.toFixed(1)} s`],
    ["Most Coins in a Run", profile.records.mostCoinsInRun.toLocaleString()],
    ["Total Runs", profile.records.totalRuns.toLocaleString()],
    ["Lifetime Coins", profile.records.lifetimeCoins.toLocaleString()],
    ["Total Obstacles Avoided", profile.records.totalObstaclesAvoided.toLocaleString()],
  ];
  return (
    <PanelShell
      title="Highest Record"
      subtitle="Your persistent temple-running records."
      onClose={onClose}
    >
      <div className="grid gap-2 sm:grid-cols-2">
        {records.map(([label, value]) => (
          <div
            key={label}
            className="flex items-center justify-between rounded-xl border border-border bg-card p-4"
          >
            <span className="text-sm text-muted-foreground">{label}</span>
            <strong className="font-display text-lg text-foreground">{value}</strong>
          </div>
        ))}
      </div>
      <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
        <Lock className="mt-0.5 h-4 w-4 shrink-0" />
        Records and wallet are stored in this browser on this device only. They are not synced to a
        cross-device account.
      </p>
    </PanelShell>
  );
}

export function InventoryPanel({
  profile,
  onClose,
}: {
  profile: PlayerProfile;
  onClose: () => void;
}) {
  const player = PLAYER_COSMETICS.find((item) => item.id === profile.equippedPlayerCosmetic);
  const monster = MONSTER_COSMETICS.find((item) => item.id === profile.equippedMonsterCosmetic);
  return (
    <PanelShell
      title="Inventory"
      subtitle="Owned items, permanent upgrades, and equipped looks."
      onClose={onClose}
    >
      <Wallet amount={profile.totalCoins} />
      <h3 className="mt-6 font-display text-lg font-bold text-foreground">Consumables</h3>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {CONSUMABLE_CATALOG.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2.5 text-sm"
          >
            <span className="text-foreground">
              {item.name} <span className="text-muted-foreground">[{item.hotkey}]</span>
            </span>
            <strong className="text-primary">×{profile.consumables[item.id]}</strong>
          </div>
        ))}
      </div>
      <h3 className="mt-6 font-display text-lg font-bold text-foreground">Permanent Upgrades</h3>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {UPGRADE_CATALOG.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2.5 text-sm"
          >
            <span className="text-foreground">{item.name}</span>
            <strong className="text-primary">
              {profile.upgrades[item.id]}/{item.maxLevel}
            </strong>
          </div>
        ))}
      </div>
      <h3 className="mt-6 font-display text-lg font-bold text-foreground">Equipped Cosmetics</h3>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <div className="rounded-lg border border-border bg-card px-3 py-3 text-sm text-foreground">
          Player: <strong>{player?.name ?? "Temple Explorer"}</strong>
        </div>
        <div className="rounded-lg border border-border bg-card px-3 py-3 text-sm text-foreground">
          Monster: <strong>{monster?.name ?? "Temple Stalker"}</strong>
        </div>
      </div>
    </PanelShell>
  );
}
