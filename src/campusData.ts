import type { ConcreteFloorId, RoomDef, WallSegment } from './types';

export const FLOOR_ORDER: ConcreteFloorId[] = ['G', '1', '2', '3', '4', '5', '6'];
export const FLOOR_HEIGHT = 3.8;

export function getFloorBaseY(floor: ConcreteFloorId): number {
  return FLOOR_ORDER.indexOf(floor) * FLOOR_HEIGHT;
}

// Diagonal Spine Coordinate Frame (32 degrees SE from NW corner)
const DIAG_ANGLE = (32 * Math.PI) / 180;
const COS_D = Math.cos(DIAG_ANGLE); // ~0.84805
const SIN_D = Math.sin(DIAG_ANGLE); // ~0.52992
const DIAG_OX = -29.5;
const DIAG_OZ = -21.0;

/** Converts diagonal spine local (u along spine, v perpendicular SW) to world (x, z) */
export function diagPt(u: number, v: number): [number, number] {
  return [DIAG_OX + u * COS_D - v * SIN_D, DIAG_OZ + u * SIN_D + v * COS_D];
}

// SW Courtyard Wing Frame (anchored flush to B' Wing East room wall at X=-38.5, Z=-2.0)
const SW_OX = -38.5;
const SW_OZ = -2.0;
export function swPt(u: number, v: number): [number, number] {
  return [SW_OX + u * COS_D - v * SIN_D, SW_OZ + u * SIN_D + v * COS_D];
}

export interface SlabWithHoles {
  outer: Array<[number, number]>;
  holes: Array<Array<[number, number]>>;
}

/**
 * Generates ONE unified, mitered building footprint polygon matching AICTE Architect Plan.pdf
 * with exact stairwell and lift-shaft cutout holes on upper floors (1F..6F).
 */
export function getFloorSlabDefs(floor: ConcreteFloorId): SlabWithHoles[] {
  const cutOpenings = floor !== 'G';
  const outer: Array<[number, number]> = [
    [-48.0, -2.0],
    [-48.0, -28.0],
    // Projecting NW Staircase Enclosure (X: -35.2..-29.5, Z: -30.5..-22.5)
    [-35.2, -28.0],
    [-35.2, -30.5],
    [-29.5, -30.5],
    [-29.5, -28.5],
    diagPt(0, -9.2),
    diagPt(37, -9.2),
    // Mitered Central Knuckle (Central Toilets) turning into A' Wing North
    [11.2, -5.8],
    [11.2, -2.5],
    // A' Wing North, East, South
    [52.0, -2.5],
    [52.0, 13.0],
    [2.0, 13.0],
    // Central Faculty Prow (010 / 111 / 210 / 310 / 410 / 509 / 611)
    [-2.2, 6.5],
    diagPt(33, 3.2),
  ];

  // Courtyard-facing edge of Diagonal Spine (with 6F Boys Common Room alcove on 6F)
  if (floor === '6') {
    outer.push(
      diagPt(26.5, 3.2),
      diagPt(26.5, 10.6),
      diagPt(14.0, 10.6),
      diagPt(14.0, 3.2)
    );
  }

  outer.push(
    diagPt(0, 3.2),
    [-35.2, -18.2],
    [-35.2, -2.0]
  );

  // SW Courtyard Wing extends on floors G..5 (stops at 5F terrace)
  if (floor !== '6') {
    outer.push(
      swPt(0, -2.8),
      swPt(21.5, -2.8),
      swPt(21.5, 10.2),
      swPt(0, 10.2),
      [-48.0, 2.2]
    );
  }

  const holes: Array<Array<[number, number]>> = [];
  if (cutOpenings) {
    // NW Stairwell void (inside projecting NW Staircase box)
    holes.push([
      [-34.9, -30.2],
      [-29.8, -30.2],
      [-29.8, -23.8],
      [-34.9, -23.8],
    ]);
    // Central Lifts Shaft void
    holes.push([
      [3.8, -0.8],
      [7.2, -0.8],
      [7.2, 3.0],
      [3.8, 3.0],
    ]);
    // Main Central Stairwell void (inside A' Wing NW bay, leaving Z=4.0..5.2 landing)
    holes.push([
      [11.5, -2.2],
      [15.9, -2.2],
      [15.9, 4.0],
      [11.5, 4.0],
    ]);
    // SW Stairwell void (1F..5F, strictly inside SW Stairwell bay swPt(0.5..4.9, 0.3..9.8))
    if (floor !== '6') {
      holes.push([swPt(0.6, 0.4), swPt(4.8, 0.4), swPt(4.8, 8.2), swPt(0.6, 8.2)]);
    }
  }

  return [{ outer, holes }];
}

export function getFloorSlabsXZ(floor: ConcreteFloorId): Array<Array<[number, number]>> {
  return getFloorSlabDefs(floor).map((s) => s.outer);
}

