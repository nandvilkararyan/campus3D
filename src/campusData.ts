import type { ConcreteFloorId, RoomDef, WallSegment } from './types';

export const FLOOR_ORDER: ConcreteFloorId[] = ['G', '1', '2', '3', '4', '5', '6'];
export const FLOOR_HEIGHT = 3.8;

export function getFloorBaseY(floor: ConcreteFloorId): number {
  return FLOOR_ORDER.indexOf(floor) * FLOOR_HEIGHT;
}

// Diagonal Spine Coordinate Frame (32 degrees SE from NW corner)
const DIAG_ANGLE = (32 * Math.PI) / 180;
const COS_D = Math.cos(DIAG_ANGLE); // ~0.8480
const SIN_D = Math.sin(DIAG_ANGLE); // ~0.5299
const DIAG_OX = -29.5;
const DIAG_OZ = -22.0;

/** Converts diagonal spine local (u along spine, v perpendicular SW) to world (x, z) */
export function diagPt(u: number, v: number): [number, number] {
  return [DIAG_OX + u * COS_D - v * SIN_D, DIAG_OZ + u * SIN_D + v * COS_D];
}

// SW Courtyard Wing Frame (parallel to diagonal spine, starting from B' Wing south)
const SW_OX = -35.5;
const SW_OZ = -2.0;
export function swPt(u: number, v: number): [number, number] {
  return [SW_OX + u * COS_D - v * SIN_D, SW_OZ + u * SIN_D + v * COS_D];
}

export interface SlabWithHoles {
  outer: Array<[number, number]>;
  holes: Array<Array<[number, number]>>;
}

/**
 * Generates floor slab polygon(s) in XZ with real stairwell and lift-shaft
 * cutout holes on upper floors (1F..6F) so staircases connect structurally across floors.
 */
export function getFloorSlabDefs(floor: ConcreteFloorId): SlabWithHoles[] {
  const cutOpenings = floor !== 'G';
  const slabs: SlabWithHoles[] = [];

  // 1. B' Wing (West Wing) — NW Stairwell opening on 1F..6F
  const bHoles: Array<Array<[number, number]>> = cutOpenings
    ? [
        [
          [-35.2, -27.7],
          [-30.3, -27.7],
          [-30.3, -22.2],
          [-35.2, -22.2],
        ],
      ]
    : [];
  slabs.push({
    outer: [
      [-48, -28],
      [-30, -28],
      [-30, -21],
      [-35.5, -21],
      [-35.5, -2],
      [-48, -2],
    ],
    holes: bHoles,
  });

  // 2. Diagonal Spine (from u=-1..42.5, v=-9.2..3.2)
  slabs.push({
    outer: [
      diagPt(-1, -9.2),
      diagPt(42.5, -9.2),
      diagPt(42.5, 3.2),
      diagPt(-1, 3.2),
    ],
    holes: [],
  });

  // 3. SW Courtyard Wing (Floors G..5) — SW Stairwell opening on 1F..5F
  if (floor !== '6') {
    const swHoles: Array<Array<[number, number]>> = cutOpenings
      ? [[swPt(0.3, -1.1), swPt(3.7, -1.1), swPt(3.7, 7.6), swPt(0.3, 7.6)]]
      : [];
    slabs.push({
      outer: [swPt(-2, -1.5), swPt(21, -1.5), swPt(21, 9.8), swPt(-2, 9.8)],
      holes: swHoles,
    });
  } else {
    // 6F Boys Common Room (603 & 604) on courtyard side of diagonal spine
    slabs.push({
      outer: [diagPt(14, 3.2), diagPt(26.5, 3.2), diagPt(26.5, 10.6), diagPt(14, 10.6)],
      holes: [],
    });
  }

  // 4. Central Core & A' Wing (East Wing) — Central Lifts + Main Staircase openings on 1F..6F
  const aHoles: Array<Array<[number, number]>> = cutOpenings
    ? [
        // Central Lifts Shaft
        [
          [5.2, -0.3],
          [8.3, -0.3],
          [8.3, 3.2],
          [5.2, 3.2],
        ],
        // Main Central Stairwell (leaves landing slab from Z=3.8..5.2 intact for floor entry)
        [
          [10.25, -2.2],
          [14.75, -2.2],
          [14.75, 3.8],
          [10.25, 3.8],
        ],
      ]
    : [];
  slabs.push({
    outer: [
      [4.5, -2.5],
      [52, -2.5],
      [52, 13.0],
      [4.5, 13.0],
    ],
    holes: aHoles,
  });

  return slabs;
}

