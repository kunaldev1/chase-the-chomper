export const REDUCED_SHAKE_SCALE = 0.15;

/** Applies one accessibility policy to every simulation shake source. */
export function getCameraShakeAmplitude(rawShake: number, reduceShake: boolean): number {
  return Math.max(0, rawShake) * (reduceShake ? REDUCED_SHAKE_SCALE : 1);
}