/**
 * Complete Room & Landmark Directory from AICTE Architect Plan.pdf
 * (Vasantdada Patil Pratishthan's College of Engineering & Visual Arts)
 */
export const CAMPUS_ROOMS: RoomDef[] = [
  {
    id: 'site-college',
    name: 'Vasantdada Patil College (Main Complex)',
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
    x: -11,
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
    name: 'Campus Forecourt & Lawn',
    category: 'parking',
    floor: 'all',
    x: 24,
    y: 0,
    z: 24,
    focusDistance: 50,
  },
  {
    id: 'site-main-gate',
    name: 'Main Entrance Gate & Banner',
    category: 'parking',
    floor: 'all',
    x: 30,
    y: 0,
    z: 93,
    focusDistance: 24,
  },
  {
    id: 'site-generator',
    name: 'Generator & Pump Yard',
    category: 'utility',
    floor: 'all',
    x: -4,
    y: 0,
    z: -20,
    focusDistance: 32,
  },
];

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
addRoom('g-001', '001 Workshop (200 m²)', 'studio', 'G', -43.2, -15.0, 200, undefined, 22);
addRoom('g-002', '002 Central Stores (30 m²)', 'utility', 'G', ...diagPt(3.0, -4.5), 30);
addRoom('g-nw-stair', 'NW Staircase', 'transit', 'G', -32.35, -27.0, undefined, 'stairs', 14);
addRoom('g-003', '003 Exam Section (48 m²)', 'office', 'G', ...swPt(8.0, 4.8), 48);
addRoom('g-004', '004 Tutorial Room (33 m²)', 'classroom', 'G', ...swPt(16.5, 4.8), 33);
addRoom('g-sw-stair', 'SW Staircase', 'transit', 'G', ...swPt(2.7, 4.4), undefined, 'stairs', 14);
addRoom('g-005', '005 Laboratory (84 m²)', 'lab', 'G', ...diagPt(10.5, -4.5), 84);
addRoom('g-006a', '006-A Language Lab (35 m²)', 'lab', 'G', ...diagPt(18.0, -4.5), 35);
addRoom('g-006b', '006-B Canteen & Kitchen (133 m²)', 'lounge', 'G', ...diagPt(26.5, -4.5), 133, undefined, 20);
addRoom('g-009a', '009-A Boys Room', 'lounge', 'G', ...diagPt(34.5, -4.5));
addRoom('g-lifts', 'Central Lifts (007/008)', 'transit', 'G', 5.5, 1.1, undefined, 'elevator', 13);
addRoom('g-c-stair', 'Main Staircase (Central)', 'transit', 'G', 13.7, 1.0, undefined, 'stairs', 14);
addRoom('g-010', '010 Principal Cabin & PA (40 m²)', 'office', 'G', 2.8, 9.0, 40);
addRoom('g-011', '011–014 Admin, Registrar & Accounts', 'office', 'G', 21.5, 3.5, 155);
addRoom('g-015', '015 Board Room (50 m²)', 'office', 'G', 29.5, 3.5, 50);
addRoom('g-016', '016 Reception & Waiting Area', 'office', 'G', 35.5, 5.5);
addRoom('g-017', '017 Trustee Cabins & 018 First Aid', 'office', 'G', 40.5, 5.5);
addRoom('g-019', '019 Computer Center (152 m²)', 'lab', 'G', 47.0, 4.0, 152, undefined, 20);

// --- 1ST FLOOR (1F) ---
addRoom('1-101', '101 Laboratory (66 m²)', 'lab', '1', -43.2, -23.6, 66);
addRoom('1-102', '102 Laboratory (66 m²)', 'lab', '1', -43.2, -15.0, 66);
addRoom('1-103', '103 Laboratory (69 m²)', 'lab', '1', -43.2, -6.3, 69);
addRoom('1-nw-stair', '1F NW Staircase', 'transit', '1', -32.35, -27.0, undefined, 'stairs', 14);
addRoom('1-104', '104 HOD / Dept Office (20 m²)', 'office', '1', ...swPt(7.8, 4.8), 20);
addRoom('1-105', '105 Laboratory (66 m²)', 'lab', '1', ...swPt(16.0, 4.8), 66);
addRoom('1-sw-stair', '1F SW Staircase', 'transit', '1', ...swPt(2.7, 4.4), undefined, 'stairs', 14);
addRoom('1-106', '106 Faculty & 106-A Server (32 m²)', 'office', '1', ...diagPt(8.2, -4.5), 32);
addRoom('1-107', '107 Laboratory (69 m²)', 'lab', '1', ...diagPt(14.5, -4.5), 69);
addRoom('1-108', '108 Laboratory (69 m²)', 'lab', '1', ...diagPt(21.5, -4.5), 69);
addRoom('1-109', '109 Laboratory (70 m²)', 'lab', '1', ...diagPt(28.8, -4.5), 70);
addRoom('1-110a', '110-A Faculty Room (15.3 m²)', 'office', '1', ...diagPt(34.8, -4.5), 15.3);
addRoom('1-lifts', '1F Central Lifts', 'transit', '1', 5.5, 1.1, undefined, 'elevator', 13);
addRoom('1-111', '111 Faculty Room (45 m²)', 'office', '1', 2.8, 9.0, 45);
addRoom('1-c-stair', '1F Main Staircase', 'transit', '1', 13.7, 1.0, undefined, 'stairs', 14);
addRoom('1-112', '112 Laboratory (66 m²)', 'lab', '1', 20.5, 3.8, 66);
addRoom('1-113', '113 Library & Reading Room (404 m²)', 'library', '1', 38.0, 3.8, 404, undefined, 28);

