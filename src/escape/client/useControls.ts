import { useCallback, useEffect, useRef, type RefObject } from "react";
import type { Ability } from "../match";
import type { CameraAngles } from "./world/shared";
import { actionForKey, isControl, toInput, type Control } from "./input";
import { getSettings } from "./settings";

/** Tracks held keys and buttons, and sends the movement intention only when it changes. */
export function useControls(
  send: (message: Record<string, unknown>) => void,
  /** Changes whenever the server has reset inputs, so held controls are sent again. */
  resetKey: string,
  camera: RefObject<CameraAngles>,
  /** True while a menu is open, so typing in it does not move the character. */
  blocked: RefObject<boolean>,
) {
  const held = useRef(new Set<Control>());
  const lastSent = useRef("");

  const lastTime = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const flush = useCallback(() => {
    const input = toInput(held.current, camera.current.yaw);
    const serialized = JSON.stringify(input);
    if (serialized === lastSent.current) return;
    // Turning the camera while moving changes the direction often; keep to about 12 updates a second.
    const wait = 80 - (performance.now() - lastTime.current);
    if (wait > 0) {
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, wait);
      return;
    }
    lastSent.current = serialized;
    lastTime.current = performance.now();
    send({ type: "input", ...input });
  }, [send, camera]);

  const set = useCallback(
    (control: Control, pressed: boolean) => {
      if (pressed) held.current.add(control);
      else held.current.delete(control);
      flush();
    },
    [flush],
  );

  const ability = useCallback((kind: Ability) => send({ type: "ability", ability: kind }), [send]);

  const useItem = useCallback(() => send({ type: "item" }), [send]);
  const skill = useCallback(() => send({ type: "skill" }), [send]);

  /** Throws in the direction the camera faces. */
  const throwStone = useCallback(() => {
    const { yaw } = camera.current;
    send({ type: "throw", x: -Math.sin(yaw), z: -Math.cos(yaw) });
  }, [send, camera]);

  useEffect(() => {
    lastSent.current = "";
    flush();
  }, [resetKey, flush]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (blocked.current) return;
      const pressed = event.type === "keydown";
      const action = actionForKey(event.code, getSettings().bindings);
      if (!action || action === "lock") return;
      event.preventDefault();
      if (isControl(action)) set(action, pressed);
      else if (!pressed || event.repeat) return;
      else if (action === "throw") throwStone();
      else if (action === "item") useItem();
      else if (action === "skill") skill();
      else ability(action);
    };
    const release = () => {
      held.current.clear();
      flush();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      window.removeEventListener("blur", release);
    };
  }, [set, ability, throwStone, useItem, skill, flush, blocked]);

  useEffect(() => () => clearTimeout(timer.current), []);

  return { set, ability, throwStone, useItem, skill, refresh: flush };
}
