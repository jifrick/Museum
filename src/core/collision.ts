import type { WingId } from '../types/museum';

export interface RectBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface CircleBounds {
  cx: number;
  cz: number;
  radius: number;
}

const WALKABLE_RECTS: RectBounds[] = [
  // Exterior Courtyard Plaza
  { minX: -38, maxX: 38, minZ: 17.5, maxZ: 72 },
  // Central Rotunda Foyer
  { minX: -17.5, maxX: 17.5, minZ: -12.5, maxZ: 12.5 },
  // Wing 1 Corridor & Gallery (Family)
  { minX: -23.5, maxX: -17.0, minZ: -2.7, maxZ: 2.7 },
  { minX: -46.4, maxX: -23.4, minZ: -10.4, maxZ: 10.4 },
  // Wing 2 Entry Corridor (Love)
  { minX: -13.2, maxX: -7.8, minZ: -19.5, maxZ: -12.0 },
  // Wing 3 Corridor & Gallery (Friends)
  { minX: 7.8, maxX: 13.2, minZ: -19.5, maxZ: -12.0 },
  { minX: 4.0, maxX: 25.0, minZ: -44.0, maxZ: -19.0 },
  // Wing 4 Corridor & Gallery (Journey)
  { minX: 17.0, maxX: 23.5, minZ: -2.7, maxZ: 2.7 },
  { minX: 23.4, maxX: 48.4, minZ: -11.4, maxZ: 11.4 }
];

const VESTIBULE_RECT: RectBounds = {
  minX: -2.7,
  maxX: 2.7,
  minZ: 12.0,
  maxZ: 18.2
};

// Wing 2 curved circular pavilion
const WING2_CIRCLE: CircleBounds = {
  cx: -10.5,
  cz: -30.0,
  radius: 10.95
};

// Solid furniture, plinths, glass monoliths, and freestanding divider walls
const OBSTACLE_BOXES: RectBounds[] = [
  // Plaza exhibition totem (left)
  { minX: -12.8, maxX: -9.8, minZ: 27.6, maxZ: 30.1 },
  // Rotunda central sculptural plinth & benches
  { minX: -1.4, maxX: 1.4, minZ: -6.9, maxZ: -4.1 },
  { minX: -11.8, maxX: -8.2, minZ: 4.8, maxZ: 6.4 },
  { minX: 8.2, maxX: 11.8, minZ: 4.8, maxZ: 6.4 },
  // Wing 1 central museum bench
  { minX: -36.8, maxX: -33.2, minZ: -1.8, maxZ: 1.8 },
  // Wing 2 central minimalist pedestal
  { minX: -11.35, maxX: -9.65, minZ: -30.85, maxZ: -29.15 },
  // Wing 3 three freestanding glass monolith walls + sculptural cubes
  { minX: 12.9, maxX: 17.5, minZ: -25.4, maxZ: -24.6 },
  { minX: 8.5, maxX: 13.1, minZ: -32.4, maxZ: -31.6 },
  { minX: 13.9, maxX: 18.5, minZ: -39.2, maxZ: -38.4 },
  { minX: 18.6, maxX: 20.4, minZ: -29.2, maxZ: -27.4 },
  { minX: 7.4, maxX: 9.2, minZ: -36.2, maxZ: -34.4 },
  // Wing 4 two freestanding divider walls + terracotta bench
  { minX: 34.0, maxX: 35.0, minZ: -8.3, maxZ: -1.9 },
  { minX: 40.7, maxX: 41.7, minZ: 1.9, maxZ: 8.3 },
  { minX: 31.8, maxX: 35.6, minZ: 4.4, maxZ: 5.9 }
];

function pointInRect(x: number, z: number, r: RectBounds): boolean {
  return x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ;
}

function pointInCircle(x: number, z: number, c: CircleBounds): boolean {
  const dx = x - c.cx;
  const dz = z - c.cz;
  return dx * dx + dz * dz <= c.radius * c.radius;
}

export function isPointWalkable(x: number, z: number, isUnlocked: boolean): boolean {
  const inRect =
    WALKABLE_RECTS.some((r) => pointInRect(x, z, r)) ||
    (isUnlocked && pointInRect(x, z, VESTIBULE_RECT)) ||
    pointInCircle(x, z, WING2_CIRCLE);

  if (!inRect) return false;

  for (const box of OBSTACLE_BOXES) {
    if (pointInRect(x, z, box)) {
      return false;
    }
  }
  return true;
}

/**
 * Resolves smooth wall & obstacle sliding on the flat Y=0 plane.
 */
export function resolveMovement(
  curX: number,
  curZ: number,
  nextX: number,
  nextZ: number,
  isUnlocked: boolean
): [number, number] {
  if (isPointWalkable(nextX, nextZ, isUnlocked)) {
    return [nextX, nextZ];
  }

  // Try X slide
  if (isPointWalkable(nextX, curZ, isUnlocked)) {
    return [nextX, curZ];
  }

  // Try Z slide
  if (isPointWalkable(curX, nextZ, isUnlocked)) {
    return [curX, nextZ];
  }

  // Smooth tangential slide along Wing 2 circular gallery wall
  const dx = nextX - WING2_CIRCLE.cx;
  const dz = nextZ - WING2_CIRCLE.cz;
  const dist = Math.hypot(dx, dz);
  if (curZ < -18 && curX < 1.5 && dist > WING2_CIRCLE.radius) {
    const clampedX = WING2_CIRCLE.cx + (dx / dist) * (WING2_CIRCLE.radius - 0.02);
    const clampedZ = WING2_CIRCLE.cz + (dz / dist) * (WING2_CIRCLE.radius - 0.02);
    if (isPointWalkable(clampedX, clampedZ, isUnlocked)) {
      return [clampedX, clampedZ];
    }
  }

  return [curX, curZ];
}

export function isInEntranceProximity(x: number, z: number): boolean {
  return Math.abs(x) <= 6.5 && z >= 16.5 && z <= 23.2;
}

export function detectWingAtPosition(x: number, z: number): WingId {
  if (z >= 16.8) return 'plaza';
  if (x <= -21.0 && Math.abs(z) <= 12.5) return 'family';
  if (x <= 1.8 && z <= -16.2) return 'love';
  if (x >= 2.2 && z <= -16.2) return 'friends';
  if (x >= 21.0 && Math.abs(z) <= 13.0) return 'journey';
  return 'rotunda';
}

