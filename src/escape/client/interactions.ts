import { CHESTS, DOORS, ESCAPE_CONFIG as C, TEMPLE_MAP } from "../config";
import type { MatchView } from "../match";

const near = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.hypot(a.x - b.x, a.z - b.z) <= C.INTERACT_RANGE;

/** The hint to show when you are standing next to something you can use. */
export function promptFor(view: MatchView, useKey: string): string | null {
  const me = view.players.find((p) => p.id === view.you);
  const at = me?.position;
  if (!me || !at || me.status !== "active" || view.phase !== "hunting") return null;
  const survivor = me.role === "survivor";

  if (survivor) {
    const downed = view.players.find(
      (p) => p.id !== me.id && p.status === "downed" && p.position && near(at, p.position),
    );
    if (downed) return `Hold ${useKey} to rescue ${downed.name}`;
    const chest = CHESTS.findIndex((spot, i) => !view.chests[i]?.looted && near(at, spot));
    if (chest >= 0) {
      const progress = Math.round((view.chests[chest]?.progress ?? 0) * 100);
      return progress > 0
        ? `Searching the chest… ${progress}%`
        : `Hold ${useKey} still to search the chest`;
    }
    const mechanism = TEMPLE_MAP.mechanisms.findIndex(
      (spot, i) => (view.mechanisms[i] ?? 0) < 1 && near(at, spot),
    );
    if (mechanism >= 0) return `Hold ${useKey} still to repair the mechanism`;
  }
  const door = DOORS.findIndex((box) => near(at, box));
  if (door >= 0) {
    return `Hold ${useKey} still to ${view.doors[door]?.open ? "close" : "open"} the door`;
  }
  return null;
}
