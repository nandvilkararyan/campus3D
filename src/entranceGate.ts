import * as THREE from 'three';
import { makeBox, safeMerge } from './geometryBuilder';
import type { ThemeMode } from './types';

export interface EntranceGateRefs {
  applyTheme: (theme: ThemeMode) => void;
}

/**
 * Builds the perpendicular southern approach road, stone entrance plaza apron,
 * perimeter compound wall, monumental main entrance gate with guard booth,
 * and the exterior monolith stone banner with its landscaped planter bed.
 */
export function buildEntranceApproachAndGate(
  campusGroup: THREE.Group,
  edgeMat: THREE.LineBasicMaterial,
  silverMetalMat: THREE.Material
): EntranceGateRefs {
  const gateMats = {
    brick: new THREE.MeshLambertMaterial({ color: 0x8f4c3a }),
    stone: new THREE.MeshLambertMaterial({ color: 0xe6decb }),
    paver: new THREE.MeshLambertMaterial({ color: 0xc5b8a3 }),
    iron: new THREE.MeshLambertMaterial({ color: 0x262b33 }),
    navy: new THREE.MeshLambertMaterial({ color: 0x132642 }),
    soil: new THREE.MeshLambertMaterial({ color: 0x3b2f24 }),
    shrub: new THREE.MeshLambertMaterial({ color: 0x367527 }),
    lampGlow: new THREE.MeshBasicMaterial({ color: 0xfff3d1 }),
    roof: new THREE.MeshLambertMaterial({ color: 0x38414d }),
  };

  // 1. Stone-Paver Entrance Threshold & Exterior Banner Apron (Z = 85.5..98.5)
  // Connects seamlessly where the vertical asphalt road stops at Z = 85.5.
  const paverGeo = safeMerge([
    makeBox(11.4, 0.055, 13.0, 35.4, 0.008, 92.0),
    makeBox(12.2, 0.055, 5.2, 23.8, 0.008, 96.2),
  ])!;
  const paverMesh = new THREE.Mesh(paverGeo, gateMats.paver);
  paverMesh.receiveShadow = true;
  campusGroup.add(paverMesh);
  campusGroup.add(new THREE.LineSegments(new THREE.EdgesGeometry(paverGeo, 25), edgeMat));

  // 2. Perimeter Compound Wall Wings (Z = 91.0) flanking the Main Gate
  const wallParts: THREE.BufferGeometry[] = [];
  const brickParts: THREE.BufferGeometry[] = [];
  const stoneParts: THREE.BufferGeometry[] = [];
  const ironParts: THREE.BufferGeometry[] = [];

  const addCompoundSpan = (x1: number, x2: number, z: number) => {
    const len = x2 - x1;
    const cx = (x1 + x2) * 0.5;
    // Lower masonry wall + stone coping
    wallParts.push(makeBox(len, 1.95, 0.36, cx, 0.975, z));
    stoneParts.push(makeBox(len + 0.1, 0.14, 0.44, cx, 1.98, z));
    // Upper wrought-iron grille rail
    ironParts.push(makeBox(len, 0.06, 0.06, cx, 2.85, z));
    ironParts.push(makeBox(len, 0.05, 0.05, cx, 2.15, z));
    for (let px = x1 + 0.45; px < x2 - 0.3; px += 0.45) {
      ironParts.push(makeBox(0.04, 0.84, 0.04, px, 2.47, z));
    }
    // Brick pilasters every ~6.5m
    const numBays = Math.max(1, Math.round(len / 6.5));
    for (let i = 0; i <= numBays; i++) {
      const bx = x1 + (len * i) / numBays;
      brickParts.push(makeBox(0.62, 2.95, 0.62, bx, 1.475, z));
      stoneParts.push(makeBox(0.76, 0.16, 0.76, bx, 3.03, z));
    }
  };

  addCompoundSpan(-6, 26.2, 91.0);
  addCompoundSpan(44.6, 59.0, 91.0);

  // 3. Massive Main Entrance Gate Portal (Centered at X = 35.4, Z = 91.0)
  // Twin Main Carriageway Piers (X = 29.8 and X = 41.0 -> 9.4m clear carriageway)
  for (const px of [29.8, 41.0]) {
    stoneParts.push(makeBox(2.25, 0.75, 2.25, px, 0.375, 91.0));
    brickParts.push(makeBox(1.85, 5.2, 1.85, px, 3.35, 91.0));
    // Decorative sandstone bands on piers
    stoneParts.push(makeBox(1.98, 0.24, 1.98, px, 2.4, 91.0));
    stoneParts.push(makeBox(1.98, 0.24, 1.98, px, 4.4, 91.0));
    stoneParts.push(makeBox(2.3, 0.42, 2.3, px, 6.16, 91.0));
    brickParts.push(makeBox(1.5, 0.5, 1.5, px, 6.62, 91.0));
    stoneParts.push(makeBox(1.75, 0.2, 1.75, px, 6.95, 91.0));
  }

  // Outer Pedestrian Gate Piers (X = 26.4 and X = 44.4)
  for (const px of [26.4, 44.4]) {
    stoneParts.push(makeBox(1.5, 0.55, 1.5, px, 0.275, 91.0));
    brickParts.push(makeBox(1.22, 3.9, 1.22, px, 2.5, 91.0));
    stoneParts.push(makeBox(1.48, 0.26, 1.48, px, 4.58, 91.0));
  }

  // Reusable wrought-iron swing gate leaf helper
  const addSwingGateLeaf = (
    hingeX: number,
    hingeZ: number,
    dirX: number,
    angleY: number,
    leafW: number,
    leafH: number,
    bars: number
  ) => {
    const cos = Math.cos(angleY);
    const sin = Math.sin(angleY);
    const toW = (lx: number, lz: number): [number, number] => [
      hingeX + lx * cos + lz * sin,
      hingeZ - lx * sin + lz * cos,
    ];
    const [cx, cz] = toW(dirX * (leafW * 0.5), 0);
    for (const ry of [0.35, leafH * 0.5 + 0.1, leafH]) {
      ironParts.push(makeBox(leafW, 0.08, 0.08, cx, ry, cz, angleY));
    }
    for (let i = 0; i <= bars; i++) {
      const lx = dirX * (0.1 + ((leafW - 0.2) * i) / bars);
      const [bx, bz] = toW(lx, 0);
      ironParts.push(makeBox(0.05, leafH + 0.18, 0.05, bx, leafH * 0.5 + 0.15, bz, angleY));
    }
  };

  // Side Pedestrian Gate Beams & Open Iron Doors (X = 27.0..28.9 and 41.9..43.8)
  stoneParts.push(makeBox(2.3, 0.45, 1.0, 28.1, 3.85, 91.0));
  stoneParts.push(makeBox(2.3, 0.45, 1.0, 42.7, 3.85, 91.0));
  addSwingGateLeaf(27.15, 90.75, 1, 1.05, 1.55, 2.55, 5);
  addSwingGateLeaf(43.65, 90.75, -1, -1.05, 1.55, 2.55, 5);

  // Monumental Overhead Gate Canopy / Architrave (X = 26.2..44.6, Y = 5.45..6.85)
  stoneParts.push(makeBox(18.6, 0.42, 2.6, 35.4, 5.6, 91.0));
  stoneParts.push(makeBox(18.9, 0.28, 2.85, 35.4, 6.82, 91.0));
  // Central architectural pediment block above canopy
  brickParts.push(makeBox(8.6, 0.8, 2.0, 35.4, 7.36, 91.0));
  stoneParts.push(makeBox(9.1, 0.22, 2.25, 35.4, 7.86, 91.0));

  const fasciaGeo = makeBox(15.2, 0.92, 2.42, 35.4, 6.24, 91.0);
  const fasciaMesh = new THREE.Mesh(fasciaGeo, gateMats.navy);
  fasciaMesh.castShadow = true;
  campusGroup.add(fasciaMesh);
  campusGroup.add(new THREE.LineSegments(new THREE.EdgesGeometry(fasciaGeo, 25), edgeMat));

  // Decorative Pier Lamp Globes
  const lampParts: THREE.BufferGeometry[] = [];
  for (const px of [26.4, 29.8, 41.0, 44.4]) {
    const ly = px === 29.8 || px === 41.0 ? 7.35 : 4.98;
    const globe = new THREE.SphereGeometry(0.28, 12, 10);
    globe.translate(px, ly, 91.0);
    lampParts.push(globe);
  }
  const lampMesh = new THREE.Mesh(safeMerge(lampParts)!, gateMats.lampGlow);
  campusGroup.add(lampMesh);

  // Tall Wrought-Iron Double Carriageway Gate Leaves (Swung Open Inward)
  addSwingGateLeaf(30.75, 90.6, 1, 1.25, 4.35, 3.25, 12);
  addSwingGateLeaf(40.05, 90.6, -1, -1.25, 4.35, 3.25, 12);

  // 4. Security Guard Booth (just inside the right gate pier at X = 43.3, Z = 87.2)
  wallParts.push(makeBox(2.7, 2.55, 2.5, 43.3, 1.275, 87.2));
  const boothRoofGeo = makeBox(3.3, 0.18, 3.0, 43.3, 2.64, 87.2);
  const boothRoofMesh = new THREE.Mesh(boothRoofGeo, gateMats.roof);
  boothRoofMesh.castShadow = true;
  campusGroup.add(boothRoofMesh);
  // Window frames on guard booth
  ironParts.push(makeBox(0.08, 1.05, 1.4, 41.94, 1.5, 87.2));
  ironParts.push(makeBox(1.5, 1.05, 0.08, 43.3, 1.5, 88.46));

  // Merge gate & compound wall assemblies
  const brickGeo = safeMerge(brickParts)!;
  const brickMesh = new THREE.Mesh(brickGeo, gateMats.brick);
  brickMesh.castShadow = true;
  brickMesh.receiveShadow = true;
  campusGroup.add(brickMesh);
  campusGroup.add(new THREE.LineSegments(new THREE.EdgesGeometry(brickGeo, 25), edgeMat));

  const stoneGeo = safeMerge(stoneParts)!;
  const stoneMesh = new THREE.Mesh(stoneGeo, gateMats.stone);
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;
  campusGroup.add(stoneMesh);
  campusGroup.add(new THREE.LineSegments(new THREE.EdgesGeometry(stoneGeo, 25), edgeMat));

  const compWallGeo = safeMerge(wallParts)!;
  const compWallMesh = new THREE.Mesh(compWallGeo, gateMats.stone);
  compWallMesh.castShadow = true;
  compWallMesh.receiveShadow = true;
  campusGroup.add(compWallMesh);
  campusGroup.add(new THREE.LineSegments(new THREE.EdgesGeometry(compWallGeo, 25), edgeMat));

  const ironGeo = safeMerge(ironParts)!;
  const ironMesh = new THREE.Mesh(ironGeo, gateMats.iron);
  ironMesh.castShadow = true;
  campusGroup.add(ironMesh);

  // 5. Exterior Stone Banner Monolith & Landscaped Planter (Outside Entrance Gate, Left Side)
  // Positioned at X = 23.6, Z = 94.8 facing +Z so its "MAIN ENTRANCE" arrow points right at the gate!
  const bannerPlanterGeo = safeMerge([
    makeBox(9.3, 0.5, 1.5, 23.6, 0.25, 95.12),
    makeBox(9.5, 0.1, 1.65, 23.6, 0.53, 95.12),
  ])!;
  const bannerPlanterMesh = new THREE.Mesh(bannerPlanterGeo, gateMats.stone);
  bannerPlanterMesh.castShadow = true;
  bannerPlanterMesh.receiveShadow = true;
  campusGroup.add(bannerPlanterMesh);
  campusGroup.add(new THREE.LineSegments(new THREE.EdgesGeometry(bannerPlanterGeo, 25), edgeMat));

  // Soil strip & landscape uplights inside the planter bed
  const soilMesh = new THREE.Mesh(makeBox(9.05, 0.08, 0.72, 23.6, 0.54, 95.46), gateMats.soil);
  campusGroup.add(soilMesh);

  const shrubParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 11; i++) {
    const sx = 19.6 + i * 0.8;
    const rad = 0.26 + ((i * 7) % 3) * 0.05;
    const bush = new THREE.IcosahedronGeometry(rad, 1);
    bush.scale(1.15, 0.82, 0.95);
    bush.translate(sx, 0.68, 95.48);
    shrubParts.push(bush);
  }
  const shrubMesh = new THREE.Mesh(safeMerge(shrubParts)!, gateMats.shrub);
  shrubMesh.castShadow = true;
  campusGroup.add(shrubMesh);

  const uplightParts: THREE.BufferGeometry[] = [];
  for (const lx of [20.4, 22.0, 23.6, 25.2, 26.8]) {
    uplightParts.push(makeBox(0.11, 0.16, 0.11, lx, 0.64, 95.62, 0));
  }
  campusGroup.add(new THREE.Mesh(safeMerge(uplightParts)!, gateMats.iron));

  // Massive Stone Monolith Slab (8.88m x 2.94m x 0.48m; 8.80m x 2.88m artwork => 3.06:1)
  const monolithGeo = makeBox(8.92, 2.98, 0.48, 23.6, 2.07, 94.74);
  const monolithMesh = new THREE.Mesh(monolithGeo, gateMats.navy);
  monolithMesh.castShadow = true;
  monolithMesh.receiveShadow = true;
  campusGroup.add(monolithMesh);
  campusGroup.add(new THREE.LineSegments(new THREE.EdgesGeometry(monolithGeo, 25), edgeMat));

  // Brushed stainless-steel top cap & left crest collar bars (matching reference photo)
  const metalTrimGeo = safeMerge([
    makeBox(8.96, 0.07, 0.52, 23.6, 3.59, 94.74),
    makeBox(1.86, 0.1, 0.1, 20.36, 3.51, 95.01),
    makeBox(1.86, 0.1, 0.1, 20.36, 0.63, 95.01),
  ])!;
  const metalTrimMesh = new THREE.Mesh(metalTrimGeo, silverMetalMat);
  metalTrimMesh.castShadow = true;
  campusGroup.add(metalTrimMesh);

  const gateBannerTex = new THREE.TextureLoader().load('/assets/gate-stone-banner.jpg');
  gateBannerTex.colorSpace = THREE.SRGBColorSpace;
  gateBannerTex.anisotropy = 4;
  const gateBannerMat = new THREE.MeshBasicMaterial({ map: gateBannerTex });
  const gateBannerMesh = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 2.88), gateBannerMat);
  gateBannerMesh.position.set(23.6, 2.07, 94.99);
  campusGroup.add(gateBannerMesh);

  const applyTheme = (theme: ThemeMode) => {
    if (theme === 'realistic') {
      gateMats.brick.color.setHex(0x8f4c3a);
      gateMats.stone.color.setHex(0xe6decb);
      gateMats.paver.color.setHex(0xc5b8a3);
      gateMats.iron.color.setHex(0x262b33);
      gateMats.navy.color.setHex(0x132642);
      gateMats.soil.color.setHex(0x3b2f24);
      gateMats.shrub.color.setHex(0x367527);
      gateMats.lampGlow.color.setHex(0xfff3d1);
      gateMats.roof.color.setHex(0x38414d);
      shrubMesh.visible = true;
      soilMesh.visible = true;
    } else if (theme === 'night') {
      gateMats.brick.color.setHex(0x132b54);
      gateMats.stone.color.setHex(0x183668);
      gateMats.paver.color.setHex(0x0f254a);
      gateMats.iron.color.setHex(0x38bdf8);
      gateMats.navy.color.setHex(0x0b1c3a);
      gateMats.roof.color.setHex(0x143060);
      gateMats.lampGlow.color.setHex(0x7dd3fc);
      shrubMesh.visible = false;
      soilMesh.visible = false;
    } else {
      gateMats.brick.color.setHex(0xdce6f5);
      gateMats.stone.color.setHex(0xffffff);
      gateMats.paver.color.setHex(0xe7eef8);
      gateMats.iron.color.setHex(0x335387);
      gateMats.navy.color.setHex(0x16325c);
      gateMats.roof.color.setHex(0xc8d8ef);
      gateMats.lampGlow.color.setHex(0xffffff);
      shrubMesh.visible = false;
      soilMesh.visible = false;
    }
  };

  return { applyTheme };
}
