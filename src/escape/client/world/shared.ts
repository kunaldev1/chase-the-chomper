/** Where a player is drawn this frame, eased between the server's updates. */
export interface Shown {
  x: number;
  z: number;
  heading: number;
  speed: number;
}

/** How the player is looking at the temple. Changed by dragging; read every frame. */
export interface CameraAngles {
  /** Turn around the player, in radians. 0 looks toward the far end of the temple. */
  yaw: number;
  /** Height angle above the ground, in radians. */
  pitch: number;
}

export const DEFAULT_CAMERA: CameraAngles = { yaw: 0, pitch: 0.8 };
export const PITCH_LIMITS = { min: 0.35, max: 1.3 } as const;
