import './style.css';
import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildCampusScene, type InteractiveDoor } from './campusBuilder';
import {
  CAMPUS_ROOMS,
  FLOOR_HEIGHT,
  FLOOR_ORDER,
  getFloorBaseY,
  getFloorSlabsXZ,
  swPt,
} from './campusData';
import { computeMinimumRoute } from './routing';
import type { ConcreteFloorId, FloorId, NavMode, RoomDef, RouteMode, RouteResult, ThemeMode } from './types';

// DOM Elements
const canvas = document.getElementById('campus-canvas') as HTMLCanvasElement;
const labelsLayer = document.getElementById('labels-layer') as HTMLDivElement;
const fpsValueEl = document.getElementById('fps-value') as HTMLSpanElement;
const msValueEl = document.getElementById('ms-value') as HTMLSpanElement;
const subtitleEl = document.getElementById('subtitle-text') as HTMLParagraphElement;
const directoryPanelEl = document.getElementById('directory-panel') as HTMLElement;
const directoryListEl = document.getElementById('directory-list') as HTMLDivElement;
const directoryBodyEl = document.getElementById('directory-body') as HTMLDivElement;
const routeBodyEl = document.getElementById('route-body') as HTMLDivElement;
const tabDirectoryBtn = document.getElementById('tab-directory') as HTMLButtonElement;
const tabRouteBtn = document.getElementById('tab-route') as HTMLButtonElement;
const roomSearchEl = document.getElementById('room-search') as HTMLInputElement;
const controlsHintEl = document.getElementById('controls-hint') as HTMLDivElement;
const walkReticleEl = document.getElementById('walk-reticle') as HTMLDivElement;
const walkPromptEl = document.getElementById('walk-prompt') as HTMLDivElement;
const minimapCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
const minimapCtx = minimapCanvas.getContext('2d')!;
const cutawayBtn = document.getElementById('btn-toggle-cutaway') as HTMLButtonElement;
const floorPanelEl = document.getElementById('floor-panel') as HTMLDivElement;
const minimapCardEl = document.getElementById('minimap-card') as HTMLDivElement;

// Route DOM
const routeFromEl = document.getElementById('route-from') as HTMLSelectElement;
const routeToEl = document.getElementById('route-to') as HTMLSelectElement;
const routeSummaryEl = document.getElementById('route-summary') as HTMLDivElement;
const routeDistEl = document.getElementById('route-dist') as HTMLSpanElement;
const routeEtaEl = document.getElementById('route-eta') as HTMLSpanElement;
const routeStepsListEl = document.getElementById('route-steps-list') as HTMLOListElement;
const routePlayerEl = document.getElementById('route-player') as HTMLDivElement;
const rpInstructionEl = document.getElementById('rp-instruction') as HTMLSpanElement;
const rpStatsEl = document.getElementById('rp-stats') as HTMLSpanElement;
const rpPlayBtn = document.getElementById('btn-rp-play') as HTMLButtonElement;
const rpSpeedBtn = document.getElementById('btn-rp-speed') as HTMLButtonElement;

// Spot Card DOM
const spotCardEl = document.getElementById('spot-card') as HTMLDivElement;
const spotBadgeEl = document.getElementById('spot-badge') as HTMLSpanElement;
const spotTitleEl = document.getElementById('spot-title') as HTMLHeadingElement;
const spotMetaEl = document.getElementById('spot-meta') as HTMLParagraphElement;

// Mobile Joystick & Dock DOM
const joystickEl = document.getElementById('mobile-joystick') as HTMLDivElement;
const joystickKnobEl = document.getElementById('joystick-knob') as HTMLDivElement;
const mobDirBtn = document.getElementById('mob-btn-dir') as HTMLButtonElement;
const mobRouteBtn = document.getElementById('mob-btn-route') as HTMLButtonElement;
const mobFloorsBtn = document.getElementById('mob-btn-floors') as HTMLButtonElement;
const mobMapBtn = document.getElementById('mob-btn-map') as HTMLButtonElement;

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
renderer.shadowMap.autoUpdate = false;

const camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.2, 580);
camera.position.set(12, 86, 154);

// Lighting
const hemiLight = new THREE.HemisphereLight(0xffffff, 0xc7d7f0, 0.92);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 0.62);
dirLight.position.set(50, 105, 65);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(1024, 1024);
dirLight.shadow.camera.near = 10;
dirLight.shadow.camera.far = 340;
dirLight.shadow.camera.left = -125;
dirLight.shadow.camera.right = 125;
dirLight.shadow.camera.top = 125;
dirLight.shadow.camera.bottom = -125;
dirLight.shadow.bias = -0.0006;
scene.add(dirLight);

// Build 3D Campus
const campus = buildCampusScene(scene);
campus.applyTheme('realistic', scene);
hemiLight.color.setHex(0xdff0ff);
hemiLight.groundColor.setHex(0x6b8c4a);
dirLight.color.setHex(0xfff4e0);
dirLight.intensity = 0.85;
renderer.shadowMap.needsUpdate = true;

// Orbit Controls (touch + mouse)
const orbit = new OrbitControls(camera, canvas);
orbit.enableDamping = true;
orbit.dampingFactor = 0.08;
orbit.maxPolarAngle = Math.PI * 0.495;
orbit.minDistance = 2;
orbit.maxDistance = 260;
orbit.target.set(8, 4, 26);
orbit.touches = {
  ONE: THREE.TOUCH.ROTATE,
  TWO: THREE.TOUCH.DOLLY_PAN,
};

// App State
let activeFloor: FloorId = 'all';
let navMode: NavMode = 'orbit';
let themeMode: ThemeMode = 'realistic';
let labelsEnabled = true;
let cutawayEnabled = false;
let routeMode: RouteMode = 'stairs';
let selectedSpot: RoomDef | null = null;
let hoveredDoor: InteractiveDoor | null = null;

