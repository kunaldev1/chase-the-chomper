import { useCallback, useEffect, useRef, type RefObject } from "react";
import type { Ability } from "../match";
import type { CameraAngles } from "./world/shared";
import { KEY_ABILITIES, KEY_CONTROLS, toInput, type Control } from "./input";

/** Tracks held keys and buttons, and sends the movement intention only when it changes. */
export function useControls(
  send: (message: Record<string, unknown>) => void,
  /** Changes whenever the server has reset inputs, so held controls are sent again. */
  resetKey: string,
  camera: RefObject<CameraAngles>,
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

  useEffect(() => {
    lastSent.current = "";
    flush();
  }, [resetKey, flush]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const pressed = event.type === "keydown";
      const control = KEY_CONTROLS[event.code];
      const kind = KEY_ABILITIES[event.code];
      if (!control && !kind) return;
      event.preventDefault();
      if (control) set(control, pressed);
      else if (kind && pressed && !event.repeat) ability(kind);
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
  }, [set, ability, flush]);

  useEffect(() => () => clearTimeout(timer.current), []);

  return { set, ability, refresh: flush };
}