export function getFloorSlabsXZ(floor: ConcreteFloorId): Array<Array<[number, number]>> {
  return getFloorSlabDefs(floor).map((s) => s.outer);
}

/**
 * Complete Room & Landmark Directory from AICTE Architect Plan.pdf
 * (Vasantdada Patil Pratishthan's College of Engineering & Visual Arts)
 */
export const CAMPUS_ROOMS: RoomDef[] = [
  // Campus Site Landmarks (ALL)
  {
    id: 'site-college',
    name: "Vasantdada Patil College (Main Complex)",
    category: 'building',
    floor: 'all',
    x: 0,
    y: 0,
    z: -4,
    focusDistance: 96,
  },
  {
    id: 'site-b-wing',
    name: "B' Wing (West Block)",
    category: 'building',
    floor: 'all',
    x: -42,
    y: 0,
    z: -15,
    focusDistance: 44,
  },
  {
    id: 'site-diag-wing',
    name: 'Central Diagonal Wing',
    category: 'building',
    floor: 'all',
    x: -10,
    y: 0,
    z: -10,
    focusDistance: 46,
  },
  {
    id: 'site-a-wing',
    name: "A' Wing (East Block)",
    category: 'building',
    floor: 'all',
    x: 32,
    y: 0,
    z: 5,
    focusDistance: 48,
  },
  {
    id: 'site-courtyard',
    name: 'Open-To-Sky Courtyard',
    category: 'lounge',
    floor: 'all',
    x: -16,
    y: 0,
    z: 2,
    focusDistance: 38,
  },
  {
    id: 'site-parking',
    name: 'Campus Parking & Entry Plaza',
    category: 'parking',
    floor: 'all',
    x: 18,
    y: 0,
    z: 28,
    focusDistance: 50,
  },
  {
    id: 'site-generator',
    name: 'Generator & Pump Yard',
    category: 'utility',
    floor: 'all',
    x: 2,
    y: 0,
    z: -16,
    focusDistance: 32,
  },
];

// Helper to add rooms per floor concisely
function addRoom(
  id: string,
  name: string,
  category: RoomDef['category'],
  floor: ConcreteFloorId,
  x: number,
  z: number,
  areaSqm?: number,
  transitType?: 'stairs' | 'elevator',
  focusDistance = 16
) {
  CAMPUS_ROOMS.push({
    id,
    name,
    category,
    floor,
    x,
    y: getFloorBaseY(floor),
    z,
    areaSqm,
    transitType,
    focusDistance,
  });
}

// --- GROUND FLOOR (G) ---
addRoom('g-001', '001 Workshop (200 m²)', 'studio', 'G', -43, -16, 200, undefined, 22);
addRoom('g-002', '002 Central Stores (30 m²)', 'utility', 'G', -27, -23, 30);
addRoom('g-nw-stair', 'NW Staircase', 'transit', 'G', -32.5, -24.5, undefined, 'stairs', 14);
addRoom('g-003', '003 Exam Section (48 m²)', 'office', 'G', ...swPt(7, 4.2), 48);
addRoom('g-004', '004 Tutorial Room (33 m²)', 'classroom', 'G', ...swPt(16, 4.2), 33);
addRoom('g-sw-stair', 'SW Staircase', 'transit', 'G', ...swPt(1.5, 4.2), undefined, 'stairs', 14);
addRoom('g-005', '005 Laboratory (84 m²)', 'lab', 'G', ...diagPt(11, -4.5), 84);
addRoom('g-006a', '006-A Language Lab (35 m²)', 'lab', 'G', ...diagPt(19, -4.5), 35);
addRoom('g-006b', '006-B Canteen & Kitchen (133 m²)', 'lounge', 'G', ...diagPt(28.5, -4.5), 133, undefined, 20);
addRoom('g-009a', '009-A Boys Room', 'lounge', 'G', ...diagPt(38, -4.5));
addRoom('g-lifts', 'Central Lifts (007/008)', 'transit', 'G', 6.5, 1.5, undefined, 'elevator', 13);
addRoom('g-c-stair', 'Main Staircase (Central)', 'transit', 'G', 12.5, 2.0, undefined, 'stairs', 14);
addRoom('g-010', '010 Principal Cabin & PA (40 m²)', 'office', 'G', 17, 3.0, 40);
addRoom('g-011', '011–014 Admin, Registrar & Accounts', 'office', 'G', 24, 3.5, 155);
addRoom('g-015', '015 Board Room (50 m²)', 'office', 'G', 31, 3.5, 50);
addRoom('g-016', '016 Reception & Waiting Area', 'office', 'G', 36.5, 5.5);
addRoom('g-017', '017 Trustee Cabins & 018 First Aid', 'office', 'G', 40.5, 5.5);
addRoom('g-019', '019 Computer Center (152 m²)', 'lab', 'G', 47, 4.0, 152, undefined, 20);