// Walk Mode State
let walkFloor: ConcreteFloorId = 'G';
let walkYaw = -Math.PI * 0.5;
let walkPitch = 0;
let isDraggingLook = false;
let lookTouchId: number | null = null;
let lastLookX = 0;
let lastLookY = 0;
const walkPos = new THREE.Vector3(12.5, 1.9, 11.4);

// Virtual Joystick State (-1..1)
let joyX = 0;
let joyY = 0;

// Route & Walkthrough Video State
const routeGroup = new THREE.Group();
scene.add(routeGroup);
let activeRoute: RouteResult | null = null;
let routeSegLengths: number[] = [];
let routeTotalLen = 0;
let routeOrb: THREE.Mesh | null = null;
let routePlayActive = false;
let routePlayDist = 0;
let routePlaySpeed = 1;

// Raycasting for Interactive Doors & Hotspots
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
let pointerDownPos = { x: 0, y: 0 };

// Award-Style GSAP Entrance Choreography
gsap.from('.brand-card', { y: -22, opacity: 0, duration: 0.75, ease: 'expo.out' });
gsap.from('.top-controls', { y: -22, opacity: 0, duration: 0.75, delay: 0.08, ease: 'expo.out' });
if (window.innerWidth > 860) {
  gsap.from('.hud-left', { x: -28, opacity: 0, duration: 0.8, delay: 0.14, ease: 'expo.out' });
  gsap.from('.hud-right', { x: 28, opacity: 0, duration: 0.8, delay: 0.18, ease: 'expo.out' });
}
gsap.from(camera.position, {
  x: 16,
  y: 95,
  z: 118,
  duration: 1.45,
  ease: 'expo.out',
});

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
  if (k === 'e' && navMode === 'walk') toggleNearestDoor();
  if (k === 'f' && navMode === 'walk') tryFloorTransit(e.shiftKey ? -1 : 1);
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

// Pointer & Touch Interactions (Click Doors/Hotspots + Look in Walk Mode)
canvas.addEventListener('pointerdown', (e) => {
  pointerDownPos = { x: e.clientX, y: e.clientY };
  if (navMode === 'walk') {
    if (e.pointerType === 'touch') {
      lookTouchId = e.pointerId;
      lastLookX = e.clientX;
      lastLookY = e.clientY;
    } else {
      isDraggingLook = true;
    }
  }
});

window.addEventListener('pointermove', (e) => {
  if (navMode === 'walk') {
    if (e.pointerType === 'touch' && e.pointerId === lookTouchId) {
      const dx = e.clientX - lastLookX;
      const dy = e.clientY - lastLookY;
      lastLookX = e.clientX;
      lastLookY = e.clientY;
      walkYaw -= dx * 0.0045;
      walkPitch = Math.max(-1.25, Math.min(1.25, walkPitch - dy * 0.0045));
      return;
    }
    if (document.pointerLockElement === canvas || isDraggingLook) {
      walkYaw -= e.movementX * 0.0022;
      walkPitch = Math.max(-1.25, Math.min(1.25, walkPitch - e.movementY * 0.0022));
    }
  } else if (e.pointerType === 'mouse') {
    // Hover highlight on doors in Orbit mode
    pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, camera);
    const doorHits = raycaster.intersectObjects(
      campus.doors.filter((d) => campus.floorGroups[d.floor].visible).map((d) => d.mesh),
      false
    );
    const nextHover = doorHits.length > 0 ? (doorHits[0].object.userData.doorRef as InteractiveDoor) : null;
    if (hoveredDoor && hoveredDoor !== nextHover) {
      hoveredDoor.mesh.material = campus.doorMat;
    }
    hoveredDoor = nextHover;
    if (hoveredDoor) {
      hoveredDoor.mesh.material = campus.doorHoverMat;
      canvas.style.cursor = 'pointer';
    } else {
      canvas.style.cursor = '';
    }
  }
});

window.addEventListener('pointerup', (e) => {
  if (e.pointerId === lookTouchId) lookTouchId = null;
  isDraggingLook = false;

  // Detect clean click/tap (< 6px drag) to interact with 3D Doors & Hotspots
  const moveDist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
  if (e.target === canvas && moveDist < 6) {
    handleCanvasTap(e.clientX, e.clientY);
  }
});

function handleCanvasTap(clientX: number, clientY: number) {
  pointerNDC.x = (clientX / window.innerWidth) * 2 - 1;
  pointerNDC.y = -(clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointerNDC, camera);

  // 1. Check Interactive Doors
  const visibleDoors = campus.doors
    .filter((d) => campus.floorGroups[d.floor].visible)
    .map((d) => d.mesh);
  const doorHits = raycaster.intersectObjects(visibleDoors, false);
  if (doorHits.length > 0) {
    const door = doorHits[0].object.userData.doorRef as InteractiveDoor;
    setDoorOpen(door, !door.isOpen);
    return;
  }

  // 2. Check Interactive Spatial Hotspots
  const visibleHotspots = campus.hotspots
    .filter((h) => campus.floorGroups[h.floor].visible)
    .map((h) => h.hitMesh);
  const spotHits = raycaster.intersectObjects(visibleHotspots, false);
  if (spotHits.length > 0) {
    const room = spotHits[0].object.userData.roomRef as RoomDef;
    openSpotCard(room);
    return;
  }

  // In Walk Mode on desktop mouse, clicking empty canvas locks pointer safely
  if (navMode === 'walk' && window.innerWidth > 860 && document.pointerLockElement !== canvas) {
    try {
      Promise.resolve(canvas.requestPointerLock?.()).catch(() => {});
    } catch {
      // Fallback to drag-to-look
    }
  }
}

