import { CAMPUS_ROOMS, diagPt, FLOOR_HEIGHT, FLOOR_ORDER, getFloorBaseY, swPt } from './campusData';
import type { ConcreteFloorId, RoomDef, RouteMode, RouteResult, RouteWaypoint } from './types';

interface GraphNode {
  id: string;
  x: number;
  y: number;
  z: number;
  floor: ConcreteFloorId;
  instruction?: string;
}

interface GraphEdge {
  to: string;
  weight: number;
}

const A_WING_DOORS_X = [19.78, 24.79, 29.45, 34.46, 40.19, 46.99];
const DIAG_DOORS_U = [8.14, 14.43, 21.46, 28.86, 34.41];

/**
 * Builds a physically accurate multi-floor 3D navigation graph across all 7 floors (GF..6F),
 * respecting walls, doorway thresholds, 2-flight dog-leg staircases, and central lifts.
 */
function buildNavigationGraph(mode: RouteMode): {
  nodes: Map<string, GraphNode>;
  adj: Map<string, GraphEdge[]>;
  roomToNode: Map<string, string>;
} {
  const nodes = new Map<string, GraphNode>();
  const adj = new Map<string, GraphEdge[]>();
  const roomToNode = new Map<string, string>();

  const addNode = (
    id: string,
    x: number,
    y: number,
    z: number,
    floor: ConcreteFloorId,
    instruction?: string
  ) => {
    nodes.set(id, { id, x, y, z, floor, instruction });
    if (!adj.has(id)) adj.set(id, []);
  };

  const connect = (a: string, b: string, penalty = 1.0) => {
    const na = nodes.get(a);
    const nb = nodes.get(b);
    if (!na || !nb) return;
    const dist = Math.hypot(nb.x - na.x, nb.y - na.y, nb.z - na.z) * penalty;
    adj.get(a)!.push({ to: b, weight: dist });
    adj.get(b)!.push({ to: a, weight: dist });
  };

  for (let fi = 0; fi < FLOOR_ORDER.length; fi++) {
    const fl = FLOOR_ORDER[fi];
    const y = getFloorBaseY(fl) + 0.35; // Path ribbon sits cleanly above floor slab

    // 1. A' Wing 10ft Passage Spine (Z = 11.4) + Central Lobby
    const aSpineXs = [8.8, 13.7, 19.78, 24.79, 29.45, 34.46, 35.5, 40.19, 46.99];
    for (let i = 0; i < aSpineXs.length; i++) {
      const id = `${fl}:a:${i}`;
      addNode(id, aSpineXs[i], y, 11.4, fl, `Walk along A' Wing corridor (${fl === 'G' ? 'GF' : fl + 'F'})`);
      if (i > 0) connect(`${fl}:a:${i - 1}`, id);
    }

    // Central Hub & Lifts Lobby (aligned with mitered knuckle)
    addNode(`${fl}:hub:mid`, 8.8, y, 8.2, fl);
    connect(`${fl}:hub:mid`, `${fl}:a:0`);
    addNode(`${fl}:lift:lobby`, 5.5, y, 4.4, fl);
    connect(`${fl}:hub:mid`, `${fl}:lift:lobby`);
    addNode(`${fl}:lift:door`, 5.5, y, 3.0, fl);
    connect(`${fl}:lift:lobby`, `${fl}:lift:door`);
    addNode(`${fl}:lift:cab`, 5.5, y, 1.1, fl, `Use Central Lift to change floor`);
    connect(`${fl}:lift:door`, `${fl}:lift:cab`);

    // Main Central Staircase Lobby (X = 13.7)
    addNode(`${fl}:stair:c:entry`, 13.7, y, 5.2, fl);
    connect(`${fl}:hub:mid`, `${fl}:stair:c:entry`);
    connect(`${fl}:a:1`, `${fl}:stair:c:entry`);
    addNode(`${fl}:stair:c:top`, 13.7, y, 4.0, fl);
    connect(`${fl}:stair:c:entry`, `${fl}:stair:c:top`);

    // 2. Diagonal Spine Passage (v = 1.6, u = 0..34.4)
    const diagUs = [0, 4, 8.14, 14.43, 20.0, 21.46, 28.86, 34.41];
    for (let i = 0; i < diagUs.length; i++) {
      const [dx, dz] = diagPt(diagUs[i], 1.6);
      const id = `${fl}:d:${i}`;
      addNode(id, dx, y, dz, fl, `Walk along Central Diagonal Spine (${fl === 'G' ? 'GF' : fl + 'F'})`);
      if (i > 0) connect(`${fl}:d:${i - 1}`, id);
    }
    // Connect Diagonal Spine east end unobstructed into Central Lift Lobby
    addNode(`${fl}:diag:junc`, 1.4, y, 3.5, fl);
    connect(`${fl}:d:${diagUs.length - 1}`, `${fl}:diag:junc`);
    connect(`${fl}:diag:junc`, `${fl}:lift:lobby`);

    // 3. B' Wing Verandah (X = -36.8) & NW Staircase Lobby
    addNode(`${fl}:nw:door`, -32.35, y, -22.2, fl);
    connect(`${fl}:d:0`, `${fl}:nw:door`);
    addNode(`${fl}:nw:entry`, -32.35, y, -23.5, fl);
    connect(`${fl}:nw:door`, `${fl}:nw:entry`);

    const bZs = [-23.5, -19.2, -15.0, -10.6, -6.5, -3.5];
    for (let i = 0; i < bZs.length; i++) {
      const id = `${fl}:b:${i}`;
      addNode(id, -36.8, y, bZs[i], fl, `Walk along B' Wing verandah (${fl === 'G' ? 'GF' : fl + 'F'})`);
      if (i > 0) connect(`${fl}:b:${i - 1}`, id);
    }
    connect(`${fl}:nw:door`, `${fl}:b:0`);

    // 4. SW Courtyard Wing Passage (Floors G..5)
    if (fl !== '6') {
      const swUs = [2.58, 7.74, 15.48, 19.0];
      for (let i = 0; i < swUs.length; i++) {
        const [sx, sz] = swPt(swUs[i], -1.4);
        const id = `${fl}:sw:${i}`;
        addNode(id, sx, y, sz, fl, `Walk along SW Courtyard Wing (${fl === 'G' ? 'GF' : fl + 'F'})`);
        if (i > 0) connect(`${fl}:sw:${i - 1}`, id);
      }
      connect(`${fl}:b:${bZs.length - 1}`, `${fl}:sw:0`);
    }

    // 5. Connect Rooms on This Floor Through Their Actual Doorways
    for (const room of CAMPUS_ROOMS) {
      if (room.floor !== fl) continue;

      if (room.transitType === 'stairs') {
        if (room.id.includes('nw')) roomToNode.set(room.id, `${fl}:nw:entry`);
        else if (room.id.includes('sw') && fl !== '6') roomToNode.set(room.id, `${fl}:sw:0`);
        else roomToNode.set(room.id, `${fl}:stair:c:entry`);
        continue;
      }
      if (room.transitType === 'elevator') {
        roomToNode.set(room.id, `${fl}:lift:lobby`);
        continue;
      }

      const rNodeId = `room:${room.id}`;
      addNode(rNodeId, room.x, y, room.z, fl, `Arrive at ${room.name}`);
      roomToNode.set(room.id, rNodeId);

      // Determine which wing & doorway this room belongs to
      if (room.x < -36) {
        // B' Wing room -> nearest verandah node on X = -37.0 via doorway on X = -38.5
        let bestIdx = 0;
        let bestD = Infinity;
        bZs.forEach((bz, idx) => {
          const d = Math.abs(room.z - bz);
          if (d < bestD) {
            bestD = d;
            bestIdx = idx;
          }
        });
        const dId = `door:${room.id}`;
        addNode(dId, -38.5, y, bZs[bestIdx], fl);
        connect(rNodeId, dId);
        connect(dId, `${fl}:b:${bestIdx}`);
      } else if (fl === '6' && room.id === '6-603') {
        // 603 & 604 Boys Common Room on courtyard side of diagonal spine
        const [dX, dZ] = diagPt(20.0, 3.2);
        const dId = `door:${room.id}`;
        addNode(dId, dX, y, dZ, fl);
        connect(rNodeId, dId);
        connect(dId, `${fl}:d:4`);
      } else if (fl !== '6' && room.z > -1.0 && room.x < 1.0) {
        // SW Courtyard Wing room
        const targetIdx = room.x < -28.5 ? 1 : 2;
        const doorU = targetIdx === 1 ? 7.74 : 15.48;
        const [dX, dZ] = swPt(doorU, 0);
        const dId = `door:${room.id}`;
        addNode(dId, dX, y, dZ, fl);
        connect(rNodeId, dId);
        connect(dId, `${fl}:sw:${targetIdx}`);
      } else if (room.z < -2.6 && room.x >= -36 && room.x < 6) {
        // Diagonal Spine room -> nearest diagonal doorway at v = 0
        let bestD = Infinity;
        let bestU = DIAG_DOORS_U[0];
        let bestSpineIdx = 2;
        DIAG_DOORS_U.forEach((du, idx) => {
          const [wx, wz] = diagPt(du, 0);
          const d = Math.hypot(room.x - wx, room.z - wz);
          if (d < bestD) {
            bestD = d;
            bestU = du;
            bestSpineIdx = [2, 3, 5, 6, 7][idx];
          }
        });
        const [dX, dZ] = diagPt(bestU, 0);
        const dId = `door:${room.id}`;
        addNode(dId, dX, y, dZ, fl);
        connect(rNodeId, dId);
        connect(dId, `${fl}:d:${bestSpineIdx}`);
      } else if (room.x >= -2.5 && room.x <= 7.0 && room.z >= 5.0) {
        // Central Faculty/Admin prow (010, 111, 210, 310, 410, 509, 611) -> doorway at (6.8, 8.2)
        const dId = `door:${room.id}`;
        addNode(dId, 6.8, y, 8.2, fl);
        connect(rNodeId, dId);
        connect(dId, `${fl}:hub:mid`);
      } else {
        // A' Wing room -> nearest doorway in Z = 9.8 wall
        let bestD = Infinity;
        let bestAxIdx = 0;
        A_WING_DOORS_X.forEach((ax, idx) => {
          const d = Math.abs(room.x - ax);
          if (d < bestD) {
            bestD = d;
            bestAxIdx = idx;
          }
        });
        const doorX = A_WING_DOORS_X[bestAxIdx];
        // Map A_WING_DOORS_X index to aSpineXs index
        const spineMap = [2, 3, 4, 5, 7, 8];
        const dId = `door:${room.id}`;
        addNode(dId, doorX, y, 9.8, fl);
        connect(rNodeId, dId);
        connect(dId, `${fl}:a:${spineMap[bestAxIdx]}`);
      }
    }
  }

  // 6. Vertical Transitions Between Floors (run AFTER all floor nodes exist!)
  for (let fi = 0; fi < FLOOR_ORDER.length - 1; fi++) {
    const fl = FLOOR_ORDER[fi];
    const nextFl = FLOOR_ORDER[fi + 1];
    const y = getFloorBaseY(fl) + 0.35;
    const nextY = getFloorBaseY(nextFl) + 0.35;
    const midY = y + FLOOR_HEIGHT * 0.5;
    const stairPenalty = mode === 'stairs' ? 1.0 : 4.5;
    const liftPenalty = mode === 'elevator' ? 1.0 : 4.0;

    // Main Central Dog-Leg Staircase (X: 11.5..15.9, centered at 13.7)
    const c1 = `${fl}:sc:1`;
    const c2 = `${fl}:sc:2`;
    const c3 = `${fl}:sc:3`;
    const c4 = `${fl}:sc:4`;
    addNode(c1, 12.6, y, 3.6, fl, `Climb Main Staircase toward ${nextFl}F`);
    addNode(c2, 12.6, midY, -1.1, fl);
    addNode(c3, 14.8, midY, -1.1, fl);
    addNode(c4, 14.8, nextY, 3.6, nextFl, `Continue onto ${nextFl}F Main Corridor`);
    connect(`${fl}:stair:c:top`, c1, stairPenalty);
    connect(c1, c2, stairPenalty);
    connect(c2, c3, stairPenalty);
    connect(c3, c4, stairPenalty);
    connect(c4, `${nextFl}:stair:c:top`, stairPenalty);

    // NW Dog-Leg Staircase (X: -34.9..-29.8, Z: -30.2..-23.8)
    const n1 = `${fl}:snw:1`;
    const n2 = `${fl}:snw:2`;
    const n3 = `${fl}:snw:3`;
    const n4 = `${fl}:snw:4`;
    addNode(n1, -33.5, y, -24.2, fl, `Climb NW Staircase toward ${nextFl}F`);
    addNode(n2, -33.5, midY, -29.4, fl);
    addNode(n3, -31.2, midY, -29.4, fl);
    addNode(n4, -31.2, nextY, -24.2, nextFl);
    connect(`${fl}:nw:entry`, n1, stairPenalty);
    connect(n1, n2, stairPenalty);
    connect(n2, n3, stairPenalty);
    connect(n3, n4, stairPenalty);
    connect(n4, `${nextFl}:nw:entry`, stairPenalty);

    // SW Dog-Leg Staircase (GF..5F)
    if (nextFl !== '6') {
      const [sw1x, sw1z] = swPt(1.8, 1.0);
      const [sw2x, sw2z] = swPt(1.8, 7.2);
      const [sw3x, sw3z] = swPt(3.6, 7.2);
      const [sw4x, sw4z] = swPt(3.6, 1.0);
      const s1 = `${fl}:ssw:1`;
      const s2 = `${fl}:ssw:2`;
      const s3 = `${fl}:ssw:3`;
      const s4 = `${fl}:ssw:4`;
      addNode(s1, sw1x, y, sw1z, fl, `Climb SW Staircase toward ${nextFl}F`);
      addNode(s2, sw2x, midY, sw2z, fl);
      addNode(s3, sw3x, midY, sw3z, fl);
      addNode(s4, sw4x, nextY, sw4z, nextFl);
      connect(`${fl}:sw:0`, s1, stairPenalty);
      connect(s1, s2, stairPenalty);
      connect(s2, s3, stairPenalty);
      connect(s3, s4, stairPenalty);
      connect(s4, `${nextFl}:sw:0`, stairPenalty);
    }

    // Central Lifts Shaft
    connect(`${fl}:lift:cab`, `${nextFl}:lift:cab`, liftPenalty);
  }

  // 7. Ground Floor Exterior Connections (Site Landmarks)
  const gy = getFloorBaseY('G') + 0.35;
  addNode('ext:south-portico', 35.5, gy, 16.5, 'G', 'Exit South Main Portico');
  connect('G:a:6', 'ext:south-portico');

  addNode('room:site-parking', 24, gy, 24, 'G', 'Arrive at Campus Forecourt & Lawn');
  connect('ext:south-portico', 'room:site-parking');
  roomToNode.set('site-parking', 'room:site-parking');

  addNode('ext:road-junction', 35.4, gy, 42.0, 'G', 'Follow approach road south from horizontal road');
  addNode('ext:gate-threshold', 35.4, gy, 91.0, 'G', 'Pass through the Main Entrance Gate');
  addNode('room:site-main-gate', 29.5, gy, 96.5, 'G', 'Arrive at Main Entrance Gate & Stone Banner');
  connect('ext:south-portico', 'ext:road-junction');
  connect('room:site-parking', 'ext:road-junction');
  connect('ext:road-junction', 'ext:gate-threshold');
  connect('ext:gate-threshold', 'room:site-main-gate');
  roomToNode.set('site-main-gate', 'room:site-main-gate');

  addNode('ext:courtyard-entry', -35.2, gy, -10.5, 'G', 'Enter Open-To-Sky Courtyard');
  connect('G:b:3', 'ext:courtyard-entry');
  addNode('room:site-courtyard', -16, gy, 2, 'G', 'Arrive at Open-To-Sky Courtyard');
  connect('ext:courtyard-entry', 'room:site-courtyard');
  roomToNode.set('site-courtyard', 'room:site-courtyard');

  addNode('ext:east-corner', 55.0, gy, 16.5, 'G');
  addNode('ext:ne-corner', 55.0, gy, -6.5, 'G');
  addNode('ext:north-side', 20.0, gy, -14.0, 'G');
  addNode('room:site-generator', -4, gy, -20, 'G', 'Arrive at Generator & Pump Yard');
  connect('ext:south-portico', 'ext:east-corner');
  connect('ext:east-corner', 'ext:ne-corner');
  connect('ext:ne-corner', 'ext:north-side');
  connect('ext:north-side', 'room:site-generator');
  roomToNode.set('site-generator', 'room:site-generator');

  // Map high-level wing landmarks to representative rooms
  roomToNode.set('site-college', 'G:a:6');
  roomToNode.set('site-a-wing', 'G:a:4');
  roomToNode.set('site-b-wing', 'G:b:2');
  roomToNode.set('site-diag-wing', 'G:d:4');

  return { nodes, adj, roomToNode };
}

