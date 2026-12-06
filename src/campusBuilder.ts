import * as THREE from 'three';
import { buildWallsFromSegments, makeBox, makePolygonSlab, safeMerge } from './geometryBuilder';
import {
  CAMPUS_ROOMS,
  diagPt,
  FLOOR_HEIGHT,
  FLOOR_ORDER,
  getFloorBaseY,
  getFloorSlabDefs,
  getFloorSlabsXZ,
  getFloorWalls,
  swPt,
} from './campusData';
import type { ConcreteFloorId, FloorGroupData, ThemeMode } from './types';

export interface InteractiveDoor {
  id: string;
  floor: ConcreteFloorId;
  pivot: THREE.Group;
  mesh: THREE.Mesh;
  baseAngle: number;
  isOpen: boolean;
  x: number;
  y: number;
  z: number;
}

export interface InteractiveHotspot {
  roomId: string;
  floor: ConcreteFloorId;
  group: THREE.Group;
  ring: THREE.Mesh;
  hitMesh: THREE.Mesh;
}

export interface CampusSceneRefs {
  campusGroup: THREE.Group;
  buildingGroup: THREE.Group;
  floorGroups: Record<ConcreteFloorId, THREE.Group>;
  interiorGroups: Record<ConcreteFloorId, THREE.Group>;
  roofGroup: THREE.Group;
  floorData: Record<ConcreteFloorId, FloorGroupData>;
  doors: InteractiveDoor[];
  hotspots: InteractiveHotspot[];
  doorMat: THREE.MeshLambertMaterial;
  doorHoverMat: THREE.MeshLambertMaterial;
  hotspotMat: THREE.MeshBasicMaterial;
  applyTheme: (theme: ThemeMode, scene: THREE.Scene) => void;
}

/**
 * Builds a structurally sound 2-flight Dog-Leg (Switchback) Staircase with
 * mid-floor landing, solid waist slab thickness, and guardrails/handrails.
 */
function appendDogLegStair(
  stairParts: THREE.BufferGeometry[],
  railParts: THREE.BufferGeometry[],
  cx: number,
  cz: number,
  baseY: number,
  floorH: number,
  rotY: number,
  totalW: number,
  totalLen: number
) {
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const toWorld = (lx: number, lz: number): [number, number] => [
    cx + lx * cos + lz * sin,
    cz - lx * sin + lz * cos,
  ];

  const halfH = floorH * 0.5; // 1.9m
  const stepsPerFlight = 10;
  const riser = halfH / stepsPerFlight; // 0.19m
  const landingDepth = 1.35;
  const flightLen = totalLen - landingDepth - 0.3;
  const tread = flightLen / stepsPerFlight;
  const laneW = totalW * 0.44;
  const laneOffset = totalW * 0.255;
  const startZ = totalLen * 0.5 - 0.15;
  const midZ = startZ - flightLen;

  // Lower Flight (going -Z on left lane)
  for (let s = 0; s < stepsPerFlight; s++) {
    const sy = baseY + (s + 0.5) * riser;
    const sz = startZ - (s + 0.5) * tread;
    const [wx, wz] = toWorld(-laneOffset, sz);
    // Step block with structural waist thickness (~0.36m)
    const blockH = Math.min(sy - baseY + 0.18, riser + 0.28);
    stairParts.push(makeBox(laneW, blockH, tread + 0.04, wx, sy + riser * 0.5 - blockH * 0.5, wz, rotY));
  }

  // Mid-Landing Concrete Slab + Support Beam at +halfH
  const [lmx, lmz] = toWorld(0, midZ - landingDepth * 0.5);
  stairParts.push(makeBox(totalW, 0.22, landingDepth, lmx, baseY + halfH - 0.05, lmz, rotY));

  // Upper Flight (returning +Z on right lane)
  for (let s = 0; s < stepsPerFlight; s++) {
    const sy = baseY + halfH + (s + 0.5) * riser;
    const sz = midZ + (s + 0.5) * tread;
    const [wx, wz] = toWorld(laneOffset, sz);
    const blockH = riser + 0.28;
    stairParts.push(makeBox(laneW, blockH, tread + 0.04, wx, sy + riser * 0.5 - blockH * 0.5, wz, rotY));
  }

  // Central Balustrade Wall / Rail Posts + Landing Guardrail
  const railH = 0.92;
  const [c1x, c1z] = toWorld(0, startZ - flightLen * 0.5);
  railParts.push(makeBox(0.08, railH, flightLen, c1x, baseY + halfH + railH * 0.3, c1z, rotY));

  // Outer handrail posts along lower & upper flights
  for (let p = 0; p <= 4; p++) {
    const f = p / 4;
    const pz = startZ - f * flightLen;
    const [lx, lz] = toWorld(-laneOffset - laneW * 0.45, pz);
    railParts.push(makeBox(0.05, railH, 0.05, lx, baseY + f * halfH + railH * 0.5, lz, rotY));
    const [rx, rz] = toWorld(laneOffset + laneW * 0.45, pz);
    railParts.push(makeBox(0.05, railH, 0.05, rx, baseY + halfH + (1 - f) * halfH + railH * 0.5, rz, rotY));
  }

  // Mid-landing outer guardrail
  const [mlx, mlz] = toWorld(0, midZ - landingDepth + 0.06);
  railParts.push(makeBox(totalW - 0.1, railH, 0.06, mlx, baseY + halfH + railH * 0.5, mlz, rotY));
}

