import test from "node:test";
import assert from "node:assert/strict";
import {
  type Doc,
  shape,
  blank,
  link,
  sample,
  ports,
  segments,
  nearest,
} from "../src/model";
import {
  ancestry,
  diff,
  revert,
  recognize,
  routes,
  intersects,
  nest,
  tour,
} from "../src/features";
import { parse } from "../src/files";
test("nested pages retain external links and survive JSON round trips", () => {
  const root = sample();
  let p = root,
    d: Doc = { version: 1, name: "Nested", pages: [root] };
  for (let i = 0; i < 3; i++) {
    if (!p.items.length) p.items.push(shape("rect", { x: 0, y: 0 }));
    const result = nest(d, p, p.items[0]);
    d = result.doc;
    p = result.page;
  }
  const loaded = parse(JSON.stringify(d));
  assert.equal(ancestry(loaded, loaded.pages[3]).length, 4);
  assert.deepEqual(
    loaded.pages[0].links,
    JSON.parse(JSON.stringify(root.links)),
  );
  loaded.pages[2].items[0].child = root.id;
  assert.throws(() => parse(JSON.stringify(loaded)));
});
test("routing detours around a middle obstacle and honors manual points", () => {
  const p = blank();
  const a = shape("rect", { x: 0, y: 0 }),
    b = shape("rect", { x: 620, y: 0 }),
    block = shape("rect", { x: 310, y: 0 });
  p.items = [a, b, block];
  p.links = [link(a.id, b.id)];
  const ps = routes(p)[0].ps;
  assert.ok(ps.length > 2);
  assert.ok(segments(ps).every((s) => !intersects(s.a, s.b, block)));
  const via = { x: 390, y: 170 };
  p.links[0].via = [via];
  assert.equal(nearest(via, routes(p)[0].ps), 0);
});
test("nearly aligned facing ports connect without a short jog", () => {
  const p = blank();
  const a = shape("rect", { x: 0, y: 0 });
  const b = shape("diamond", { x: 0, y: 240 });
  b.x = ports(a, "s").x - b.w / 2 + 0.5;
  p.items = [a, b];
  p.links = [link(a.id, b.id, "", "s", "n")];
  assert.deepEqual(routes(p)[0].ps, [ports(a, "s"), ports(b, "n")]);

  b.x += 20;
  assert.equal(routes(p)[0].ps.length, 4);

  b.x = 280;
  b.y = ports(a, "e").y - b.h / 2 + 0.5;
  p.links = [link(b.id, a.id, "", "w", "e")];
  assert.deepEqual(routes(p)[0].ps, [ports(b, "w"), ports(a, "e")]);
});
test("recognize closed contours and ignore open paths", () => {
  const n = shape("pen", { x: 0, y: 0 });
  for (const [kind, vertices] of Object.entries({
    rect: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
      [0, 0],
    ],
    diamond: [
      [0.5, 0],
      [1, 0.5],
      [0.5, 1],
      [0, 0.5],
      [0.5, 0],
    ],
    triangle: [
      [0.5, 0],
      [0.75, 0.5],
      [1, 1],
      [0, 1],
      [0.5, 0],
    ],
    ellipse: Array.from({ length: 41 }, (_, i) => [
      0.5 + 0.5 * Math.sin((i * Math.PI) / 20),
      0.5 + 0.5 * Math.cos((i * Math.PI) / 20),
    ]),
  })) {
    n.points = vertices.map(([x, y]) => ({ x, y }));
    assert.equal(recognize(n), kind);
  }
  n.points = n.points!.slice(0, 20);
  assert.equal(recognize(n), undefined);
});
test("partial restore preserves other edits and repairs missing endpoints", () => {
  const p = sample(),
    q = structuredClone(p);
  q.items.shift();
  const removed = q.links.shift()!;
  q.items[0].label = "Updated";
  q.items.push(shape("rect", { x: 0, y: 0 }));
  assert.deepEqual(
    new Set(diff(q, p).map((c) => c.status)),
    new Set(["Added", "Removed", "Changed"]),
  );
  const r = revert(q, p, removed.id);
  assert.equal(r.links.length, p.links.length);
  assert.equal(r.items[1].label, "Updated");
  assert.equal(r.items.length, p.items.length + 1);
  const d = {
    version: 1,
    name: "Saved",
    pages: [r],
    snapshots: [{ id: "one", name: "Base", page: p }],
  };
  assert.equal(parse(JSON.stringify(d)).snapshots?.length, 1);
});
test("presentation visits each node once including cycles and disconnected shapes", () => {
  const p = sample();
  p.links.push(link(p.items.at(-1)!.id, p.items[0].id));
  p.items.push(shape("rect", { x: 200, y: 0 }));
  const order = tour(p);
  assert.equal(order.length, p.items.length);
  assert.equal(new Set(order).size, p.items.length);
});
