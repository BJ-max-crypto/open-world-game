/**
 * Caliza, the residential tower west of Solara.
 * Occupied stack: a tall lobby and eight apartment floors.
 * The existing exterior mesh and the crown above this stack stay untouched.
 * Coordinates are local to the tower center. Y is world height.
 */

export const CALIZA = { x: -80, z: 4, hx: 15.6, hz: 18.2, height: 141.65 } as const;

export const FLOOR_H = 3.15;
export const LOBBY_H = 6.3;
export const APARTMENT_FLOORS = 8;

const WALL = 0.22;
const INNER = 0.14;
const WALL_COLOR = "#f3efe6";
const STONE = "#e6d9c6";
const WOOD = "#c4a36a";
const TILE = "#d5dde2";
const CREAM = "#f4efe6";
const WOOD_DARK = "#8b6244";
const MARBLE = "#3a2e28";
const RUG = "#8fa6b8";
const PLANT = "#3e6b45";
const METAL = "#8d9398";
const GLASS = "#d5e3ea";
const BRASS = "#b08d57";
const WHITE = "#f7f6f3";
const INK = "#2a3138";

export interface Solid {
  id: string;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  color: string;
  collision: boolean;
  glass?: boolean;
}

export type Style = "harbor" | "court" | "gallery";

export function levelY(index: number): number {
  if (index <= 0) return 0.02;
  return LOBBY_H + (index - 1) * FLOOR_H;
}

export function crownY(): number {
  return levelY(APARTMENT_FLOORS) + FLOOR_H;
}

export function floorLabel(index: number): string {
  return index === 0 ? "Lobby" : `Floor ${index + 1}`;
}

export function floorIndexAt(feetY: number): number {
  let best = 0;
  for (let index = 1; index <= APARTMENT_FLOORS; index += 1) {
    if (feetY >= levelY(index) - 0.45) best = index;
  }
  return best;
}

export function floorsAround(feetY: number): number[] {
  const index = floorIndexAt(feetY);
  const floors = [index];
  if (index - 1 >= 0) floors.push(index - 1);
  if (index + 1 <= APARTMENT_FLOORS) floors.push(index + 1);
  return floors;
}

export function toLocal(x: number, z: number) {
  return { x: x - CALIZA.x, z: z - CALIZA.z };
}

export function interiorShouldLoad(x: number, z: number, feetY: number) {
  if (feetY > crownY() + 1.2) return false;
  const inside = Math.abs(x) <= CALIZA.hx + 0.35 && Math.abs(z) <= CALIZA.hz + 0.35;
  const nearDoor = x > CALIZA.hx - 0.6 && x < CALIZA.hx + 7 && Math.abs(z) < 4.2 && feetY < 5;
  return inside || nearDoor;
}

/** Elevator car footprint. The panel sits just inside the east door. */
export const CAR = { x0: -14.7, x1: -12.3, z0: 0.85, z1: 3.05 };
export const SHAFT = { x0: -14.95, x1: -12.05, z0: 0.62, z1: 3.28 };

export function carCenter() {
  return { x: (CAR.x0 + CAR.x1) / 2, z: (CAR.z0 + CAR.z1) / 2 };
}

export function styleFor(floor: number, side: "n" | "s"): Style {
  const styles: Style[] = ["harbor", "court", "gallery"];
  const base = (floor - 1) % 3;
  return styles[(base + (side === "n" ? 0 : 1)) % 3];
}

export function shellSolids(): Solid[] {
  const top = crownY();
  const hx = CALIZA.hx;
  const hz = CALIZA.hz;
  const doorZ0 = -1.05;
  const doorZ1 = 1.05;
  const lintel = 2.6;
  return [
    slab("shell-west", -hx + WALL / 2, 0, top, 0, hz * 2, WALL, "#ddd6cb"),
    slab("shell-north", 0, 0, top, hz - WALL / 2, hx * 2, WALL, "#ddd6cb", true),
    slab("shell-south", 0, 0, top, -(hz - WALL / 2), hx * 2, WALL, "#ddd6cb", true),
    ...wallAlongX("shell-east-s", hx - WALL / 2, -hz, doorZ0, 0, top, "#ddd6cb", WALL),
    ...wallAlongX("shell-east-n", hx - WALL / 2, doorZ1, hz, 0, top, "#ddd6cb", WALL),
    ...wallAlongX("shell-lintel", hx - WALL / 2, doorZ0, doorZ1, lintel, top, "#ddd6cb", WALL),
    canopy(),
    sign(),
  ];
}

