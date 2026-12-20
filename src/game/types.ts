export type LaneIndex = -1 | 0 | 1;

export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type LayoutMode = 'landscape' | 'portrait';

export type TrackObjectKind = 'crystal' | 'wall' | 'hurdle' | 'shield' | 'magnet';

export interface GameDebugSnapshot {
  phase: GamePhase;
  score: number;
  bestScore: number;
  distance: number;
  crystals: number;
  combo: number;
  lane: LaneIndex;
  isJumping: boolean;
  hasShield: boolean;
  magnetActive: boolean;
  speed: number;
  safeLanes: LaneIndex[];
  nextObstacleZ: number | null;
  pausedByHost: boolean;
  layoutMode: LayoutMode;
}

export interface HudState {
  phase: GamePhase;
  score: number;
  bestScore: number;
  distance: number;
  crystals: number;
  combo: number;
  hasShield: boolean;
  magnetRemaining: number;
  speed: number;
  pausedByHost: boolean;
  layoutMode: LayoutMode;
}

export interface GameCallbacks {
  onHudUpdate: (state: HudState) => void;
  onBanner: (text: string, tone: 'cyan' | 'gold' | 'magenta' | 'crimson') => void;
  onScorePunch: () => void;
  onSaveRequested: (reason: 'milestone' | 'pause' | 'gameover', score: number, bestScore: number, distance: number, crystals: number) => void;
  onFirstFrameRendered: () => void;
}

export const LANE_WIDTH = 3.4;
export const LANES: readonly LaneIndex[] = [-1, 0, 1];
export const HIGHWAY_HALF_WIDTH = 5.65;

export const BASE_SPEED = 36;
export const MAX_SPEED = 78;
export const SPEED_ACCEL_PER_SEC = 0.62;

export const SHIP_BASE_Y = 0.72;
export const JUMP_VELOCITY = 15.2;
export const JUMP_GRAVITY = 42.0;

export const SPAWN_Z = -182;
export const DESPAWN_Z = 18;

export const MAGNET_DURATION_SEC = 8.0;
export const COMBO_TIMEOUT_SEC = 3.8;
export const MAX_COMBO = 8;

export function laneToX(lane: LaneIndex): number {
  return lane * LANE_WIDTH;
}