// --- 2ND FLOOR (2F) ---
addRoom('2-201', '201 Laboratory (66 m²)', 'lab', '2', -43.2, -23.6, 66);
addRoom('2-202', '202 Classroom (67 m²)', 'classroom', '2', -43.2, -15.0, 67);
addRoom('2-203', '203 Classroom (67 m²)', 'classroom', '2', -43.2, -6.3, 67);
addRoom('2-nw-stair', '2F NW Staircase', 'transit', '2', -32.35, -27.0, undefined, 'stairs', 14);
addRoom('2-204', '204 HOD / Dept Office (20 m²)', 'office', '2', ...swPt(7.8, 4.8), 20);
addRoom('2-205', '205 Laboratory (66 m²)', 'lab', '2', ...swPt(16.0, 4.8), 66);
addRoom('2-sw-stair', '2F SW Staircase', 'transit', '2', ...swPt(2.7, 4.4), undefined, 'stairs', 14);
addRoom('2-205a', '205-A Faculty Room (39.3 m²)', 'office', '2', ...diagPt(8.2, -4.5), 39.3);
addRoom('2-206', '206 Mechanics Laboratory (69 m²)', 'lab', '2', ...diagPt(14.5, -4.5), 69);
addRoom('2-207', '207 Physics Laboratory (69 m²)', 'lab', '2', ...diagPt(21.5, -4.5), 69);
addRoom('2-208', '208 Classroom (69 m²)', 'classroom', '2', ...diagPt(28.8, -4.5), 69);
addRoom('2-209a', '209-A Office (18.3 m²)', 'office', '2', ...diagPt(34.8, -4.5), 18.3);
addRoom('2-lifts', '2F Central Lifts', 'transit', '2', 5.5, 1.1, undefined, 'elevator', 13);
addRoom('2-210', '210 Faculty Room (45 m²)', 'office', '2', 2.8, 9.0, 45);
addRoom('2-c-stair', '2F Main Staircase', 'transit', '2', 13.7, 1.0, undefined, 'stairs', 14);
addRoom('2-211', '211 Classroom (66 m²)', 'classroom', '2', 18.8, 3.8, 66);
addRoom('2-212', '212 Classroom (67 m²)', 'classroom', '2', 23.8, 3.8, 67);
addRoom('2-213', '213 Classroom (66 m²)', 'classroom', '2', 28.8, 3.8, 66);
addRoom('2-214', '214 Classroom (66 m²)', 'classroom', '2', 33.8, 3.8, 66);
addRoom('2-215', '215 Placement Office (54 m²)', 'office', '2', 39.0, 3.8, 54);
addRoom('2-216', '216 Seminar Hall (146 m²)', 'classroom', '2', 47.0, 3.8, 146, undefined, 20);

