import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildCampusScene } from './campusBuilder';
import {
  CAMPUS_ROOMS,
  diagPt,
  FLOOR_HEIGHT,
  FLOOR_ORDER,
  getFloorBaseY,
  swPt,
} from './campusData';
import type { ConcreteFloorId, FloorId, NavMode, RoomDef, ThemeMode } from './types';

// DOM Elements
const canvas = document.getElementById('campus-canvas') as HTMLCanvasElement;
const labelsLayer = document.getElementById('labels-layer') as HTMLDivElement;
const fpsValueEl = document.getElementById('fps-value') as HTMLSpanElement;
const msValueEl = document.getElementById('ms-value') as HTMLSpanElement;
const subtitleEl = document.getElementById('subtitle-text') as HTMLParagraphElement;
const directoryListEl = document.getElementById('directory-list') as HTMLDivElement;
const directoryBodyEl = document.getElementById('directory-body') as HTMLDivElement;
const roomSearchEl = document.getElementById('room-search') as HTMLInputElement;
const controlsHintEl = document.getElementById('controls-hint') as HTMLDivElement;
const walkReticleEl = document.getElementById('walk-reticle') as HTMLDivElement;
const walkPromptEl = document.getElementById('walk-prompt') as HTMLDivElement;
const minimapCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
const minimapCtx = minimapCanvas.getContext('2d')!;
const cutawayBtn = document.getElementById('btn-toggle-cutaway') as HTMLButtonElement;

// Scene & Renderer (60 FPS locked)
const scene = new THREE.Scene();
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// Static shadow map: re-rendered only when floor visibility changes
renderer.shadowMap.autoUpdate = false;

const camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.2, 480);
camera.position.set(2, 58, 78);

// Lighting
const hemiLight = new THREE.HemisphereLight(0xffffff, 0xc7d7f0, 0.92);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 0.62);
dirLight.position.set(50, 105, 65);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(1024, 1024);
dirLight.shadow.camera.near = 10;
dirLight.shadow.camera.far = 260;
dirLight.shadow.camera.left = -85;
dirLight.shadow.camera.right = 85;
dirLight.shadow.camera.top = 70;
dirLight.shadow.camera.bottom = -70;
dirLight.shadow.bias = -0.0006;
scene.add(dirLight);

// Build 3D Campus (Vasantdada Patil College G+6)
const campus = buildCampusScene(scene);
campus.applyTheme('blueprint', scene);
renderer.shadowMap.needsUpdate = true;

// Orbit Controls
const orbit = new OrbitControls(camera, canvas);
orbit.enableDamping = true;
orbit.dampingFactor = 0.08;
orbit.maxPolarAngle = Math.PI * 0.495;
orbit.minDistance = 2;
orbit.maxDistance = 210;
orbit.target.set(2, 6, -2);

// App State
let activeFloor: FloorId = 'all';
let navMode: NavMode = 'orbit';
let themeMode: ThemeMode = 'blueprint';
let labelsEnabled = true;
// Keep building intact by default so ceilings and upper floors are always visible!
let cutawayEnabled = false;

// Smooth Camera Fly-To State
let flyActive = false;
const flyCamTarget = new THREE.Vector3();
const flyLookTarget = new THREE.Vector3();

// Walk Mode State (starts in A' Wing Main Corridor on Ground Floor)
let walkFloor: ConcreteFloorId = 'G';
let walkYaw = -Math.PI * 0.5;
let walkPitch = 0;
let isDraggingLook = false;
const walkPos = new THREE.Vector3(12.5, 1.9, 11.4);

