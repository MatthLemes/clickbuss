export enum GameState {
  START = 'START',
  PLAYING = 'PLAYING',
  WIN = 'WIN',
  LOSE = 'LOSE',
}

export enum LevelPhase {
  SAO_PAULO = 'SAO_PAULO',
  HIGHWAY = 'HIGHWAY',
  RIO = 'RIO',
}

export interface Entity {
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  vy: number;
  type: 'fan' | 'hater';
  id: string;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}
