import * as THREE from 'three';
import { makeBox, safeMerge } from './geometryBuilder';
import { diagPt, FLOOR_HEIGHT, swPt } from './campusData';
import type { ConcreteFloorId, RoomDef } from './types';

export interface InteriorMaterials {
  dado: THREE.MeshLambertMaterial;
  darkTrim: THREE.MeshLambertMaterial;
  sillGloss: THREE.MeshPhongMaterial;
  grille: THREE.MeshLambertMaterial;
  fireRed: THREE.MeshLambertMaterial;
  noticeGreen: THREE.MeshLambertMaterial;
  noticeWhite: THREE.MeshLambertMaterial;
  frostedGlass: THREE.MeshBasicMaterial;
  clearGlass: THREE.MeshBasicMaterial;
  aluminumFrame: THREE.MeshLambertMaterial;
  silverMetal: THREE.MeshPhongMaterial;
  louverDark: THREE.MeshLambertMaterial;
  walnut: THREE.MeshLambertMaterial;
  maple: THREE.MeshLambertMaterial;
  terracottaWall: THREE.MeshLambertMaterial;
  honeyWood: THREE.MeshLambertMaterial;
  carpet: THREE.MeshLambertMaterial;
  greyTile: THREE.MeshLambertMaterial;
  paleCreamWall: THREE.MeshLambertMaterial;
  curtainGold: THREE.MeshBasicMaterial;
  chairDark: THREE.MeshLambertMaterial;
  chairRed: THREE.MeshLambertMaterial;
  chairMaroon: THREE.MeshLambertMaterial;
  woodArm: THREE.MeshLambertMaterial;
  waterBlue: THREE.MeshLambertMaterial;
  whiteScreen: THREE.MeshBasicMaterial;
  chalkRail: THREE.MeshLambertMaterial;
  binYellow: THREE.MeshLambertMaterial;
  whiteCeiling: THREE.MeshLambertMaterial;
}

export function createInteriorMaterials(): InteriorMaterials {
  return {
    dado: new THREE.MeshLambertMaterial({ color: 0xc8b49c }),
    darkTrim: new THREE.MeshLambertMaterial({ color: 0x262320 }),
    sillGloss: new THREE.MeshPhongMaterial({ color: 0xedeff2, shininess: 85 }),
    grille: new THREE.MeshLambertMaterial({ color: 0x282c32 }),
    fireRed: new THREE.MeshLambertMaterial({ color: 0xc22723 }),
    noticeGreen: new THREE.MeshLambertMaterial({ color: 0x1d5e3a }),
    noticeWhite: new THREE.MeshLambertMaterial({ color: 0xf1f5f9 }),
    frostedGlass: new THREE.MeshBasicMaterial({
      color: 0x5c7c86,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
    }),
    clearGlass: new THREE.MeshBasicMaterial({
      color: 0x9fc7d8,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }),
    aluminumFrame: new THREE.MeshLambertMaterial({ color: 0x222427 }),
    silverMetal: new THREE.MeshPhongMaterial({ color: 0xd6dce4, shininess: 90 }),
    louverDark: new THREE.MeshLambertMaterial({ color: 0x3b3126 }),
    walnut: new THREE.MeshLambertMaterial({ color: 0x583e26 }),
    maple: new THREE.MeshLambertMaterial({ color: 0xe4d5b7 }),
    terracottaWall: new THREE.MeshLambertMaterial({ color: 0xa15954 }),
    honeyWood: new THREE.MeshLambertMaterial({ color: 0xb88448 }),
    carpet: new THREE.MeshLambertMaterial({ color: 0xc8b29d }),
    greyTile: new THREE.MeshLambertMaterial({ color: 0xd0d5dc }),
    paleCreamWall: new THREE.MeshLambertMaterial({ color: 0xf2ebd2 }),
    curtainGold: new THREE.MeshBasicMaterial({
      color: 0xd9b86c,
      transparent: true,
      opacity: 0.58,
      side: THREE.DoubleSide,
    }),
    chairDark: new THREE.MeshLambertMaterial({ color: 0x1e2126 }),
    chairRed: new THREE.MeshLambertMaterial({ color: 0xa82828 }),
    chairMaroon: new THREE.MeshLambertMaterial({ color: 0x731d24 }),
    woodArm: new THREE.MeshLambertMaterial({ color: 0xc9965b }),
    waterBlue: new THREE.MeshLambertMaterial({ color: 0x2563eb }),
    whiteScreen: new THREE.MeshBasicMaterial({ color: 0xf8fafc }),
    chalkRail: new THREE.MeshLambertMaterial({ color: 0xe2e8f0 }),
    binYellow: new THREE.MeshLambertMaterial({ color: 0xe2ae1e }),
    whiteCeiling: new THREE.MeshLambertMaterial({ color: 0xf4f2ec }),
  };
}

const headerTexCache = new Map<string, THREE.CanvasTexture>();
let cachedLibInfoTex: THREE.CanvasTexture | null = null;
let cachedChalkTex: THREE.CanvasTexture | null = null;

function getChalkboardTexture() {
  if (!cachedChalkTex) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#1d4c39';
    ctx.fillRect(0, 0, 512, 256);
    // Subtle chalk dust smudges
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    ctx.fillRect(40, 30, 180, 140);
    ctx.fillRect(260, 50, 200, 130);
    // Light chalk diagrams & text (matching Image 2!)
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.78)';
    ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
    ctx.lineWidth = 2;
    ctx.font = '18px monospace';
    ctx.fillText('User 1', 70, 52);
    ctx.font = '14px monospace';
    ctx.fillText('format: text', 70, 82);
    ctx.fillText('User 2', 70, 132);
    ctx.fillText('format: data', 70, 160);
    // Laptop sketch diagrams
    for (const yOff of [42, 114, 182]) {
      ctx.strokeRect(230, yOff, 46, 30);
      ctx.beginPath();
      ctx.moveTo(230, yOff + 30);
      ctx.lineTo(222, yOff + 42);
      ctx.lineTo(284, yOff + 42);
      ctx.lineTo(276, yOff + 30);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(320, 60);
    ctx.lineTo(445, 60);
    ctx.stroke();
    cachedChalkTex = new THREE.CanvasTexture(c);
  }
  return cachedChalkTex;
}