// Keyboard State
const keys = new Set<string>();
window.addEventListener('keydown', (e) => {
  if (document.activeElement === roomSearchEl) return;
  const k = e.key.toLowerCase();
  keys.add(k);

  if (k === '0') setFloor('all');
  if (k === 'g') setFloor('G');
  if (k === '1' || k === '2' || k === '3' || k === '4' || k === '5' || k === '6') {
    setFloor(k as ConcreteFloorId);
  }
  if (k === 'r') resetCamera();
  if (k === 'l') toggleLabels();
  if (k === 'c') toggleCutaway();
  if (k === 'f' && navMode === 'walk') tryFloorTransit(e.shiftKey ? -1 : 1);
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

// Pointer Look for Walk Mode
canvas.addEventListener('click', () => {
  if (navMode === 'walk' && document.pointerLockElement !== canvas) {
    try {
      Promise.resolve(canvas.requestPointerLock?.()).catch(() => {});
    } catch {
      // Fallback to drag-to-look when pointer lock is unavailable
    }
  }
});
window.addEventListener('mousemove', (e) => {
  if (navMode !== 'walk') return;
  if (document.pointerLockElement === canvas || isDraggingLook) {
    walkYaw -= e.movementX * 0.0022;
    walkPitch = Math.max(-1.25, Math.min(1.25, walkPitch - e.movementY * 0.0022));
  }
});
canvas.addEventListener('mousedown', () => {
  if (navMode === 'walk') isDraggingLook = true;
});
window.addEventListener('mouseup', () => {
  isDraggingLook = false;
});

// Create Projected 3D Labels
const labelMap = new Map<string, { el: HTMLDivElement; room: RoomDef }>();
for (const room of CAMPUS_ROOMS) {
  const el = document.createElement('div');
  el.className = `map-label ${room.category === 'building' ? 'building-label' : ''}`;
  el.textContent = room.name;
  el.addEventListener('click', (ev) => {
    ev.stopPropagation();
    focusRoom(room);
  });
  labelsLayer.appendChild(el);
  labelMap.set(room.id, { el, room });
}

// Directory Rendering
function renderDirectory(filter = '') {
  const q = filter.trim().toLowerCase();
  directoryListEl.innerHTML = '';

  const groups: Array<{ title: string; floor: FloorId }> = [
    { title: 'Campus Site Plan', floor: 'all' },
    { title: 'Ground Floor (001–019)', floor: 'G' },
    { title: '1st Floor (101–113)', floor: '1' },
    { title: '2nd Floor (201–216)', floor: '2' },
    { title: '3rd Floor (301–317)', floor: '3' },
    { title: '4th Floor (401–417)', floor: '4' },
    { title: '5th Floor (501–516)', floor: '5' },
    { title: '6th Floor (601–616)', floor: '6' },
  ];

  for (const grp of groups) {
    const items = CAMPUS_ROOMS.filter(
      (r) => r.floor === grp.floor && (!q || r.name.toLowerCase().includes(q))
    );
    if (items.length === 0) continue;

    const h = document.createElement('div');
    h.className = 'dir-group';
    h.textContent = grp.title;
    directoryListEl.appendChild(h);

    for (const room of items) {
      const btn = document.createElement('button');
      btn.className = 'dir-item';
      const tag = room.floor === 'all' ? 'SITE' : room.floor === 'G' ? 'GF' : `${room.floor}F`;
      btn.innerHTML = `<span>${room.name}</span><span class="dir-tag">${tag}</span>`;
      btn.addEventListener('click', () => focusRoom(room));
      directoryListEl.appendChild(btn);
    }
  }
}
renderDirectory();
roomSearchEl.addEventListener('input', () => renderDirectory(roomSearchEl.value));

const FLOOR_NAMES: Record<ConcreteFloorId, string> = {
  G: 'Ground Floor Plan (Admin, Workshop & Canteen)',
  '1': 'First Floor Plan (Labs & 404m² Library)',
  '2': 'Second Floor Plan (Classrooms, Labs & Seminar Hall)',
  '3': 'Third Floor Plan (Labs, Classrooms & Common Room)',
  '4': 'Fourth Floor Plan (Drawing Hall, Studios & Craft Center)',
  '5': 'Fifth Floor Plan (Applied Art & Fine Art Studios)',
  '6': 'Sixth Floor Plan (Law Office, Digital Library & Seminar)',
};

/**
 * Updates visibility of floors and roof.
 * In Walk Mode (or when Building: Intact is active), ALL 7 floors + roof stay visible
 * so ceilings, ceiling beams, LED panels, and upper stories remain intact!
 */
function syncFloorVisibility() {
  const showFullShell = navMode === 'walk' || !cutawayEnabled || activeFloor === 'all';
  if (showFullShell) {
    for (const fl of FLOOR_ORDER) {
      campus.floorGroups[fl].visible = true;
      // Show detailed interior desks/furniture/lights only on the active floor (or G when ALL)
      campus.interiorGroups[fl].visible =
        navMode === 'walk' ? fl === walkFloor : activeFloor === 'all' ? fl === 'G' : fl === activeFloor;
    }
    campus.roofGroup.visible = true;
  } else {
    const idx = FLOOR_ORDER.indexOf(activeFloor as ConcreteFloorId);
    for (let i = 0; i < FLOOR_ORDER.length; i++) {
      const fl = FLOOR_ORDER[i];
      campus.floorGroups[fl].visible = i <= idx;
      campus.interiorGroups[fl].visible = i === idx;
    }
    campus.roofGroup.visible = false;
  }
  renderer.shadowMap.needsUpdate = true;
}

// Floor Navigation (G + 6 Upper Floors)
function setFloor(floor: FloorId, moveCamera = true) {
  activeFloor = floor;
  if (floor !== 'all') {
    walkFloor = floor;
  }
  syncFloorVisibility();

  document.querySelectorAll<HTMLButtonElement>('.floor-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.floor === floor);
  });

  if (floor === 'all') {
    subtitleEl.textContent = 'Engineering & Visual Arts · G+6 Blueprint';
    if (moveCamera && navMode === 'orbit') {
      flyTo(2, 58, 78, 2, 6, -2);
    }
  } else {
    const baseY = getFloorBaseY(floor);
    subtitleEl.textContent = FLOOR_NAMES[floor];
    if (navMode === 'walk') {
      walkPos.y = baseY + 1.9;
    } else if (moveCamera) {
      if (cutawayEnabled) {
        flyTo(2, baseY + 52, 50, 2, baseY + 1.2, -3);
      } else {
        // In Intact Drone mode, fly to a clean interior/exterior eye-level vantage for that floor!
        flyTo(12.5, baseY + 2.2, 24.0, 12.5, baseY + 1.8, 4.0);
      }
    }
  }
}

function toggleCutaway() {
  cutawayEnabled = !cutawayEnabled;
  cutawayBtn.textContent = cutawayEnabled ? 'Building: Cutaway' : 'Building: Intact';
  cutawayBtn.classList.toggle('active', cutawayEnabled);
  syncFloorVisibility();
  if (navMode === 'orbit' && activeFloor !== 'all') {
    setFloor(activeFloor, true);
  }
}

function flyTo(cx: number, cy: number, cz: number, tx: number, ty: number, tz: number) {
  flyCamTarget.set(cx, cy, cz);
  flyLookTarget.set(tx, ty, tz);
  flyActive = true;
}

function focusRoom(room: RoomDef) {
  if (room.floor !== 'all' && activeFloor !== room.floor) {
    setFloor(room.floor, false);
  } else if (room.floor === 'all' && activeFloor !== 'all') {
    setFloor('all', false);
  }

  if (navMode === 'walk') {
    if (room.floor !== 'all') {
      walkFloor = room.floor;
    }
    const baseY = room.floor === 'all' ? 0 : getFloorBaseY(room.floor);
    walkPos.set(room.x, baseY + 1.9, room.z);
  } else if (room.floor !== 'all' && !cutawayEnabled) {
    // Intact Drone mode: glide right inside the room at eye level so ceilings & furniture are visible!
    flyTo(room.x, room.y + 1.95, room.z + 4.2, room.x, room.y + 1.7, room.z - 2.0);
  } else {
    const dist = room.focusDistance ?? 18;
    flyTo(room.x, room.y + dist * 0.95, room.z + dist * 0.85, room.x, room.y + 1, room.z);
  }
}

function resetCamera() {
  if (navMode === 'walk') {
    const baseY = getFloorBaseY(walkFloor);
    walkPos.set(12.5, baseY + 1.9, 11.4);
    walkYaw = -Math.PI * 0.5;
    walkPitch = 0;
  } else {
    setFloor(activeFloor, true);
  }
}

function setNavMode(mode: NavMode) {
  navMode = mode;
  document.getElementById('btn-mode-orbit')!.classList.toggle('active', mode === 'orbit');
  document.getElementById('btn-mode-walk')!.classList.toggle('active', mode === 'walk');

  if (mode === 'walk') {
    orbit.enabled = false;
    flyActive = false;
    if (activeFloor === 'all') setFloor('G', false);
    syncFloorVisibility();
    const baseY = getFloorBaseY(walkFloor);
    walkPos.set(12.5, baseY + 1.9, 11.4);
    walkYaw = -Math.PI * 0.5;
    walkPitch = 0;
    walkReticleEl.classList.remove('hidden');
    controlsHintEl.innerHTML =
      '<strong>Walk Mode:</strong> Click canvas to look · <strong>WASD</strong> move · <strong>Shift</strong> sprint · <strong>F / Shift+F</strong> Stairs/Lift · <strong>Esc</strong> unlock';
  } else {
    if (document.pointerLockElement === canvas) {
      document.exitPointerLock?.();
    }
    orbit.enabled = true;
    walkReticleEl.classList.add('hidden');
    walkPromptEl.classList.add('hidden');
    syncFloorVisibility();
    controlsHintEl.innerHTML =
      '<strong>Orbit:</strong> Left-drag rotate · Right-drag pan · Scroll zoom · <strong>WASD</strong> glide · <strong>Q/E</strong> altitude · <strong>C</strong> Cutaway · <strong>G, 1–6, 0</strong> floors';
    setFloor(activeFloor, true);
  }
}

function tryFloorTransit(delta: number) {
  const idx = FLOOR_ORDER.indexOf(walkFloor);
  const nextIdx = (idx + delta + FLOOR_ORDER.length) % FLOOR_ORDER.length;
  setFloor(FLOOR_ORDER[nextIdx], false);
}

function toggleLabels() {
  labelsEnabled = !labelsEnabled;
  const btn = document.getElementById('btn-toggle-labels')!;
  btn.textContent = `Labels: ${labelsEnabled ? 'ON' : 'OFF'}`;
  btn.classList.toggle('active', labelsEnabled);
}

// Wire UI Buttons
document.querySelectorAll<HTMLButtonElement>('.floor-btn').forEach((btn) => {
  btn.addEventListener('click', () => setFloor(btn.dataset.floor as FloorId));
});
document.getElementById('btn-mode-orbit')!.addEventListener('click', () => setNavMode('orbit'));
document.getElementById('btn-mode-walk')!.addEventListener('click', () => setNavMode('walk'));
cutawayBtn.addEventListener('click', toggleCutaway);
document.getElementById('btn-toggle-labels')!.addEventListener('click', toggleLabels);
document.getElementById('btn-reset-cam')!.addEventListener('click', resetCamera);

document.getElementById('btn-toggle-dir')!.addEventListener('click', (e) => {
  const collapsed = directoryBodyEl.classList.toggle('collapsed');
  (e.currentTarget as HTMLButtonElement).textContent = collapsed ? '+' : '−';
});

document.getElementById('btn-theme-blueprint')!.addEventListener('click', () => {
  themeMode = 'blueprint';
  document.body.classList.remove('theme-night');
  document.getElementById('btn-theme-blueprint')!.classList.add('active');
  document.getElementById('btn-theme-night')!.classList.remove('active');
  campus.applyTheme('blueprint', scene);
});

document.getElementById('btn-theme-night')!.addEventListener('click', () => {
  themeMode = 'night';
  document.body.classList.add('theme-night');
  document.getElementById('btn-theme-night')!.classList.add('active');
  document.getElementById('btn-theme-blueprint')!.classList.remove('active');
  campus.applyTheme('night', scene);
});

// Interactive Mini-Map Click-to-Jump
minimapCanvas.addEventListener('click', (e) => {
  const rect = minimapCanvas.getBoundingClientRect();
  const nx = (e.clientX - rect.left) / rect.width;
  const nz = (e.clientY - rect.top) / rect.height;
  const worldX = -64 + nx * 130;
  const worldZ = -44 + nz * 90;
  if (navMode === 'walk') {
    walkPos.x = worldX;
    walkPos.z = worldZ;
  } else {
    const baseY = activeFloor === 'all' ? 0 : getFloorBaseY(activeFloor);
    flyTo(worldX, Math.max(camera.position.y, baseY + 24), worldZ + 24, worldX, baseY, worldZ);
  }
});

// Pre-allocated math objects for zero-GC 60fps loop
const tmpVec = new THREE.Vector3();
const tmpForward = new THREE.Vector3();
const tmpRight = new THREE.Vector3();
const tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');

// Exact 2D Circle-vs-Capsule Wall Collision
function resolveWalkCollisions(pos: THREE.Vector3, radius: number) {
  const colliders = campus.floorData[walkFloor].colliders;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    const vx = c.x2 - c.x1;
    const vz = c.z2 - c.z1;
    const lenSq = vx * vx + vz * vz;
    let t = 0;
    if (lenSq > 0.0001) {
      t = Math.max(0, Math.min(1, ((pos.x - c.x1) * vx + (pos.z - c.z1) * vz) / lenSq));
    }
    const cx = c.x1 + vx * t;
    const cz = c.z1 + vz * t;
    const dx = pos.x - cx;
    const dz = pos.z - cz;
    const minDist = radius + c.halfThick;
    const distSq = dx * dx + dz * dz;
    if (distSq < minDist * minDist) {
      const dist = Math.sqrt(distSq) || 0.0001;
      const overlap = minDist - dist;
      pos.x += (dx / dist) * overlap;
      pos.z += (dz / dist) * overlap;
    }
  }
}

