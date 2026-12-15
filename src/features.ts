import {
  type Doc,
  type Item,
  type Page,
  type Pt,
  type Box,
  type Kind,
  blank,
  names,
  dist,
  route,
  segments,
  lerp,
} from "./model";
export function ancestry(doc: Doc, p: Page) {
  const parents = new Map<string, Page>();
  for (const parent of doc.pages)
    for (const n of parent.items) if (n.child) parents.set(n.child, parent);
  const result: Page[] = [],
    seen = new Set<string>();
  let next: Page | undefined = p;
  while (next && !seen.has(next.id)) {
    seen.add(next.id);
    result.unshift(next);
    next = parents.get(next.id);
  }
  return result;
}
export function nest(d: Doc, p: Page, n: Item) {
  const child = d.pages.find((q) => q.id === n.child);
  if (child) return { doc: d, page: child };
  const page = blank(n.label || names[n.kind]);
  const parent = {
    ...p,
    items: p.items.map((i) => (i.id === n.id ? { ...i, child: page.id } : i)),
  };
  return {
    page,
    doc: {
      ...d,
      pages: [...d.pages.map((q) => (q.id === p.id ? parent : q)), page],
    },
  };
}
export function recognize(n: Item): Kind | undefined {
  const ps = n.points;
  if (
    n.kind !== "pen" ||
    !ps ||
    ps.length < 5 ||
    Math.min(n.w, n.h) < 14 ||
    dist(ps[0], ps.at(-1)!) > 0.33
  )
    return;
  const candidates: Kind[] = ["rect", "ellipse", "diamond", "triangle"];
  const scores = candidates.map((k) => {
    let sum = 0,
      length = 0;
    for (const { a, b, length: l } of segments(ps)) {
      const steps = Math.ceil(l * 35);
      for (let i = 0; i < steps; i++) {
        const p = lerp(a, b, (i + 0.5) / steps),
          x = Math.abs(2 * p.x - 1),
          y = Math.abs(2 * p.y - 1);
        const error =
          k === "rect"
            ? Math.abs(Math.max(x, y) - 1)
            : k === "ellipse"
              ? Math.abs(Math.hypot(x, y) - 1)
              : k === "diamond"
                ? Math.abs(x + y - 1) * 0.707
                : Math.min(Math.abs(p.y - 1) * 2, Math.abs(x - p.y) * 0.9);
        sum += (error * l) / steps;
      }
      length += l;
    }
    return length > 2.25 && length < 6 ? sum / length : Infinity;
  });
  const best = Math.min(...scores);
  return best < 0.17 ? candidates[scores.indexOf(best)] : undefined;
}
export function diff(now: Page, old: Page) {
  const all = (p: Page) =>
    new Map([...p.items, ...p.links].map((i) => [i.id, i]));
  const a = all(now),
    b = all(old);
  return [...new Set([...a.keys(), ...b.keys()])].flatMap((id) => {
    const current = a.get(id),
      past = b.get(id);
    if (JSON.stringify(current) === JSON.stringify(past)) return [];
    const item = (current || past)!;
    const status = !past ? "Added" : !current ? "Removed" : "Changed";
    return [
      {
        id,
        status,
        item,
        name: item.label || ("kind" in item ? names[item.kind] : "Connector"),
      },
    ];
  });
}
export function revert(now: Page, old: Page, id: string): Page {
  const prev = old.items.find((n) => n.id === id),
    wasNode = !!prev || now.items.some((n) => n.id === id);
  const items = now.items.filter((n) => n.id !== id);
  if (prev) items.splice(old.items.indexOf(prev), 0, prev);
  const links = now.links.filter(
    (l) => l.id !== id && (!wasNode || prev || (l.from !== id && l.to !== id)),
  );
  const edge = old.links.find((l) => l.id === id);
  if (edge) {
    for (const key of [edge.from, edge.to])
      if (!items.some((i) => i.id === key))
        items.splice(
          old.items.findIndex((n) => n.id === key),
          0,
          old.items.find((n) => n.id === key)!,
        );
    links.splice(old.links.indexOf(edge), 0, edge);
  }
  return { ...now, items, links };
}
export const intersects = (a: Pt, b: Pt, o: Box) =>
  Math.max(a.x, b.x) > o.x &&
  Math.min(a.x, b.x) < o.x + o.w &&
  Math.max(a.y, b.y) > o.y &&
  Math.min(a.y, b.y) < o.y + o.h;
const clear = (a: Pt, b: Pt, blocks: Box[]) =>
  !blocks.some((o) => intersects(a, b, o));