function setDoorOpen(door: InteractiveDoor, open: boolean) {
  if (door.isOpen === open) return;
  door.isOpen = open;
  const targetRot = door.baseAngle + (open ? 1.55 : 0.22);
  gsap.to(door.pivot.rotation, {
    y: targetRot,
    duration: 0.55,
    ease: open ? 'back.out(1.4)' : 'power3.out',
    overwrite: true,
  });
}

function toggleNearestDoor() {
  let best: InteractiveDoor | null = null;
  let bestD = 2.6;
  for (const d of campus.doors) {
    if (d.floor !== walkFloor) continue;
    const dist = Math.hypot(d.x - walkPos.x, d.z - walkPos.z);
    if (dist < bestD) {
      bestD = dist;
      best = d;
    }
  }
  if (best) setDoorOpen(best, !best.isOpen);
}

// Spot Action Card
function openSpotCard(room: RoomDef) {
  selectedSpot = room;
  spotBadgeEl.textContent = room.floor === 'all' ? 'SITE' : room.floor === 'G' ? 'GF' : `${room.floor}F`;
  spotTitleEl.textContent = room.name;
  spotMetaEl.textContent = `${room.category.toUpperCase()}${room.areaSqm ? ` · ${room.areaSqm} sq.m` : ''}`;
  spotCardEl.classList.remove('hidden');
  gsap.fromTo(
    spotCardEl,
    { y: -12, opacity: 0, scale: 0.96 },
    { y: 0, opacity: 1, scale: 1, duration: 0.35, ease: 'back.out(1.4)' }
  );
}

document.getElementById('btn-close-spot')!.addEventListener('click', () => {
  spotCardEl.classList.add('hidden');
});
document.getElementById('btn-spot-walk')!.addEventListener('click', () => {
  if (!selectedSpot) return;
  spotCardEl.classList.add('hidden');
  if (navMode !== 'walk') setNavMode('walk');
  focusRoom(selectedSpot);
});
document.getElementById('btn-spot-from')!.addEventListener('click', () => {
  if (!selectedSpot) return;
  routeFromEl.value = selectedSpot.id;
  switchLeftTab('route');
  openMobileDrawer('route');
  spotCardEl.classList.add('hidden');
});
document.getElementById('btn-spot-to')!.addEventListener('click', () => {
  if (!selectedSpot) return;
  routeToEl.value = selectedSpot.id;
  switchLeftTab('route');
  openMobileDrawer('route');
  spotCardEl.classList.add('hidden');
  calculateAndShowRoute(false);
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
    openSpotCard(room);
  });
  labelsLayer.appendChild(el);
  labelMap.set(room.id, { el, room });
}

// Directory & Route Selectors Population
function populateRouteSelects() {
  routeFromEl.innerHTML = '';
  routeToEl.innerHTML = '';
  for (const r of CAMPUS_ROOMS) {
    if (r.category === 'building' && r.floor === 'all') continue;
    const tag = r.floor === 'all' ? 'SITE' : r.floor === 'G' ? 'GF' : `${r.floor}F`;
    const opt1 = new Option(`[${tag}] ${r.name}`, r.id);
    const opt2 = new Option(`[${tag}] ${r.name}`, r.id);
    routeFromEl.add(opt1);
    routeToEl.add(opt2);
  }
  routeFromEl.value = 'g-010'; // Principal Cabin (GF)
  routeToEl.value = '1-113'; // 113 Library & Reading Room (1F)
}
populateRouteSelects();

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
      btn.addEventListener('click', () => {
        focusRoom(room);
        openSpotCard(room);
        if (window.innerWidth <= 860) closeMobileDrawers();
      });
      directoryListEl.appendChild(btn);
    }
  }
}
renderDirectory();
roomSearchEl.addEventListener('input', () => renderDirectory(roomSearchEl.value));

// Minimum-Distance Route Calculation, 3D Colored Path & Video Walkthrough
function clearRoute() {
  routePlayActive = false;
  activeRoute = null;
  while (routeGroup.children.length > 0) {
    const child = routeGroup.children[0] as THREE.Mesh;
    child.geometry?.dispose();
    routeGroup.remove(child);
  }
  routeOrb = null;
  routeSummaryEl.classList.add('hidden');
  routePlayerEl.classList.add('hidden');
  rpPlayBtn.textContent = '▶ Play';
}