/**
 * Computes walkable elevation inside the Main Central Staircase so users can
 * physically walk up/down the dog-leg flights or use [F] on any stair/lift.
 */
function updateWalkElevation() {
  const baseY = getFloorBaseY(walkFloor);
  let targetY = baseY + 1.9;

  // Inside Main Central Staircase (X: 10.3..14.7, Z: -1.9..3.6) on floors G..5
  if (walkFloor !== '6' && walkPos.x >= 10.3 && walkPos.x <= 14.7 && walkPos.z >= -1.9 && walkPos.z <= 3.6) {
    const zStart = 3.5;
    const zMid = -0.5;
    if (walkPos.z <= zMid) {
      // Mid-landing
      targetY = baseY + FLOOR_HEIGHT * 0.5 + 1.9;
    } else if (walkPos.x < 12.5) {
      // Lower flight rising from Z=3.5 to Z=-0.5
      const frac = Math.max(0, Math.min(1, (zStart - walkPos.z) / (zStart - zMid)));
      targetY = baseY + frac * (FLOOR_HEIGHT * 0.5) + 1.9;
    } else {
      // Upper flight rising from Z=-0.5 back to Z=3.5
      const frac = Math.max(0, Math.min(1, (walkPos.z - zMid) / (zStart - zMid)));
      targetY = baseY + FLOOR_HEIGHT * 0.5 + frac * (FLOOR_HEIGHT * 0.5) + 1.9;
      if (frac > 0.94) {
        const nextIdx = FLOOR_ORDER.indexOf(walkFloor) + 1;
        if (nextIdx < FLOOR_ORDER.length) {
          setFloor(FLOOR_ORDER[nextIdx], false);
          walkPos.z = 4.2;
          return;
        }
      }
    }
  }

  walkPos.y += (targetY - walkPos.y) * 0.35;
}