// --- 1ST FLOOR (1F) ---
addRoom('1-101', '101 Laboratory (66 m²)', 'lab', '1', -43.2, -23.5, 66);
addRoom('1-102', '102 Laboratory (66 m²)', 'lab', '1', -43.2, -15.0, 66);
addRoom('1-103', '103 Laboratory (69 m²)', 'lab', '1', -43.2, -6.5, 69);
addRoom('1-nw-stair', '1F NW Staircase', 'transit', '1', -32.5, -24.5, undefined, 'stairs', 14);
addRoom('1-104', '104 HOD / Dept Office (20 m²)', 'office', '1', ...swPt(5.5, 4.2), 20);
addRoom('1-105', '105 Laboratory (66 m²)', 'lab', '1', ...swPt(14.5, 4.2), 66);
addRoom('1-106', '106 Faculty & 106-A Server (32 m²)', 'office', '1', ...diagPt(8.5, -4.5), 32);
addRoom('1-107', '107 Laboratory (69 m²)', 'lab', '1', ...diagPt(15.5, -4.5), 69);
addRoom('1-108', '108 Laboratory (69 m²)', 'lab', '1', ...diagPt(23.0, -4.5), 69);
addRoom('1-109', '109 Laboratory (70 m²)', 'lab', '1', ...diagPt(30.5, -4.5), 70);
addRoom('1-110a', '110-A Faculty Room (15.3 m²)', 'office', '1', ...diagPt(37.5, -4.5), 15.3);
addRoom('1-lifts', '1F Central Lifts', 'transit', '1', 6.5, 1.5, undefined, 'elevator', 13);
addRoom('1-111', '111 Faculty Room (45 m²)', 'office', '1', 8.5, 7.5, 45);
addRoom('1-c-stair', '1F Main Staircase', 'transit', '1', 12.5, 2.0, undefined, 'stairs', 14);
addRoom('1-112', '112 Laboratory (66 m²)', 'lab', '1', 19.5, 3.8, 66);
addRoom('1-113', '113 Library & Reading Room (404 m²)', 'library', '1', 37.5, 3.8, 404, undefined, 28);

// --- 2ND FLOOR (2F) ---
addRoom('2-201', '201 Laboratory (66 m²)', 'lab', '2', -43.2, -23.5, 66);
addRoom('2-202', '202 Classroom (67 m²)', 'classroom', '2', -43.2, -15.0, 67);
addRoom('2-203', '203 Classroom (67 m²)', 'classroom', '2', -43.2, -6.5, 67);
addRoom('2-nw-stair', '2F NW Staircase', 'transit', '2', -32.5, -24.5, undefined, 'stairs', 14);
addRoom('2-204', '204 HOD / Dept Office (20 m²)', 'office', '2', ...swPt(5.5, 4.2), 20);
addRoom('2-205', '205 Laboratory (66 m²)', 'lab', '2', ...swPt(14.5, 4.2), 66);
addRoom('2-205a', '205-A Faculty Room (39.3 m²)', 'office', '2', ...diagPt(8.5, -4.5), 39.3);
addRoom('2-206', '206 Mechanics Laboratory (69 m²)', 'lab', '2', ...diagPt(15.5, -4.5), 69);
addRoom('2-207', '207 Physics Laboratory (69 m²)', 'lab', '2', ...diagPt(23.0, -4.5), 69);
addRoom('2-208', '208 Classroom (69 m²)', 'classroom', '2', ...diagPt(30.5, -4.5), 69);
addRoom('2-209a', '209-A Office (18.3 m²)', 'office', '2', ...diagPt(37.5, -4.5), 18.3);
addRoom('2-lifts', '2F Central Lifts', 'transit', '2', 6.5, 1.5, undefined, 'elevator', 13);
addRoom('2-210', '210 Faculty Room (45 m²)', 'office', '2', 8.5, 7.5, 45);
addRoom('2-c-stair', '2F Main Staircase', 'transit', '2', 12.5, 2.0, undefined, 'stairs', 14);
addRoom('2-211', '211 Classroom (66 m²)', 'classroom', '2', 17.5, 3.8, 66);
addRoom('2-212', '212 Classroom (67 m²)', 'classroom', '2', 22.8, 3.8, 67);
addRoom('2-213', '213 Classroom (66 m²)', 'classroom', '2', 28.0, 3.8, 66);
addRoom('2-214', '214 Classroom (66 m²)', 'classroom', '2', 33.2, 3.8, 66);
addRoom('2-215', '215 Placement Office (54 m²)', 'office', '2', 38.5, 3.8, 54);
addRoom('2-216', '216 Seminar Hall (146 m²)', 'classroom', '2', 46.5, 3.8, 146, undefined, 20);

