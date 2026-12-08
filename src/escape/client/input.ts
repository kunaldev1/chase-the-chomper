import type { Input } from "../match";
import type { Action, Bindings } from "./settings";

export type Control = "up" | "down" | "left" | "right" | "sprint" | "interact";

/** Arrow keys always move, whatever the player rebinds. */
const ARROWS: Partial<Record<string, Control>> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

const CONTROL_ACTIONS: ReadonlySet<Action> = new Set([
  "up",
  "down",
  "left",
  "right",
  "sprint",
  "interact",
]);

export const isControl = (action: Action): action is Control => CONTROL_ACTIONS.has(action);

/** Which action a key press means, using the player's own key bindings. */
export function actionForKey(code: string, bindings: Bindings): Action | undefined {
  const arrow = ARROWS[code];
  if (arrow) return arrow;
  const match = (Object.keys(bindings) as Action[]).find((action) => bindings[action] === code);
  // The right Shift key sprints when the left one is bound to it.
  if (!match && code === "ShiftRight" && bindings.sprint === "ShiftLeft") return "sprint";
  return match;
}

/** Turns held controls into a world direction, so "up" always means away from the camera. */
export function toInput(held: ReadonlySet<Control>, yaw = 0): Input {
  const right = Number(held.has("right")) - Number(held.has("left"));
  const forward = Number(held.has("up")) - Number(held.has("down"));
  const round = (value: number) => Math.round(value * 100) / 100 || 0;
  return {
    x: round(right * Math.cos(yaw) - forward * Math.sin(yaw)),
    z: round(-right * Math.sin(yaw) - forward * Math.cos(yaw)),
    sprint: held.has("sprint"),
    interact: held.has("interact"),
  };
}