function getLibrarySignTextures(roomNum: string, title: string) {
  const key = `${roomNum}|${title}`;
  let headerTex = headerTexCache.get(key);
  if (!headerTex) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#142a5c';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#f1f5f9';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, 500, 116);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 42px sans-serif';
    ctx.fillText(roomNum, 256, 52);
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(title, 256, 98);
    headerTex = new THREE.CanvasTexture(c);
    headerTexCache.set(key, headerTex);
  }
  if (!cachedLibInfoTex) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 384;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 256, 384);
    ctx.strokeStyle = '#c49a30';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 246, 374);
    ctx.fillStyle = '#142a5c';
    ctx.fillRect(14, 14, 228, 52);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('CENTRAL LIBRARY', 128, 46);
    // White gridded statistics & facilities table
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.5;
    for (let r = 0; r < 11; r++) {
      const y = 78 + r * 26;
      ctx.strokeRect(20, y, 216, 26);
      ctx.fillStyle = '#334155';
      ctx.fillRect(28, y + 10, 95, 5);
      ctx.fillRect(156, y + 10, 56, 5);
    }
    ctx.beginPath();
    ctx.moveTo(144, 78);
    ctx.lineTo(144, 364);
    ctx.stroke();
    cachedLibInfoTex = new THREE.CanvasTexture(c);
  }
  return { headerTex, infoTex: cachedLibInfoTex };
}

/**
 * Adds Image 1 corridor details:
 * - Lower beige/taupe dado + dark trim border on corridor piers/end walls
 * - Glossy parapet sill + full-height vertical metal security grilles
 * - Floor-to-ceiling dark-framed glass partitions (frosted teal-grey bottom half, clear glass top half)
 *   + horizontal dark-louvered ventilation transoms + silver pull handles
 * - Exposed red fire-sprinkler pipes, green notice boards & yellow dustbin
 */
