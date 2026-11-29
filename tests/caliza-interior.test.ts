import assert from "node:assert/strict";
import test from "node:test";
import { FOUNDATION } from "../src/game/config/foundation.ts";
import {
  APARTMENT_FLOORS,
  CALIZA,
  blocked,
  floorIndexAt,
  floorLabel,
  levelY,
  roomsFor,
  shellSolids,
  solidsFor,
  stairSolids,
  styleFor,
  crownY,
} from "../src/game/world/interiors/caliza/plan.ts";

const CELL = 0.4;

function reachable(floor: number) {
  const solids = [...shellSolids(), ...solidsFor(floor)];
  const feet = levelY(floor) + 0.02;
  const x0 = -CALIZA.hx + 0.35;
  const x1 = CALIZA.hx + 1.4;
  const z0 = -CALIZA.hz + 0.35;
  const z1 = CALIZA.hz - 0.35;
  const cols = Math.ceil((x1 - x0) / CELL);
  const rows = Math.ceil((z1 - z0) / CELL);
  const index = (column: number, row: number) => row * cols + column;
  const open = new Uint8Array(cols * rows);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < cols; column += 1) {
      open[index(column, row)] = blocked(solids, x0 + column * CELL, z0 + row * CELL, feet, 0.3) ? 0 : 1;
    }
  }
  const startX = floor === 0 ? 16.1 : 4;
  const startColumn = Math.round((startX - x0) / CELL);
  const startRow = Math.round((0 - z0) / CELL);
  const seen = new Uint8Array(cols * rows);
  const queue: [number, number][] = [[startColumn, startRow]];
  assert.equal(open[index(startColumn, startRow)], 1, `entry of floor ${floor}`);
  seen[index(startColumn, startRow)] = 1;
  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const [column, row] = queue[cursor];
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nextColumn = column + dx;
      const nextRow = row + dz;
      if (nextColumn < 0 || nextRow < 0 || nextColumn >= cols || nextRow >= rows) continue;
      const key = index(nextColumn, nextRow);
      if (!open[key] || seen[key]) continue;
      seen[key] = 1;
      queue.push([nextColumn, nextRow]);
    }
  }
  const openAt = (x: number, z: number) => {
    const column = Math.round((x - x0) / CELL);
    const row = Math.round((z - z0) / CELL);
    return column >= 0 && row >= 0 && column < cols && row < rows && seen[index(column, row)] === 1;
  };
  return openAt;
}

test("Caliza keeps the exterior footprint and opens only the east door", () => {
  assert.equal(CALIZA.x, -80);
  assert.equal(CALIZA.height, 141.65);
  const feet = 0.2;
  assert.equal(blocked(shellSolids(), 15.6, 0, feet, 0.2), false);
  assert.equal(blocked(shellSolids(), 15.6, 8, feet, 0.2), true);
  assert.ok(crownY() < CALIZA.height);
  assert.ok(crownY() > 20);
});

test("stairs land on the next floor and the risers fit the autostep", () => {
  for (let floor = 0; floor < APARTMENT_FLOORS; floor += 1) {
    const steps = stairSolids(floor).filter((step) => step.id.includes("-a-") || step.id.includes("-b-"));
    const tops = steps.map((step) => step.y + step.h / 2).sort((a, b) => a - b);
    assert.ok(Math.abs(tops[tops.length - 1] - levelY(floor + 1)) < 0.02, `land ${floor}`);
    for (let index = 1; index < tops.length; index += 1) {
      assert.ok(tops[index] - tops[index - 1] <= FOUNDATION.autostepHeight, `riser ${floor}`);
    }
  }
});

test("every occupied floor is a different pair of apartments and can be walked", () => {
  assert.equal(floorLabel(0), "Lobby");
  assert.notEqual(styleFor(1, "n"), styleFor(1, "s"));
  assert.notEqual(styleFor(1, "n"), styleFor(2, "n"));
  assert.equal(floorIndexAt(0.2), 0);
  assert.equal(floorIndexAt(levelY(1) + 0.2), 1);
  assert.equal(floorIndexAt(levelY(APARTMENT_FLOORS) + 0.2), APARTMENT_FLOORS);

  for (let floor = 0; floor <= APARTMENT_FLOORS; floor += 1) {
    const openAt = reachable(floor);
    assert.equal(openAt(-10.4, 1.55), true, `elevator ${floor}`);
    if (floor < APARTMENT_FLOORS) assert.equal(openAt(-8.8, -3.2), true, `stair ${floor}`);
    if (floor === 0) {
      assert.equal(openAt(-11.2, -6.2), true, "mail");
      assert.equal(openAt(12.4, -4.4), true, "restroom");
      continue;
    }
    for (const side of ["n", "s"] as const) {
      const sign = side === "n" ? 1 : -1;
      for (const room of roomsFor(styleFor(floor, side))) {
        const low = Math.min(room.z0 * sign, room.z1 * sign);
        const high = Math.max(room.z0 * sign, room.z1 * sign);
        let reached = false;
        for (let x = room.x0 + 0.5; x < room.x1 - 0.4 && !reached; x += 0.5) {
          for (let z = low + 0.5; z < high - 0.4; z += 0.5) {
            if (openAt(x, z)) reached = true;
          }
        }
        assert.equal(reached, true, `${floor} ${side} ${room.id}`);
      }
    }
  }
});
