import test from "node:test";
import assert from "node:assert/strict";
import {
  sample,
  split,
  shape,
  remove,
  layout,
  center,
  nearest,
  route,
  resizeSide,
  type Doc,
} from "../src/model";
import { parse } from "../src/files";
import { useEditor } from "../src/store";
test("side grips ignore perpendicular motion and pin the opposite edge", () => {
  const b = { x: 10, y: 30, w: 100, h: 60 };
  const d = { x: 15, y: -11 };
  assert.deepEqual(resizeSide(b, "e", d), { ...b, w: 115 });
  assert.deepEqual(resizeSide(b, "w", d), { ...b, x: 25, w: 85 });
  assert.deepEqual(resizeSide(b, "n", d), { ...b, y: 19, h: 71 });
  assert.deepEqual(resizeSide(b, "s", d), { ...b, h: 49 });
});
test("minimum sizes stop the moving edge without changing the other axis", () => {
  const b = { x: -40, y: -30, w: 80, h: 12 };
  assert.deepEqual(resizeSide(b, "w", { x: 150, y: 30 }), {
    ...b,
    x: 20,
    w: 20,
  });
  assert.deepEqual(resizeSide(b, "n", { x: -50, y: 80 }), {
    ...b,
    y: -36,
    h: 18,
  });
});
test("Smart Insert preserves branch conditions and restores endpoints", () => {
  const p = sample(),
    edge = p.links[2],
    step = shape("rect", { x: -160, y: 24 });
  const q = split(p, step, edge);
  assert.equal(q.links.length, 7);
  assert.equal(q.links.find((l) => l.to === step.id)?.label, "No");
  const r = remove(q, [step.id]);
  assert.deepEqual(
    r.links.find((l) => l.id === edge.id),
    edge,
  );
  assert.equal(p.items.length, 7);
});
test("new middle steps have room on short vertical segments", () => {
  const p = sample(),
    n = shape("rect", { x: 0, y: -175 });
  const q = split(p, n, p.links[0]);
  const m = q.items.at(-1)!;
  assert.ok(q.items[0].y + q.items[0].h < m.y);
  assert.ok(q.items[1].y > m.y + m.h);
  assert.equal(center(m).x, 0);
});
test("hit testing uses connector segments", () => {
  const p = sample(),
    ps = route(p.items[2], p.items[3], p.links[2]);
  assert.equal(nearest({ x: -130, y: 24 }, ps), 0);
  assert.ok(nearest({ x: -130, y: 100 }, ps) > 45);
});
test("a branching decision is not bridged when removed", () => {
  const p = sample(),
    r = remove(p, [p.items[2].id]);
  assert.equal(r.links.length, 3);
});
test("layout preserves locked coordinates and graph identity", () => {
  const p = sample();
  p.items[0].locked = true;
  for (const direction of ["TB", "LR"]) {
    const q = layout(p, direction);
    assert.deepEqual(q.items[0], p.items[0]);
    assert.deepEqual(
      q.links.map((l) => [l.from, l.to]),
      p.links.map((l) => [l.from, l.to]),
    );
    assert.ok(q.items.every((n) => Number.isFinite(n.x + n.y)));
  }
});
test("editable JSON round trip and invalid graph rejection", () => {
  const d: Doc = {
    version: 1,
    name: "Схема",
    pages: [sample(), sample("Mind map")],
  };
  const raw = JSON.stringify(d);
  assert.equal(JSON.stringify(parse(raw)), raw);
  d.pages[0].links[0].from = "no-such-item";
  assert.throws(() => parse(JSON.stringify(d)));
  assert.throws(() => parse("{}"));
});
test("undo, redo and editing after undo", () => {
  const { doc, commit, history } = useEditor.getState();
  commit({ ...doc, name: "A" });
  history(false);
  assert.equal(useEditor.getState().doc, doc);
  history(true);
  assert.equal(useEditor.getState().doc.name, "A");
  history(false);
  commit({ ...doc, name: "B" });
  assert.equal(useEditor.getState().future.length, 0);
});
test("new connectors start at 3 px and splitting preserves custom weights", () => {
  const p = sample();
  assert.ok(p.links.every((l) => l.weight === 3));
  const edge = p.links[0];
  edge.weight = 6;
  const step = shape("rect", { x: 0, y: -175 });
  const q = split(p, step, edge);
  assert.deepEqual(
    q.links
      .filter((l) => l.to === step.id || l.from === step.id)
      .map((l) => l.weight),
    [6, 6],
  );
  assert.equal(
    remove(q, [step.id]).links.find((l) => l.id === edge.id)?.weight,
    6,
  );
});