export function populateCorridorInteriors(
  targetGroup: THREE.Group,
  floor: ConcreteFloorId,
  baseY: number,
  mats: InteriorMaterials
) {
  const ceilY = baseY + FLOOR_HEIGHT;
  const grilleParts: THREE.BufferGeometry[] = [];
  const sillParts: THREE.BufferGeometry[] = [];
  const pipeParts: THREE.BufferGeometry[] = [];
  const frostedParts: THREE.BufferGeometry[] = [];
  const clearParts: THREE.BufferGeometry[] = [];
  const frameParts: THREE.BufferGeometry[] = [];
  const handleParts: THREE.BufferGeometry[] = [];
  const louverParts: THREE.BufferGeometry[] = [];
  const dadoParts: THREE.BufferGeometry[] = [];
  const trimParts: THREE.BufferGeometry[] = [];
  const noticeGreenParts: THREE.BufferGeometry[] = [];
  const noticeWhiteParts: THREE.BufferGeometry[] = [];
  const binParts: THREE.BufferGeometry[] = [];

  // 1. Exterior Perimeter Parapet Glossy Sill + Full-Height Vertical Metal Security Grilles
  const barH = FLOOR_HEIGHT - 1.25;
  const barCy = baseY + 1.15 + barH * 0.5;
  if (floor === 'G') {
    sillParts.push(makeBox(23.8, 0.08, 0.34, 21.8, baseY + 1.28, 12.92));
    sillParts.push(makeBox(14.8, 0.08, 0.34, 44.3, baseY + 1.28, 12.92));
  } else {
    sillParts.push(makeBox(41.8, 0.08, 0.34, 30.8, baseY + 1.28, 12.92));
  }
  for (let gx = 10.0; gx <= 51.4; gx += 0.6) {
    if (floor === 'G' && gx > 33.7 && gx < 36.9) continue;
    grilleParts.push(makeBox(0.032, barH, 0.032, gx, barCy, 12.92));
  }
  grilleParts.push(makeBox(41.6, 0.05, 0.05, 30.8, ceilY - 0.16, 12.92));

  const diagRot = -(32 * Math.PI) / 180;
  const [dsX, dsZ] = diagPt(16.8, 3.15);
  sillParts.push(makeBox(32.0, 0.08, 0.32, dsX, baseY + 1.28, dsZ, diagRot));
  for (let gu = 1.0; gu <= 32.5; gu += 0.7) {
    const [gx, gz] = diagPt(gu, 3.15);
    grilleParts.push(makeBox(0.032, barH, 0.032, gx, barCy, gz, diagRot));
  }

  sillParts.push(makeBox(0.32, 0.08, 16.0, -35.2, baseY + 1.28, -10.2));
  for (let gz = -18.0; gz <= -2.5; gz += 0.7) {
    if (floor === 'G' && gz > -11.5 && gz < -8.5) continue;
    grilleParts.push(makeBox(0.032, barH, 0.032, -35.2, barCy, gz));
  }

  if (floor !== '6') {
    for (let su = 0.8; su <= 21.0; su += 0.7) {
      const [sx, sz] = swPt(su, -2.75);
      grilleParts.push(makeBox(0.032, barH, 0.032, sx, barCy, sz, diagRot));
    }
  }

  // Corridor End Wall Dado + Dark Trim Border (Image 1 far end wall at X = 51.85)
  dadoParts.push(makeBox(0.06, 1.12, 3.0, 51.82, baseY + 0.78, 11.4));
  trimParts.push(makeBox(0.08, 0.06, 3.0, 51.82, baseY + 1.35, 11.4));
  // Chalkboard/notice panel on far end wall (Image 1)
  noticeGreenParts.push(makeBox(0.05, 1.15, 1.4, 51.8, baseY + 2.25, 11.4));

  // 2. Right Side: Split Frosted/Clear Glass Partitions + Dark Aluminum Frames + Louvered Transoms (exact Z = 9.80!)
  const glassBays: Array<[number, number]> =
    floor === '1'
      ? [
          [16.4, 19.0],
          [20.6, 24.0],
          [25.6, 28.6],
          [30.2, 33.6],
          [35.1, 36.1],
        ]
      : floor === '6'
      ? [
          [16.4, 19.0],
          [20.6, 23.9],
          [25.5, 28.5],
          [30.1, 33.6],
          [35.2, 39.4],
          [41.1, 43.4],
        ]
      : [
          [16.4, 19.0],
          [20.6, 24.0],
          [25.6, 28.6],
          [30.2, 33.6],
          [35.3, 39.3],
          [41.1, 46.0],
          [48.0, 51.7],
        ];

  for (const [x1, x2] of glassBays) {
    const w = x2 - x1;
    const cx = (x1 + x2) * 0.5;
    // Bottom half frosted/opaque teal-grey (Y: 0.22..1.38)
    frostedParts.push(makeBox(w - 0.1, 1.16, 0.05, cx, baseY + 0.8, 9.8));
    // Top half clear glass (Y: 1.42..2.38)
    clearParts.push(makeBox(w - 0.1, 0.96, 0.04, cx, baseY + 1.9, 9.8));
    // Dark aluminum perimeter + horizontal mid-rail frame
    frameParts.push(makeBox(w, 0.06, 0.12, cx, baseY + 1.4, 9.8));
    frameParts.push(makeBox(w, 0.06, 0.12, cx, baseY + 2.4, 9.8));
    frameParts.push(makeBox(0.06, 2.2, 0.12, x1 + 0.03, baseY + 1.32, 9.8));
    frameParts.push(makeBox(0.06, 2.2, 0.12, x2 - 0.03, baseY + 1.32, 9.8));
    // Horizontal dark-louvered ventilation transoms (3 slats above partition)
    for (const ly of [2.62, 2.86, 3.1]) {
      louverParts.push(makeBox(w - 0.08, 0.06, 0.11, cx, baseY + ly, 9.8));
    }
    frameParts.push(makeBox(w, 0.05, 0.12, cx, baseY + 3.28, 9.8));
  }

  // Long silver metal pull handles next to A' Wing corridor doors
  for (const hx of [19.35, 24.35, 29.0, 34.0, 46.55]) {
    handleParts.push(makeBox(0.035, 0.42, 0.05, hx, baseY + 1.25, 9.96));
  }

  // Green-framed wall notice boards between partitions (skip Library entrance piers on 1F)
  const noticeXs = floor === '1' ? [17.8, 27.2] : [17.8, 27.2, 37.5, 43.5];
  for (const nx of noticeXs) {
    noticeGreenParts.push(makeBox(1.05, 0.85, 0.05, nx, baseY + 1.75, 9.98));
    noticeWhiteParts.push(makeBox(0.35, 0.48, 0.06, nx - 0.22, baseY + 1.75, 9.99));
    noticeWhiteParts.push(makeBox(0.32, 0.35, 0.06, nx + 0.22, baseY + 1.82, 9.99));
  }

  // 3. Exposed Red Fire-Sprinkler Pipes Lengthwise + Yellow Plastic Dustbin at Far End
  pipeParts.push(makeBox(42.0, 0.065, 0.065, 30.5, ceilY - 0.34, 11.1));
  pipeParts.push(makeBox(42.0, 0.04, 0.04, 30.5, ceilY - 0.34, 10.6));
  const [dpX, dpZ] = diagPt(17.5, 1.5);
  pipeParts.push(makeBox(33.0, 0.065, 0.065, dpX, ceilY - 0.34, dpZ, diagRot));
  binParts.push(makeBox(0.42, 0.68, 0.42, 51.0, baseY + 0.56, 12.2));

  if (grilleParts.length) targetGroup.add(new THREE.Mesh(safeMerge(grilleParts)!, mats.grille));
  if (sillParts.length) targetGroup.add(new THREE.Mesh(safeMerge(sillParts)!, mats.sillGloss));
  if (pipeParts.length) targetGroup.add(new THREE.Mesh(safeMerge(pipeParts)!, mats.fireRed));
  if (frostedParts.length) targetGroup.add(new THREE.Mesh(safeMerge(frostedParts)!, mats.frostedGlass));
  if (clearParts.length) targetGroup.add(new THREE.Mesh(safeMerge(clearParts)!, mats.clearGlass));
  if (frameParts.length) targetGroup.add(new THREE.Mesh(safeMerge(frameParts)!, mats.aluminumFrame));
  if (handleParts.length) targetGroup.add(new THREE.Mesh(safeMerge(handleParts)!, mats.silverMetal));
  if (louverParts.length) targetGroup.add(new THREE.Mesh(safeMerge(louverParts)!, mats.louverDark));
  if (dadoParts.length) targetGroup.add(new THREE.Mesh(safeMerge(dadoParts)!, mats.dado));
  if (trimParts.length) targetGroup.add(new THREE.Mesh(safeMerge(trimParts)!, mats.darkTrim));
  if (noticeGreenParts.length) targetGroup.add(new THREE.Mesh(safeMerge(noticeGreenParts)!, mats.noticeGreen));
  if (noticeWhiteParts.length) targetGroup.add(new THREE.Mesh(safeMerge(noticeWhiteParts)!, mats.noticeWhite));
  if (binParts.length) targetGroup.add(new THREE.Mesh(safeMerge(binParts)!, mats.binYellow));
}

/**
 * Adds exact photo-replicated room interiors for Images 2–6:
 * - Classrooms (chalkboard texture with diagrams, light-laminate teacher desk + eraser, dark molded chairs + standard desks)
 * - Central Library 113 & 616 (propped white wooden door + white frame, navy signboard, gold-framed grid board, wood-grain dado + black trim, fire extinguisher, frosted windows & inner double door)
 * - Seminar Hall A (216: coffered ceiling + downlights + cove light + 2 AC cassettes + projector, honey-oak sides, terracotta front, white head table + 3 red chairs, dark wood podium on left, beige carpet, black/red/wood-arm fixed seats)
 * - Seminar Hall B (602: pale yellow walls, grid ceiling + LED panels + ceiling fans, right sheer gold curtains, left white paneled glass doors, curved light-wood podium, screen + 2 green chalkboards, blue water dispenser, grey tile floor, red/blue/wood-slat tablet chairs)
 * - Conference Rooms (015, 310, 611: floor-to-ceiling walnut cabinetry with black reveal lines, coffered white ceiling + walnut trim + fan + AC + projector, maple-inlay table with cable grommets, black mesh swivel chairs + maroon head chair, freestanding portable whiteboard + black speaker)
 */