function updateLabels() {
  const w = window.innerWidth;
  const h = window.innerHeight;

  for (const { el, room } of labelMap.values()) {
    const visibleForFloor =
      labelsEnabled &&
      ((activeFloor === 'all' && room.floor === 'all') ||
        (activeFloor !== 'all' && room.floor === activeFloor));

    if (!visibleForFloor) {
      el.classList.add('hidden-label');
      continue;
    }

    tmpVec.set(room.x, room.y + (room.floor === 'all' ? 7 : 2.1), room.z);
    tmpVec.project(camera);

    if (tmpVec.z > 1 || tmpVec.z < -1) {
      el.classList.add('hidden-label');
      continue;
    }

    const sx = (tmpVec.x * 0.5 + 0.5) * w;
    const sy = (-tmpVec.y * 0.5 + 0.5) * h;

    if (sx < -60 || sx > w + 60 || sy < -30 || sy > h + 30) {
      el.classList.add('hidden-label');
      continue;
    }

    el.classList.remove('hidden-label');
    el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
  }
}

function drawMinimap() {
  const w = minimapCanvas.width;
  const h = minimapCanvas.height;
  const isNight = themeMode === 'night';

  minimapCtx.fillStyle = isNight ? '#071327' : '#f4f7fb';
  minimapCtx.fillRect(0, 0, w, h);

  const toX = (wx: number) => ((wx + 64) / 130) * w;
  const toY = (wz: number) => ((wz + 44) / 90) * h;

  const drawPoly = (pts: Array<[number, number]>) => {
    minimapCtx.beginPath();
    pts.forEach(([px, pz], idx) => {
      if (idx === 0) minimapCtx.moveTo(toX(px), toY(pz));
      else minimapCtx.lineTo(toX(px), toY(pz));
    });
    minimapCtx.closePath();
    minimapCtx.fill();
    minimapCtx.stroke();
  };

  minimapCtx.strokeStyle = isNight ? '#38bdf8' : '#0e244d';
  minimapCtx.fillStyle = isNight ? 'rgba(56, 189, 248, 0.16)' : 'rgba(14, 36, 77, 0.14)';
  minimapCtx.lineWidth = 1;

  drawPoly([
    [-48, -28],
    [-30, -28],
    [-30, -21],
    [-35.5, -21],
    [-35.5, -2],
    [-48, -2],
  ]);
  drawPoly([diagPt(-1, -9.2), diagPt(42.5, -9.2), diagPt(42.5, 3.2), diagPt(-1, 3.2)]);
  if (activeFloor !== '6') {
    drawPoly([swPt(-2, -1.5), swPt(21, -1.5), swPt(21, 9.8), swPt(-2, 9.8)]);
  }
  drawPoly([
    [4.5, -2.5],
    [52, -2.5],
    [52, 13.0],
    [4.5, 13.0],
  ]);

  const cx = Math.max(4, Math.min(w - 4, toX(camera.position.x)));
  const cy = Math.max(4, Math.min(h - 4, toY(camera.position.z)));
  minimapCtx.fillStyle = isNight ? '#38bdf8' : '#1d4ed8';
  minimapCtx.beginPath();
  minimapCtx.arc(cx, cy, 4, 0, Math.PI * 2);
  minimapCtx.fill();
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Main 60 FPS Animation Loop
let lastTime = performance.now();
let fpsAccum = 0;
let fpsFrames = 0;

function animate(now: number) {
  requestAnimationFrame(animate);

  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  fpsAccum += dt;
  fpsFrames++;
  if (fpsAccum >= 0.25) {
    const fps = Math.round(fpsFrames / fpsAccum);
    const ms = (1000 / Math.max(fps, 1)).toFixed(1);
    fpsValueEl.textContent = String(fps);
    msValueEl.textContent = `${ms}ms`;
    fpsAccum = 0;
    fpsFrames = 0;
  }

  if (navMode === 'orbit') {
    if (flyActive) {
      const alpha = 1 - Math.exp(-7.5 * dt);
      camera.position.lerp(flyCamTarget, alpha);
      orbit.target.lerp(flyLookTarget, alpha);
      if (camera.position.distanceTo(flyCamTarget) < 0.15) {
        flyActive = false;
      }
    }

    const moveSpeed = (keys.has('shift') ? 60 : 32) * dt;
    let mx = 0;
    let mz = 0;
    let my = 0;
    if (keys.has('w') || keys.has('arrowup')) mz += 1;
    if (keys.has('s') || keys.has('arrowdown')) mz -= 1;
    if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
    if (keys.has('d') || keys.has('arrowright')) mx += 1;
    if (keys.has('e')) my += 1;
    if (keys.has('q')) my -= 1;

    if (mx !== 0 || mz !== 0 || my !== 0) {
      flyActive = false;
      camera.getWorldDirection(tmpForward);
      tmpForward.y = 0;
      tmpForward.normalize();
      tmpRight.crossVectors(tmpForward, camera.up).normalize();

      tmpVec.set(0, 0, 0);
      tmpVec.addScaledVector(tmpForward, mz * moveSpeed);
      tmpVec.addScaledVector(tmpRight, mx * moveSpeed);
      tmpVec.y = my * moveSpeed * 0.7;

      camera.position.add(tmpVec);
      orbit.target.add(tmpVec);
    }

    orbit.update();
  } else {
    // Walk Mode
    const speed = (keys.has('shift') ? 10.5 : 6.0) * dt;
    let fwd = 0;
    let strafe = 0;
    if (keys.has('w') || keys.has('arrowup')) fwd += 1;
    if (keys.has('s') || keys.has('arrowdown')) fwd -= 1;
    if (keys.has('d') || keys.has('arrowright')) strafe += 1;
    if (keys.has('a') || keys.has('arrowleft')) strafe -= 1;

    if (fwd !== 0 || strafe !== 0) {
      const len = Math.hypot(fwd, strafe);
      fwd /= len;
      strafe /= len;
      const sinY = Math.sin(walkYaw);
      const cosY = Math.cos(walkYaw);
      walkPos.x += (-sinY * fwd + cosY * strafe) * speed;
      walkPos.z += (-cosY * fwd - sinY * strafe) * speed;
      resolveWalkCollisions(walkPos, 0.38);
    }

    updateWalkElevation();
    camera.position.copy(walkPos);
    tmpEuler.set(walkPitch, walkYaw, 0, 'YXZ');
    camera.quaternion.setFromEuler(tmpEuler);

    const [swX, swZ] = swPt(1.8, 3.0);
    const nearTransit =
      (Math.abs(walkPos.x - 12.5) < 4.0 && Math.abs(walkPos.z - 2.0) < 4.8) ||
      (Math.abs(walkPos.x - 6.8) < 3.5 && Math.abs(walkPos.z - 2.5) < 3.5) ||
      (Math.abs(walkPos.x - -32.8) < 4.0 && Math.abs(walkPos.z - -23.0) < 4.5) ||
      (walkFloor !== '6' && Math.hypot(walkPos.x - swX, walkPos.z - swZ) < 4.2);

    if (nearTransit) {
      const idx = FLOOR_ORDER.indexOf(walkFloor);
      const upF = FLOOR_ORDER[(idx + 1) % FLOOR_ORDER.length];
      const upLabel = upF === 'G' ? 'GF' : `${upF}F`;
      walkPromptEl.textContent = `Stairs / Lifts — Walk up or Press [F] for ${upLabel} (Shift+F down)`;
      walkPromptEl.classList.remove('hidden');
    } else {
      walkPromptEl.classList.add('hidden');
    }
  }

  updateLabels();
  drawMinimap();
  renderer.render(scene, camera);
}

requestAnimationFrame(animate);
