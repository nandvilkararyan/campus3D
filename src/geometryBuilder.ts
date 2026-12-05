import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { WallCollider, WallSegment } from './types';

export interface BuiltWallsResult {
  solidGeometry: THREE.BufferGeometry;
  glassGeometry: THREE.BufferGeometry | null;
  trimGeometry: THREE.BufferGeometry | null;
  edgeGeometry: THREE.BufferGeometry;
  colliders: WallCollider[];
}

/**
 * Helper to create a positioned BoxGeometry without mutating shared state.
 */
export function makeBox(
  w: number,
  h: number,
  d: number,
  cx: number,
  cy: number,
  cz: number,
  rotY = 0
): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rotY !== 0) g.rotateY(rotY);
  g.translate(cx, cy, cz);
  return g;
}

/**
 * Creates a horizontal polygonal floor slab extruded along Y, with optional cutout holes
 * (for stairwells and lift shafts).
 */
export function makePolygonSlab(
  pointsXZ: Array<[number, number]>,
  thickness: number,
  baseY: number,
  holesXZ: Array<Array<[number, number]>> = []
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  pointsXZ.forEach(([x, z], idx) => {
    if (idx === 0) shape.moveTo(x, z);
    else shape.lineTo(x, z);
  });
  shape.closePath();

  for (const holePts of holesXZ) {
    if (holePts.length < 3) continue;
    const hole = new THREE.Path();
    holePts.forEach(([x, z], idx) => {
      if (idx === 0) hole.moveTo(x, z);
      else hole.lineTo(x, z);
    });
    hole.closePath();
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
  });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, baseY + thickness, 0);
  return geo;
}

/**
 * Merges an array of BufferGeometries safely; returns null if empty.
 */
export function safeMerge(geos: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  if (geos.length === 0) return null;
  const normalized = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  const merged = mergeGeometries(normalized, false);
  for (const g of geos) g.dispose();
  return merged;
}

/**
 * Builds merged wall geometry, window glass, architectural trim (door frames, ajar door leaves,
 * window mullions & sunshades), crisp edges, and 2D capsule colliders.
 */
