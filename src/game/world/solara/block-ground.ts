/** Coherent plots for the nine downtown blocks already framed by the roads. */

export type SurfaceKind = "field" | "lawn" | "bed" | "stone" | "path" | "parking" | "alley";

export interface Surface {
  id: string;
  kind: SurfaceKind;
  x: number;
  z: number;
  w: number;
  d: number;
}

interface Bounds {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

const WALK = 3.4;
const GAP = 0.45;

/** Tower footprints, expanded so a plot surface cannot touch the mesh. */
const HOLE = {
  solara: { x0: -36.6, x1: 36.6, z0: -40.5, z1: 24.5 },
  caliza: { x0: -96.0, x1: -64.0, z0: -14.6, z1: 22.6 },
  vanta: { x0: -11.4, x1: 25.2, z0: 54.8, z1: 81.7 },
  cayo: { x0: -4.6, x1: 44.6, z0: -88.1, z1: -63.9 },
  lumen: { x0: 74.0, x1: 106.0, z0: 64.2, z1: 87.8 },
  brisa: { x0: 80.0, x1: 104.0, z0: -13.2, z1: 5.2 },
  mercado: { x0: -118.8, x1: -77.2, z0: -94.4, z1: -77.6 },
  nave: { x0: -116.3, x1: -79.7, z0: 65.7, z1: 90.3 },
};

function piece(id: string, kind: SurfaceKind, bounds: Bounds): Surface | null {
  const w = bounds.x1 - bounds.x0;
  const d = bounds.z1 - bounds.z0;
  if (w < 1.5 || d < 1.5) return null;
  return {
    id,
    kind,
    x: (bounds.x0 + bounds.x1) / 2,
    z: (bounds.z0 + bounds.z1) / 2,
    w,
    d,
  };
}

function add(out: Surface[], item: Surface | null) {
  if (item) out.push(item);
}

function ring(id: string, block: Bounds, hole?: Bounds) {
  const westEnd = hole ? Math.min(block.x0 + WALK, hole.x0 - 0.55) : block.x0 + WALK;
  const eastStart = hole ? Math.max(block.x1 - WALK, hole.x1 + 0.55) : block.x1 - WALK;
  const southEnd = hole ? Math.min(block.z0 + WALK, hole.z0 - 0.55) : block.z0 + WALK;
  const northStart = hole ? Math.max(block.z1 - WALK, hole.z1 + 0.55) : block.z1 - WALK;
  const out: Surface[] = [];
  add(out, piece(`${id}-walk-s`, "path", { x0: block.x0, x1: block.x1, z0: block.z0, z1: southEnd }));
  add(out, piece(`${id}-walk-n`, "path", { x0: block.x0, x1: block.x1, z0: northStart, z1: block.z1 }));
  add(out, piece(`${id}-walk-w`, "path", { x0: block.x0, x1: westEnd, z0: southEnd, z1: northStart }));
  add(out, piece(`${id}-walk-e`, "path", { x0: eastStart, x1: block.x1, z0: southEnd, z1: northStart }));
  return out;
}

function inset(block: Bounds): Bounds {
  return { x0: block.x0 + WALK, x1: block.x1 - WALK, z0: block.z0 + WALK, z1: block.z1 - WALK };
}

/** Four plots around a tower. Bands meet on their edges and do not overlap. */
function wings(
  id: string,
  inner: Bounds,
  hole: Bounds,
  kind: { s: SurfaceKind; n: SurfaceKind; w: SurfaceKind; e: SurfaceKind },
) {
  const cutS = Math.min(Math.max(hole.z0 - GAP, inner.z0), inner.z1);
  const cutN = Math.max(Math.min(hole.z1 + GAP, inner.z1), inner.z0);
  const cutW = Math.min(Math.max(hole.x0 - GAP, inner.x0), inner.x1);
  const cutE = Math.max(Math.min(hole.x1 + GAP, inner.x1), inner.x0);
  const out: Surface[] = [];
  add(out, piece(`${id}-south`, kind.s, { x0: inner.x0, x1: inner.x1, z0: inner.z0, z1: cutS }));
  add(out, piece(`${id}-north`, kind.n, { x0: inner.x0, x1: inner.x1, z0: cutN, z1: inner.z1 }));
  add(out, piece(`${id}-west`, kind.w, { x0: inner.x0, x1: cutW, z0: cutS, z1: cutN }));
  add(out, piece(`${id}-east`, kind.e, { x0: cutE, x1: inner.x1, z0: cutS, z1: cutN }));
  return out;
}

function block(id: string, bounds: Bounds, hole: Bounds, kind: { s: SurfaceKind; n: SurfaceKind; w: SurfaceKind; e: SurfaceKind }) {
  return [...ring(id, bounds, hole), ...wings(id, inset(bounds), hole, kind)];
}

/**
 * The downtown ground inside the existing streets.
 * Each block is a sidewalk ring plus the plots around that tower.
 */
export function blockSurfaces(): Surface[] {
  const plots: Surface[] = [
    ...block("solara", { x0: -47.5, x1: 47.5, z0: -45.5, z1: 33.5 }, HOLE.solara, {
      s: "stone",
      n: "stone",
      w: "bed",
      e: "bed",
    }),
    ...block("caliza", { x0: -135.5, x1: -56.5, z0: -45.5, z1: 33.5 }, HOLE.caliza, {
      s: "stone",
      n: "lawn",
      w: "lawn",
      e: "stone",
    }),
    ...block("brisa", { x0: 56.5, x1: 123.5, z0: -45.5, z1: 33.5 }, HOLE.brisa, {
      s: "stone",
      n: "stone",
      w: "lawn",
      e: "lawn",
    }),
    ...block("cayo", { x0: -47.5, x1: 47.5, z0: -117.5, z1: -54.5 }, HOLE.cayo, {
      s: "stone",
      n: "stone",
      w: "lawn",
      e: "bed",
    }),
    ...block("vanta", { x0: -47.5, x1: 47.5, z0: 42.5, z1: 108.5 }, HOLE.vanta, {
      s: "stone",
      n: "lawn",
      w: "lawn",
      e: "lawn",
    }),
    ...block("lumen", { x0: 56.5, x1: 123.5, z0: 42.5, z1: 108.5 }, HOLE.lumen, {
      s: "stone",
      n: "bed",
      w: "lawn",
      e: "lawn",
    }),
    ...block("nave", { x0: -135.5, x1: -56.5, z0: 42.5, z1: 108.5 }, HOLE.nave, {
      s: "stone",
      n: "bed",
      w: "lawn",
      e: "lawn",
    }),
    ...mercado(),
    ...openCourt(),
    ...fields(),
  ];
  return plots;
}

/** Mercado faces the harbor. The wharf side is the service yard. */
function mercado() {
  const bounds: Bounds = { x0: -135.5, x1: -56.5, z0: -117.5, z1: -54.5 };
  const inner = inset(bounds);
  const hole = HOLE.mercado;
  const cutS = hole.z0 - GAP;
  const cutN = hole.z1 + GAP;
  const cutW = hole.x0 - GAP;
  const cutE = hole.x1 + GAP;
  const out = ring("mercado", bounds, hole);
  add(out, piece("mercado-yard-w", "lawn", { x0: inner.x0, x1: cutW, z0: inner.z0, z1: cutS }));
  add(out, piece("mercado-yard-e", "lawn", { x0: cutE, x1: inner.x1, z0: inner.z0, z1: cutS }));
  add(out, piece("mercado-parking", "parking", { x0: cutW, x1: cutE, z0: inner.z0, z1: cutS - 3.2 }));
  add(out, piece("mercado-alley", "alley", { x0: cutW, x1: cutE, z0: cutS - 3.05, z1: cutS }));
  add(out, piece("mercado-west", "lawn", { x0: inner.x0, x1: cutW, z0: cutS, z1: cutN }));
  add(out, piece("mercado-east", "lawn", { x0: cutE, x1: inner.x1, z0: cutS, z1: cutN }));
  add(out, piece("mercado-front", "stone", { x0: inner.x0, x1: inner.x1, z0: cutN, z1: inner.z1 }));
  return out;
}

/** The southeast block has no tower. It is a courtyard with a service row. */
function openCourt() {
  const bounds: Bounds = { x0: 56.5, x1: 123.5, z0: -117.5, z1: -54.5 };
  const inner = inset(bounds);
  const court: Bounds = { x0: inner.x0 + 14, x1: inner.x1 - 16, z0: inner.z0 + 12, z1: inner.z1 - 12 };
  const out = ring("court", bounds);
  add(out, piece("court-south", "lawn", { x0: inner.x0, x1: inner.x1, z0: inner.z0, z1: court.z0 }));
  add(out, piece("court-north", "lawn", { x0: inner.x0, x1: inner.x1, z0: court.z1, z1: inner.z1 }));
  add(out, piece("court-west", "lawn", { x0: inner.x0, x1: court.x0, z0: court.z0, z1: court.z1 }));
  add(out, piece("court-bed", "bed", { x0: court.x1, x1: court.x1 + 4.5, z0: court.z0, z1: court.z1 }));
  add(out, piece("court-parking", "parking", { x0: court.x1 + 4.7, x1: inner.x1, z0: court.z0, z1: court.z1 }));
  add(out, piece("court-plaza", "stone", court));
  return out;
}

/** Landscape outside the outer streets, so the base plane is not bare concrete. */
function fields() {
  const out: Surface[] = [];
  add(out, piece("field-west", "field", { x0: -198, x1: -149.2, z0: -129.2, z1: 108.2 }));
  add(out, piece("field-east", "field", { x0: 136.8, x1: 198, z0: -129.2, z1: 108.2 }));
  add(out, piece("field-south", "field", { x0: -198, x1: 198, z0: -198, z1: -130.8 }));
  add(out, piece("field-north", "field", { x0: -168, x1: 158, z0: 127.8, z1: 198 }));
  return out;
}