function calculateAndShowRoute(autoPlay: boolean) {
  const fromRoom = CAMPUS_ROOMS.find((r) => r.id === routeFromEl.value);
  const toRoom = CAMPUS_ROOMS.find((r) => r.id === routeToEl.value);
  if (!fromRoom || !toRoom) return;

  const res = computeMinimumRoute(fromRoom, toRoom, routeMode);
  if (!res || res.points.length < 2) return;

  clearRoute();
  activeRoute = res;

  // Build 3D colored path tube + waypoint spheres
  const vecs = res.points.map((p) => new THREE.Vector3(p.x, p.y, p.z));
  const curve = new THREE.CatmullRomCurve3(vecs, false, 'catmullrom', 0.08);
  const tubeGeo = new THREE.TubeGeometry(curve, Math.max(40, vecs.length * 10), 0.16, 8, false);
  const tubeMat = new THREE.MeshBasicMaterial({
    color: themeMode === 'night' ? 0x38bdf8 : 0x10b981,
    transparent: true,
    opacity: 0.92,
  });
  routeGroup.add(new THREE.Mesh(tubeGeo, tubeMat));

  // Start & Destination beacons
  const startGeo = new THREE.SphereGeometry(0.36, 14, 14);
  const startMat = new THREE.MeshBasicMaterial({ color: 0x2563eb });
  const endMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const startPin = new THREE.Mesh(startGeo, startMat);
  startPin.position.copy(vecs[0]);
  const endPin = new THREE.Mesh(startGeo, endMat);
  endPin.position.copy(vecs[vecs.length - 1]);
  routeGroup.add(startPin, endPin);

  // Moving route tracker orb
  routeOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b })
  );
  routeOrb.position.copy(vecs[0]);
  routeGroup.add(routeOrb);

  // Precompute segment lengths for exact constant-speed playback
  routeSegLengths = [];
  routeTotalLen = 0;
  for (let i = 1; i < res.points.length; i++) {
    const a = res.points[i - 1];
    const b = res.points[i];
    const d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    routeSegLengths.push(d);
    routeTotalLen += d;
  }

  // Update UI Summary & Player Bar
  routeDistEl.textContent = `${res.distanceMeters} m`;
  routeEtaEl.textContent = `~${res.estimatedSeconds}s walk`;
  routeStepsListEl.innerHTML = '';
  for (const s of res.stepsSummary) {
    const li = document.createElement('li');
    li.textContent = s;
    routeStepsListEl.appendChild(li);
  }
  routeSummaryEl.classList.remove('hidden');

  rpStatsEl.textContent = `${res.distanceMeters}m · ${res.estimatedSeconds}s`;
  rpInstructionEl.textContent = res.stepsSummary[0] ?? 'Follow colored path';
  routePlayerEl.classList.remove('hidden');
  gsap.fromTo(routePlayerEl, { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: 'power3.out' });

  routePlayDist = 0;
  if (autoPlay) {
    startRoutePlayback();
  } else if (navMode === 'orbit') {
    // Frame the start of the path smoothly with GSAP
    const p0 = res.points[0];
    setFloor(p0.floor, false);
    gsapFlyTo(p0.x, p0.y + 34, p0.z + 32, p0.x, p0.y, p0.z);
  }
}

function startRoutePlayback() {
  if (!activeRoute) return;
  if (routePlayDist >= routeTotalLen - 0.1) routePlayDist = 0;
  routePlayActive = true;
  rpPlayBtn.textContent = '❚❚ Pause';
  if (window.innerWidth <= 860) closeMobileDrawers();
}

function toggleRoutePlayback() {
  if (!activeRoute) return;
  if (routePlayActive) {
    routePlayActive = false;
    rpPlayBtn.textContent = '▶ Play';
  } else {
    startRoutePlayback();
  }
}

// Route Buttons
document.getElementById('btn-route-stairs')!.addEventListener('click', () => {
  routeMode = 'stairs';
  document.getElementById('btn-route-stairs')!.classList.add('active');
  document.getElementById('btn-route-lift')!.classList.remove('active');
  if (activeRoute) calculateAndShowRoute(false);
});
document.getElementById('btn-route-lift')!.addEventListener('click', () => {
  routeMode = 'elevator';
  document.getElementById('btn-route-lift')!.classList.add('active');
  document.getElementById('btn-route-stairs')!.classList.remove('active');
  if (activeRoute) calculateAndShowRoute(false);
});
document.getElementById('btn-swap-route')!.addEventListener('click', () => {
  const tmp = routeFromEl.value;
  routeFromEl.value = routeToEl.value;
  routeToEl.value = tmp;
  if (activeRoute) calculateAndShowRoute(false);
});
document.getElementById('btn-calc-route')!.addEventListener('click', () => calculateAndShowRoute(false));
document.getElementById('btn-play-route')!.addEventListener('click', () => calculateAndShowRoute(true));
rpPlayBtn.addEventListener('click', toggleRoutePlayback);
rpSpeedBtn.addEventListener('click', () => {
  routePlaySpeed = routePlaySpeed === 1 ? 2 : routePlaySpeed === 2 ? 3 : 1;
  rpSpeedBtn.textContent = `${routePlaySpeed}x`;
});
document.getElementById('btn-rp-clear')!.addEventListener('click', clearRoute);

// Floor Visibility & GSAP Camera Choreography
const FLOOR_NAMES: Record<ConcreteFloorId, string> = {
  G: 'Ground Floor Plan (Admin, Workshop & Canteen)',
  '1': 'First Floor Plan (Labs & 404m² Library)',
  '2': 'Second Floor Plan (Classrooms, Labs & Seminar Hall)',
  '3': 'Third Floor Plan (Labs, Classrooms & Common Room)',
  '4': 'Fourth Floor Plan (Drawing Hall, Studios & Craft Center)',
  '5': 'Fifth Floor Plan (Applied Art & Fine Art Studios)',
  '6': 'Sixth Floor Plan (Law Office, Digital Library & Seminar)',
};

function syncFloorVisibility() {
  const showFullShell = navMode === 'walk' || !cutawayEnabled || activeFloor === 'all';
  if (showFullShell) {
    for (const fl of FLOOR_ORDER) {
      campus.floorGroups[fl].visible = true;
      campus.interiorGroups[fl].visible =
        navMode === 'walk' ? fl === walkFloor : activeFloor === 'all' ? fl === 'G' : fl === activeFloor;
    }
    campus.roofGroup.visible = true;
  } else {
    const idx = FLOOR_ORDER.indexOf(activeFloor as ConcreteFloorId);
    for (let i = 0; i < FLOOR_ORDER.length; i++) {
      const fl = FLOOR_ORDER[i];
      const shouldShow = i <= idx;
      if (shouldShow && !campus.floorGroups[fl].visible) {
        gsap.fromTo(campus.floorGroups[fl].position, { y: -1.2 }, { y: 0, duration: 0.45, ease: 'power3.out' });
      }
      campus.floorGroups[fl].visible = shouldShow;
      campus.interiorGroups[fl].visible = i === idx;
    }
    campus.roofGroup.visible = false;
  }
  renderer.shadowMap.needsUpdate = true;
}