// --- 3RD FLOOR (3F) ---
addRoom('3-301', '301 Laboratory (66 m²)', 'lab', '3', -43.2, -23.6, 66);
addRoom('3-302', '302 Laboratory (67 m²)', 'lab', '3', -43.2, -15.0, 67);
addRoom('3-303', '303 Laboratory (66 m²)', 'lab', '3', -43.2, -6.3, 66);
addRoom('3-nw-stair', '3F NW Staircase', 'transit', '3', -32.35, -27.0, undefined, 'stairs', 14);
addRoom('3-304', '304 HOD / Dept Office (20 m²)', 'office', '3', ...swPt(7.8, 4.8), 20);
addRoom('3-305', '305 Laboratory (66 m²)', 'lab', '3', ...swPt(16.0, 4.8), 66);
addRoom('3-sw-stair', '3F SW Staircase', 'transit', '3', ...swPt(2.7, 4.4), undefined, 'stairs', 14);
addRoom('3-303a', '303-A Tutorial Room (37.6 m²)', 'classroom', '3', ...diagPt(8.2, -4.5), 37.6);
addRoom('3-306', '306 Laboratory (69 m²)', 'lab', '3', ...diagPt(14.5, -4.5), 69);
addRoom('3-307', '307 Laboratory (69 m²)', 'lab', '3', ...diagPt(21.5, -4.5), 69);
addRoom('3-308', '308 Classroom (69 m²)', 'classroom', '3', ...diagPt(28.8, -4.5), 69);
addRoom('3-309a', '309-A Faculty Room (15.5 m²)', 'office', '3', ...diagPt(34.8, -4.5), 15.5);
addRoom('3-lifts', '3F Central Lifts', 'transit', '3', 5.5, 1.1, undefined, 'elevator', 13);
addRoom('3-310', '310 Office All Inclusive (45 m²)', 'office', '3', 2.8, 9.0, 45);
addRoom('3-c-stair', '3F Main Staircase', 'transit', '3', 13.7, 1.0, undefined, 'stairs', 14);
addRoom('3-311', '311 Classroom (66 m²)', 'classroom', '3', 18.8, 3.8, 66);
addRoom('3-312', '312 Classroom (67 m²)', 'classroom', '3', 23.8, 3.8, 67);
addRoom('3-313', '313 Classroom (66 m²)', 'classroom', '3', 28.8, 3.8, 66);
addRoom('3-314', '314 Workshop / Studio (66 m²)', 'studio', '3', 33.8, 3.8, 66);
addRoom('3-315', '315 Girls Common Room (103.6 m²)', 'lounge', '3', 39.5, 3.8, 103.6);
addRoom('3-316', '316 & 317 Laboratories (136 m²)', 'lab', '3', 47.2, 3.8, 136, undefined, 20);

// --- 4TH FLOOR (4F) ---
addRoom('4-401', '401 Laboratory (67 m²)', 'lab', '4', -43.2, -23.6, 67);
addRoom('4-402', '402 & 403 Drawing Hall (135 m²)', 'studio', '4', -43.2, -10.8, 135, undefined, 20);
addRoom('4-nw-stair', '4F NW Staircase', 'transit', '4', -32.35, -27.0, undefined, 'stairs', 14);
addRoom('4-404', '404 HOD / Dept Office (23 m²)', 'office', '4', ...swPt(7.8, 4.8), 23);
addRoom('4-405', '405 Workshop / Studio (66 m²)', 'studio', '4', ...swPt(16.0, 4.8), 66);
addRoom('4-sw-stair', '4F SW Staircase', 'transit', '4', ...swPt(2.7, 4.4), undefined, 'stairs', 14);
addRoom('4-403a', '403-A Tutorial / Faculty (37.6 m²)', 'classroom', '4', ...diagPt(7.6, -4.5), 37.6);
addRoom('4-406a', '406-A Language Lab (33 m²)', 'lab', '4', ...diagPt(13.0, -4.5), 33);
addRoom('4-406b', '406-B Tutorial Room (33 m²)', 'classroom', '4', ...diagPt(17.8, -4.5), 33);
addRoom('4-407', '407 Laboratory (70 m²)', 'lab', '4', ...diagPt(23.5, -4.5), 70);
addRoom('4-408', '408 Classroom (70 m²)', 'classroom', '4', ...diagPt(29.8, -4.5), 70);
addRoom('4-409a', '409-A HOD Office (15.3 m²)', 'office', '4', ...diagPt(34.8, -4.5), 15.3);
addRoom('4-lifts', '4F Central Lifts', 'transit', '4', 5.5, 1.1, undefined, 'elevator', 13);
addRoom('4-410', '410 Faculty & Office', 'office', '4', 2.8, 9.0, 45);
addRoom('4-c-stair', '4F Main Staircase', 'transit', '4', 13.7, 1.0, undefined, 'stairs', 14);
addRoom('4-411', '411 & 412 Studio / Display Room (133 m²)', 'studio', '4', 21.5, 3.8, 133, undefined, 20);
addRoom('4-413', '413 Applied Art Classroom (66 m²)', 'classroom', '4', 28.8, 3.8, 66);
addRoom('4-414', '414 Classroom (66 m²)', 'classroom', '4', 33.8, 3.8, 66);
addRoom('4-415', '415 Craft Center (66 m²)', 'studio', '4', 39.2, 3.8, 66);
addRoom('4-416', '416 Studio & 417 Classroom (136 m²)', 'studio', '4', 47.0, 3.8, 136, undefined, 20);