export function buildWallsFromSegments(
  segments: WallSegment[],
  baseY: number,
  defaultHeight = 3.55,
  defaultThickness = 0.26
): BuiltWallsResult {
  const solidParts: THREE.BufferGeometry[] = [];
  const glassParts: THREE.BufferGeometry[] = [];
  const trimParts: THREE.BufferGeometry[] = [];
  const colliders: WallCollider[] = [];

  for (const seg of segments) {
    const dx = seg.x2 - seg.x1;
    const dz = seg.z2 - seg.z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.01) continue;

    const angle = Math.atan2(dx, dz);
    const wallH = seg.height ?? defaultHeight;
    const thick = seg.thickness ?? defaultThickness;
    // Unit tangent (along wall) and normal (perpendicular in XZ)
    const tx = dx / len;
    const tz = dz / len;
    const nx = tz;
    const nz = -tx;

    const doors = [...(seg.doorOpenings ?? [])].sort((a, b) => a.t - b.t);
    const spans: Array<{ t0: number; t1: number; isDoor: boolean; doorH: number }> = [];

    let cursor = 0;
    for (const door of doors) {
      const halfT = (door.width * 0.5) / len;
      const d0 = Math.max(0, door.t - halfT);
      const d1 = Math.min(1, door.t + halfT);
      if (d0 > cursor + 0.002) {
        spans.push({ t0: cursor, t1: d0, isDoor: false, doorH: 0 });
      }
      spans.push({ t0: d0, t1: d1, isDoor: true, doorH: door.height ?? 2.35 });
      cursor = d1;
    }
    if (cursor < 1 - 0.002) {
      spans.push({ t0: cursor, t1: 1, isDoor: false, doorH: 0 });
    }

    for (const sp of spans) {
      const spLen = (sp.t1 - sp.t0) * len;
      if (spLen < 0.02) continue;
      const midT = (sp.t0 + sp.t1) * 0.5;
      const mx = seg.x1 + dx * midT;
      const mz = seg.z1 + dz * midT;

      if (sp.isDoor) {
        const lintelH = wallH - sp.doorH;
        if (lintelH > 0.05) {
          solidParts.push(
            makeBox(thick, lintelH, spLen, mx, baseY + sp.doorH + lintelH * 0.5, mz, angle)
          );
        }

        // Architectural Door Frame (2 jambs + top frame) + ajar door leaf for interior/standard doors
        if (spLen <= 2.45 && sp.doorH >= 2.0) {
          const jThick = thick + 0.04;
          const j1x = seg.x1 + dx * sp.t0 + tx * 0.03;
          const j1z = seg.z1 + dz * sp.t0 + tz * 0.03;
          const j2x = seg.x1 + dx * sp.t1 - tx * 0.03;
          const j2z = seg.z1 + dz * sp.t1 - tz * 0.03;
          trimParts.push(makeBox(jThick, sp.doorH, 0.06, j1x, baseY + sp.doorH * 0.5, j1z, angle));
          trimParts.push(makeBox(jThick, sp.doorH, 0.06, j2x, baseY + sp.doorH * 0.5, j2z, angle));
          trimParts.push(makeBox(jThick, 0.07, spLen, mx, baseY + sp.doorH - 0.035, mz, angle));

          // Slightly ajar door leaf (hinged on j1, swung 35 deg so it never blocks Walk Mode!)
          const leafW = Math.min(spLen - 0.1, 1.05);
          const swingAng = angle + 0.62;
          const ldx = Math.sin(swingAng);
          const ldz = Math.cos(swingAng);
          trimParts.push(
            makeBox(
              0.045,
              sp.doorH - 0.08,
              leafW,
              j1x + ldx * (leafW * 0.5),
              baseY + (sp.doorH - 0.08) * 0.5,
              j1z + ldz * (leafW * 0.5),
              swingAng
            )
          );
        }
      } else {
        if (seg.isWindowWall && spLen > 1.3 && wallH >= 2.6) {
          const sillH = 0.92;
          const winH = 1.62;
          const topH = wallH - sillH - winH;
          solidParts.push(makeBox(thick, sillH, spLen, mx, baseY + sillH * 0.5, mz, angle));
          if (topH > 0.05) {
            solidParts.push(
              makeBox(thick, topH, spLen, mx, baseY + sillH + winH + topH * 0.5, mz, angle)
            );
          }
          glassParts.push(
            makeBox(thick * 0.28, winH, spLen - 0.06, mx, baseY + sillH + winH * 0.5, mz, angle)
          );

          // Window Sill, Header Frame & Vertical Mullions every ~2.2m
          trimParts.push(makeBox(thick + 0.08, 0.07, spLen, mx, baseY + sillH + 0.02, mz, angle));
          trimParts.push(
            makeBox(thick + 0.08, 0.07, spLen, mx, baseY + sillH + winH - 0.02, mz, angle)
          );
          // Exterior concrete sun-breaker chajja overhang (characteristic of Indian campus buildings)
          trimParts.push(
            makeBox(
              0.42,
              0.08,
              spLen - 0.1,
              mx - nx * (thick * 0.5 + 0.18),
              baseY + sillH + winH + 0.08,
              mz - nz * (thick * 0.5 + 0.18),
              angle
            )
          );

          const mullionCount = Math.max(1, Math.floor(spLen / 2.2));
          for (let m = 1; m <= mullionCount; m++) {
            const mt = m / (mullionCount + 1);
            const mmx = seg.x1 + dx * (sp.t0 + (sp.t1 - sp.t0) * mt);
            const mmz = seg.z1 + dz * (sp.t0 + (sp.t1 - sp.t0) * mt);
            trimParts.push(
              makeBox(thick * 0.55, winH, 0.06, mmx, baseY + sillH + winH * 0.5, mmz, angle)
            );
          }
        } else {
          solidParts.push(makeBox(thick, wallH, spLen, mx, baseY + wallH * 0.5, mz, angle));
        }

        colliders.push({
          x1: seg.x1 + dx * sp.t0,
          z1: seg.z1 + dz * sp.t0,
          x2: seg.x1 + dx * sp.t1,
          z2: seg.z1 + dz * sp.t1,
          halfThick: thick * 0.5,
        });
      }
    }
  }

  const solidGeometry = safeMerge(solidParts) ?? new THREE.BoxGeometry(0.01, 0.01, 0.01);
  const glassGeometry = safeMerge(glassParts);
  const trimGeometry = safeMerge(trimParts);
  const edgeGeometry = new THREE.EdgesGeometry(solidGeometry, 28);

  return { solidGeometry, glassGeometry, trimGeometry, edgeGeometry, colliders };
}