function gsapFlyTo(cx: number, cy: number, cz: number, tx: number, ty: number, tz: number) {
  gsap.killTweensOf(camera.position);
  gsap.killTweensOf(orbit.target);
  gsap.to(camera.position, {
    x: cx,
    y: cy,
    z: cz,
    duration: 1.05,
    ease: 'power3.inOut',
  });
  gsap.to(orbit.target, {
    x: tx,
    y: ty,
    z: tz,
    duration: 1.05,
    ease: 'power3.inOut',
  });
}

function setFloor(floor: FloorId, moveCamera = true) {
  activeFloor = floor;
  if (floor !== 'all') walkFloor = floor;
  syncFloorVisibility();

  document.querySelectorAll<HTMLButtonElement>('.floor-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.floor === floor);
  });

  if (floor === 'all') {
    subtitleEl.textContent = 'Engineering & Visual Arts · G+6 Blueprint';
    if (moveCamera && navMode === 'orbit') {
      gsapFlyTo(12, 86, 154, 8, 4, 26);
    }
  } else {
    const baseY = getFloorBaseY(floor);
    subtitleEl.textContent = FLOOR_NAMES[floor];
    if (navMode === 'walk') {
      walkPos.y = baseY + 1.9;
    } else if (moveCamera) {
      if (cutawayEnabled) {
        gsapFlyTo(2, baseY + 52, 50, 2, baseY + 1.2, -3);
      } else {
        gsapFlyTo(12.5, baseY + 2.2, 24.0, 12.5, baseY + 1.8, 4.0);
      }
    }
  }
}

function toggleCutaway() {
  cutawayEnabled = !cutawayEnabled;
  cutawayBtn.textContent = cutawayEnabled ? 'Shell: Cutaway' : 'Shell: Intact';
  cutawayBtn.classList.toggle('active', cutawayEnabled);
  syncFloorVisibility();
  if (navMode === 'orbit' && activeFloor !== 'all') {
    setFloor(activeFloor, true);
  }
}

function focusRoom(room: RoomDef) {
  if (room.floor !== 'all' && activeFloor !== room.floor) {
    setFloor(room.floor, false);
  } else if (room.floor === 'all' && activeFloor !== 'all') {
    setFloor('all', false);
  }

  if (navMode === 'walk') {
    if (room.floor !== 'all') walkFloor = room.floor;
    const baseY = room.floor === 'all' ? 0 : getFloorBaseY(room.floor);
    gsap.to(walkPos, {
      x: room.x,
      y: baseY + 1.9,
      z: room.z,
      duration: 0.6,
      ease: 'power3.out',
    });
  } else if (room.floor !== 'all' && !cutawayEnabled) {
    gsapFlyTo(room.x, room.y + 1.95, room.z + 4.2, room.x, room.y + 1.7, room.z - 2.0);
  } else {
    const dist = room.focusDistance ?? 18;
    gsapFlyTo(room.x, room.y + dist * 0.95, room.z + dist * 0.85, room.x, room.y + 1, room.z);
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

function syncMobileJoystickVisibility() {
  const isMobileOrTouch = window.innerWidth <= 860 || 'ontouchstart' in window;
  joystickEl.classList.toggle('hidden', !(navMode === 'walk' && isMobileOrTouch));
}

function setNavMode(mode: NavMode) {
  navMode = mode;
  document.getElementById('btn-mode-orbit')!.classList.toggle('active', mode === 'orbit');
  document.getElementById('btn-mode-walk')!.classList.toggle('active', mode === 'walk');
  if (window.innerWidth <= 860) closeMobileDrawers();
  syncMobileJoystickVisibility();

  if (mode === 'walk') {
    orbit.enabled = false;
    gsap.killTweensOf(camera.position);
    gsap.killTweensOf(orbit.target);
    if (activeFloor === 'all') setFloor('G', false);
    syncFloorVisibility();
    const baseY = getFloorBaseY(walkFloor);
    walkPos.set(12.5, baseY + 1.9, 11.4);
    walkYaw = -Math.PI * 0.5;
    walkPitch = 0;
    walkReticleEl.classList.remove('hidden');
    controlsHintEl.innerHTML =
      '<strong>Walk:</strong> Drag/Click look · <strong>WASD</strong> move · <strong>E</strong> toggle Door · <strong>F / Shift+F</strong> Stairs/Lift';
  } else {
    if (document.pointerLockElement === canvas) {
      document.exitPointerLock?.();
    }
    orbit.enabled = true;
    walkReticleEl.classList.add('hidden');
    walkPromptEl.classList.add('hidden');
    syncFloorVisibility();
    controlsHintEl.innerHTML =
      '<strong>Drone:</strong> Drag rotate · Scroll zoom · Click doors/spots to interact · <strong>WASD</strong> glide · <strong>C</strong> Cutaway · <strong>G, 1–6</strong> floors';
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

// Left Panel Tabs & Mobile Drawer Helpers
function switchLeftTab(tab: 'directory' | 'route') {
  tabDirectoryBtn.classList.toggle('active', tab === 'directory');
  tabRouteBtn.classList.toggle('active', tab === 'route');
  directoryBodyEl.classList.toggle('hidden', tab !== 'directory');
  routeBodyEl.classList.toggle('hidden', tab !== 'route');
}
tabDirectoryBtn.addEventListener('click', () => switchLeftTab('directory'));
tabRouteBtn.addEventListener('click', () => switchLeftTab('route'));

function closeMobileDrawers() {
  directoryPanelEl.classList.remove('mobile-open');
  floorPanelEl.classList.remove('mobile-open');
  minimapCardEl.classList.remove('mobile-open');
  mobDirBtn.classList.remove('active');
  mobRouteBtn.classList.remove('active');
  mobFloorsBtn.classList.remove('active');
  mobMapBtn.classList.remove('active');
}

function openMobileDrawer(which: 'dir' | 'route' | 'floors' | 'map') {
  const alreadyOpen =
    (which === 'dir' && mobDirBtn.classList.contains('active')) ||
    (which === 'route' && mobRouteBtn.classList.contains('active')) ||
    (which === 'floors' && mobFloorsBtn.classList.contains('active')) ||
    (which === 'map' && mobMapBtn.classList.contains('active'));

  closeMobileDrawers();
  if (alreadyOpen) return;

  if (which === 'dir') {
    switchLeftTab('directory');
    directoryPanelEl.classList.add('mobile-open');
    mobDirBtn.classList.add('active');
  } else if (which === 'route') {
    switchLeftTab('route');
    directoryPanelEl.classList.add('mobile-open');
    mobRouteBtn.classList.add('active');
  } else if (which === 'floors') {
    floorPanelEl.classList.add('mobile-open');
    mobFloorsBtn.classList.add('active');
  } else {
    minimapCardEl.classList.add('mobile-open');
    mobMapBtn.classList.add('active');
  }
}

mobDirBtn.addEventListener('click', () => openMobileDrawer('dir'));
mobRouteBtn.addEventListener('click', () => openMobileDrawer('route'));
mobFloorsBtn.addEventListener('click', () => openMobileDrawer('floors'));
mobMapBtn.addEventListener('click', () => openMobileDrawer('map'));

// Virtual Joystick Pointer Handling (Mobile Walk Mode)
let joyTouchId: number | null = null;
joystickEl.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  joyTouchId = e.pointerId;
  joystickEl.setPointerCapture?.(e.pointerId);
  updateJoystick(e.clientX, e.clientY);
});
joystickEl.addEventListener('pointermove', (e) => {
  if (e.pointerId !== joyTouchId) return;
  updateJoystick(e.clientX, e.clientY);
});
const resetJoystick = (e: PointerEvent) => {
  if (e.pointerId !== joyTouchId) return;
  joyTouchId = null;
  joyX = 0;
  joyY = 0;
  joystickKnobEl.style.transform = 'translate(0px, 0px)';
};
joystickEl.addEventListener('pointerup', resetJoystick);
joystickEl.addEventListener('pointercancel', resetJoystick);

function updateJoystick(cx: number, cy: number) {
  const rect = joystickEl.getBoundingClientRect();
  const maxR = rect.width * 0.36;
  let dx = cx - (rect.left + rect.width * 0.5);
  let dy = cy - (rect.top + rect.height * 0.5);
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) {
    dx = (dx / dist) * maxR;
    dy = (dy / dist) * maxR;
  }
  joystickKnobEl.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
  joyX = dx / maxR;
  joyY = -dy / maxR; // Up on joystick = forward (+1)
}

// Wire Standard UI Buttons
document.querySelectorAll<HTMLButtonElement>('.floor-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    setFloor(btn.dataset.floor as FloorId);
    if (window.innerWidth <= 860) closeMobileDrawers();
  });
});
document.getElementById('btn-mode-orbit')!.addEventListener('click', () => setNavMode('orbit'));
document.getElementById('btn-mode-walk')!.addEventListener('click', () => setNavMode('walk'));
cutawayBtn.addEventListener('click', toggleCutaway);
document.getElementById('btn-toggle-labels')!.addEventListener('click', toggleLabels);
document.getElementById('btn-reset-cam')!.addEventListener('click', resetCamera);