// --- 5TH FLOOR (5F) ---
addRoom('5-507', '507 Workshop / Studio (67 m²)', 'studio', '5', -43.2, -23.6, 67);
addRoom('5-502', '502 Classroom (67 m²)', 'classroom', '5', -43.2, -15.0, 67);
addRoom('5-503', '503 Classroom (67 m²)', 'classroom', '5', -43.2, -6.3, 67);
addRoom('5-nw-stair', '5F NW Staircase', 'transit', '5', -32.35, -27.0, undefined, 'stairs', 14);
addRoom('5-504', '504 Applied Art Common Studio (89.7 m²)', 'studio', '5', ...swPt(13.0, 4.8), 89.7);
addRoom('5-sw-stair', '5F SW Staircase', 'transit', '5', ...swPt(2.7, 4.4), undefined, 'stairs', 14);
addRoom('5-505', '505 Tutorial Room (34 m²)', 'classroom', '5', ...diagPt(8.2, -4.5), 34);
addRoom('5-506', '506 Workshop / Studio (69 m²)', 'studio', '5', ...diagPt(14.5, -4.5), 69);
addRoom('5-501', '501 Classroom (67 m²)', 'classroom', '5', ...diagPt(21.5, -4.5), 67);
addRoom('5-508', '508 Applied Art Classroom (71 m²)', 'classroom', '5', ...diagPt(28.8, -4.5), 71);
addRoom('5-509a', '509-A Faculty Room (15.3 m²)', 'office', '5', ...diagPt(34.8, -4.5), 15.3);
addRoom('5-lifts', '5F Central Lifts', 'transit', '5', 5.5, 1.1, undefined, 'elevator', 13);
addRoom('5-509', '509 Office All Inclusive', 'office', '5', 2.8, 9.0, 45);
addRoom('5-c-stair', '5F Main Staircase', 'transit', '5', 13.7, 1.0, undefined, 'stairs', 14);
addRoom('5-510', '510 Classroom (66 m²)', 'classroom', '5', 18.8, 3.8, 66);
addRoom('5-511', '511 Classroom (66 m²)', 'classroom', '5', 23.8, 3.8, 66);
addRoom('5-512', '512 Classroom (67 m²)', 'classroom', '5', 28.8, 3.8, 67);
addRoom('5-513', '513 Classroom & 514 Office', 'classroom', '5', 34.5, 3.8);
addRoom('5-515', '515 Studio Applied Art (70.6 m²)', 'studio', '5', 41.5, 3.8, 70.6);
addRoom('5-516', '516 Workshop Fine Art Painting (70.6 m²)', 'studio', '5', 48.0, 3.8, 70.6);

// --- 6TH FLOOR (6F) ---
addRoom('6-601', '601 Classroom (66.4 m²)', 'classroom', '6', -43.2, -23.6, 66.4);
addRoom('6-602', '602 Seminar Hall (132.8 m²)', 'classroom', '6', -43.2, -10.8, 132.8, undefined, 20);
addRoom('6-nw-stair', '6F NW Staircase', 'transit', '6', -32.35, -27.0, undefined, 'stairs', 14);
addRoom('6-603', '603 & 604 Boys Common Room (89.7 m²)', 'lounge', '6', ...diagPt(20.0, 6.9), 89.7);
addRoom('6-602a', '602-A Tutorial Room (40.5 m²)', 'classroom', '6', ...diagPt(7.6, -4.5), 40.5);
addRoom('6-605', '605 Tutorial Room (33.2 m²)', 'classroom', '6', ...diagPt(12.5, -4.5), 33.2);
addRoom('6-606', '606 Language Room (33.2 m²)', 'lab', '6', ...diagPt(17.0, -4.5), 33.2);
addRoom('6-607', '607 Computer Centre (35.8 m²)', 'lab', '6', ...diagPt(21.6, -4.5), 35.8);
addRoom('6-608', '608 Staff Lounge (35.3 m²)', 'lounge', '6', ...diagPt(26.5, -4.5), 35.3);
addRoom('6-609', '609 Classroom (69.2 m²)', 'classroom', '6', ...diagPt(32.5, -4.5), 69.2);
addRoom('6-lifts', '6F Central Lifts', 'transit', '6', 5.5, 1.1, undefined, 'elevator', 13);
addRoom('6-611', '611 Law Office (45 m²)', 'office', '6', 2.8, 9.0, 45);
addRoom('6-c-stair', '6F Main Staircase', 'transit', '6', 13.7, 1.0, undefined, 'stairs', 14);
addRoom('6-612', '612 Classroom (132.8 m²)', 'classroom', '6', 21.5, 3.8, 132.8, undefined, 20);
addRoom('6-613', '613 Classroom (66.1 m²)', 'classroom', '6', 28.8, 3.8, 66.1);
addRoom('6-614', '614 Classroom (67.0 m²)', 'classroom', '6', 33.8, 3.8, 67.0);
addRoom('6-615', '615 Principal Cabin & 615-A Faculty', 'office', '6', 39.5, 3.8, 48);
addRoom('6-616', '616 Library & Digital Library (151 m²)', 'library', '6', 47.0, 3.8, 151, undefined, 20);

/**
 * Generates clean, enclosed walls separating every room, staircase, lift shaft,
 * and toilet block across B' Wing, SW Wing, Diagonal Spine, Central Knuckle, and A' Wing.
 */