export function populateAuthenticRooms(
  targetGroup: THREE.Group,
  floor: ConcreteFloorId,
  baseY: number,
  rooms: RoomDef[],
  mats: InteriorMaterials,
  deskUnitGeo: THREE.BufferGeometry,
  boardMat: THREE.MeshLambertMaterial,
  furnitureMat: THREE.MeshLambertMaterial,
  edgeMat: THREE.LineBasicMaterial
) {
  const ceilY = baseY + FLOOR_HEIGHT;
  const dummy = new THREE.Object3D();
  const tmpCol = new THREE.Color();
  const chalkMat = new THREE.MeshLambertMaterial({ map: getChalkboardTexture() });

  const furnParts: THREE.BufferGeometry[] = [];
  const boardParts: THREE.BufferGeometry[] = [];
  const railParts: THREE.BufferGeometry[] = [];
  const dadoParts: THREE.BufferGeometry[] = [];
  const darkTrimParts: THREE.BufferGeometry[] = [];
  const walnutParts: THREE.BufferGeometry[] = [];
  const mapleParts: THREE.BufferGeometry[] = [];
  const terraParts: THREE.BufferGeometry[] = [];
  const honeyParts: THREE.BufferGeometry[] = [];
  const carpetParts: THREE.BufferGeometry[] = [];
  const greyTileParts: THREE.BufferGeometry[] = [];
  const paleWallParts: THREE.BufferGeometry[] = [];
  const curtainParts: THREE.BufferGeometry[] = [];
  const screenParts: THREE.BufferGeometry[] = [];
  const redParts: THREE.BufferGeometry[] = [];
  const maroonParts: THREE.BufferGeometry[] = [];
  const darkParts: THREE.BufferGeometry[] = [];
  const whiteClothParts: THREE.BufferGeometry[] = [];
  const blueParts: THREE.BufferGeometry[] = [];
  const frostedParts: THREE.BufferGeometry[] = [];
  const whiteCeilParts: THREE.BufferGeometry[] = [];

  // Classroom student seating split into light-laminate desks + dark molded plastic chairs
  const deskOnlyGeo = safeMerge([
    makeBox(1.25, 0.05, 0.48, 0, 0.74, 0),
    makeBox(0.045, 0.72, 0.42, -0.56, 0.36, 0),
    makeBox(0.045, 0.72, 0.42, 0.56, 0.36, 0),
  ])!;
  const chairOnlyGeo = safeMerge([
    makeBox(0.46, 0.05, 0.42, -0.3, 0.44, 0.44),
    makeBox(0.46, 0.36, 0.04, -0.3, 0.64, 0.63),
    makeBox(0.46, 0.05, 0.42, 0.3, 0.44, 0.44),
    makeBox(0.46, 0.36, 0.04, 0.3, 0.64, 0.63),
  ])!;
  void deskUnitGeo;

  const deskInstances: Array<[number, number, number]> = [];
  const diagRot = -(32 * Math.PI) / 180;

  // Image 2: Classroom helper
  const addClassroom = (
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
    // Wide matte-green chalkboard with chalk diagrams + light aluminum frame & chalk ledge
    const [bx, bz] = toW(0, -d * 0.46);
    boardParts.push(makeBox(w * 0.62, 1.26, 0.05, bx, baseY + 1.86, bz, rotY));
    railParts.push(makeBox(w * 0.65, 0.06, 0.1, bx, baseY + 1.22, bz, rotY));
    railParts.push(makeBox(w * 0.65, 0.04, 0.06, bx, baseY + 2.5, bz, rotY));
    // Lower wall dado + dark trim
    dadoParts.push(makeBox(w * 0.9, 1.1, 0.04, bx, baseY + 0.77, bz, rotY));
    darkTrimParts.push(makeBox(w * 0.9, 0.04, 0.05, bx, baseY + 1.33, bz, rotY));

    // Teacher's desk in front corner (light laminate top + dark metal frame + chalkboard eraser on top!)
    const [tx, tz] = toW(w * 0.24, -d * 0.32);
    furnParts.push(makeBox(1.35, 0.05, 0.68, tx, baseY + 0.96, tz, rotY));
    darkParts.push(makeBox(1.26, 0.72, 0.6, tx, baseY + 0.58, tz, rotY));
    darkParts.push(makeBox(0.16, 0.05, 0.07, tx - 0.3, baseY + 1.01, tz, rotY)); // Eraser

    const startZ = -d * 0.12;
    const stepZ = (d * 0.66) / Math.max(rows, 1);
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

  for (const room of rooms) {
    if (room.floor !== floor) continue;

    // --- 4. SEMINAR HALL A (216 on 2F — Auditorium Style) ---
    if (room.id === '2-216') {
      const rx = room.x;
      const rz = room.z;
      // Front matte terracotta focal wall (facing East from stage at rx - 4.3)
      terraParts.push(makeBox(0.08, 3.2, 6.2, rx - 4.3, baseY + 1.82, rz));
      // Side walls clad in warm honey-oak wood paneling
      honeyParts.push(makeBox(9.2, 3.2, 0.08, rx, baseY + 1.82, rz - 5.9));
      honeyParts.push(makeBox(9.2, 3.2, 0.08, rx, baseY + 1.82, rz + 5.7));
      honeyParts.push(makeBox(0.08, 3.2, 2.8, rx - 4.3, baseY + 1.82, rz - 4.5));
      honeyParts.push(makeBox(0.08, 3.2, 2.8, rx - 4.3, baseY + 1.82, rz + 4.5));
      // Large white pull-down projection screen + ceiling-mounted projector
      screenParts.push(makeBox(0.06, 2.0, 3.6, rx - 4.22, baseY + 2.15, rz));
      darkParts.push(makeBox(0.45, 0.22, 0.45, rx - 0.5, ceilY - 0.42, rz));
      // Raised wooden platform + white-draped head table + 3 red executive chairs + dark wood podium on left (+Z)
      honeyParts.push(makeBox(2.2, 0.24, 6.8, rx - 3.2, baseY + 0.34, rz));
      whiteClothParts.push(makeBox(0.9, 0.78, 3.6, rx - 3.0, baseY + 0.85, rz));
      walnutParts.push(makeBox(0.68, 1.18, 0.78, rx - 2.9, baseY + 1.05, rz + 2.65)); // Dark podium on left
      for (const czOff of [-1.05, 0, 1.05]) {
        redParts.push(makeBox(0.56, 0.96, 0.56, rx - 3.65, baseY + 0.94, rz + czOff));
      }
      // Light beige/tan carpeted flooring + wide central aisle
      carpetParts.push(makeBox(8.8, 0.03, 11.4, rx + 0.2, baseY + 0.235, rz));
      // Coffered white drop-ceiling + recessed circular warm-white LED downlights + perimeter cove lighting + 2 square AC cassettes
      whiteCeilParts.push(makeBox(9.2, 0.14, 11.4, rx, ceilY - 0.1, rz));
      railParts.push(makeBox(0.95, 0.1, 0.95, rx - 0.6, ceilY - 0.16, rz - 2.8));
      railParts.push(makeBox(0.95, 0.1, 0.95, rx - 0.6, ceilY - 0.16, rz + 2.8));
      // Linear perimeter cove lights & circular LED downlights
      screenParts.push(makeBox(8.6, 0.04, 0.14, rx, ceilY - 0.18, rz - 5.3));
      screenParts.push(makeBox(8.6, 0.04, 0.14, rx, ceilY - 0.18, rz + 5.1));
      for (const lx of [rx - 2.4, rx, rx + 2.4]) {
        for (const lz of [rz - 2.0, rz, rz + 2.0]) {
          screenParts.push(makeBox(0.28, 0.04, 0.28, lx, ceilY - 0.18, lz));
        }
      }

      // Fixed auditorium seats: black cushioned backs + red fabric seats + light wood armrests (clean non-overlapping offsets)
      const seatBackGeo = makeBox(0.12, 0.78, 0.56, 0, 0.66, 0);
      const seatCushionGeo = makeBox(0.42, 0.13, 0.52, -0.24, 0.39, 0);
      const seatArmGeo = safeMerge([
        makeBox(0.52, 0.07, 0.07, -0.12, 0.56, -0.29),
        makeBox(0.52, 0.07, 0.07, -0.12, 0.56, 0.29),
        makeBox(0.06, 0.44, 0.06, -0.2, 0.34, -0.29),
        makeBox(0.06, 0.44, 0.06, -0.2, 0.34, 0.29),
      ])!;
      const seatPts: Array<[number, number]> = [];
      for (let r = 0; r < 5; r++) {
        const sx = rx - 1.1 + r * 1.12;
        for (const szOff of [-3.6, -2.7, -1.8, 1.8, 2.7, 3.6]) {
          seatPts.push([sx, rz + szOff]);
        }
      }
      const backInst = new THREE.InstancedMesh(seatBackGeo, mats.chairDark, seatPts.length);
      const cushInst = new THREE.InstancedMesh(seatCushionGeo, mats.chairRed, seatPts.length);
      const armInst = new THREE.InstancedMesh(seatArmGeo, mats.woodArm, seatPts.length);
      seatPts.forEach(([sx, sz], idx) => {
        dummy.position.set(sx, baseY + 0.22, sz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        backInst.setMatrixAt(idx, dummy.matrix);
        cushInst.setMatrixAt(idx, dummy.matrix);
        armInst.setMatrixAt(idx, dummy.matrix);
      });
      targetGroup.add(backInst, cushInst, armInst);
      continue;
    }

    // --- 5. SEMINAR HALL B (602 on 6F — Lecture / Classroom Style) ---
    if (room.id === '6-602') {
      const rx = room.x;
      const rz = room.z;
      // Pale yellow/cream walls + light grey tiled floor
      paleWallParts.push(makeBox(9.0, 3.2, 0.08, rx, baseY + 1.82, rz + 8.0));
      greyTileParts.push(makeBox(9.2, 0.03, 16.4, rx, baseY + 0.235, rz));
      // White grid drop-ceiling + rectangular LED panels + multiple white ceiling fans
      whiteCeilParts.push(makeBox(9.2, 0.1, 16.4, rx, ceilY - 0.08, rz));
      for (const fz of [-4.5, 0, 4.5]) {
        for (const fx of [rx - 2.1, rx + 2.1]) {
          whiteCeilParts.push(makeBox(1.15, 0.04, 0.14, fx, ceilY - 0.3, rz + fz));
          whiteCeilParts.push(makeBox(0.14, 0.04, 1.15, fx, ceilY - 0.3, rz + fz));
          screenParts.push(makeBox(0.55, 0.04, 0.55, fx, ceilY - 0.14, rz + fz - 2.0));
        }
      }
      // Front area facing South (+Z = rz + 8.0): Right wall (-X = rx - 4.5) has windows + sheer gold curtains;
      // Left wall (+X = rx + 4.5) has white paneled double doors with glass inserts
      for (const cz of [-5.2, -1.5, 2.2, 5.5]) {
        curtainParts.push(makeBox(0.06, 1.85, 2.4, rx - 4.45, baseY + 1.9, rz + cz));
      }
      // Left wall (-38.5): white paneled double doors with glass inserts at Z = -11.1 (exact doorway opening!)
      whiteClothParts.push(makeBox(0.1, 2.35, 2.04, -38.48, baseY + 1.39, -11.1));
      frostedParts.push(makeBox(0.12, 0.95, 0.55, -38.48, baseY + 1.68, -11.52));
      frostedParts.push(makeBox(0.12, 0.95, 0.55, -38.48, baseY + 1.68, -10.68));

      // Raised wooden dais + curved light-wood podium/desk + screen + 2 vertical green chalkboards + blue/white water dispenser in left corner (+X)
      honeyParts.push(makeBox(7.2, 0.22, 1.9, rx, baseY + 0.33, rz + 6.9));
      // Curved multi-segment light-wood podium
      mapleParts.push(makeBox(1.8, 1.05, 0.72, rx, baseY + 0.96, rz + 6.45));
      mapleParts.push(makeBox(1.2, 1.05, 0.24, rx, baseY + 0.96, rz + 6.08));
      screenParts.push(makeBox(2.9, 1.7, 0.06, rx, baseY + 2.1, rz + 7.92));
      boardParts.push(makeBox(1.3, 1.45, 0.06, rx - 2.35, baseY + 1.95, rz + 7.92));
      boardParts.push(makeBox(1.3, 1.45, 0.06, rx + 2.35, baseY + 1.95, rz + 7.92));
      // Water dispenser (white base + blue bottle top) in left front corner (+X, +Z)
      whiteClothParts.push(makeBox(0.45, 0.95, 0.45, rx + 3.6, baseY + 0.7, rz + 7.2));
      blueParts.push(makeBox(0.34, 0.45, 0.34, rx + 3.6, baseY + 1.38, rz + 7.2));

      // Student desk-chair combos: white tabletops on black frames; front rows red & royal blue, back half warm wooden-slat chairs
      const tabletTopGeo = makeBox(0.64, 0.04, 0.46, 0, 0.72, 0.22);
      const frameGeo = safeMerge([
        makeBox(0.04, 0.7, 0.4, -0.28, 0.35, 0.16),
        makeBox(0.04, 0.7, 0.4, 0.28, 0.35, 0.16),
      ])!;
      const moldedChairGeo = safeMerge([
        makeBox(0.46, 0.42, 0.05, 0, 0.65, -0.22),
        makeBox(0.46, 0.05, 0.44, 0, 0.42, -0.02),
      ])!;
      const chairPts: Array<[number, number, number]> = [];
      for (let r = 0; r < 6; r++) {
        const cz = rz + 4.4 - r * 1.65; // Row 0 near stage -> Row 5 at back
        for (const [cIdx, cxOff] of [-3.1, -2.1, -1.1, 1.1, 2.1, 3.1].entries()) {
          const colorHex = r >= 3 ? 0xb88248 : (r + cIdx) % 3 === 0 ? 0x1d4ed8 : 0xc92a2a;
          chairPts.push([rx + cxOff, cz, colorHex]);
        }
      }
      const topInst = new THREE.InstancedMesh(tabletTopGeo, mats.whiteScreen, chairPts.length);
      const frmInst = new THREE.InstancedMesh(frameGeo, mats.chairDark, chairPts.length);
      const chInst = new THREE.InstancedMesh(
        moldedChairGeo,
        new THREE.MeshLambertMaterial({ color: 0xffffff }),
        chairPts.length
      );
      chairPts.forEach(([cx, cz, col], idx) => {
        dummy.position.set(cx, baseY + 0.22, cz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        topInst.setMatrixAt(idx, dummy.matrix);
        frmInst.setMatrixAt(idx, dummy.matrix);
        chInst.setMatrixAt(idx, dummy.matrix);
        tmpCol.setHex(col);
        chInst.setColorAt(idx, tmpCol);
      });
      if (chInst.instanceColor) chInst.instanceColor.needsUpdate = true;
      targetGroup.add(topInst, frmInst, chInst);
      continue;
    }

    // --- 6. CONFERENCE ROOM (015 Board Room GF, 310 3F, 611 6F) ---
    if (room.id === 'g-015' || room.id === '3-310' || room.id === '6-611') {
      const rx = room.x;
      const rz = room.z;
      const isBoard = room.id === 'g-015';
      const tLen = isBoard ? 7.6 : 4.8;
      const wHalf = isBoard ? 2.65 : 2.1;

      // Floor-to-ceiling dark walnut wood paneling + black reveal lines + left wall integrated storage cabinets
      walnutParts.push(makeBox(0.38, 3.3, isBoard ? 9.8 : 5.8, rx - wHalf, baseY + 1.85, rz));
      walnutParts.push(makeBox(wHalf * 2, 3.3, 0.14, rx, baseY + 1.85, rz - tLen * 0.5 - 1.3));
      // Black horizontal & vertical reveal seams on cabinetry wall
      for (const vy of [0.95, 2.75]) {
        darkTrimParts.push(makeBox(0.4, 0.035, isBoard ? 9.8 : 5.8, rx - wHalf, baseY + vy, rz));
      }
      for (let vz = -4.2; vz <= 4.2; vz += 1.05) {
        if (!isBoard && Math.abs(vz) > 2.4) continue;
        darkTrimParts.push(makeBox(0.4, 3.3, 0.03, rx - wHalf, baseY + 1.85, rz + vz));
        handlePartsSafe(railParts, rx - wHalf + 0.21, baseY + 1.45, rz + vz + 0.25);
      }

      // Coffered white ceiling with dark wood trim + square recessed LEDs + fan + central AC cassette + projector
      whiteCeilParts.push(makeBox(wHalf * 2, 0.1, isBoard ? 9.8 : 5.8, rx, ceilY - 0.1, rz));
      walnutParts.push(makeBox(wHalf * 2, 0.14, 0.45, rx, ceilY - 0.12, rz - tLen * 0.5 - 0.9));
      walnutParts.push(makeBox(wHalf * 2, 0.14, 0.45, rx, ceilY - 0.12, rz + tLen * 0.5 + 0.9));
      railParts.push(makeBox(0.9, 0.1, 0.9, rx, ceilY - 0.16, rz)); // Central AC cassette
      whiteCeilParts.push(makeBox(1.1, 0.04, 0.14, rx, ceilY - 0.3, rz + 1.5)); // Ceiling fan
      whiteCeilParts.push(makeBox(0.14, 0.04, 1.1, rx, ceilY - 0.3, rz + 1.5));
      darkParts.push(makeBox(0.4, 0.18, 0.4, rx, ceilY - 0.38, rz - 1.5)); // Small projector
      for (const lx of [rx - 1.5, rx + 1.5]) {
        for (const lz of [rz - 2.4, rz, rz + 2.4]) {
          screenParts.push(makeBox(0.32, 0.04, 0.32, lx, ceilY - 0.17, lz));
        }
      }

      // Elongated rectangular boardroom table: dark walnut border + light maple/birch center inlay + dark cable grommets
      walnutParts.push(makeBox(2.05, 0.74, tLen, rx, baseY + 0.59, rz));
      mapleParts.push(makeBox(1.18, 0.03, tLen - 0.9, rx, baseY + 0.97, rz));
      for (let gz = -tLen * 0.34; gz <= tLen * 0.34; gz += 1.45) {
        darkTrimParts.push(makeBox(0.16, 0.04, 0.16, rx, baseY + 0.99, rz + gz));
      }

      // Freestanding portable whiteboard on white metal frame (non-overlapping Z planes) + black speaker above
      screenParts.push(makeBox(1.75, 1.1, 0.04, rx, baseY + 1.5, rz - tLen * 0.5 - 0.8));
      railParts.push(makeBox(1.84, 1.18, 0.04, rx, baseY + 1.5, rz - tLen * 0.5 - 0.86));
      railParts.push(makeBox(0.06, 1.4, 0.06, rx - 0.88, baseY + 0.9, rz - tLen * 0.5 - 0.86));
      railParts.push(makeBox(0.06, 1.4, 0.06, rx + 0.88, baseY + 0.9, rz - tLen * 0.5 - 0.86));
      darkParts.push(makeBox(0.34, 0.24, 0.22, rx, baseY + 2.85, rz - tLen * 0.5 - 1.18));

      // Single maroon/burgundy executive chair at head of table
      maroonParts.push(makeBox(0.64, 1.08, 0.64, rx, baseY + 0.76, rz + tLen * 0.5 + 0.55));

      // Black mesh-back ergonomic swivel chairs along both long sides
      const meshChairGeo = safeMerge([
        makeBox(0.1, 0.68, 0.52, 0, 0.8, 0),
        makeBox(0.48, 0.08, 0.5, 0.18, 0.46, 0),
        makeBox(0.08, 0.44, 0.08, 0.18, 0.22, 0),
      ])!;
      const countSide = isBoard ? 6 : 4;
      const execPts: Array<[number, number, number]> = [];
      for (let i = 0; i < countSide; i++) {
        const zPos = rz - tLen * 0.38 + (i / Math.max(countSide - 1, 1)) * (tLen * 0.76);
        execPts.push([rx - 1.28, zPos, 0]);
        execPts.push([rx + 1.28, zPos, Math.PI]);
      }
      const execInst = new THREE.InstancedMesh(meshChairGeo, mats.chairDark, execPts.length);
      execPts.forEach(([ex, ez, ry], idx) => {
        dummy.position.set(ex, baseY + 0.22, ez);
        dummy.rotation.set(0, ry, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        execInst.setMatrixAt(idx, dummy.matrix);
      });
      targetGroup.add(execInst);
      continue;
    }

    // --- 3. CENTRAL LIBRARY ENTRANCE (113 on 1F & 616 on 6F) ---
    if (room.category === 'library') {
      const isMainLib = room.id === '1-113';
      const { headerTex, infoTex } = getLibrarySignTextures(
        isMainLib ? '113' : '616',
        isMainLib ? 'LIBRARY AND READING ROOM' : 'DIGITAL LIBRARY'
      );
      const doorX = isMainLib ? 40.19 : 46.99;
      // White doorframe + propped-open white wooden door clearly visible from corridor
      whiteClothParts.push(makeBox(1.9, 0.12, 0.34, doorX, baseY + 2.52, 9.8));
      whiteClothParts.push(makeBox(0.11, 2.35, 0.34, doorX - 0.88, baseY + 1.38, 9.8));
      whiteClothParts.push(makeBox(0.11, 2.35, 0.34, doorX + 0.88, baseY + 1.38, 9.8));
      whiteClothParts.push(makeBox(0.08, 2.28, 1.05, doorX + 0.72, baseY + 1.35, 9.45, 0.25));
      // Navy signboard directly above doorframe
      const signMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(2.5, 0.64),
        new THREE.MeshBasicMaterial({ map: headerTex })
      );
      signMesh.position.set(doorX, baseY + 2.94, 10.02);
      targetGroup.add(signMesh);

      // Gold/brass-framed informational board to the left (cleanly in front of wall, zero overlap)
      const infoMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1.25, 1.85),
        new THREE.MeshBasicMaterial({ map: infoTex })
      );
      infoMesh.position.set(doorX - 1.85, baseY + 1.85, 10.02);
      targetGroup.add(infoMesh);

      // Lower wood-grain brown/taupe paneling capped with black trim strip (strictly between X=36.5 and door frame)
      const panelCenterX = doorX - 2.3;
      walnutParts.push(makeBox(2.7, 1.06, 0.04, panelCenterX, baseY + 0.75, 9.95));
      darkTrimParts.push(makeBox(2.7, 0.06, 0.05, panelCenterX, baseY + 1.3, 9.96));

      // Red fire extinguisher on white wall to the right + frosted glass window with black frames
      redParts.push(makeBox(0.22, 0.62, 0.22, doorX + 1.35, baseY + 1.45, 10.06));
      darkParts.push(makeBox(0.06, 0.3, 0.06, doorX + 1.35, baseY + 1.82, 10.06));
      frostedParts.push(makeBox(1.8, 1.45, 0.04, doorX + 2.75, baseY + 1.8, 9.97));
      darkTrimParts.push(makeBox(1.88, 1.52, 0.03, doorX + 2.75, baseY + 1.8, 9.95));

      // Inner hallway leading to dark paneled double door with vertical glass cutouts
      walnutParts.push(makeBox(1.8, 2.25, 0.1, doorX, baseY + 1.34, 5.2));
      frostedParts.push(makeBox(0.32, 1.4, 0.12, doorX - 0.35, baseY + 1.45, 5.2));
      frostedParts.push(makeBox(0.32, 1.4, 0.12, doorX + 0.35, baseY + 1.45, 5.2));

      // Library interior bookshelves + reading tables
      const span = (room.areaSqm ?? 150) > 250 ? [-9, -5.5, -2, 1.5, 5, 8.5] : [-2.2, 0.8, 3.2];
      for (const ox of span) {
        walnutParts.push(makeBox(0.65, 2.05, 6.8, room.x + ox, baseY + 1.24, room.z - 1.2));
      }
      furnParts.push(makeBox(6.0, 0.74, 1.4, room.x, baseY + 0.59, room.z + 3.2));
      continue;
    }

    // --- 2. CLASSROOMS & TUTORIAL ROOMS ---
    if (room.category === 'classroom') {
      if (room.x < -36) {
        addClassroom(room.x, room.z, 7.2, 7.2, Math.PI, 3, 3);
      } else if (room.z < -2.6 && room.x < 6) {
        addClassroom(room.x, room.z, 7.2, 5.2, diagRot + Math.PI * 0.5, 3, 3);
      } else if (room.x > 15) {
        const wide = (room.areaSqm ?? 67) > 100;
        addClassroom(room.x, room.z, 10.2, wide ? 8.8 : 4.5, Math.PI * 0.5, wide ? 4 : 2, 4);
      }
    } else if (room.category === 'lab') {
      const isSpine = room.z < -2.6 && room.x > -36 && room.x < 6;
      const rot = isSpine ? diagRot : 0;
      const c = Math.cos(rot);
      const s = Math.sin(rot);
      for (const lz of [-2.4, 0.2, 2.8]) {
        const lx = room.x + lz * s;
        const lzz = room.z + lz * c;
        furnParts.push(makeBox(3.8, 0.76, 0.85, lx, baseY + 0.6, lzz, rot));
        boardParts.push(makeBox(3.2, 0.38, 0.14, lx, baseY + 1.18, lzz, rot));
      }
    } else if (room.category === 'studio') {
      for (const dz of [-2.6, 0.0, 2.6]) {
        furnParts.push(makeBox(4.2, 0.84, 1.05, room.x, baseY + 0.64, room.z + dz));
      }
    } else if (room.category === 'office' || room.category === 'lounge') {
      furnParts.push(makeBox(3.4, 0.74, 1.4, room.x, baseY + 0.59, room.z));
    }
  }

  // Instanced classroom light-laminate desks + dark molded plastic chairs
  if (deskInstances.length > 0) {
    const deskInst = new THREE.InstancedMesh(deskOnlyGeo, furnitureMat, deskInstances.length);
    const chairInst = new THREE.InstancedMesh(chairOnlyGeo, mats.chairDark, deskInstances.length);
    deskInstances.forEach(([dx, dz, ry], idx) => {
      dummy.position.set(dx, baseY + 0.22, dz);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      deskInst.setMatrixAt(idx, dummy.matrix);
      chairInst.setMatrixAt(idx, dummy.matrix);
    });
    targetGroup.add(deskInst, chairInst);
  }

  if (furnParts.length > 0) {
    const furnGeo = safeMerge(furnParts)!;
    targetGroup.add(new THREE.Mesh(furnGeo, furnitureMat));
    targetGroup.add(new THREE.LineSegments(new THREE.EdgesGeometry(furnGeo, 25), edgeMat));
  }
  if (boardParts.length) targetGroup.add(new THREE.Mesh(safeMerge(boardParts)!, chalkMat));
  if (railParts.length) targetGroup.add(new THREE.Mesh(safeMerge(railParts)!, mats.chalkRail));
  if (dadoParts.length) targetGroup.add(new THREE.Mesh(safeMerge(dadoParts)!, mats.dado));
  if (darkTrimParts.length) targetGroup.add(new THREE.Mesh(safeMerge(darkTrimParts)!, mats.darkTrim));
  if (walnutParts.length) targetGroup.add(new THREE.Mesh(safeMerge(walnutParts)!, mats.walnut));
  if (mapleParts.length) targetGroup.add(new THREE.Mesh(safeMerge(mapleParts)!, mats.maple));
  if (terraParts.length) targetGroup.add(new THREE.Mesh(safeMerge(terraParts)!, mats.terracottaWall));
  if (honeyParts.length) targetGroup.add(new THREE.Mesh(safeMerge(honeyParts)!, mats.honeyWood));
  if (carpetParts.length) targetGroup.add(new THREE.Mesh(safeMerge(carpetParts)!, mats.carpet));
  if (greyTileParts.length) targetGroup.add(new THREE.Mesh(safeMerge(greyTileParts)!, mats.greyTile));
  if (paleWallParts.length) targetGroup.add(new THREE.Mesh(safeMerge(paleWallParts)!, mats.paleCreamWall));
  if (curtainParts.length) targetGroup.add(new THREE.Mesh(safeMerge(curtainParts)!, mats.curtainGold));
  if (screenParts.length) targetGroup.add(new THREE.Mesh(safeMerge(screenParts)!, mats.whiteScreen));
  if (redParts.length) targetGroup.add(new THREE.Mesh(safeMerge(redParts)!, mats.fireRed));
  if (maroonParts.length) targetGroup.add(new THREE.Mesh(safeMerge(maroonParts)!, mats.chairMaroon));
  if (darkParts.length) targetGroup.add(new THREE.Mesh(safeMerge(darkParts)!, mats.chairDark));
  if (whiteClothParts.length) targetGroup.add(new THREE.Mesh(safeMerge(whiteClothParts)!, mats.noticeWhite));
  if (blueParts.length) targetGroup.add(new THREE.Mesh(safeMerge(blueParts)!, mats.waterBlue));
  if (frostedParts.length) targetGroup.add(new THREE.Mesh(safeMerge(frostedParts)!, mats.frostedGlass));
  if (whiteCeilParts.length) targetGroup.add(new THREE.Mesh(safeMerge(whiteCeilParts)!, mats.whiteCeiling));

  void boardMat;
}

function handlePartsSafe(arr: THREE.BufferGeometry[], x: number, y: number, z: number) {
  arr.push(makeBox(0.04, 0.24, 0.04, x, y, z));
}
