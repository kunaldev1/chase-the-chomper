/** Where a player is drawn this frame, eased between the server's updates. */
export interface Shown {
  x: number;
  z: number;
  heading: number;
  speed: number;
}

/** How the player is looking around. Changed by dragging, scrolling and pinching; read every frame. */
export interface CameraAngles {
  /** Turn left and right, in radians. 0 looks toward the far end of the map (negative z). */
  yaw: number;
  /** Look up (positive) or down (negative), in radians. */
  pitch: number;
  /** Field of view in degrees. Smaller means zoomed in. */
  fov: number;
}

export const DEFAULT_CAMERA: CameraAngles = { yaw: 0, pitch: -0.05, fov: 70 };
export const PITCH_LIMITS = { min: -1.2, max: 1.2 } as const;
export const FOV_LIMITS = { min: 30, max: 95 } as const;