function simplify(ps: Pt[]) {
  const out: Pt[] = [];
  for (const c of ps) {
    const a = out.at(-2),
      b = out.at(-1);
    if (b && !dist(b, c)) continue;
    if (
      a &&
      b &&
      ((a.x === b.x && b.x === c.x) || (a.y === b.y && b.y === c.y)) &&
      dist(a, c) >= dist(a, b)
    )
      out.pop();
    out.push(c);
  }
  return out;
}
// Search rectilinear lanes along obstacle boundaries. Penalize bends.
function detour(a: Pt, b: Pt, blocks: Box[]) {
  const fallback = [a, { x: a.x, y: b.y }, b];
  for (const path of [fallback, [a, { x: b.x, y: a.y }, b]])
    if (segments(path).every((s) => clear(s.a, s.b, blocks))) return path;
  const xs = [
    ...new Set([a.x, b.x, ...blocks.flatMap((o) => [o.x, o.x + o.w])]),
  ].sort((a, b) => a - b);
  const ys = [
    ...new Set([a.y, b.y, ...blocks.flatMap((o) => [o.y, o.y + o.h])]),
  ].sort((a, b) => a - b);
  type State = {
    x: number;
    y: number;
    axis: number;
    cost: number;
    score: number;
    path: Pt[];
  };
  const queue: State[] = [
    {
      x: xs.indexOf(a.x),
      y: ys.indexOf(a.y),
      axis: 0,
      cost: 0,
      score: 0,
      path: [a],
    },
  ];
  const best = new Map<string, number>();
  for (let visits = 0; queue.length && visits < 4000; visits++) {
    queue.sort((a, b) => b.score - a.score);
    const s = queue.pop()!,
      p = s.path.at(-1)!;
    if (!dist(p, b)) return s.path;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const x = s.x + dx,
        y = s.y + dy,
        q = { x: xs[x], y: ys[y] },
        axis = dx ? 1 : 2;
      if (q.x === undefined || q.y === undefined) continue;
      const key = [x, y, axis].join(),
        cost = s.cost + dist(p, q) + (s.axis && axis !== s.axis ? 28 : 0);
      if (cost >= (best.get(key) ?? Infinity) || !clear(p, q, blocks)) continue;
      best.set(key, cost);
      queue.push({
        x,
        y,
        axis,
        cost,
        score: cost + Math.abs(q.x - b.x) + Math.abs(q.y - b.y),
        path: [...s.path, q],
      });
    }
  }
  return fallback;
}
function exitPoint(p: Pt, n: Item) {
  return {
    x: p.x + (p.x === n.x ? -16 : p.x === n.x + n.w ? 16 : 0),
    y: p.y + (p.y === n.y ? -16 : p.y === n.y + n.h ? 16 : 0),
  };
}
export function routes(page: Page) {
  const nodes = new Map(page.items.map((n) => [n.id, n])),
    labels: Box[] = [];
  return page.links.map((l) => {
    const a = nodes.get(l.from)!,
      b = nodes.get(l.to)!;
    let ps = route(a, b, l);
    const obstacles = [
      ...page.items.filter((n) => n !== a && n !== b),
      ...labels,
    ].map((n) => ({ x: n.x - 12, y: n.y - 12, w: n.w + 24, h: n.h + 24 }));
    if (
      l.via?.length ||
      segments(ps).some((s) => !clear(s.a, s.b, [...obstacles, a, b]))
    ) {
      const first = ps[0],
        last = ps.at(-1)!,
        start = exitPoint(first, a),
        end = exitPoint(last, b);
      const stops = [start, ...(l.via || []), end],
        blocks = [...obstacles, a, b];
      ps = [first];
      for (const s of segments(stops)) ps.push(...detour(s.a, s.b, blocks));
      ps.push(last);
      ps = simplify(ps);
    }
    const longest = segments(ps).sort((a, b) => b.length - a.length)[0];
    if (l.label && longest) {
      const c = lerp(longest.a, longest.b, 0.5),
        w = l.label.length * 8 + 20;
      labels.push({ x: c.x - w / 2, y: c.y - 12, w, h: 24 });
    }
    return { l, ps };
  });
}
export function tour(p: Page) {
  const queue = p.items.filter((n) => !p.links.some((l) => l.to === n.id)),
    seen = new Set<string>();
  for (const n of p.items) {
    if (!queue.length) queue.push(n);
    while (queue.length) {
      const cur = queue.shift()!;
      if (seen.has(cur.id)) continue;
      seen.add(cur.id);
      for (const l of p.links)
        if (l.from === cur.id) queue.push(p.items.find((q) => q.id === l.to)!);
    }
  }
  return [...seen];
}
