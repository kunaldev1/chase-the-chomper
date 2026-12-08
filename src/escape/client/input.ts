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