export function buildCampusScene(scene: THREE.Scene): CampusSceneRefs {
  const mats = {
    ground: new THREE.MeshLambertMaterial({ color: 0x4e8b29 }),
    lawn: new THREE.MeshLambertMaterial({ color: 0x5b9e31 }),
    walkway: new THREE.MeshLambertMaterial({ color: 0xa9563b }),
    road: new THREE.MeshLambertMaterial({ color: 0x4a5058 }),
    wall: new THREE.MeshLambertMaterial({ color: 0xe0d6c2 }),
    slab: new THREE.MeshLambertMaterial({ color: 0xd2cab9 }),
    ceilingBeam: new THREE.MeshLambertMaterial({ color: 0xc9c0ae }),
    corridor: new THREE.MeshLambertMaterial({ color: 0xc6beac }),
    glass: new THREE.MeshBasicMaterial({
      color: 0x2b3c4a,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
    trim: new THREE.MeshLambertMaterial({ color: 0x4d463c }),
    board: new THREE.MeshLambertMaterial({ color: 0x1c4a35 }),
    edge: new THREE.LineBasicMaterial({ color: 0x594f42, transparent: true, opacity: 0.45 }),
    lineLight: new THREE.LineBasicMaterial({ color: 0xe5e7eb, transparent: true, opacity: 0.75 }),
    furniture: new THREE.MeshLambertMaterial({ color: 0xb89060 }),
    seat: new THREE.MeshLambertMaterial({ color: 0x3b424c }),
    lightPanel: new THREE.MeshBasicMaterial({ color: 0xfffcf2 }),
    column: new THREE.MeshLambertMaterial({ color: 0xd8ceba }),
    treeCanopy: new THREE.MeshLambertMaterial({ color: 0x2f6e24 }),
    treeTrunk: new THREE.MeshLambertMaterial({ color: 0x543c2a }),
    stairs: new THREE.MeshLambertMaterial({ color: 0xc9c1b0 }),
    utility: new THREE.MeshLambertMaterial({ color: 0xc98b60 }),
    door: new THREE.MeshLambertMaterial({ color: 0x7e5333 }),
    doorHover: new THREE.MeshLambertMaterial({ color: 0x2563eb, emissive: 0x1d4ed8, emissiveIntensity: 0.35 }),
    hotspot: new THREE.MeshBasicMaterial({ color: 0x1d4ed8, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
    curb: new THREE.MeshLambertMaterial({ color: 0xffffff }),
    car: new THREE.MeshLambertMaterial({ color: 0xffffff }),
  };

  const campusGroup = new THREE.Group();
  const buildingGroup = new THREE.Group();
  const roofGroup = new THREE.Group();
  scene.add(campusGroup);
  campusGroup.add(buildingGroup);

  // 1. Site Ground, Sunlit Lawns & Architectural Grid
  const groundGeo = new THREE.PlaneGeometry(240, 160);
  groundGeo.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(groundGeo, mats.ground);
  ground.position.y = -0.05;
  ground.receiveShadow = true;
  campusGroup.add(ground);

  // Foreground Lawn (south of rainbow curb Z=22..38 & Courtyard lawn, matching the campus photo)
  const lawnParts = [
    makeBox(120, 0.04, 15.5, 1, -0.015, 29.8),
    makePolygonSlab(
      [
        [-35.0, -2.5],
        [-35.0, -17.5],
        diagPt(2, 3.8),
        diagPt(33, 3.8),
        [-2.5, 6.2],
        [1.5, 12.2],
        swPt(20.5, -2.0),
      ],
      0.04,
      -0.02
    ),
  ];
  const lawnMesh = new THREE.Mesh(safeMerge(lawnParts)!, mats.lawn);
  lawnMesh.receiveShadow = true;
  campusGroup.add(lawnMesh);

  const grid = new THREE.GridHelper(220, 55, 0x9fb4d6, 0xd6e1f2);
  grid.position.y = -0.03;
  grid.visible = false;
  campusGroup.add(grid);

  const siteLinePts: THREE.Vector3[] = [];
  const addRectLines = (x1: number, z1: number, x2: number, z2: number, y = 0.02) => {
    siteLinePts.push(
      new THREE.Vector3(x1, y, z1), new THREE.Vector3(x2, y, z1),
      new THREE.Vector3(x2, y, z1), new THREE.Vector3(x2, y, z2),
      new THREE.Vector3(x2, y, z2), new THREE.Vector3(x1, y, z2),
      new THREE.Vector3(x1, y, z2), new THREE.Vector3(x1, y, z1)
    );
  };
  addRectLines(-64, -44, 66, 46, 0.02);

  // 2. Campus Roads, Entry Plaza, Walkways & Parking
  const walkwayParts: THREE.BufferGeometry[] = [
    makePolygonSlab(
      [
        [-35.2, -2.0],
        [-35.2, -18.2],
        diagPt(0, 3.2),
        diagPt(33, 3.2),
        [-2.2, 6.5],
        [2.0, 13.0],
        swPt(21.5, -2.8),
      ],
      0.06,
      0.0
    ),
    makeBox(56, 0.06, 8.6, 26, 0.01, 17.3),
    makeBox(4.5, 0.06, 34, -51, 0.01, -14),
    // Main Ground Entrance Portico Steps (A' Wing South)
    makeBox(5.6, 0.14, 2.8, 35.4, 0.07, 14.3),
    makeBox(5.2, 0.14, 1.8, 35.4, 0.21, 13.8),
  ];
  campusGroup.add(new THREE.Mesh(safeMerge(walkwayParts)!, mats.walkway));

  // Main Entrance Canopy at Ground Floor (A' Wing South)
  const porticoCanopyGeo = safeMerge([
    makeBox(6.4, 0.22, 3.2, 35.4, 3.55, 14.5),
    makeBox(0.28, 3.5, 0.28, 32.5, 1.75, 15.8),
    makeBox(0.28, 3.5, 0.28, 38.3, 1.75, 15.8),
  ])!;
  const canopyMesh = new THREE.Mesh(porticoCanopyGeo, mats.wall);
  canopyMesh.castShadow = true;
  campusGroup.add(canopyMesh);
  campusGroup.add(new THREE.LineSegments(new THREE.EdgesGeometry(porticoCanopyGeo, 25), mats.edge));

  // Road & Side Parking Bays (keeping foreground green lawn clear!)
  const roadParts: THREE.BufferGeometry[] = [
    makeBox(128, 0.05, 9.0, 1, 0.005, 42),
    makeBox(26, 0.05, 12.0, -41, 0.005, 29),
    makeBox(14, 0.05, 6.5, 18, 0.005, 18.2),
  ];
  campusGroup.add(new THREE.Mesh(safeMerge(roadParts)!, mats.road));

  for (let i = 0; i < 4; i++) {
    const px = 12 + i * 3.2;
    siteLinePts.push(new THREE.Vector3(px, 0.04, 15.2), new THREE.Vector3(px, 0.04, 21.0));
  }
  for (let i = 0; i < 7; i++) {
    const px = -51 + i * 3.2;
    siteLinePts.push(new THREE.Vector3(px, 0.04, 23.2), new THREE.Vector3(px, 0.04, 28.2));
  }
  for (let rx = -58; rx < 62; rx += 6) {
    siteLinePts.push(new THREE.Vector3(rx, 0.04, 42), new THREE.Vector3(rx + 3.2, 0.04, 42));
  }

  // 3. Site Utilities (Generator & Pump Room)
  const [genX, genZ] = diagPt(26, -15.5);
  const [pumpX, pumpZ] = swPt(10, 15.0);
  const [rampX, rampZ] = swPt(18, 11.2);
  const utilGeo = safeMerge([
    makeBox(6.5, 2.6, 4.2, genX, 1.3, genZ, -(32 * Math.PI) / 180),
    makeBox(4.5, 2.4, 3.6, pumpX, 1.2, pumpZ, -(32 * Math.PI) / 180),
    makeBox(4.0, 0.3, 2.5, rampX, 0.15, rampZ, -(32 * Math.PI) / 180),
  ])!;
  const utilMesh = new THREE.Mesh(utilGeo, mats.utility);
  utilMesh.castShadow = true;
  utilMesh.receiveShadow = true;
  campusGroup.add(utilMesh);
  campusGroup.add(new THREE.LineSegments(new THREE.EdgesGeometry(utilGeo, 25), mats.edge));

  campusGroup.add(
    new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(siteLinePts), mats.lineLight)
  );

  // Reusable Instanced Geometries (Student Desks & Ceiling LED Light Panels)
  const deskUnitGeo = safeMerge([
    // Desk top + legs
    makeBox(1.25, 0.05, 0.5, 0, 0.74, 0),
    makeBox(0.05, 0.72, 0.44, -0.56, 0.36, 0),
    makeBox(0.05, 0.72, 0.44, 0.56, 0.36, 0),
    // Attached bench seat + backrest
    makeBox(1.2, 0.05, 0.34, 0, 0.44, 0.44),
    makeBox(1.2, 0.32, 0.04, 0, 0.62, 0.6),
  ])!;
  const lightPanelGeo = new THREE.BoxGeometry(1.2, 0.04, 0.45);
  const colGeo = new THREE.BoxGeometry(0.36, FLOOR_HEIGHT - 0.18, 0.36);

  // 4. Build All 7 Floors (G, 1F, 2F, 3F, 4F, 5F, 6F)
  const floorGroups = {} as Record<ConcreteFloorId, THREE.Group>;
  const interiorGroups = {} as Record<ConcreteFloorId, THREE.Group>;
  const floorData = {} as Record<ConcreteFloorId, FloorGroupData>;
  const doors: InteractiveDoor[] = [];
  const hotspots: InteractiveHotspot[] = [];
  const diagRot = -(32 * Math.PI) / 180;

  // Shared geometries for interactive doors & spatial hotspots (60fps instanced/shared!)
  const unitDoorGeo = new THREE.BoxGeometry(0.055, 1, 1);
  unitDoorGeo.translate(0, 0.5, 0.5);
  const hotspotRingGeo = new THREE.RingGeometry(0.42, 0.58, 24);
  hotspotRingGeo.rotateX(-Math.PI / 2);
  const hotspotHitGeo = new THREE.CylinderGeometry(0.7, 0.7, 0.4, 12);

  for (const fl of FLOOR_ORDER) {
    const baseY = getFloorBaseY(fl);
    const ceilY = baseY + FLOOR_HEIGHT; // Underside of slab above (ceiling height)
    const group = new THREE.Group();
    const interiorGroup = new THREE.Group();
    floorGroups[fl] = group;
    interiorGroups[fl] = interiorGroup;
    group.add(interiorGroup);
    buildingGroup.add(group);

    // 4a. Floor Slabs WITH Real Stairwell & Lift-Shaft Cutouts
    const slabDefs = getFloorSlabDefs(fl);
    const slabGeos = slabDefs.map((def) => makePolygonSlab(def.outer, 0.22, baseY, def.holes));
    const mergedSlab = safeMerge(slabGeos)!;
    const slabMesh = new THREE.Mesh(mergedSlab, mats.slab);
    slabMesh.receiveShadow = true;
    group.add(slabMesh);

    // Subtle corridor paving strip (aligned cleanly with mitered Central Knuckle & A' Wing)
    const corrParts = [
      makeBox(49.5, 0.025, 3.0, 27.0, baseY + 0.23, 11.4),
      makePolygonSlab(
        [diagPt(0, 0.1), diagPt(35, 0.1), diagPt(35, 3.1), diagPt(0, 3.1)],
        0.025,
        baseY + 0.22
      ),
    ];
    group.add(new THREE.Mesh(safeMerge(corrParts)!, mats.corridor));

    // 4b. Structural Ceiling Drop Beams (aligned cleanly inside each wing!)
    const beamParts: THREE.BufferGeometry[] = [];
    // A' Wing transverse beams (starting east of Central Knuckle at X=11.2)
    for (let bx = 11.2; bx <= 51.5; bx += 5.05) {
      beamParts.push(makeBox(0.28, 0.26, 15.0, bx, ceilY - 0.13, 5.25));
    }
    beamParts.push(makeBox(49.5, 0.28, 0.28, 27.0, ceilY - 0.14, 9.8));
    for (let bz = -27; bz <= -3; bz += 4.3) {
      beamParts.push(makeBox(12.0, 0.26, 0.28, -41.8, ceilY - 0.13, bz));
    }
    for (let bu = 2; bu <= 34; bu += 5.5) {
      const [bx, bz] = diagPt(bu, -3.0);
      beamParts.push(makeBox(0.28, 0.26, 12.0, bx, ceilY - 0.13, bz, diagRot));
    }
    if (fl !== '6') {
      for (let su = 2; su <= 19; su += 5.5) {
        const [bx, bz] = swPt(su, 4.1);
        beamParts.push(makeBox(0.28, 0.26, 11.0, bx, ceilY - 0.13, bz, diagRot));
      }
    }
    const beamGeo = safeMerge(beamParts)!;
    group.add(new THREE.Mesh(beamGeo, mats.ceilingBeam));

    // 4c. Structural RCC Columns (InstancedMesh -> 1 draw call per floor!)
    const colPositions: Array<[number, number, number]> = [];
    for (let cx = 11.2; cx <= 51.8; cx += 5.05) {
      colPositions.push([cx, -2.35, 0], [cx, 9.8, 0], [cx, 12.85, 0]);
    }
    colPositions.push([2.2, 12.85, 0], [6.5, 12.85, 0], [2.2, 9.8, 0], [8.5, 9.8, 0]);
    for (const cz of [-27.8, -19.2, -10.6, -2.2]) {
      colPositions.push([-47.8, cz, 0], [-38.5, cz, 0], [-35.65, cz, 0]);
    }
    for (let cu = 0.5; cu <= 34.5; cu += 6.5) {
      for (const cv of [-9.0, 0.0, 3.05]) {
        const [wx, wz] = diagPt(cu, cv);
        colPositions.push([wx, wz, diagRot]);
      }
    }
    // SW Wing columns (G..5)
    if (fl !== '6') {
      for (const cu of [0.5, 4.0, 9.5, 15.0, 20.5]) {
        for (const cv of [-1.35, 9.65]) {
          const [wx, wz] = swPt(cu, cv);
          colPositions.push([wx, wz, diagRot]);
        }
      }
    }
    const colInst = new THREE.InstancedMesh(colGeo, mats.column, colPositions.length);
    colInst.castShadow = true;
    const dummy = new THREE.Object3D();
    colPositions.forEach(([cx, cz, ry], idx) => {
      dummy.position.set(cx, baseY + (FLOOR_HEIGHT - 0.18) * 0.5 + 0.18, cz);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      colInst.setMatrixAt(idx, dummy.matrix);
    });
    group.add(colInst);

    // 4d. Ceiling LED Light Panels (InstancedMesh -> 1 draw call per floor!)
    const lightPositions: Array<[number, number, number]> = [];
    // A' Wing room & passage lights
    for (let lx = 17.5; lx <= 49.0; lx += 5.2) {
      lightPositions.push([lx, 2.0, 0], [lx, 6.2, 0], [lx, 11.4, 0]);
    }
    // B' Wing lights
    for (let lz = -24.5; lz <= -5.5; lz += 4.6) {
      lightPositions.push([-43.2, lz, Math.PI * 0.5], [-37.0, lz, Math.PI * 0.5]);
    }
    // Diagonal Spine lights
    for (let lu = 8; lu <= 36; lu += 5.5) {
      const [lx1, lz1] = diagPt(lu, -4.5);
      const [lx2, lz2] = diagPt(lu, 1.6);
      lightPositions.push([lx1, lz1, diagRot], [lx2, lz2, diagRot]);
    }
    const lightInst = new THREE.InstancedMesh(lightPanelGeo, mats.lightPanel, lightPositions.length);
    lightPositions.forEach(([lx, lz, ry], idx) => {
      dummy.position.set(lx, ceilY - 0.03, lz);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      lightInst.setMatrixAt(idx, dummy.matrix);
    });
    interiorGroup.add(lightInst);

    // 4e. Merged Walls, Windows, Door Frames, Ajar Doors, Mullions & Sunshades
    const built = buildWallsFromSegments(getFloorWalls(fl), baseY + 0.22, FLOOR_HEIGHT - 0.22);
    const wallMesh = new THREE.Mesh(built.solidGeometry, mats.wall);
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    group.add(wallMesh);
    group.add(new THREE.LineSegments(built.edgeGeometry, mats.edge));

    if (built.glassGeometry) {
      group.add(new THREE.Mesh(built.glassGeometry, mats.glass));
    }
    if (built.trimGeometry) {
      group.add(new THREE.Mesh(built.trimGeometry, mats.trim));
    }

    // Create interactive hinged doors (clickable/tappable + auto-open in Walk/Route mode!)
    built.doorDefs.forEach((d, idx) => {
      const pivot = new THREE.Group();
      pivot.position.set(d.hingeX, d.baseY, d.hingeZ);
      pivot.rotation.y = d.baseAngle + 0.28; // Slightly ajar architectural look by default
      const doorMesh = new THREE.Mesh(unitDoorGeo, mats.door);
      doorMesh.scale.set(1, d.height, d.width);
      pivot.add(doorMesh);
      group.add(pivot);

      const doorId = `${fl}-door-${idx}`;
      const record: InteractiveDoor = {
        id: doorId,
        floor: fl,
        pivot,
        mesh: doorMesh,
        baseAngle: d.baseAngle,
        isOpen: false,
        x: d.hingeX + Math.sin(d.baseAngle) * (d.width * 0.5),
        y: d.baseY,
        z: d.hingeZ + Math.cos(d.baseAngle) * (d.width * 0.5),
      };
      doorMesh.userData.doorRef = record;
      doors.push(record);
    });

    // Create interactive spatial spot beacons on major rooms on this floor
    for (const room of CAMPUS_ROOMS) {
      if (room.floor !== fl) continue;
      if (
        room.category === 'building' ||
        room.category === 'transit' ||
        room.category === 'library' ||
        room.category === 'studio' ||
        room.category === 'lounge' ||
        room.id.includes('010') ||
        room.id.includes('019') ||
        room.id.includes('216') ||
        room.id.includes('602') ||
        room.id.includes('211')
      ) {
        const hGroup = new THREE.Group();
        hGroup.position.set(room.x, baseY + 0.28, room.z);
        const ring = new THREE.Mesh(hotspotRingGeo, mats.hotspot);
        const hitMesh = new THREE.Mesh(
          hotspotHitGeo,
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hitMesh.userData.roomRef = room;
        hGroup.add(ring, hitMesh);
        group.add(hGroup);
        hotspots.push({ roomId: room.id, floor: fl, group: hGroup, ring, hitMesh });
      }
    }

    // 4f. Proper 2-Flight Dog-Leg Staircases with Landings & Guardrails (G..5)
    //     + Upper-floor stairwell safety balustrades (1F..6F)
    const stairParts: THREE.BufferGeometry[] = [];
    const railParts: THREE.BufferGeometry[] = [];

    if (fl !== '6') {
      // Main Central Staircase (X: 11.5..15.9, Z: -2.2..4.0)
      appendDogLegStair(stairParts, railParts, 13.7, 0.9, baseY + 0.18, FLOOR_HEIGHT, 0, 4.2, 5.8);
      // NW Staircase (X: -34.9..-29.8, Z: -30.2..-23.8)
      appendDogLegStair(stairParts, railParts, -32.35, -27.0, baseY + 0.18, FLOOR_HEIGHT, 0, 4.5, 5.8);
      // SW Staircase (inside SW Stairwell bay swPt(0.6..4.8, 0.4..8.2))
      const [swSx, swSz] = swPt(2.7, 4.3);
      appendDogLegStair(stairParts, railParts, swSx, swSz, baseY + 0.18, FLOOR_HEIGHT, diagRot, 3.6, 6.8);
    }

    // Safety guardrails around stairwell openings on floors 1F..6F
    if (fl !== 'G') {
      railParts.push(makeBox(4.5, 0.95, 0.07, 13.7, baseY + 0.68, 4.0));
      railParts.push(makeBox(5.1, 0.95, 0.07, -32.35, baseY + 0.68, -23.8));
    }

    // Central Elevator Cab & Metallic Doors on every floor (X: 3.8..7.2, Z: 3.0)
    railParts.push(
      makeBox(0.85, 2.25, 0.08, 5.05, baseY + 1.32, 2.95),
      makeBox(0.85, 2.25, 0.08, 5.95, baseY + 1.32, 2.95)
    );

    if (stairParts.length > 0) {
      const stairGeo = safeMerge(stairParts)!;
      group.add(new THREE.Mesh(stairGeo, mats.stairs));
      group.add(new THREE.LineSegments(new THREE.EdgesGeometry(stairGeo, 25), mats.lineLight));
    }
    if (railParts.length > 0) {
      group.add(new THREE.Mesh(safeMerge(railParts)!, mats.trim));
    }

    // 4g. Detailed Classroom, Lab, Studio, Seminar & Library Interiors
    const furnParts: THREE.BufferGeometry[] = [];
    const boardParts: THREE.BufferGeometry[] = [];
    const deskInstances: Array<[number, number, number]> = []; // [x, z, rotY]

    // Helper: populate a standard classroom/tutorial/seminar room with dais, board, teacher desk & student desks
    const populateClassroom = (
      cx: number,
      cz: number,
      w: number,
      d: number,
      rotY: number,
      rows: number,
      cols: number
    ) => {
      const c = Math.cos(rotY);
      const s = Math.sin(rotY);
      const toW = (lx: number, lz: number): [number, number] => [
        cx + lx * c + lz * s,
        cz - lx * s + lz * c,
      ];
      // Teaching Dais + Teacher Desk + Chalkboard at front (local -Z)
      const [dx, dz] = toW(0, -d * 0.36);
      furnParts.push(makeBox(w * 0.65, 0.16, 1.4, dx, baseY + 0.3, dz, rotY));
      const [tx, tz] = toW(-w * 0.18, -d * 0.34);
      furnParts.push(makeBox(1.3, 0.74, 0.65, tx, baseY + 0.72, tz, rotY));
      const [bx, bz] = toW(0, -d * 0.48);
      boardParts.push(makeBox(w * 0.56, 1.15, 0.06, bx, baseY + 1.85, bz, rotY));

      // Student desk+bench rows
      const startZ = -d * 0.12;
      const stepZ = (d * 0.68) / Math.max(rows, 1);
      const stepX = (w * 0.72) / Math.max(cols, 1);
      for (let r = 0; r < rows; r++) {
        for (let k = 0; k < cols; k++) {
          const lx = -w * 0.36 + (k + 0.5) * stepX;
          const lz = startZ + r * stepZ;
          const [sx, sz] = toW(lx, lz);
          deskInstances.push([sx, sz, rotY]);
        }
      }
    };

    // Populate rooms on this floor from CAMPUS_ROOMS metadata!
    for (const room of CAMPUS_ROOMS) {
      if (room.floor !== fl) continue;

      if (room.category === 'classroom') {
        if (room.id.includes('216') || room.id.includes('602')) {
          // Large Seminar Hall facing solid partition wall
          populateClassroom(room.x, room.z, 9.6, 7.6, Math.PI * 0.5, 4, 4);
        } else if (room.x < -36) {
          // B' Wing classrooms (facing South solid partition wall so West wall windows stay clear)
          populateClassroom(room.x, room.z, 7.2, 7.2, Math.PI, 3, 3);
        } else if (room.z < -2.6 && room.x < 6) {
          // Diagonal Spine classrooms (facing solid partition wall along spine)
          populateClassroom(room.x, room.z, 7.2, 5.2, diagRot + Math.PI * 0.5, 3, 3);
        } else if (room.x > 15) {
          // A' Wing classrooms (facing West solid partition wall so North windows stay unobstructed)
          const wide = (room.areaSqm ?? 67) > 100;
          populateClassroom(room.x, room.z, 10.2, wide ? 8.8 : 4.5, Math.PI * 0.5, wide ? 4 : 2, 4);
        }
      } else if (room.category === 'lab') {
        // Laboratories & Computer Centers: long lab benches + equipment/monitors
        const isSpine = room.z < -2.6 && room.x > -36 && room.x < 6;
        const rot = isSpine ? diagRot : 0;
        const c = Math.cos(rot);
        const s = Math.sin(rot);
        for (const lz of [-2.4, 0.2, 2.8]) {
          const lx = room.x + lz * s;
          const lzz = room.z + lz * c;
          furnParts.push(makeBox(3.8, 0.76, 0.85, lx, baseY + 0.6, lzz, rot));
          // Monitor / lab instrument silhouettes
          boardParts.push(makeBox(3.2, 0.38, 0.14, lx, baseY + 1.18, lzz, rot));
        }
      } else if (room.category === 'studio') {
        // Drawing Halls & Art Studios: drafting tables
        for (const dz of [-2.6, 0.0, 2.6]) {
          furnParts.push(makeBox(4.2, 0.84, 1.05, room.x, baseY + 0.64, room.z + dz));
        }
      } else if (room.category === 'library') {
        // 113 Library (404 m²) & 616 Digital Library: bookshelves + reading tables
        const span = (room.areaSqm ?? 150) > 250 ? [-9, -5.5, -2, 1.5, 5, 8.5] : [-2.2, 0.8, 3.2];
        for (const ox of span) {
          furnParts.push(makeBox(0.65, 2.05, 6.8, room.x + ox, baseY + 1.24, room.z - 0.8));
        }
        furnParts.push(makeBox(6.0, 0.74, 1.4, room.x, baseY + 0.59, room.z + 3.8));
      } else if (room.category === 'office' || room.category === 'lounge') {
        // Offices, Canteen, Common Rooms: conference/dining tables
        furnParts.push(makeBox(3.4, 0.74, 1.4, room.x, baseY + 0.59, room.z));
      }
    }

    if (deskInstances.length > 0) {
      const deskInst = new THREE.InstancedMesh(deskUnitGeo, mats.furniture, deskInstances.length);
      deskInstances.forEach(([dx, dz, ry], idx) => {
        dummy.position.set(dx, baseY + 0.22, dz);
        dummy.rotation.set(0, ry, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        deskInst.setMatrixAt(idx, dummy.matrix);
      });
      interiorGroup.add(deskInst);
    }

    if (furnParts.length > 0) {
      const furnGeo = safeMerge(furnParts)!;
      interiorGroup.add(new THREE.Mesh(furnGeo, mats.furniture));
      interiorGroup.add(new THREE.LineSegments(new THREE.EdgesGeometry(furnGeo, 25), mats.lineLight));
    }
    if (boardParts.length > 0) {
      interiorGroup.add(new THREE.Mesh(safeMerge(boardParts)!, mats.board));
    }

    floorData[fl] = {
      floor: fl,
      baseY,
      height: FLOOR_HEIGHT,
      colliders: built.colliders,
    };
  }

  // 5. Roof Slabs (Unified Mitered 6F Roof + 5F SW Terrace + Stair Penthouses)
  const topY = FLOOR_ORDER.length * FLOOR_HEIGHT; // 26.6m
  const terraceY = 6 * FLOOR_HEIGHT; // 22.8m
  const roofParts: THREE.BufferGeometry[] = [
    ...getFloorSlabsXZ('6').map((poly) => makePolygonSlab(poly, 0.32, topY)),
    makePolygonSlab(
      [
        [-35.2, -2.0],
        swPt(0, -2.8),
        swPt(21.5, -2.8),
        swPt(21.5, 10.2),
        swPt(0, 10.2),
        [-48.0, 2.2],
        [-48.0, -2.0],
      ],
      0.28,
      terraceY
    ),
    // Staircase Headroom Penthouses & Lift Machine Room
    makeBox(5.2, 2.8, 7.6, 13.7, topY + 1.55, 1.4),
    makeBox(3.6, 3.2, 4.0, 5.5, topY + 1.75, 1.1),
    makeBox(5.8, 2.8, 7.2, -32.35, topY + 1.55, -27.0),
    // Roof Perimeter Parapet Coping
    makeBox(41.4, 0.85, 0.3, 31.4, topY + 0.74, -2.35),
    makeBox(50.2, 0.85, 0.3, 27.0, topY + 0.74, 12.85),
    makeBox(0.3, 0.85, 15.5, 51.85, topY + 0.74, 5.25),
    makeBox(0.3, 0.85, 26.0, -47.85, topY + 0.74, -15.0),
  ];
  const roofGeo = safeMerge(roofParts)!;
  const roofMesh = new THREE.Mesh(roofGeo, mats.wall);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  roofGroup.add(roofMesh);
  roofGroup.add(new THREE.LineSegments(new THREE.EdgesGeometry(roofGeo, 24), mats.edge));
  buildingGroup.add(roofGroup);

  // 6. Instanced Architectural Trees, Ashoka Trees, Rainbow Curbs & Parked Cars
  const treeCoords: Array<[number, number, number]> = [
    [-20, -4, 1.0], [-14, 3, 1.1],
    [-55, -34, 1.2], [-55, -18, 1.1], [-55, 0, 1.15], [-42, -36, 1.1], [-22, -34, 1.05],
    [-4, -26, 1.1], [12, -16, 1.0], [28, -12, 1.15], [46, -12, 1.2], [58, -4, 1.15], [58, 14, 1.2],
    [-52, 22, 1.1], [-18, 22, 1.05], [54, 24, 1.2], [-52, 33, 1.0], [54, 33, 1.1],
  ];
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.3, 2.2, 7);
  trunkGeo.translate(0, 1.1, 0);
  const canopyGeo = new THREE.IcosahedronGeometry(1.75, 1);
  canopyGeo.translate(0, 3.2, 0);

  const trunkInst = new THREE.InstancedMesh(trunkGeo, mats.treeTrunk, treeCoords.length);
  const canopyInst = new THREE.InstancedMesh(canopyGeo, mats.treeCanopy, treeCoords.length);
  canopyInst.castShadow = true;

  const dummy = new THREE.Object3D();
  treeCoords.forEach(([tx, tz, sc], idx) => {
    dummy.position.set(tx, 0, tz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);
    canopyInst.setMatrixAt(idx, dummy.matrix);
  });
  campusGroup.add(trunkInst, canopyInst);

  // Iconic row of slender green Ashoka trees along the A' Wing terracotta forecourt (from photo!)
  const ashokaPositions: Array<[number, number, number]> = [
    [14, 20.4, 1.0], [18.5, 20.4, 1.1], [23, 20.4, 1.05], [27.5, 20.4, 1.15],
    [32, 20.4, 1.0], [39.5, 20.4, 1.05], [44, 20.4, 1.1], [48.5, 20.4, 1.0],
  ];
  const ashokaTrunkGeo = new THREE.CylinderGeometry(0.14, 0.2, 1.6, 6);
  ashokaTrunkGeo.translate(0, 0.8, 0);
  const ashokaConeGeo = new THREE.ConeGeometry(1.05, 4.4, 8);
  ashokaConeGeo.translate(0, 3.4, 0);
  const ashokaTrunkInst = new THREE.InstancedMesh(ashokaTrunkGeo, mats.treeTrunk, ashokaPositions.length);
  const ashokaConeInst = new THREE.InstancedMesh(ashokaConeGeo, mats.treeCanopy, ashokaPositions.length);
  ashokaConeInst.castShadow = true;
  ashokaPositions.forEach(([ax, az, sc], idx) => {
    dummy.position.set(ax, 0, az);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    ashokaTrunkInst.setMatrixAt(idx, dummy.matrix);
    ashokaConeInst.setMatrixAt(idx, dummy.matrix);
  });
  campusGroup.add(ashokaTrunkInst, ashokaConeInst);

  // Iconic Multi-Color Painted Lawn Curb Border (from campus photo!)
  const rainbowColors = [0xdc4a38, 0xec7e2d, 0xeab308, 0x3da54b, 0x2563eb, 0x7c3aed];
  const curbCoords: Array<[number, number, number]> = [];
  for (let cx = -24; cx <= 54; cx += 1.8) {
    curbCoords.push([cx, 21.8, 0]);
  }
  const curbGeo = new THREE.BoxGeometry(1.75, 0.36, 0.36);
  const curbInst = new THREE.InstancedMesh(curbGeo, mats.curb, curbCoords.length);
  const tmpColor = new THREE.Color();
  curbCoords.forEach(([cx, cz, ry], idx) => {
    dummy.position.set(cx, 0.18, cz);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    curbInst.setMatrixAt(idx, dummy.matrix);
    tmpColor.setHex(rainbowColors[idx % rainbowColors.length]);
    curbInst.setColorAt(idx, tmpColor);
  });
  if (curbInst.instanceColor) curbInst.instanceColor.needsUpdate = true;
  campusGroup.add(curbInst);

  // Parked Cars in Campus Forecourt & Side Parking Bays (matching photo)
  const carSpots: Array<[number, number, number, number]> = [
    [13.6, 17.8, 0, 0xf1f5f9],
    [16.8, 17.8, 0, 0xcbd5e1],
    [20.0, 17.8, 0, 0xe2e8f0],
    [-33.0, 25.8, 0, 0x64748b],
    [-39.4, 25.8, 0, 0xf8fafc],
    [-45.8, 25.8, 0, 0xdbeafe],
  ];
  const carGeo = safeMerge([
    makeBox(1.85, 0.65, 4.1, 0, 0.42, 0),
    makeBox(1.6, 0.55, 2.2, 0, 0.98, -0.15),
  ])!;
  const carInst = new THREE.InstancedMesh(carGeo, mats.car, carSpots.length);
  carInst.castShadow = true;
  carSpots.forEach(([cx, cz, ry, col], idx) => {
    dummy.position.set(cx, 0.05, cz);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    carInst.setMatrixAt(idx, dummy.matrix);
    tmpColor.setHex(col);
    carInst.setColorAt(idx, tmpColor);
  });
  if (carInst.instanceColor) carInst.instanceColor.needsUpdate = true;
  campusGroup.add(carInst);

  // Instant Theme Switcher
  const applyTheme = (theme: ThemeMode, targetScene: THREE.Scene) => {
    if (theme === 'realistic') {
      targetScene.background = new THREE.Color(0x7bb7e8);
      targetScene.fog = new THREE.Fog(0x9ccbf0, 175, 360);
      grid.visible = false;
      lawnMesh.visible = true;
      curbInst.visible = true;
      carInst.visible = true;
      ashokaTrunkInst.visible = true;
      ashokaConeInst.visible = true;
      mats.ground.color.setHex(0x4e8b29);
      mats.lawn.color.setHex(0x5b9e31);
      mats.walkway.color.setHex(0xa9563b);
      mats.road.color.setHex(0x4a5058);
      mats.wall.color.setHex(0xe0d6c2);
      mats.slab.color.setHex(0xd2cab9);
      mats.ceilingBeam.color.setHex(0xc9c0ae);
      mats.corridor.color.setHex(0xc6beac);
      mats.glass.color.setHex(0x2b3c4a);
      mats.glass.opacity = 0.42;
      mats.furniture.color.setHex(0xb89060);
      mats.trim.color.setHex(0x4d463c);
      mats.board.color.setHex(0x1c4a35);
      mats.lightPanel.color.setHex(0xfffcf2);
      mats.column.color.setHex(0xd8ceba);
      mats.stairs.color.setHex(0xc9c1b0);
      mats.utility.color.setHex(0xc98b60);
      mats.treeCanopy.color.setHex(0x2f6e24);
      mats.treeTrunk.color.setHex(0x543c2a);
      mats.edge.color.setHex(0x594f42);
      mats.edge.opacity = 0.45;
      mats.lineLight.color.setHex(0xe5e7eb);
      mats.door.color.setHex(0x7e5333);
      mats.hotspot.color.setHex(0x1d4ed8);
    } else if (theme === 'night') {
      targetScene.background = new THREE.Color(0x071327);
      targetScene.fog = new THREE.Fog(0x071327, 150, 320);
      grid.visible = true;
      lawnMesh.visible = false;
      curbInst.visible = false;
      carInst.visible = false;
      ashokaTrunkInst.visible = false;
      ashokaConeInst.visible = false;
      mats.ground.color.setHex(0x091934);
      mats.walkway.color.setHex(0x0f254a);
      mats.road.color.setHex(0x0c1f3f);
      mats.wall.color.setHex(0x132b54);
      mats.slab.color.setHex(0x0e2245);
      mats.ceilingBeam.color.setHex(0x143060);
      mats.corridor.color.setHex(0x163366);
      mats.glass.color.setHex(0x3b82f6);
      mats.glass.opacity = 0.24;
      mats.furniture.color.setHex(0x1c3d75);
      mats.trim.color.setHex(0x38bdf8);
      mats.board.color.setHex(0x09172e);
      mats.lightPanel.color.setHex(0xbfe8ff);
      mats.column.color.setHex(0x183668);
      mats.stairs.color.setHex(0x193769);
      mats.utility.color.setHex(0x12284e);
      mats.treeCanopy.color.setHex(0x163566);
      mats.treeTrunk.color.setHex(0x4b77be);
      mats.edge.color.setHex(0x60a5fa);
      mats.edge.opacity = 0.9;
      mats.lineLight.color.setHex(0x38bdf8);
      mats.door.color.setHex(0x38bdf8);
      mats.hotspot.color.setHex(0x38bdf8);
    } else {
      targetScene.background = new THREE.Color(0xf4f7fb);
      targetScene.fog = new THREE.Fog(0xf4f7fb, 160, 340);
      grid.visible = true;
      lawnMesh.visible = false;
      curbInst.visible = false;
      carInst.visible = false;
      ashokaTrunkInst.visible = false;
      ashokaConeInst.visible = false;
      mats.ground.color.setHex(0xf4f7fb);
      mats.walkway.color.setHex(0xe7eef8);
      mats.road.color.setHex(0xdbe5f3);
      mats.wall.color.setHex(0xffffff);
      mats.slab.color.setHex(0xf0f4fa);
      mats.ceilingBeam.color.setHex(0xe2eaf6);
      mats.corridor.color.setHex(0xe3ecf7);
      mats.glass.color.setHex(0x3b82f6);
      mats.glass.opacity = 0.24;
      mats.furniture.color.setHex(0xc8d8ef);
      mats.trim.color.setHex(0x335387);
      mats.board.color.setHex(0x16325c);
      mats.lightPanel.color.setHex(0xffffff);
      mats.column.color.setHex(0xdce6f5);
      mats.stairs.color.setHex(0xdbe5f4);
      mats.utility.color.setHex(0xeef3fa);
      mats.treeCanopy.color.setHex(0xe4edf9);
      mats.treeTrunk.color.setHex(0x1e3a6e);
      mats.edge.color.setHex(0x0e244d);
      mats.edge.opacity = 0.9;
      mats.lineLight.color.setHex(0x254880);
      mats.door.color.setHex(0x3b64a0);
      mats.hotspot.color.setHex(0x1d4ed8);
    }
  };

  return {
    campusGroup,
    buildingGroup,
    floorGroups,
    interiorGroups,
    roofGroup,
    floorData,
    doors,
    hotspots,
    doorMat: mats.door,
    doorHoverMat: mats.doorHover,
    hotspotMat: mats.hotspot,
    applyTheme,
  };
}