/**
 * Computes the logical minimum-distance 3D path between any two campus spots using Dijkstra.
 */
export function computeMinimumRoute(
  fromRoom: RoomDef,
  toRoom: RoomDef,
  mode: RouteMode = 'stairs'
): RouteResult | null {
  const { nodes, adj, roomToNode } = buildNavigationGraph(mode);
  const startId = roomToNode.get(fromRoom.id);
  const goalId = roomToNode.get(toRoom.id);
  if (!startId || !goalId) return null;

  const dist = new Map<string, number>();
  const prev = new Map<string, string | null>();
  const unvisited = new Set<string>(nodes.keys());

  for (const id of unvisited) dist.set(id, Infinity);
  dist.set(startId, 0);

  while (unvisited.size > 0) {
    let u: string | null = null;
    let best = Infinity;
    for (const id of unvisited) {
      const d = dist.get(id)!;
      if (d < best) {
        best = d;
        u = id;
      }
    }
    if (u === null || best === Infinity || u === goalId) break;
    unvisited.delete(u);

    for (const edge of adj.get(u) ?? []) {
      if (!unvisited.has(edge.to)) continue;
      const alt = best + edge.weight;
      if (alt < dist.get(edge.to)!) {
        dist.set(edge.to, alt);
        prev.set(edge.to, u);
      }
    }
  }

  if ((dist.get(goalId) ?? Infinity) === Infinity) return null;

  const chain: GraphNode[] = [];
  let cur: string | null | undefined = goalId;
  while (cur) {
    const n = nodes.get(cur);
    if (n) chain.push(n);
    cur = prev.get(cur);
  }
  chain.reverse();

  // Calculate true Euclidean path length (without penalty multipliers)
  let trueDist = 0;
  const points: RouteWaypoint[] = [];
  const stepsSummary: string[] = [];
  let lastInstr = '';

  for (let i = 0; i < chain.length; i++) {
    const n = chain[i];
    if (i > 0) {
      const p = chain[i - 1];
      trueDist += Math.hypot(n.x - p.x, n.y - p.y, n.z - p.z);
    }
    if (n.instruction && n.instruction !== lastInstr) {
      stepsSummary.push(n.instruction);
      lastInstr = n.instruction;
    }
    points.push({ x: n.x, y: n.y, z: n.z, floor: n.floor, instruction: n.instruction });
  }

  // Average campus walking speed ~1.35 m/s
  const estimatedSeconds = Math.max(4, Math.round(trueDist / 1.35));

  return {
    fromRoom,
    toRoom,
    points,
    distanceMeters: Math.round(trueDist * 10) / 10,
    estimatedSeconds,
    stepsSummary,
  };
}