document.getElementById('btn-toggle-dir')!.addEventListener('click', (e) => {
  if (window.innerWidth <= 860) {
    closeMobileDrawers();
    return;
  }
  const activeBody = tabDirectoryBtn.classList.contains('active') ? directoryBodyEl : routeBodyEl;
  const collapsed = activeBody.classList.toggle('collapsed');
  (e.currentTarget as HTMLButtonElement).textContent = collapsed ? '+' : '−';
});

function applyActiveTheme(theme: ThemeMode) {
  themeMode = theme;
  document.body.classList.toggle('theme-night', theme === 'night');
  document.getElementById('btn-theme-realistic')!.classList.toggle('active', theme === 'realistic');
  document.getElementById('btn-theme-blueprint')!.classList.toggle('active', theme === 'blueprint');
  document.getElementById('btn-theme-night')!.classList.toggle('active', theme === 'night');

  if (theme === 'realistic') {
    hemiLight.color.setHex(0xdff0ff);
    hemiLight.groundColor.setHex(0x6b8c4a);
    dirLight.color.setHex(0xfff4e0);
    dirLight.intensity = 0.85;
  } else {
    hemiLight.color.setHex(0xffffff);
    hemiLight.groundColor.setHex(0xc7d7f0);
    dirLight.color.setHex(0xffffff);
    dirLight.intensity = 0.62;
  }
  campus.applyTheme(theme, scene);
}

document.getElementById('btn-theme-realistic')!.addEventListener('click', () => applyActiveTheme('realistic'));
document.getElementById('btn-theme-blueprint')!.addEventListener('click', () => applyActiveTheme('blueprint'));
document.getElementById('btn-theme-night')!.addEventListener('click', () => applyActiveTheme('night'));

const MINIMAP_MIN_X = -89;
const MINIMAP_SPAN_X = 180;
const MINIMAP_MIN_Z = -40;
const MINIMAP_SPAN_Z = 148;

