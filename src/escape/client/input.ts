import type { Ability, Input } from "../match";

export type Control = "up" | "down" | "left" | "right" | "sprint" | "interact";

export const KEY_CONTROLS: Partial<Record<string, Control>> = {
  KeyW: "up",
  ArrowUp: "up",
  KeyS: "down",
  ArrowDown: "down",
  KeyA: "left",
  ArrowLeft: "left",
  KeyD: "right",
  ArrowRight: "right",
  ShiftLeft: "sprint",
  ShiftRight: "sprint",
  KeyE: "interact",
};

export const KEY_ABILITIES: Partial<Record<string, Ability>> = {
  Space: "attack",
  KeyQ: "burst",
  KeyR: "roar",
};

export function toInput(held: ReadonlySet<Control>): Input {
  return {
    x: Number(held.has("right")) - Number(held.has("left")),
    z: Number(held.has("down")) - Number(held.has("up")),
    sprint: held.has("sprint"),
    interact: held.has("interact"),
  };
}