// --- 3RD FLOOR (3F) ---
addRoom('3-301', '301 Laboratory (66 m²)', 'lab', '3', -43.2, -23.5, 66);
addRoom('3-302', '302 Laboratory (67 m²)', 'lab', '3', -43.2, -15.0, 67);
addRoom('3-303', '303 Laboratory (66 m²)', 'lab', '3', -43.2, -6.5, 66);
addRoom('3-nw-stair', '3F NW Staircase', 'transit', '3', -32.5, -24.5, undefined, 'stairs', 14);
addRoom('3-304', '304 HOD / Dept Office (20 m²)', 'office', '3', ...swPt(5.5, 4.2), 20);
addRoom('3-305', '305 Laboratory (66 m²)', 'lab', '3', ...swPt(14.5, 4.2), 66);
addRoom('3-303a', '303-A Tutorial Room (37.6 m²)', 'classroom', '3', ...diagPt(8.5, -4.5), 37.6);
addRoom('3-306', '306 Laboratory (69 m²)', 'lab', '3', ...diagPt(15.5, -4.5), 69);
addRoom('3-307', '307 Laboratory (69 m²)', 'lab', '3', ...diagPt(23.0, -4.5), 69);
addRoom('3-308', '308 Classroom (69 m²)', 'classroom', '3', ...diagPt(30.5, -4.5), 69);
addRoom('3-309a', '309-A Faculty Room (15.5 m²)', 'office', '3', ...diagPt(37.5, -4.5), 15.5);
addRoom('3-lifts', '3F Central Lifts', 'transit', '3', 6.5, 1.5, undefined, 'elevator', 13);
addRoom('3-310', '310 Office All Inclusive (45 m²)', 'office', '3', 8.5, 7.5, 45);
addRoom('3-c-stair', '3F Main Staircase', 'transit', '3', 12.5, 2.0, undefined, 'stairs', 14);
addRoom('3-311', '311 Classroom (66 m²)', 'classroom', '3', 17.5, 3.8, 66);
addRoom('3-312', '312 Classroom (67 m²)', 'classroom', '3', 22.8, 3.8, 67);
addRoom('3-313', '313 Classroom (66 m²)', 'classroom', '3', 28.0, 3.8, 66);
addRoom('3-314', '314 Workshop / Studio (66 m²)', 'studio', '3', 33.2, 3.8, 66);
addRoom('3-315', '315 Girls Common Room (103.6 m²)', 'lounge', '3', 39.2, 3.8, 103.6);
addRoom('3-316', '316 & 317 Laboratories (136 m²)', 'lab', '3', 47.0, 3.8, 136, undefined, 20);