export function crownSolid(): Solid {
  const y0 = crownY();
  const y1 = CALIZA.height;
  return {
    id: "crown",
    x: 0,
    y: (y0 + y1) / 2,
    z: 0,
    w: CALIZA.hx * 2,
    h: y1 - y0,
    d: CALIZA.hz * 2,
    color: "#ddd6cb",
    collision: true,
  };
}

export function solidsFor(floor: number, detailed = true): Solid[] {
  const y0 = levelY(floor);
  const y1 = floor === 0 ? levelY(1) : y0 + FLOOR_H;
  const solids: Solid[] = [...floorSlabs(floor, y0), ...shaftWalls(floor, y0, y1), ...stairSolids(floor)];
  if (!detailed) return solids;
  if (floor === 0) solids.push(...lobby(y0, y1));
  else solids.push(...residence(floor, y0, y1));
  return solids;
}

export function roomCenters(floor: number): { id: string; x: number; z: number }[] {
  if (floor === 0) {
    return [
      { id: "lobby", x: 4, z: 0.2 },
      { id: "mail", x: -11.2, z: -6.4 },
      { id: "restroom", x: 12.6, z: -4.2 },
      { id: "elevator", x: -11.6, z: 1.95 },
    ];
  }
  const centers = [
    { id: "hall", x: -10.5, z: 1.2 },
    { id: "corridor", x: 4, z: 0 },
    { id: "elevator", x: -11.6, z: 1.95 },
  ];
  for (const side of ["n", "s"] as const) {
    const sign = side === "n" ? 1 : -1;
    for (const room of roomsFor(styleFor(floor, side))) {
      centers.push({
        id: `${side}-${room.id}`,
        x: (room.x0 + room.x1) / 2,
        z: ((room.z0 + room.z1) / 2) * sign,
      });
    }
  }
  return centers;
}

/** True when a standing body overlaps a solid. Floors at the feet are ignored. */
export function blocked(solids: readonly Solid[], x: number, z: number, feetY: number, radius = 0.32) {
  const head = feetY + 1.7;
  for (const solid of solids) {
    if (!solid.collision) continue;
    const bottom = solid.y - solid.h / 2;
    const top = solid.y + solid.h / 2;
    if (top <= feetY + 0.06) continue;
    if (bottom >= head) continue;
    const dx = Math.max(Math.abs(x - solid.x) - solid.w / 2, 0);
    const dz = Math.max(Math.abs(z - solid.z) - solid.d / 2, 0);
    if (dx * dx + dz * dz < radius * radius) return true;
  }
  return false;
}