export function getFloorWalls(floor: ConcreteFloorId): WallSegment[] {
  const walls: WallSegment[] = [];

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

  // --- 1. B' WING (WEST BLOCK: Labs 101-103, Classrooms, Drawing Hall, Workshop) ---
  walls.push(
    // West outer wall
    { x1: -48, z1: -28, x2: -48, z2: -2, thickness: 0.34, isWindowWall: true },
    // North outer wall of B' Wing rooms
    { x1: -48, z1: -28, x2: -35.2, z2: -28, thickness: 0.34, isWindowWall: true },
    // South wall of B' Wing (separates 103 Lab cleanly from SW Staircase & Wing)
    { x1: -48, z1: -2, x2: -38.5, z2: -2, thickness: 0.32, isWindowWall: floor === '6' },
    // East wall of B' Wing labs/rooms opening onto 3.3m Verandah (X = -38.5)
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
          : [{ t: 0.17, width: 1.4 }, { t: 0.5, width: 1.4 }, { t: 0.83, width: 1.4 }],
    }
  );

  if (floor === '4' || floor === '6') {
    walls.push({ x1: -48, z1: -19.2, x2: -38.5, z2: -19.2 });
  } else if (floor !== 'G') {
    walls.push({ x1: -48, z1: -19.2, x2: -38.5, z2: -19.2 });
    walls.push({ x1: -48, z1: -10.6, x2: -38.5, z2: -10.6 });
  }

  // Projecting NW Staircase Enclosure (X: -35.2..-29.5, Z: -30.5..-23.5)
  const [d0x, d0z] = diagPt(0, -9.2);
  const [dc0x, dc0z] = diagPt(0, 3.2);
  walls.push(
    { x1: -35.2, z1: -28.0, x2: -35.2, z2: -30.5, thickness: 0.32 },
    { x1: -35.2, z1: -30.5, x2: -29.5, z2: -30.5, thickness: 0.34, isWindowWall: true },
    { x1: -29.5, z1: -30.5, x2: -29.5, z2: -23.5, thickness: 0.32 },
    // South wall of NW Stairwell separating it from B' Wing Verandah, with wide stairwell door
    { x1: -35.2, z1: -23.5, x2: -29.5, z2: -23.5, doorOpenings: [{ t: 0.48, width: 2.2 }] },
    // Junction closing NW Staircase to Diagonal Spine NW Toilet Block
    { x1: -29.5, z1: -28.5, x2: d0x, z2: d0z, thickness: 0.32 },
    { x1: -29.5, z1: -23.5, x2: diagPt(0, 0)[0], z2: diagPt(0, 0)[1], thickness: 0.28 },
    // B' Wing Verandah courtyard parapet (X = -35.2, Z = -18.2..-2.0)
    { x1: -35.2, z1: -18.2, x2: dc0x, z2: dc0z, height: 1.05, thickness: 0.22 },
    {
      x1: -35.2,
      z1: -18.2,
      x2: -35.2,
      z2: -2.0,
      height: 1.05,
      thickness: 0.22,
      doorOpenings: floor === 'G' ? [{ t: 0.5, width: 3.0 }] : [],
    }
  );

  // --- 2. DIAGONAL SPINE (NW Toilet Block + Labs 106-110A / Canteen) ---
  addDiagWall(0, -9.2, 37, -9.2, { thickness: 0.34, isWindowWall: true });
  // Corridor wall (separating Diagonal Spine rooms & NW Toilets from 3.2m passage)
  addDiagWall(0, 0, 37, 0, {
    doorOpenings: [
      { t: 0.08, width: 1.2 }, // NW Toilet door
      { t: 0.22, width: 1.4 }, // 106 / 005
      { t: 0.39, width: 1.4 }, // 107 / 006A
      { t: 0.58, width: 1.4 }, // 108 / 006B
      { t: 0.78, width: 1.4 }, // 109
      { t: 0.93, width: 1.3 }, // 110-A / 009-A (distinctly accessed from Diagonal passage!)
    ],
  });
  // Courtyard parapet along Diagonal Spine passage
  addDiagWall(0, 3.2, 33, 3.2, {
    height: 1.05,
    thickness: 0.22,
    doorOpenings:
      floor === '6'
        ? [{ t: 0.6, width: 3.0 }]
        : [{ t: 0.08, width: 2.8 }],
  });

  // Diagonal Spine Room Partitions + solid closing wall at u=37 separating 110-A from Central Toilets!
  const diagSplits =
    floor === 'G'
      ? [0, 5.5, 14.5, 21.0, 31.5, 37.0]
      : floor === '4' || floor === '6'
      ? [0, 5.5, 10.5, 15.2, 19.8, 24.5, 29.5, 33.0, 37.0]
      : [0, 5.5, 11.5, 18.2, 25.2, 32.0, 37.0];

  for (const u of diagSplits) {
    addDiagWall(u, -9.2, u, 0);
  }
  addDiagWall(5.5, -4.6, 0, -4.6, { doorOpenings: [{ t: 0.5, width: 1.1 }] });

  // --- 3. SW COURTYARD WING & SW STAIRCASE (Floors G..5) OR 6F BOYS COMMON ROOM ---
  if (floor !== '6') {
    const [swOuter0x, swOuter0z] = swPt(0, 10.2);
    // Mitered elbow wall from B' Wing SW corner (-48, -2) to SW Wing outer wall
    walls.push(
      { x1: -48.0, z1: -2.0, x2: -48.0, z2: 2.2, thickness: 0.34 },
      { x1: -48.0, z1: 2.2, x2: swOuter0x, z2: swOuter0z, thickness: 0.34 },
      // Connect B' Wing verandah (-35.2, -2.0) cleanly into SW Wing passage edge
      { x1: -35.2, z1: -2.0, x2: swPt(0, -2.8)[0], z2: swPt(0, -2.8)[1], height: 1.05, thickness: 0.22 }
    );
    // SW Wing front wall (v = 0) with doors to SW Stairwell, 104 HOD, and 105 Lab
    addSwWall(0, 0, 21.5, 0, {
      doorOpenings: [
        { t: 0.12, width: 1.8 }, // SW Staircase entry
        { t: 0.36, width: 1.3 }, // 104 HOD / 003 Exam
        { t: 0.72, width: 1.6 }, // 105 Lab / 004 Tutorial
      ],
    });
    // SW Wing passage courtyard parapet (v = -2.8)
    addSwWall(0, -2.8, 21.5, -2.8, { height: 1.05, thickness: 0.22 });
    // SW Wing outer perimeter walls
    addSwWall(0, 10.2, 21.5, 10.2, { thickness: 0.34, isWindowWall: true });
    addSwWall(21.5, -2.8, 21.5, 10.2, { thickness: 0.34, isWindowWall: true });
    // SW Stairwell enclosing walls (strictly separating SW Staircase from 103 Lab & 104 HOD!)
    addSwWall(0.3, 0, 0.3, 10.2);
    addSwWall(5.2, 0, 5.2, 10.2);
    if (floor !== '5') {
      addSwWall(10.5, 0, 10.5, 10.2);
    }
  } else {
    addDiagWall(14, 3.2, 14, 10.6);
    addDiagWall(26.5, 3.2, 26.5, 10.6);
    addDiagWall(14, 10.6, 26.5, 10.6, { thickness: 0.34, isWindowWall: true });
  }

  // --- 4. CENTRAL JUNCTION (Toilets, Central Lifts, 111/010 Faculty Prow, Main Staircase) & A' WING ---
  const [d37x, d37z] = diagPt(37, -9.2);
  const [d37p0x, d37p0z] = diagPt(37, 0);
  const [dc33x, dc33z] = diagPt(33, 3.2);

  walls.push(
    // Mitered NE outer wall connecting Diagonal Spine (u=37) cleanly to A' Wing North (11.2, -2.5)
    { x1: d37x, z1: d37z, x2: 11.2, z2: -5.8, thickness: 0.34, isWindowWall: true },
    { x1: 11.2, z1: -5.8, x2: 11.2, z2: -2.5, thickness: 0.34 },
    // Central Toilet Block enclosing south partition (separates Toilets distinctly from Lift Lobby & 110-A)
    { x1: d37p0x, z1: d37p0z, x2: 3.8, z2: -0.8 },
    { x1: 7.2, z1: -0.8, x2: 11.2, z2: -0.8, doorOpenings: [{ t: 0.5, width: 1.2 }] },
    // Central Lifts Shaft (X: 3.8..7.2, Z: -0.8..3.0) — completely enclosed 4-sided shaft with Lift Door portal
    { x1: 3.8, z1: -0.8, x2: 7.2, z2: -0.8 },
    { x1: 3.8, z1: -0.8, x2: 3.8, z2: 3.0 },
    { x1: 7.2, z1: -0.8, x2: 7.2, z2: 3.0 },
    { x1: 3.8, z1: 3.0, x2: 7.2, z2: 3.0, doorOpenings: [{ t: 0.5, width: 1.8 }] },

    // Central Faculty / Principal Prow (010 / 111 / 210 / 310 / 410 / 509 / 611) — fully enclosed room!
    { x1: 2.0, z1: 13.0, x2: -2.2, z2: 6.5, thickness: 0.34, isWindowWall: true },
    { x1: -2.2, z1: 6.5, x2: dc33x, z2: dc33z, thickness: 0.34, isWindowWall: true },
    // North, NW & East walls separating 111/010 cleanly from Diagonal Passage, Lift Lobby & Corridor
    { x1: -2.2, z1: 6.5, x2: -0.6, z2: 5.2 },
    { x1: -0.6, z1: 5.2, x2: 6.8, z2: 5.2 },
    { x1: 6.8, z1: 5.2, x2: 6.8, z2: 13.0, doorOpenings: [{ t: 0.38, width: 1.4 }] },
    { x1: 2.0, z1: 13.0, x2: 6.8, z2: 13.0, thickness: 0.32, isWindowWall: true },

    // Main Central Stairwell & West Wall of Adjacent A' Wing Room (X=16.2 extends to Z=9.8 so only the corridor door enters the lab/room!)
    { x1: 11.2, z1: -2.5, x2: 11.2, z2: 5.2 },
    { x1: 16.2, z1: -2.5, x2: 16.2, z2: 9.8 },
    { x1: 11.2, z1: 5.2, x2: 16.2, z2: 5.2, doorOpenings: [{ t: 0.5, width: 2.2 }] },

    // A' Wing North, East & South Outer Walls
    { x1: 11.2, z1: -2.5, x2: 52.0, z2: -2.5, thickness: 0.34, isWindowWall: true },
    { x1: 52.0, z1: -2.5, x2: 52.0, z2: 13.0, thickness: 0.34, isWindowWall: true },
    {
      x1: 6.8,
      z1: 13.0,
      x2: 52.0,
      z2: 13.0,
      thickness: 0.32,
      isWindowWall: true,
      doorOpenings: floor === 'G' ? [{ t: 0.63, width: 3.0 }] : [],
    },
    // A' Wing 10ft Passage Partition Wall (glazed corridor partition with solid wall around 113/616 Library)
    ...(floor === '1'
      ? [
          {
            x1: 16.2,
            z1: 9.8,
            x2: 36.2,
            z2: 9.8,
            isCorridorPartition: true,
            doorOpenings: [
              { t: 0.18, width: 1.4 },
              { t: 0.43, width: 1.4 },
              { t: 0.66, width: 1.4 },
              { t: 0.91, width: 1.4 },
            ],
          },
          {
            x1: 36.2,
            z1: 9.8,
            x2: 52.0,
            z2: 9.8,
            doorOpenings: [
              { t: 0.25, width: 1.7 }, // 113 Library main entrance (X = 40.19)
              { t: 0.68, width: 1.8 },
            ],
          },
        ]
      : floor === '6'
      ? [
          {
            x1: 16.2,
            z1: 9.8,
            x2: 43.5,
            z2: 9.8,
            isCorridorPartition: true,
            doorOpenings: [
              { t: 0.13, width: 1.4 },
              { t: 0.31, width: 1.4 },
              { t: 0.48, width: 1.4 },
              { t: 0.67, width: 1.4 },
              { t: 0.88, width: 1.6 },
            ],
          },
          {
            x1: 43.5,
            z1: 9.8,
            x2: 52.0,
            z2: 9.8,
            doorOpenings: [{ t: 0.41, width: 1.8 }], // 616 Digital Library (X = 46.99)
          },
        ]
      : [
          {
            x1: 16.2,
            z1: 9.8,
            x2: 52.0,
            z2: 9.8,
            isCorridorPartition: true,
            doorOpenings: [
              { t: 0.1, width: 1.4 },
              { t: 0.24, width: 1.4 },
              { t: 0.37, width: 1.4 },
              { t: 0.51, width: 1.4 },
              { t: 0.67, width: 1.6 },
              { t: 0.86, width: 1.8 },
            ],
          },
        ])
  );

  // A' Wing Interior Partitions (all strictly East of Main Stairwell X = 16.2)
  if (floor === 'G') {
    for (const ax of [26.0, 32.5, 38.0, 43.0]) {
      walls.push({ x1: ax, z1: -2.5, x2: ax, z2: 9.8 });
    }
  } else if (floor === '1') {
    walls.push({ x1: 25.0, z1: -2.5, x2: 25.0, z2: 9.8 });
    walls.push({ x1: 41.0, z1: -2.5, x2: 41.0, z2: 9.8, doorOpenings: [{ t: 0.5, width: 2.2 }] });
  } else if (floor === '2' || floor === '3') {
    for (const ax of [21.3, 26.3, 31.3, 36.3, 42.5]) {
      walls.push({ x1: ax, z1: -2.5, x2: ax, z2: 9.8 });
    }
  } else if (floor === '4' || floor === '6') {
    for (const ax of [26.3, 31.3, 36.3, 42.5]) {
      walls.push({ x1: ax, z1: -2.5, x2: ax, z2: 9.8 });
    }
  } else {
    for (const ax of [21.3, 26.3, 31.3, 37.8, 44.8]) {
      walls.push({ x1: ax, z1: -2.5, x2: ax, z2: 9.8 });
    }
  }

  return walls;
}
