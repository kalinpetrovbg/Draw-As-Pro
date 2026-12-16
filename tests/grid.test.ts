import test from "node:test";
import assert from "node:assert/strict";
import { gridDelta, newGridBox, resizeOnGrid, snapPoint } from "../src/grid";
import { sample, shape, split } from "../src/model";

test("the dragged corner uses the selected step on both sides of zero", () => {
  for (const size of [1, 5, 10, 17, 20, 25, 50, 256]) {
    const n = { x: -46.75, y: 103.125 };
    const delta = { x: 23.25, y: -166.5 };
    const shift = gridDelta(n, delta, size);
    const x = n.x + shift.x,
      y = n.y + shift.y;
    assert.equal(Math.abs(x % size), 0);
    assert.equal(Math.abs(y % size), 0);
    assert.ok(Math.abs(x - n.x - delta.x) <= size / 2);
    assert.ok(Math.abs(y - n.y - delta.y) <= size / 2);
  }
  assert.deepEqual(snapPoint({ x: -6, y: 9 }, 10), { x: -10, y: 10 });
});
test("new shapes align all corners even with a custom step", () => {
  assert.deepEqual(newGridBox({ x: -37, y: 53, w: 178, h: 66 }, 17), {
    x: -34,
    y: 51,
    w: 170,
    h: 68,
  });
  assert.deepEqual(newGridBox({ x: 4, y: 4, w: 0, h: 0 }, 10), {
    x: 0,
    y: 0,
    w: 30,
    h: 20,
  });
});
test("resizing snaps moving edges, respects minimums and keeps other edges fixed", () => {
  const b = { x: -43, y: 19, w: 92, h: 62 };
  const d = { x: 22, y: -12 };
  assert.deepEqual(resizeOnGrid(b, ["e"], d, 15), { ...b, w: 118 });
  assert.deepEqual(resizeOnGrid(b, ["n"], d, 15), { ...b, y: 0, h: 81 });
  assert.deepEqual(resizeOnGrid(b, ["w", "s"], d, 15), {
    x: -15,
    y: 19,
    w: 64,
    h: 56,
  });
  assert.deepEqual(resizeOnGrid(b, ["w", "n"], { x: 200, y: 200 }, 20), {
    x: 20,
    y: 60,
    w: 29,
    h: 21,
  });
});
test("smart insert uses the requested grid while retaining link endpoints", () => {
  const p = sample(),
    n = shape("rect", { x: 45, y: 79 });
  const result = split(p, n, p.links[0], 17);
  const added = result.items.at(-1)!;
  assert.equal(Math.abs(added.x % 17), 0);
  assert.equal(Math.abs(added.y % 17), 0);
  assert(result.links.some((l) => l.to === added.id));
  assert(result.links.some((l) => l.from === added.id));
});