// --- 4TH FLOOR (4F) ---
addRoom('4-401', '401 Laboratory (67 m²)', 'lab', '4', -43.2, -23.5, 67);
addRoom('4-402', '402 & 403 Drawing Hall (135 m²)', 'studio', '4', -43.2, -10.8, 135, undefined, 20);
addRoom('4-nw-stair', '4F NW Staircase', 'transit', '4', -32.5, -24.5, undefined, 'stairs', 14);
addRoom('4-404', '404 HOD / Dept Office (23 m²)', 'office', '4', ...swPt(5.5, 4.2), 23);
addRoom('4-405', '405 Workshop / Studio (66 m²)', 'studio', '4', ...swPt(14.5, 4.2), 66);
addRoom('4-403a', '403-A Tutorial / Faculty (37.6 m²)', 'classroom', '4', ...diagPt(8.0, -4.5), 37.6);
addRoom('4-406a', '406-A Language Lab (33 m²)', 'lab', '4', ...diagPt(13.5, -4.5), 33);
addRoom('4-406b', '406-B Tutorial Room (33 m²)', 'classroom', '4', ...diagPt(18.5, -4.5), 33);
addRoom('4-407', '407 Laboratory (70 m²)', 'lab', '4', ...diagPt(24.5, -4.5), 70);
addRoom('4-408', '408 Classroom (70 m²)', 'classroom', '4', ...diagPt(31.5, -4.5), 70);
addRoom('4-409a', '409-A HOD Office (15.3 m²)', 'office', '4', ...diagPt(37.5, -4.5), 15.3);
addRoom('4-lifts', '4F Central Lifts', 'transit', '4', 6.5, 1.5, undefined, 'elevator', 13);
addRoom('4-410', '410 Faculty & Office', 'office', '4', 8.5, 7.5, 45);
addRoom('4-c-stair', '4F Main Staircase', 'transit', '4', 12.5, 2.0, undefined, 'stairs', 14);
addRoom('4-411', '411 & 412 Studio / Display Room (133 m²)', 'studio', '4', 20.5, 3.8, 133, undefined, 20);
addRoom('4-413', '413 Applied Art Classroom (66 m²)', 'classroom', '4', 28.5, 3.8, 66);
addRoom('4-414', '414 Classroom (66 m²)', 'classroom', '4', 33.8, 3.8, 66);
addRoom('4-415', '415 Craft Center (66 m²)', 'studio', '4', 39.0, 3.8, 66);
addRoom('4-416', '416 Studio & 417 Classroom (136 m²)', 'studio', '4', 47.0, 3.8, 136, undefined, 20);

// --- 5TH FLOOR (5F) ---
addRoom('5-507', '507 Workshop / Studio (67 m²)', 'studio', '5', -43.2, -23.5, 67);
addRoom('5-502', '502 Classroom (67 m²)', 'classroom', '5', -43.2, -15.0, 67);
addRoom('5-503', '503 Classroom (67 m²)', 'classroom', '5', -43.2, -6.5, 67);
addRoom('5-nw-stair', '5F NW Staircase', 'transit', '5', -32.5, -24.5, undefined, 'stairs', 14);
addRoom('5-504', '504 Applied Art Common Studio (89.7 m²)', 'studio', '5', ...swPt(12.5, 4.2), 89.7);
addRoom('5-505', '505 Tutorial Room (34 m²)', 'classroom', '5', ...diagPt(8.5, -4.5), 34);
addRoom('5-506', '506 Workshop / Studio (69 m²)', 'studio', '5', ...diagPt(15.5, -4.5), 69);
addRoom('5-501', '501 Classroom (67 m²)', 'classroom', '5', ...diagPt(23.0, -4.5), 67);
addRoom('5-508', '508 Applied Art Classroom (71 m²)', 'classroom', '5', ...diagPt(30.5, -4.5), 71);
addRoom('5-509a', '509-A Faculty Room (15.3 m²)', 'office', '5', ...diagPt(37.5, -4.5), 15.3);
addRoom('5-lifts', '5F Central Lifts', 'transit', '5', 6.5, 1.5, undefined, 'elevator', 13);
addRoom('5-509', '509 Office All Inclusive', 'office', '5', 8.5, 7.5, 45);
addRoom('5-c-stair', '5F Main Staircase', 'transit', '5', 12.5, 2.0, undefined, 'stairs', 14);
addRoom('5-510', '510 Classroom (66 m²)', 'classroom', '5', 17.5, 3.8, 66);
addRoom('5-511', '511 Classroom (66 m²)', 'classroom', '5', 22.8, 3.8, 66);
addRoom('5-512', '512 Classroom (67 m²)', 'classroom', '5', 28.0, 3.8, 67);
addRoom('5-513', '513 Classroom & 514 Office', 'classroom', '5', 34.0, 3.8);
addRoom('5-515', '515 Studio Applied Art (70.6 m²)', 'studio', '5', 41.5, 3.8, 70.6);
addRoom('5-516', '516 Workshop Fine Art Painting (70.6 m²)', 'studio', '5', 48.0, 3.8, 70.6);