// Interactive Mini-Map Click-to-Jump
minimapCanvas.addEventListener('click', (e) => {
  const rect = minimapCanvas.getBoundingClientRect();
  const nx = (e.clientX - rect.left) / rect.width;
  const nz = (e.clientY - rect.top) / rect.height;
  const worldX = MINIMAP_MIN_X + nx * MINIMAP_SPAN_X;
  const worldZ = MINIMAP_MIN_Z + nz * MINIMAP_SPAN_Z;
  if (navMode === 'walk') {
    walkPos.x = worldX;
    walkPos.z = worldZ;
  } else {
    const baseY = activeFloor === 'all' ? 0 : getFloorBaseY(activeFloor);
    gsapFlyTo(worldX, Math.max(camera.position.y, baseY + 24), worldZ + 24, worldX, baseY, worldZ);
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

function updateWalkElevation() {
  const baseY = getFloorBaseY(walkFloor);
  let targetY = baseY + 1.9;

  if (walkFloor !== '6' && walkPos.x >= 11.4 && walkPos.x <= 16.0 && walkPos.z >= -2.1 && walkPos.z <= 3.8) {
    const zStart = 3.7;
    const zMid = -0.5;
    if (walkPos.z <= zMid) {
      targetY = baseY + FLOOR_HEIGHT * 0.5 + 1.9;
    } else if (walkPos.x < 13.7) {
      const frac = Math.max(0, Math.min(1, (zStart - walkPos.z) / (zStart - zMid)));
      targetY = baseY + frac * (FLOOR_HEIGHT * 0.5) + 1.9;
    } else {
      const frac = Math.max(0, Math.min(1, (walkPos.z - zMid) / (zStart - zMid)));
      targetY = baseY + FLOOR_HEIGHT * 0.5 + frac * (FLOOR_HEIGHT * 0.5) + 1.9;
      if (frac > 0.94) {
        const nextIdx = FLOOR_ORDER.indexOf(walkFloor) + 1;
        if (nextIdx < FLOOR_ORDER.length) {
          setFloor(FLOOR_ORDER[nextIdx], false);
          walkPos.z = 4.4;
          return;
        }
      }
    }
  }

  walkPos.y += (targetY - walkPos.y) * 0.35;
}

/**
 * Evaluates exact position, look-ahead tangent, floor, and instruction at distance `d` along activeRoute.
 */
function sampleRouteAtDistance(d: number) {
  if (!activeRoute) return null;
  const pts = activeRoute.points;
  let rem = Math.max(0, Math.min(d, routeTotalLen));
  for (let i = 0; i < routeSegLengths.length; i++) {
    const segLen = routeSegLengths[i];
    if (rem <= segLen || i === routeSegLengths.length - 1) {
      const t = segLen > 0.001 ? rem / segLen : 0;
      const a = pts[i];
      const b = pts[i + 1];
      const x = a.x + (b.x - a.x) * t;
      const y = a.y + (b.y - a.y) * t;
      const z = a.z + (b.z - a.z) * t;
      return {
        x,
        y,
        z,
        dx: b.x - a.x,
        dy: b.y - a.y,
        dz: b.z - a.z,
        floor: t < 0.5 ? a.floor : b.floor,
        instruction: b.instruction ?? a.instruction ?? 'Following route...',
      };
    }
    rem -= segLen;
  }
  return null;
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

    tmpVec.set(
      room.x,
      room.y + (room.floor === 'all' ? (room.category === 'building' ? 16 : 4) : 2.1),
      room.z
    );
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
  const isReal = themeMode === 'realistic';

  minimapCtx.fillStyle = isNight ? '#071327' : isReal ? '#e6f2de' : '#f4f7fb';
  minimapCtx.fillRect(0, 0, w, h);

  const toX = (wx: number) => ((wx - MINIMAP_MIN_X) / MINIMAP_SPAN_X) * w;
  const toY = (wz: number) => ((wz - MINIMAP_MIN_Z) / MINIMAP_SPAN_Z) * h;

  if (isReal) {
    // Terracotta forecourt strip in front of A' Wing
    minimapCtx.fillStyle = 'rgba(169, 86, 59, 0.35)';
    minimapCtx.fillRect(toX(2), toY(13), toX(54) - toX(2), toY(21) - toY(13));
  }

  // Horizontal & Perpendicular Approach Roads + Main Gate Marker
  minimapCtx.fillStyle = isNight ? 'rgba(56, 189, 248, 0.2)' : isReal ? 'rgba(74, 80, 88, 0.65)' : 'rgba(51, 83, 135, 0.22)';
  minimapCtx.fillRect(toX(-63), toY(37.5), toX(65) - toX(-63), toY(46.5) - toY(37.5));
  minimapCtx.fillRect(toX(30.9), toY(46.5), toX(39.9) - toX(30.9), toY(85.5) - toY(46.5));
  minimapCtx.fillStyle = isNight ? '#38bdf8' : '#8f4c3a';
  minimapCtx.fillRect(toX(26), toY(89.5), toX(44.8) - toX(26), Math.max(3, toY(92.5) - toY(89.5)));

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

  minimapCtx.strokeStyle = isNight ? '#38bdf8' : isReal ? '#6e5c45' : '#0e244d';
  minimapCtx.fillStyle = isNight
    ? 'rgba(56, 189, 248, 0.16)'
    : isReal
    ? 'rgba(224, 214, 194, 0.92)'
    : 'rgba(14, 36, 77, 0.14)';
  minimapCtx.lineWidth = 1;

  // Draw the unified mitered building polygon directly from campusData
  const mapFloor: ConcreteFloorId = activeFloor === 'all' ? 'G' : activeFloor;
  for (const poly of getFloorSlabsXZ(mapFloor)) {
    drawPoly(poly);
  }

  // Draw active route on minimap
  if (activeRoute && activeRoute.points.length > 1) {
    minimapCtx.strokeStyle = isNight ? '#38bdf8' : '#10b981';
    minimapCtx.lineWidth = 2;
    minimapCtx.beginPath();
    activeRoute.points.forEach((p, idx) => {
      if (idx === 0) minimapCtx.moveTo(toX(p.x), toY(p.z));
      else minimapCtx.lineTo(toX(p.x), toY(p.z));
    });
    minimapCtx.stroke();
  }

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
  syncMobileJoystickVisibility();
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

  // Pulse visible spatial hotspots gently
  const pulse = 0.92 + Math.sin(now * 0.004) * 0.14;
  for (let i = 0; i < campus.hotspots.length; i++) {
    const h = campus.hotspots[i];
    if (campus.floorGroups[h.floor].visible) {
      h.ring.scale.setScalar(pulse);
    }
  }

  // Video-Style Route Walkthrough Playback
  if (activeRoute && routeOrb) {
    if (routePlayActive) {
      routePlayDist += 3.2 * routePlaySpeed * dt;
      if (routePlayDist >= routeTotalLen) {
        routePlayDist = routeTotalLen;
        routePlayActive = false;
        rpPlayBtn.textContent = '▶ Replay';
      }
      const sample = sampleRouteAtDistance(routePlayDist);
      if (sample) {
        routeOrb.position.set(sample.x, sample.y, sample.z);
        rpInstructionEl.textContent = sample.instruction;
        if (sample.floor !== activeFloor) {
          setFloor(sample.floor, false);
        }

        // Auto-open doors near the route orb
        for (let i = 0; i < campus.doors.length; i++) {
          const d = campus.doors[i];
          if (d.floor === sample.floor && !d.isOpen) {
            if (Math.hypot(d.x - sample.x, d.z - sample.z) < 2.1) {
              setDoorOpen(d, true);
            }
          }
        }

        const horizLen = Math.hypot(sample.dx, sample.dz);
        if (navMode === 'walk') {
          walkPos.set(sample.x, sample.y + 1.55, sample.z);
          if (horizLen > 0.05) {
            const targetYaw = Math.atan2(-sample.dx, -sample.dz);
            let diff = targetYaw - walkYaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            walkYaw += diff * Math.min(1, 5.5 * dt);
            walkPitch += (Math.atan2(sample.dy, horizLen) * 0.45 - walkPitch) * Math.min(1, 4 * dt);
          }
        } else {
          // Drone follow-cam glides smoothly behind/above the route orb
          const offsetScale = cutawayEnabled ? 22 : 14;
          const dirX = horizLen > 0.05 ? sample.dx / horizLen : 0;
          const dirZ = horizLen > 0.05 ? sample.dz / horizLen : 1;
          camera.position.lerp(
            tmpVec.set(
              sample.x - dirX * offsetScale * 0.75,
              sample.y + offsetScale * (cutawayEnabled ? 1.15 : 0.45),
              sample.z - dirZ * offsetScale * 0.75
            ),
            Math.min(1, 3.5 * dt)
          );
          orbit.target.lerp(
            tmpForward.set(sample.x, sample.y + 1.2, sample.z),
            Math.min(1, 4.5 * dt)
          );
        }
      }
    } else {
      // Gentle idle beacon pulse on route orb when paused
      routeOrb.scale.setScalar(0.95 + Math.sin(now * 0.006) * 0.15);
    }
  }

  if (navMode === 'orbit') {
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
      gsap.killTweensOf(camera.position);
      gsap.killTweensOf(orbit.target);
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
    // Walk Mode (Keyboard + Mobile Virtual Joystick)
    if (!routePlayActive) {
      const speed = (keys.has('shift') ? 10.5 : 6.0) * dt;
      let fwd = joyY;
      let strafe = joyX;
      if (keys.has('w') || keys.has('arrowup')) fwd += 1;
      if (keys.has('s') || keys.has('arrowdown')) fwd -= 1;
      if (keys.has('d') || keys.has('arrowright')) strafe += 1;
      if (keys.has('a') || keys.has('arrowleft')) strafe -= 1;

      if (Math.abs(fwd) > 0.04 || Math.abs(strafe) > 0.04) {
        const len = Math.max(1, Math.hypot(fwd, strafe));
        fwd /= len;
        strafe /= len;
        const sinY = Math.sin(walkYaw);
        const cosY = Math.cos(walkYaw);
        walkPos.x += (-sinY * fwd + cosY * strafe) * speed;
        walkPos.z += (-cosY * fwd - sinY * strafe) * speed;
        resolveWalkCollisions(walkPos, 0.38);

        // Auto-swing doors open smoothly as you walk up to them
        for (let i = 0; i < campus.doors.length; i++) {
          const d = campus.doors[i];
          if (d.floor === walkFloor && !d.isOpen) {
            if (Math.hypot(d.x - walkPos.x, d.z - walkPos.z) < 1.65) {
              setDoorOpen(d, true);
            }
          }
        }
      }
      updateWalkElevation();
    }

    camera.position.copy(walkPos);
    tmpEuler.set(walkPitch, walkYaw, 0, 'YXZ');
    camera.quaternion.setFromEuler(tmpEuler);

    const [swX, swZ] = swPt(2.7, 4.3);
    const nearTransit =
      (Math.abs(walkPos.x - 13.7) < 4.0 && Math.abs(walkPos.z - 2.0) < 4.8) ||
      (Math.abs(walkPos.x - 5.5) < 3.5 && Math.abs(walkPos.z - 2.5) < 3.5) ||
      (Math.abs(walkPos.x - -32.35) < 4.0 && Math.abs(walkPos.z - -26.5) < 4.8) ||
      (walkFloor !== '6' && Math.hypot(walkPos.x - swX, walkPos.z - swZ) < 4.8);

    if (nearTransit && !routePlayActive) {
      const idx = FLOOR_ORDER.indexOf(walkFloor);
      const upF = FLOOR_ORDER[(idx + 1) % FLOOR_ORDER.length];
      const upLabel = upF === 'G' ? 'GF' : `${upF}F`;
      walkPromptEl.textContent = `Stairs / Lifts — Walk up or Press [F] for ${upLabel}`;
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