interface Room {
  id: string;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

export function roomsFor(style: Style): Room[] {
  if (style === "harbor") {
    return [
      { id: "bath", x0: -6.05, x1: -2.35, z0: 1.55, z1: 5.45 },
      { id: "foyer", x0: -2.15, x1: 3.15, z0: 1.55, z1: 7.55 },
      { id: "bed", x0: 3.35, x1: 14.85, z0: 1.55, z1: 7.55 },
      { id: "kitchen", x0: -6.05, x1: -2.15, z0: 7.75, z1: 17.55 },
      { id: "living", x0: -1.95, x1: 14.85, z0: 7.75, z1: 17.55 },
    ];
  }
  if (style === "court") {
    return [
      { id: "living", x0: -6.05, x1: 9.2, z0: 1.55, z1: 9.1 },
      { id: "bath", x0: 9.4, x1: 14.85, z0: 1.55, z1: 5.7 },
      { id: "laundry", x0: 9.4, x1: 14.85, z0: 5.9, z1: 9.1 },
      { id: "kitchen", x0: -6.05, x1: 2.4, z0: 9.3, z1: 17.55 },
      { id: "bed", x0: 2.6, x1: 14.85, z0: 9.3, z1: 17.55 },
    ];
  }
  return [
    { id: "gallery", x0: -1.2, x1: 14.85, z0: 1.55, z1: 12.3 },
    { id: "kitchen", x0: -6.05, x1: -1.4, z0: 1.55, z1: 7.3 },
    { id: "bath", x0: -6.05, x1: -1.4, z0: 7.5, z1: 11.4 },
    { id: "bed", x0: -6.05, x1: 14.85, z0: 12.5, z1: 17.55 },
  ];
}

function residence(floor: number, y0: number, y1: number): Solid[] {
  const out: Solid[] = [];
  out.push(...corridorWalls(y0, y1));
  out.push(...sideHome(floor, "n", y0, y1));
  out.push(...sideHome(floor, "s", y0, y1));
  out.push(...windows(y0));
  return out;
}

function sideHome(floor: number, side: "n" | "s", y0: number, y1: number): Solid[] {
  const style = styleFor(floor, side);
  const sign = side === "n" ? 1 : -1;
  const walls = interiorWalls(style, y0, y1).map((solid) => flip(solid, sign, `${side}-`));
  const decor = furniture(style, y0).map((solid) => flip(solid, sign, `${side}-`));
  const tile = bathTile(style, y0).map((solid) => flip(solid, sign, `${side}-`));
  return [...walls, ...decor, ...tile];
}

function flip(solid: Solid, sign: number, prefix: string): Solid {
  if (sign > 0) return { ...solid, id: prefix + solid.id };
  return { ...solid, id: prefix + solid.id, z: -solid.z };
}

function corridorWalls(y0: number, y1: number): Solid[] {
  return [
    ...splitX("corr-n", 1.32, -6.35, 15.05, y0, y1, 5.4, 1.15),
    ...splitX("corr-s", -1.32, -6.35, 15.05, y0, y1, 1.2, 1.15),
    ...splitZ("hall-e", -6.45, -4.7, -1.45, y0, y1),
    ...splitZ("hall-e-b", -6.45, 1.45, 4.7, y0, y1),
  ];
}

function interiorWalls(style: Style, y0: number, y1: number): Solid[] {
  if (style === "harbor") {
    return [
      ...splitZ("h-bath-e", -2.25, 1.5, 5.5, y0, y1, 3.3, 0.95),
      ...splitX("h-bath-n", 5.5, -6.1, -2.25, y0, y1),
      ...splitZ("h-bed-w", 3.25, 1.5, 7.6, y0, y1, 4.4, 0.95),
      ...splitX("h-bed-n", 7.65, 3.25, 14.9, y0, y1, 8.4, 1.05),
      ...splitZ("h-kit-e", -2.05, 7.7, 17.6, y0, y1, 11.2, 1.05),
    ];
  }
  if (style === "court") {
    return [
      ...splitX("c-live-n", 9.2, -6.1, 9.3, y0, y1, 2.2, 1.1),
      ...splitZ("c-bath-w", 9.3, 1.5, 9.15, y0, y1, 3.4, 0.95),
      ...splitX("c-laundry", 5.8, 9.3, 14.9, y0, y1),
      ...splitZ("c-kit-e", 2.5, 9.25, 17.6, y0, y1, 12.4, 1.0),
    ];
  }
  return [
    ...splitZ("g-kit-e", -1.3, 1.5, 7.35, y0, y1, 4.2, 0.95),
    ...splitX("g-bath-s", 7.4, -6.1, -1.3, y0, y1),
    ...splitX("g-bed-s", 12.4, -6.1, 14.9, y0, y1, 4.5, 1.15),
    ...splitZ("g-bath-e", -1.3, 7.45, 11.45, y0, y1, 9.2, 0.9),
  ];
}

function furniture(style: Style, y0: number): Solid[] {
  if (style === "harbor") return harborFurniture(y0);
  if (style === "court") return courtFurniture(y0);
  return galleryFurniture(y0);
}

function harborFurniture(y: number): Solid[] {
  return [
    ...sofa(0.6, 14.6, y, "east"),
    rug(2.4, 13.4, 3.4, 2.2, y),
    table(2.6, 13.2, 1.05, 0.62, 0.4, y, WOOD),
    screen(12.8, 13.6, y, "west"),
    plant(13.6, 16.6, y, 1.5),
    lamp(6.4, 16.2, y),
    ...bed(8.6, 4.3, y, "north"),
    night(5.6, 2.3, y),
    night(11.4, 2.4, y),
    dresser(13.7, 6.5, y),
    closet(13.6, 2.6, y),
    ...kitchenRun(-5.55, 12.4, 0.7, 6.4, y),
    fridge(-5.5, 16.5, y),
    dining(-4.1, 9.2, y),
    toilet(-5.3, 2.15, y),
    sinkCab(-3.15, 2.2, y),
    shower(-4.4, 4.55, y),
    mirror(-3.15, 2.15, 1.35, y),
  ];
}

function courtFurniture(y: number): Solid[] {
  return [
    ...sofa(1.2, 5.4, y, "north"),
    rug(1.4, 3.6, 3.6, 2.4, y),
    table(1.4, 3.5, 1.15, 0.7, 0.38, y, WOOD),
    screen(1.2, 1.95, y, "north"),
    plant(-4.6, 7.8, y, 1.7),
    lamp(7.4, 7.4, y),
    chair(6.2, 4.8, y),
    ...bed(8.4, 13.6, y, "south"),
    night(4.2, 14.8, y),
    night(12.6, 14.8, y),
    dresser(13.6, 10.4, y),
    closet(13.5, 16.4, y),
    ...kitchenRun(-5.5, 13.2, 0.7, 6.2, y),
    fridge(-5.45, 16.6, y),
    dining(-3.6, 10.2, y),
    toilet(13.8, 2.2, y),
    sinkCab(11.2, 2.15, y),
    tub(12.4, 4.7, y),
    mirror(11.2, 1.7, 1.1, y),
    washer(10.4, 7.4, y),
    dryer(12.2, 7.4, y),
  ];
}

function galleryFurniture(y: number): Solid[] {
  return [
    ...sofa(6.5, 7.2, y, "south"),
    rug(6.2, 5.2, 4.2, 2.6, y),
    table(6.4, 5.0, 1.2, 0.7, 0.4, y, MARBLE),
    screen(6.6, 2.1, y, "north"),
    plant(13.4, 10.6, y, 1.8),
    lamp(12.2, 3.2, y),
    chair(10.4, 8.4, y),
    island(3.4, 6.4, y),
    ...kitchenRun(-5.55, 3.4, 0.7, 3.6, y),
    fridge(-5.5, 6.4, y),
    dining(9.6, 10.2, y),
    ...bed(4.2, 15.1, y, "south"),
    night(1.2, 16.5, y),
    night(8.4, 16.5, y),
    dresser(13.4, 14.2, y),
    closet(13.5, 16.6, y),
    toilet(-5.2, 8.2, y),
    sinkCab(-2.3, 8.3, y),
    shower(-4.2, 10.4, y),
    mirror(-2.3, 8.0, 1.0, y),
  ];
}

function bathTile(style: Style, y0: number): Solid[] {
  const room = roomsFor(style).find((item) => item.id === "bath");
  if (!room) return [];
  return [
    {
      id: "bath-tile",
      x: (room.x0 + room.x1) / 2,
      y: y0 + 0.015,
      z: (room.z0 + room.z1) / 2,
      w: room.x1 - room.x0 - 0.2,
      h: 0.02,
      d: room.z1 - room.z0 - 0.2,
      color: TILE,
      collision: false,
    },
  ];
}

function lobby(y0: number, y1: number): Solid[] {
  return [
    ...splitX("mail-n", -4.55, -15.05, -7.7, y0, y1, -11.2, 1.05),
    ...splitZ("mail-e", -7.6, -8.7, -4.55, y0, y1),
    ...splitX("wc-n", -1.5, 10.3, 14.95, y0, y1, 11.3, 0.95),
    ...splitZ("wc-w", 10.2, -7.1, -1.5, y0, y1),
    desk(2.2, -2.6, y0),
    ...sofa(5.4, 3.4, y0, "south"),
    chair(8.6, 2.2, y0),
    table(6.6, 2.4, 0.9, 0.55, 0.38, y0, MARBLE),
    rug(6.2, 3.2, 3.2, 1.8, y0),
    plant(-2.4, 3.6, y0, 1.8),
    plant(13.2, 3.2, y0, 1.5),
    plant(13.4, -2.4, y0, 1.2),
    lamp(10.4, 4.2, y0),
    bench(-2.2, -1.6, y0),
    mailboxes(-12.4, -7.6, y0),
    toilet(13.6, -5.6, y0),
    sinkCab(11.4, -6.2, y0),
    mirror(11.4, -6.5, 0.9, y0),
    ...windows(y0),
    chandelier(4.2, 0.4, y1),
  ];
}

function floorSlabs(floor: number, y0: number): Solid[] {
  const holes = [SHAFT];
  if (floor > 0) holes.push(WELL);
  const rects = punch([{ x0: -CALIZA.hx + WALL, x1: CALIZA.hx - WALL, z0: -CALIZA.hz + WALL, z1: CALIZA.hz - WALL }], holes);
  const threshold = {
    id: `threshold-${floor}`,
    x: -12.25,
    y: y0 - 0.05,
    z: 1.95,
    w: 0.8,
    h: 0.1,
    d: 1.35,
    color: floor === 0 ? STONE : WOOD,
    collision: true,
  };
  const color = floor === 0 ? STONE : WOOD;
  return [threshold, ...rects.map((rect, index) => ({
    id: `slab-${floor}-${index}`,
    x: (rect.x0 + rect.x1) / 2,
    y: y0 - 0.05,
    z: (rect.z0 + rect.z1) / 2,
    w: rect.x1 - rect.x0,
    h: 0.1,
    d: rect.z1 - rect.z0,
    color,
    collision: true,
  }))];
}

const WELL = { x0: -14.9, x1: -9.55, z0: -4.7, z1: -0.95 };

function shaftWalls(floor: number, y0: number, y1: number): Solid[] {
  const tag = `shaft-${floor}`;
  return [
    ...wallAlongX(tag + "-w", SHAFT.x0, SHAFT.z0, SHAFT.z1, y0, y1, WALL_COLOR, INNER),
    ...splitZ(tag + "-e", SHAFT.x1, SHAFT.z0, SHAFT.z1, y0, y1, 1.95, 1.25),
    ...splitX(tag + "-s", SHAFT.z0, SHAFT.x0, SHAFT.x1, y0, y1),
    ...splitX(tag + "-n", SHAFT.z1, SHAFT.x0, SHAFT.x1, y0, y1),
  ];
}

export function stairSolids(fromFloor: number): Solid[] {
  if (fromFloor >= APARTMENT_FLOORS) return [];
  const y0 = levelY(fromFloor);
  const y1 = levelY(fromFloor + 1);
  const rise = y1 - y0;
  const perFlight = rise > 4 ? 18 : 9;
  const riser = rise / (perFlight * 2);
  const run = 4.35;
  const tread = run / perFlight;
  const xEast = -9.85;
  const out: Solid[] = [];
  for (let step = 0; step < perFlight; step += 1) {
    const top = y0 + (step + 1) * riser;
    const x = xEast - step * tread - tread / 2;
    out.push(treadBox(`st-${fromFloor}-a-${step}`, x, top, -3.75, tread, 1.4));
  }
  const mid = y0 + perFlight * riser;
  const landEast = xEast - run;
  const landWest = -14.85;
  out.push({
    id: `st-${fromFloor}-land`,
    x: (landWest + landEast) / 2,
    y: mid - 0.05,
    z: -2.75,
    w: Math.max(landEast - landWest, 0.5),
    h: 0.1,
    d: 3.5,
    color: STONE,
    collision: true,
  });
  for (let step = 0; step < perFlight; step += 1) {
    const top = mid + (step + 1) * riser;
    const x = xEast - run + step * tread + tread / 2;
    out.push(treadBox(`st-${fromFloor}-b-${step}`, x, top, -1.75, tread, 1.4));
  }
  // The well is punched out of the slab. These nosings bridge the 0.3 m gap
  // at each end so the capsule does not drop into the shaft of the stair.
  out.push({
    id: `st-${fromFloor}-start`,
    x: -9.55,
    y: y0 - 0.05,
    z: -3.75,
    w: 0.85,
    h: 0.1,
    d: 1.55,
    color: STONE,
    collision: true,
  });
  out.push({
    id: `st-${fromFloor}-end`,
    x: -9.55,
    y: y1 - 0.05,
    z: -1.75,
    w: 0.9,
    h: 0.1,
    d: 1.6,
    color: STONE,
    collision: true,
  });
  return out;
}

function windows(y0: number): Solid[] {
  const sills = [ -10, -4, 2, 8, 13 ];
  const out: Solid[] = [];
  for (const x of sills) {
    for (const z of [17.55, -17.55]) {
      out.push({
        id: `win-${y0}-${x}-${z}`,
        x,
        y: y0 + 1.55,
        z,
        w: 1.7,
        h: 1.8,
        d: 0.06,
        color: GLASS,
        collision: false,
        glass: true,
      });
      out.push({
        id: `frame-${y0}-${x}-${z}`,
        x,
        y: y0 + 1.55,
        z: z > 0 ? z - 0.08 : z + 0.08,
        w: 1.9,
        h: 2.05,
        d: 0.06,
        color: BRASS,
        collision: false,
      });
    }
  }
  return out;
}

function canopy(): Solid {
  return {
    id: "canopy",
    x: CALIZA.hx + 0.7,
    y: 3.15,
    z: 0,
    w: 1.6,
    h: 0.08,
    d: 3.4,
    color: "#f7f4ee",
    collision: false,
  };
}

function sign(): Solid {
  return {
    id: "sign",
    x: CALIZA.hx + 0.08,
    y: 3.55,
    z: 0,
    w: 0.06,
    h: 0.28,
    d: 2.4,
    color: BRASS,
    collision: false,
  };
}

function sofa(x: number, z: number, y: number, face: "north" | "south" | "east" | "west"): Solid[] {
  const deep = face === "east" || face === "west";
  const seat = {
    id: `sofa-${x}-${z}`,
    x,
    y: y + 0.32,
    z,
    w: deep ? 0.85 : 2.3,
    h: 0.42,
    d: deep ? 2.3 : 0.85,
    color: CREAM,
    collision: true,
  };
  const backOffset = face === "north" ? -0.34 : face === "south" ? 0.34 : face === "east" ? -0.34 : 0.34;
  const back = {
    id: `sofa-back-${x}-${z}`,
    x: deep ? x + (face === "west" ? 0.34 : -0.34) : x,
    y: y + 0.62,
    z: deep ? z : z + backOffset,
    w: deep ? 0.16 : 2.3,
    h: 0.42,
    d: deep ? 2.3 : 0.16,
    color: CREAM,
    collision: true,
  };
  return [seat, back];
}

function bed(x: number, z: number, y: number, head: "north" | "south"): Solid[] {
  return [
    { id: `bed-${x}`, x, y: y + 0.32, z, w: 1.7, h: 0.48, d: 2.15, color: WHITE, collision: true },
    {
      id: `head-${x}`,
      x,
      y: y + 0.7,
      z: z + (head === "north" ? -0.98 : 0.98),
      w: 1.7,
      h: 0.7,
      d: 0.1,
      color: WOOD_DARK,
      collision: true,
    },
  ];
}

function night(x: number, z: number, y: number): Solid {
  return { id: `night-${x}-${z}`, x, y: y + 0.28, z, w: 0.46, h: 0.5, d: 0.4, color: WOOD_DARK, collision: false };
}

function dresser(x: number, z: number, y: number): Solid {
  return { id: `dresser-${x}`, x, y: y + 0.42, z, w: 1.2, h: 0.78, d: 0.5, color: WOOD_DARK, collision: true };
}

function closet(x: number, z: number, y: number): Solid {
  return { id: `closet-${x}`, x, y: y + 1.15, z, w: 1.15, h: 2.2, d: 0.62, color: WOOD, collision: true };
}

function kitchenRun(x: number, z: number, w: number, d: number, y: number): Solid[] {
  return [
    { id: `counter-${x}`, x, y: y + 0.46, z, w, h: 0.9, d, color: WOOD_DARK, collision: true },
    { id: `top-${x}`, x, y: y + 0.93, z, w: w + 0.02, h: 0.04, d: d + 0.02, color: STONE, collision: false },
    { id: `oven-${x}`, x, y: y + 0.42, z: z - d * 0.22, w: w * 0.7, h: 0.55, d: 0.62, color: INK, collision: false },
  ];
}

function fridge(x: number, z: number, y: number): Solid {
  return { id: `fridge-${x}`, x, y: y + 0.95, z, w: 0.75, h: 1.85, d: 0.72, color: "#e7e4de", collision: true };
}

function dining(x: number, z: number, y: number): Solid {
  return table(x, z, 1.35, 0.8, 0.76, y, WOOD);
}

function table(x: number, z: number, w: number, d: number, h: number, y: number, color: string): Solid {
  return { id: `table-${x}-${z}`, x, y: y + h / 2, z, w, h, d, color, collision: true };
}

function screen(x: number, z: number, y: number, _face: string): Solid {
  return { id: `tv-${x}`, x, y: y + 1.15, z, w: 1.35, h: 0.78, d: 0.08, color: INK, collision: false };
}

function plant(x: number, z: number, y: number, h: number): Solid {
  return { id: `plant-${x}-${z}`, x, y: y + h / 2, z, w: 0.55, h, d: 0.55, color: PLANT, collision: true };
}

function lamp(x: number, z: number, y: number): Solid {
  return { id: `lamp-${x}-${z}`, x, y: y + 0.75, z, w: 0.28, h: 1.45, d: 0.28, color: BRASS, collision: false };
}

function chair(x: number, z: number, y: number): Solid {
  return { id: `chair-${x}-${z}`, x, y: y + 0.42, z, w: 0.7, h: 0.78, d: 0.7, color: CREAM, collision: false };
}


function toilet(x: number, z: number, y: number): Solid {
  return { id: `toilet-${x}`, x, y: y + 0.24, z, w: 0.42, h: 0.42, d: 0.68, color: WHITE, collision: true };
}

function sinkCab(x: number, z: number, y: number): Solid {
  return { id: `sink-${x}`, x, y: y + 0.42, z, w: 0.7, h: 0.82, d: 0.48, color: WHITE, collision: true };
}

function shower(x: number, z: number, y: number): Solid {
  return { id: `shower-${x}`, x, y: y + 1.05, z, w: 0.9, h: 2.05, d: 0.9, color: GLASS, collision: true, glass: true };
}

function tub(x: number, z: number, y: number): Solid {
  return { id: `tub-${x}`, x, y: y + 0.32, z, w: 0.8, h: 0.58, d: 1.7, color: WHITE, collision: true };
}

function mirror(x: number, z: number, w: number, y: number): Solid {
  return { id: `mirror-${x}`, x, y: y + 1.45, z, w, h: 0.7, d: 0.04, color: "#dfe7ec", collision: false, glass: true };
}

function washer(x: number, z: number, y: number): Solid {
  return { id: `washer-${x}`, x, y: y + 0.5, z, w: 0.65, h: 0.9, d: 0.65, color: WHITE, collision: true };
}

function dryer(x: number, z: number, y: number): Solid {
  return { id: `dryer-${x}`, x, y: y + 0.5, z, w: 0.65, h: 0.9, d: 0.65, color: METAL, collision: true };
}

function island(x: number, z: number, y: number): Solid {
  return { id: `island-${x}`, x, y: y + 0.46, z, w: 1.5, h: 0.9, d: 0.7, color: WOOD_DARK, collision: true };
}

function desk(x: number, z: number, y: number): Solid {
  return { id: "reception", x, y: y + 0.55, z, w: 2.6, h: 1.08, d: 0.75, color: MARBLE, collision: true };
}

function bench(x: number, z: number, y: number): Solid {
  return { id: "bench", x, y: y + 0.28, z, w: 1.6, h: 0.48, d: 0.5, color: WOOD_DARK, collision: true };
}

function mailboxes(x: number, z: number, y: number): Solid {
  return { id: "mailboxes", x, y: y + 1.15, z, w: 2.4, h: 1.8, d: 0.35, color: BRASS, collision: true };
}

function rug(x: number, z: number, w: number, d: number, y: number): Solid {
  return { id: `rug-${x}-${z}`, x, y: y + 0.015, z, w, h: 0.02, d, color: RUG, collision: false };
}

function chandelier(x: number, z: number, y1: number): Solid {
  return { id: "chandelier", x, y: y1 - 1.15, z, w: 1.4, h: 0.7, d: 1.4, color: BRASS, collision: false };
}

function treadBox(id: string, x: number, top: number, z: number, tread: number, depth: number): Solid {
  return {
    id,
    x,
    y: top - 0.04,
    z,
    w: tread - 0.01,
    h: 0.08,
    d: depth,
    color: STONE,
    collision: true,
  };
}

interface Rect {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

function punch(rects: Rect[], holes: Rect[]): Rect[] {
  let next = rects;
  for (const hole of holes) next = next.flatMap((rect) => cut(rect, hole));
  return next.filter((rect) => rect.x1 - rect.x0 > 0.08 && rect.z1 - rect.z0 > 0.08);
}

function cut(rect: Rect, hole: Rect): Rect[] {
  const x0 = Math.max(rect.x0, hole.x0);
  const x1 = Math.min(rect.x1, hole.x1);
  const z0 = Math.max(rect.z0, hole.z0);
  const z1 = Math.min(rect.z1, hole.z1);
  if (x1 <= x0 || z1 <= z0) return [rect];
  const parts: Rect[] = [];
  if (rect.z0 < z0) parts.push({ x0: rect.x0, x1: rect.x1, z0: rect.z0, z1: z0 });
  if (rect.z1 > z1) parts.push({ x0: rect.x0, x1: rect.x1, z0: z1, z1: rect.z1 });
  if (rect.x0 < x0) parts.push({ x0: rect.x0, x1: x0, z0, z1 });
  if (rect.x1 > x1) parts.push({ x0: x1, x1: rect.x1, z0, z1 });
  return parts;
}

/** A wall whose length runs along X, sitting on a constant Z. */
function splitX(id: string, z: number, x0: number, x1: number, y0: number, y1: number, doorAt?: number, doorW = 1): Solid[] {
  return segments(id, "x", z, x0, x1, y0, y1, doorAt, doorW);
}

/** A wall whose length runs along Z, sitting on a constant X. */
function splitZ(id: string, x: number, z0: number, z1: number, y0: number, y1: number, doorAt?: number, doorW = 1): Solid[] {
  return segments(id, "z", x, z0, z1, y0, y1, doorAt, doorW);
}

function segments(id: string, axis: "x" | "z", fixed: number, a0: number, a1: number, y0: number, y1: number, doorAt?: number, doorW = 1): Solid[] {
  const spans: [number, number][] = [];
  if (doorAt === undefined) spans.push([a0, a1]);
  else {
    const half = doorW / 2;
    if (doorAt - half > a0 + 0.2) spans.push([a0, doorAt - half]);
    if (doorAt + half < a1 - 0.2) spans.push([doorAt + half, a1]);
  }
  const out: Solid[] = [];
  for (const [start, end] of spans) {
    if (end - start < 0.12) continue;
    out.push(axis === "x" ? barX(`${id}-${start.toFixed(1)}`, fixed, start, end, y0, y1) : barZ(`${id}-${start.toFixed(1)}`, fixed, start, end, y0, y1));
  }
  if (doorAt !== undefined && y1 - y0 > 2.4) {
    const lintelY0 = y0 + 2.25;
    out.push(axis === "x"
      ? barX(`${id}-lintel`, fixed, doorAt - doorW / 2, doorAt + doorW / 2, lintelY0, y1)
      : barZ(`${id}-lintel`, fixed, doorAt - doorW / 2, doorAt + doorW / 2, lintelY0, y1));
  }
  return out;
}

function barX(id: string, z: number, x0: number, x1: number, y0: number, y1: number): Solid {
  return {
    id,
    x: (x0 + x1) / 2,
    y: (y0 + y1) / 2,
    z,
    w: x1 - x0,
    h: y1 - y0,
    d: INNER,
    color: WALL_COLOR,
    collision: true,
  };
}

function barZ(id: string, x: number, z0: number, z1: number, y0: number, y1: number): Solid {
  return {
    id,
    x,
    y: (y0 + y1) / 2,
    z: (z0 + z1) / 2,
    w: INNER,
    h: y1 - y0,
    d: z1 - z0,
    color: WALL_COLOR,
    collision: true,
  };
}

function wallAlongX(id: string, x: number, z0: number, z1: number, y0: number, y1: number, color: string, thickness: number): Solid[] {
  if (z1 - z0 < 0.05 || y1 - y0 < 0.05) return [];
  return [{
    id,
    x,
    y: (y0 + y1) / 2,
    z: (z0 + z1) / 2,
    w: thickness,
    h: y1 - y0,
    d: z1 - z0,
    color,
    collision: true,
  }];
}

function slab(id: string, x: number, y0: number, y1: number, z: number, length: number, thickness: number, color: string, alongX = false): Solid {
  return {
    id,
    x,
    y: (y0 + y1) / 2,
    z,
    w: alongX ? length : thickness,
    h: y1 - y0,
    d: alongX ? thickness : length,
    color,
    collision: true,
  };
}
