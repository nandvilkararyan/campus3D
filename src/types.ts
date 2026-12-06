export type ConcreteFloorId = 'G' | '1' | '2' | '3' | '4' | '5' | '6';
export type FloorId = 'all' | ConcreteFloorId;
export type NavMode = 'orbit' | 'walk';
export type ThemeMode = 'realistic' | 'blueprint' | 'night';
export type RouteMode = 'stairs' | 'elevator';

export interface WallSegment {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  thickness?: number;
  height?: number;
  isWindowWall?: boolean;
  isCorridorPartition?: boolean;
  doorOpenings?: Array<{
    /** Normalized position 0..1 along the wall */
    t: number;
    /** Width of the doorway in meters */
    width: number;
    /** Height of the doorway in meters */
    height?: number;
  }>;
}

export interface WallCollider {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  halfThick: number;
}

export interface DoorDef {
  hingeX: number;
  baseY: number;
  hingeZ: number;
  baseAngle: number;
  width: number;
  height: number;
}

export interface RoomDef {
  id: string;
  name: string;
  category:
    | 'building'
    | 'classroom'
    | 'lab'
    | 'office'
    | 'lounge'
    | 'transit'
    | 'studio'
    | 'library'
    | 'utility'
    | 'parking';
  floor: FloorId;
  /** Center X, Y (base), Z in world meters */
  x: number;
  y: number;
  z: number;
  /** Optional area from architect schedule (sq.m) */
  areaSqm?: number;
  /** Camera offset when focusing in Orbit mode */
  focusDistance?: number;
  /** Whether this is a vertical transit zone (stairs/elevator) */
  transitType?: 'stairs' | 'elevator';
}

export interface FloorGroupData {
  floor: ConcreteFloorId;
  baseY: number;
  height: number;
  colliders: WallCollider[];
}

export interface RouteWaypoint {
  x: number;
  y: number;
  z: number;
  floor: ConcreteFloorId;
  instruction?: string;
}

export interface RouteResult {
  fromRoom: RoomDef;
  toRoom: RoomDef;
  points: RouteWaypoint[];
  distanceMeters: number;
  estimatedSeconds: number;
  stepsSummary: string[];
}