// --- 6TH FLOOR (6F) ---
addRoom('6-601', '601 Classroom (66.4 m²)', 'classroom', '6', -43.2, -23.5, 66.4);
addRoom('6-602', '602 Seminar Hall (132.8 m²)', 'classroom', '6', -43.2, -10.8, 132.8, undefined, 20);
addRoom('6-nw-stair', '6F NW Staircase', 'transit', '6', -32.5, -24.5, undefined, 'stairs', 14);
addRoom('6-603', '603 & 604 Boys Common Room (89.7 m²)', 'lounge', '6', ...diagPt(20.0, 6.9), 89.7);
addRoom('6-602a', '602-A Tutorial Room (40.5 m²)', 'classroom', '6', ...diagPt(8.0, -4.5), 40.5);
addRoom('6-605', '605 Tutorial Room (33.2 m²)', 'classroom', '6', ...diagPt(13.0, -4.5), 33.2);
addRoom('6-606', '606 Language Room (33.2 m²)', 'lab', '6', ...diagPt(17.5, -4.5), 33.2);
addRoom('6-607', '607 Computer Centre (35.8 m²)', 'lab', '6', ...diagPt(22.2, -4.5), 35.8);
addRoom('6-608', '608 Staff Lounge (35.3 m²)', 'lounge', '6', ...diagPt(27.0, -4.5), 35.3);
addRoom('6-609', '609 Classroom (69.2 m²)', 'classroom', '6', ...diagPt(33.5, -4.5), 69.2);
addRoom('6-lifts', '6F Central Lifts', 'transit', '6', 6.5, 1.5, undefined, 'elevator', 13);
addRoom('6-611', '611 Law Office (45 m²)', 'office', '6', 8.5, 7.5, 45);
addRoom('6-c-stair', '6F Main Staircase', 'transit', '6', 12.5, 2.0, undefined, 'stairs', 14);
addRoom('6-612', '612 Classroom (132.8 m²)', 'classroom', '6', 20.5, 3.8, 132.8, undefined, 20);
addRoom('6-613', '613 Classroom (66.1 m²)', 'classroom', '6', 28.5, 3.8, 66.1);
addRoom('6-614', '614 Classroom (67.0 m²)', 'classroom', '6', 33.8, 3.8, 67.0);
addRoom('6-615', '615 Principal Cabin & 615-A Faculty', 'office', '6', 39.5, 3.8, 48);
addRoom('6-616', '616 Library & Digital Library (151 m²)', 'library', '6', 47.0, 3.8, 151, undefined, 20);

/**
 * Generates accurate architectural wall segments (with doorway openings & windows)
 * for any floor (G..6) of Vasantdada Patil College of Engineering & Visual Arts.
 */
export function getFloorWalls(floor: ConcreteFloorId): WallSegment[] {
  const walls: WallSegment[] = [];

  // Helper to push a wall segment in diagonal spine local coordinates
  const addDiagWall = (
    u1: number,
    v1: number,
    u2: number,
    v2: number,
    opts: Omit<WallSegment, 'x1' | 'z1' | 'x2' | 'z2'> = {}
  ) => {
    const [x1, z1] = diagPt(u1, v1);
    const [x2, z2] = diagPt(u2, v2);
    walls.push({ x1, z1, x2, z2, ...opts });
  };

  const addSwWall = (
    u1: number,
    v1: number,
    u2: number,
    v2: number,
    opts: Omit<WallSegment, 'x1' | 'z1' | 'x2' | 'z2'> = {}
  ) => {
    const [x1, z1] = swPt(u1, v1);
    const [x2, z2] = swPt(u2, v2);
    walls.push({ x1, z1, x2, z2, ...opts });
  };

  // --- 1. B' WING (WEST BLOCK) ---
  walls.push(
    // West outer window wall
    { x1: -48, z1: -28, x2: -48, z2: -2, thickness: 0.34, isWindowWall: true },
    // North outer wall (including NW stair alcove)
    { x1: -48, z1: -28, x2: -30, z2: -28, thickness: 0.34, isWindowWall: true },
    // South outer wall of B' Wing
    { x1: -48, z1: -2, x2: -35.5, z2: -2, thickness: 0.34, isWindowWall: true },
    // East room-to-passage wall (X = -38.5) with doorways into verandah
    {
      x1: -38.5,
      z1: -28,
      x2: -38.5,
      z2: -2,
      doorOpenings:
        floor === 'G'
          ? [{ t: 0.45, width: 2.4 }]
          : floor === '4' || floor === '6'
          ? [{ t: 0.16, width: 1.4 }, { t: 0.65, width: 2.0 }]
          : [{ t: 0.16, width: 1.4 }, { t: 0.5, width: 1.4 }, { t: 0.84, width: 1.4 }],
    }
  );

  // B' Wing interior room dividers
  if (floor === '4' || floor === '6') {
    walls.push({ x1: -48, z1: -19.2, x2: -38.5, z2: -19.2 });
  } else if (floor !== 'G') {
    walls.push({ x1: -48, z1: -19.2, x2: -38.5, z2: -19.2 });
    walls.push({ x1: -48, z1: -10.6, x2: -38.5, z2: -10.6 });
  }

  // NW Stairwell walls (open to corridor on south & west)
  walls.push(
    { x1: -35.5, z1: -28, x2: -35.5, z2: -21, doorOpenings: [{ t: 0.78, width: 1.8 }] },
    { x1: -30, z1: -28, x2: -30, z2: -21, doorOpenings: [{ t: 0.78, width: 1.8 }] },
    // B' Wing East Verandah Parapet facing Open-To-Sky Courtyard
    {
      x1: -35.5,
      z1: -21,
      x2: -35.5,
      z2: -2,
      height: 1.05,
      thickness: 0.22,
      doorOpenings: floor === 'G' ? [{ t: 0.5, width: 3.2 }] : [],
    }
  );

  // --- 2. DIAGONAL SPINE (CENTER) ---
  // North-East outer wall (windowed)
  addDiagWall(0, -9.2, 42.5, -9.2, { thickness: 0.34, isWindowWall: true });
  // Passage inner wall (separating rooms from 3.2m wide passage)
  addDiagWall(4, 0, 39, 0, {
    doorOpenings: [
      { t: 0.12, width: 1.4 },
      { t: 0.3, width: 1.4 },
      { t: 0.5, width: 1.4 },
      { t: 0.7, width: 1.4 },
      { t: 0.88, width: 1.4 },
    ],
  });
  // Courtyard outer parapet/railing line along v = 3.2 (open colonnade with doorways)
  addDiagWall(0, 3.2, 40, 3.2, {
    height: 1.1,
    thickness: 0.22,
    doorOpenings:
      floor === '6'
        ? [{ t: 0.48, width: 3.0 }]
        : [{ t: 0.08, width: 2.8 }, { t: 0.9, width: 2.8 }],
  });

  // Diagonal Spine Room Partitions
  const diagSplits =
    floor === 'G'
      ? [6, 16, 22, 35]
      : floor === '4' || floor === '6'
      ? [5.5, 11, 16, 20.5, 25.5, 30.5, 35.5]
      : [5.5, 12, 19.5, 27, 35];

  for (const u of diagSplits) {
    addDiagWall(u, -9.2, u, 0);
  }
  // NW Toilet Block inside spine (u: 0..5.5)
  addDiagWall(0, -9.2, 0, 0);
  addDiagWall(5.5, -4.6, 0, -4.6, { doorOpenings: [{ t: 0.5, width: 1.1 }] });

  // --- 3. SW COURTYARD WING (Floors G..5) OR BOYS COMMON ROOM (6F) ---
  if (floor !== '6') {
    addSwWall(0, -1.5, 21, -1.5, {
      doorOpenings: [
        { t: 0.12, width: 1.5 },
        { t: 0.35, width: 1.4 },
        { t: 0.72, width: 1.6 },
      ],
    });
    addSwWall(0, 9.8, 21, 9.8, { thickness: 0.34, isWindowWall: true });
    addSwWall(21, -1.5, 21, 9.8, { thickness: 0.34, isWindowWall: true });
    // SW Stairwell & HOD room divider
    addSwWall(4, -1.5, 4, 9.8, { doorOpenings: [{ t: 0.18, width: 1.4 }] });
    if (floor !== '5') {
      addSwWall(9.5, -1.5, 9.5, 9.8);
    }
  } else {
    // 6F Boys Common Room (603 & 604) on courtyard side of spine
    addDiagWall(14, 3.2, 14, 10.6);
    addDiagWall(26.5, 3.2, 26.5, 10.6);
    addDiagWall(14, 10.6, 26.5, 10.6, { thickness: 0.34, isWindowWall: true });
  }

  // --- 4. CENTRAL CORE & A' WING (EAST BLOCK) ---
  walls.push(
    // North outer window wall of A' Wing
    { x1: 4.5, z1: -2.5, x2: 52, z2: -2.5, thickness: 0.34, isWindowWall: true },
    // East outer wall
    { x1: 52, z1: -2.5, x2: 52, z2: 13.0, thickness: 0.34, isWindowWall: true },
    // South outer passage wall (10 ft wide passage)
    {
      x1: 4.5,
      z1: 13.0,
      x2: 52,
      z2: 13.0,
      thickness: 0.32,
      isWindowWall: true,
      doorOpenings: floor === 'G' ? [{ t: 0.65, width: 3.0 }] : [],
    },
    // West closure of Central Core (wide passage opening from Diagonal Spine into A' Wing)
    { x1: 4.5, z1: 3.5, x2: 4.5, z2: 13.0, doorOpenings: [{ t: 0.78, width: 3.0 }] },
    // Central Lifts Shaft (X: 5.0..8.5, Z: -0.5..3.5)
    { x1: 5.0, z1: -0.5, x2: 8.5, z2: -0.5 },
    { x1: 5.0, z1: -0.5, x2: 5.0, z2: 3.5 },
    { x1: 8.5, z1: -0.5, x2: 8.5, z2: 3.5 },
    { x1: 5.0, z1: 3.5, x2: 8.5, z2: 3.5, doorOpenings: [{ t: 0.5, width: 1.8 }] },
    // Main Central Stairwell Enclosure (X: 10.0..15.0, Z: -2.5..5.2)
    { x1: 10.0, z1: -2.5, x2: 10.0, z2: 5.2 },
    { x1: 15.0, z1: -2.5, x2: 15.0, z2: 5.2 },
    { x1: 10.0, z1: 5.2, x2: 15.0, z2: 5.2, doorOpenings: [{ t: 0.5, width: 2.0 }] },
    // Central Faculty / Admin room south of lifts (X: 4.5..12.0, Z: 5.2..10.0)
    { x1: 4.5, z1: 5.2, x2: 10.0, z2: 5.2, doorOpenings: [{ t: 0.5, width: 1.4 }] },
    // A' Wing Main Corridor Wall (10ft Wide Passage at Z = 9.8)
    {
      x1: 4.5,
      z1: 9.8,
      x2: 52.0,
      z2: 9.8,
      doorOpenings: [
        { t: 0.08, width: 1.4 },
        { t: 0.27, width: 1.4 },
        { t: 0.39, width: 1.4 },
        { t: 0.5, width: 1.4 },
        { t: 0.62, width: 1.4 },
        { t: 0.75, width: 1.6 },
        { t: 0.9, width: 1.8 },
      ],
    }
  );

  // A' Wing Interior Partitions
  if (floor === 'G') {
    for (const ax of [19.5, 28, 34, 39, 43]) {
      walls.push({ x1: ax, z1: -2.5, x2: ax, z2: 9.8 });
    }
  } else if (floor === '1') {
    // 112 Lab + huge 113 Library & Reading Room
    walls.push({ x1: 24.0, z1: -2.5, x2: 24.0, z2: 9.8 });
    walls.push({ x1: 41.0, z1: -2.5, x2: 41.0, z2: 9.8, doorOpenings: [{ t: 0.5, width: 2.2 }] });
  } else if (floor === '2') {
    for (const ax of [20.2, 25.4, 30.6, 35.8, 41.0]) {
      walls.push({ x1: ax, z1: -2.5, x2: ax, z2: 9.8 });
    }
  } else if (floor === '3') {
    for (const ax of [20.2, 25.4, 30.6, 35.8, 43.0]) {
      walls.push({ x1: ax, z1: -2.5, x2: ax, z2: 9.8 });
    }
  } else if (floor === '4') {
    for (const ax of [26.0, 31.2, 36.4, 41.6]) {
      walls.push({ x1: ax, z1: -2.5, x2: ax, z2: 9.8 });
    }
  } else if (floor === '5') {
    for (const ax of [20.2, 25.4, 30.6, 37.5, 44.8]) {
      walls.push({ x1: ax, z1: -2.5, x2: ax, z2: 9.8 });
    }
  } else {
    // 6F: 612 Classroom (double bay), 613, 614, 615/615A, 616 Library
    for (const ax of [26.0, 31.2, 36.4, 42.5]) {
      walls.push({ x1: ax, z1: -2.5, x2: ax, z2: 9.8 });
    }
  }

  return walls;
}
