import * as dagre from "@dagrejs/dagre";
import { snapPoint } from "./grid";
export type Pt = { x: number; y: number };
export type Box = Pt & { w: number; h: number };
export const names = {
  rect: "Rectangle",
  round: "Rounded",
  ellipse: "Ellipse",
  diamond: "Diamond",
  triangle: "Triangle",
  hex: "Hexagon",
  data: "Data",
  db: "Database",
  paper: "Document",
  pill: "Terminal",
  process: "Process",
  cloud: "Cloud",
  arrow: "Arrow",
  left: "Left arrow",
  both: "Two-way",
  star: "Star",
  note: "Note",
  text: "Text",
  pen: "Drawing",
};
export type Kind = keyof typeof names;
export const symbols = [
  "play",
  "bag",
  "card",
  "bell",
  "check",
  "clock",
  "user",
  "server",
  "mail",
  "globe",
] as const;
export type Item = Box & {
  id: string;
  kind: Kind;
  label: string;
  fill: string;
  stroke: string;
  color: string;
  weight: number;
  size: number;
  bold: boolean;
  italic: boolean;
  align: "left" | "center" | "right";
  radius: number;
  dash: boolean;
  locked?: boolean;
  icon?: (typeof symbols)[number];
  points?: Pt[];
  group?: string;
  child?: string;
};
export type Side = "n" | "w" | "s" | "e";
export const sides: Side[] = ["n", "e", "s", "w"];
export type Link = {
  id: string;
  from: string;
  to: string;
  start?: Side;
  end?: Side;
  label: string;
  stroke: string;
  weight: number;
  dash: boolean;
  arrow: boolean;
  via?: Pt[];
};
export type Page = { id: string; name: string; items: Item[]; links: Link[] };
export type Snapshot = { id: string; name: string; page: Page };
export type Doc = {
  theme?: Theme;
  snapshots?: Snapshot[];
  name: string;
  pages: Page[];
  version: 1;
};
export const id = () => crypto.randomUUID();
export const palette = [
  ["#ffffff", "#929bad", "#30364a"],
  ["#ede9ff", "#8967f6", "#48289b"],
  ["#e3efff", "#6099ee", "#204780"],
  ["#d9f7ee", "#36b897", "#115f50"],
  ["#fff2cd", "#e5ac38", "#81521b"],
  ["#ffe6e6", "#ee858c", "#963746"],
  ["#fbe4f3", "#db79b5", "#883365"],
  ["#ebeff6", "#8893a8", "#354158"],
];
export const ink = [
  "#242b3d",
  "#6341d8",
  "#3474ca",
  "#138565",
  "#ba7713",
  "#cc4454",
  "#b43986",
  "#69768c",
];
export const themes = {
  Classic: [1, 2, 3, 4, 5],
  Ocean: [2, 3, 7],
  Orchid: [1, 6, 5],
  Mono: [0, 7],
};
export type Theme = keyof typeof themes;

export function themeItem(item: Item, index: number, theme?: Theme): Item {
  if (!theme || item.locked) return item;
  const tones = themes[theme];
  const [fill, stroke, color] = palette[tones[index % tones.length]];
  return { ...item, fill, stroke, color };
}

export function themePage(page: Page, theme?: Theme): Page {
  if (!theme) return page;
  return {
    ...page,
    items: page.items.map((item, index) => themeItem(item, index, theme)),
  };
}

export function themeDocument(doc: Doc, theme: Theme): Doc {
  return {
    ...doc,
    theme,
    pages: doc.pages.map((page) => themePage(page, theme)),
  };
}
export function shape(
  kind: Kind,
  c: Pt,
  label = "",
  tone = kind === "note" ? 4 : kind === "text" ? 0 : 1,
  icon?: Item["icon"],
  w = kind === "diamond"
    ? 156
    : kind === "note"
      ? 138
      : kind === "text"
        ? 140
        : 178,
  h = kind === "diamond"
    ? 102
    : kind === "note"
      ? 130
      : kind === "text"
        ? 44
        : 66,
): Item {
  const [fill, stroke, color] = palette[tone];
  return {
    id: id(),
    kind,
    x: c.x - w / 2,
    y: c.y - h / 2,
    w,
    h,
    label,
    fill,
    stroke,
    color,
    icon,
    size: 16,
    bold: true,
    italic: false,
    align: "center",
    radius: kind === "round" ? 14 : kind === "rect" ? 2 : 0,
    weight: 1.75,
    dash: false,
  };
}
export const link = (
  from: string,
  to: string,
  label = "",
  start?: Side,
  end?: Side,
): Link => ({
  id: id(),
  from,
  to,
  label,
  start,
  end,
  stroke: "#77829b",
  weight: 3,
  arrow: true,
  dash: false,
});
export const blank = (name = "Page 1"): Page => ({
  id: id(),
  name,
  items: [],
  links: [],
});
export function sample(type = "Checkout flow"): Page {
  const p = blank();
  const add = (
    k: Kind,
    x: number,
    y: number,
    l: string,
    t: number,
    ic?: Item["icon"],
    w?: number,
    h?: number,
  ) => p.items.push(shape(k, { x, y }, l, t, ic, w, h));
  const wire = (a: number, b: number, l = "", start?: Side, end?: Side) =>
    p.links.push(link(p.items[a].id, p.items[b].id, l, start, end));
  if (type === "Checkout flow") {
    add("pill", 0, -232, "Start", 3, "play", 136, 52);
    add("round", 0, -114, "Review order", 1, "bag", 204, 72);
    add("diamond", 0, 24, "In stock?", 4, undefined, 178, 118);
    add("round", -217, 150, "Notify customer", 5, "bell", 204, 68);
    add("round", 217, 150, "Process payment", 2, "card", 206, 68);
    add("pill", -217, 263, "On hold", 7, "clock", 154, 52);
    add("pill", 217, 263, "Completed", 3, "check", 178, 52);
    wire(0, 1);
    wire(1, 2);
    wire(2, 3, "No", "w", "n");
    wire(2, 4, "Yes", "e", "n");
    wire(3, 5);
    wire(4, 6);
  } else if (type === "Team structure") {
    add("round", 0, -150, "Team lead", 1, "user");
    ["Design", "Engineering", "Product"].forEach((l, i) => {
      add("round", (i - 1) * 222, 0, l, 2 + i, "user");
      wire(0, i + 1, "", "s", "n");
    });
    ["Research", "Platform", "Analytics"].forEach((l, i) => {
      add("round", (i - 1) * 222, 135, l, 7);
      wire(i + 1, i + 4);
    });
  } else if (type === "System map") {
    add("pill", -245, 0, "Browser", 3, "globe");
    add("round", 0, 0, "API", 1, "server");
    add("db", 245, -90, "Database", 2, undefined, 154, 112);
    add("db", 245, 90, "Cache", 4, undefined, 154, 112);
    wire(0, 1);
    wire(1, 2, "", "e", "w");
    wire(1, 3, "", "e", "w");
  } else if (type === "Mind map") {
    add("ellipse", 0, 0, "Big idea", 1, undefined, 166, 96);
    ["People", "Tools", "Goals", "Research"].forEach((l, i) => {
      add("round", i < 2 ? -245 : 245, (i % 2 ? 1 : -1) * 100, l, i + 2);
      wire(0, i + 1, "", i < 2 ? "w" : "e", i < 2 ? "e" : "w");
    });
  }
  return p;
}
export const center = (b: Box) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
export function bounds(items: Box[]): Box {
  if (!items.length) return { x: -300, y: -230, w: 600, h: 460 };
  const x = Math.min(...items.map((n) => n.x)),
    y = Math.min(...items.map((n) => n.y));
  return {
    x,
    y,
    w: Math.max(...items.map((n) => n.x + n.w)) - x,
    h: Math.max(...items.map((n) => n.y + n.h)) - y,
  };
}
// Measure from pointer-down, since edge grips sit outside the shape.
export function resizeSide(b: Box, side: Side, delta: Pt): Box {
  const { x, y, w, h } = b;
  switch (side) {
    case "w": {
      const width = Math.max(20, w - delta.x);
      return { x: x + w - width, y, w: width, h };
    }
    case "e":
      return { x, y, w: Math.max(20, w + delta.x), h };
    case "n": {
      const height = Math.max(18, h - delta.y);
      return { x, y: y + h - height, w, h: height };
    }
    case "s":
      return { x, y, w, h: Math.max(18, h + delta.y) };
  }
}

export function ports(n: Box, s: Side): Pt {
  const a = center(n);
  return {
    x: s === "w" ? n.x : s === "e" ? n.x + n.w : a.x,
    y: s === "n" ? n.y : s === "s" ? n.y + n.h : a.y,
  };
}
export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
export const lerp = (a: Pt, b: Pt, t: number) => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});
export function route(a: Item, b: Item, l: Link) {
  const x = center(a),
    y = center(b),
    dx = y.x - x.x,
    dy = y.y - x.y;
  const horizontal = Math.abs(dx) > Math.abs(dy);
  const start =
    l.start ?? (horizontal ? (dx > 0 ? "e" : "w") : dy > 0 ? "s" : "n");
  const end = l.end ?? (horizontal ? (dx > 0 ? "w" : "e") : dy > 0 ? "n" : "s");
  const p = ports(a, start),
    q = ports(b, end);
  const h = "ew".includes(start),
    v = "ew".includes(end);
  const mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  const pts = [p];
  if (h !== v) pts.push(h ? { x: q.x, y: p.y } : { x: p.x, y: q.y });
  else if (h) pts.push({ x: mid.x, y: p.y }, { x: mid.x, y: q.y });
  else pts.push({ x: p.x, y: mid.y }, { x: q.x, y: mid.y });
  pts.push(q);
  return pts.filter((p, i) => !i || dist(p, pts[i - 1]) > 0.01);
}
export function segments(ps: Pt[]) {
  return ps.slice(1).map((b, i) => ({ a: ps[i], b, length: dist(ps[i], b) }));
}
export function nearest(p: Pt, ps: Pt[]) {
  return Math.min(
    ...segments(ps).map(({ a, b, length }) =>
      dist(
        p,
        lerp(
          a,
          b,
          Math.max(
            0,
            Math.min(
              1,
              ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) /
                (length ** 2 || 1),
            ),
          ),
        ),
      ),
    ),
  );
}
export function curve(ps: Pt[]) {
  if (ps.length < 2) return "";
  let path = "M" + ps[0].x + " " + ps[0].y;
  ps.slice(1, -1).forEach((p, i) => {
    const a = ps[i],
      b = ps[i + 2],
      r = Math.min(14, dist(a, p) / 2, dist(p, b) / 2);
    const u = lerp(p, a, r / (dist(a, p) || 1)),
      v = lerp(p, b, r / (dist(p, b) || 1));
    path +=
      " L" + u.x + " " + u.y + " Q" + p.x + " " + p.y + " " + v.x + " " + v.y;
  });
  const last = ps.at(-1)!;
  return path + " L" + last.x + " " + last.y;
}
export function layout(page: Page, dir = "TB") {
  const g = new dagre.graphlib.Graph();
  g.setGraph({
    rankdir: dir,
    nodesep: 64,
    ranksep: 74,
    marginx: 20,
    marginy: 20,
  });
  g.setDefaultEdgeLabel(() => ({}));
  page.items.forEach((n) => g.setNode(n.id, { width: n.w, height: n.h }));
  page.links.forEach((e) => g.setEdge(e.from, e.to));
  dagre.layout(g);
  return {
    ...page,
    items: page.items.map((n) => {
      const p = g.node(n.id);
      return n.locked
        ? n
        : { ...n, x: Math.round(p.x - n.w / 2), y: Math.round(p.y - n.h / 2) };
    }),
    links: page.links.map((e) => ({
      ...e,
      via: undefined,
      start: undefined,
      end: undefined,
    })),
  };
}
export function split(p: Page, n: Item, l: Link, gridSize?: number): Page {
  const { via, ...plain } = l;
  const a = p.items.find((i) => i.id === l.from)!,
    b = p.items.find((i) => i.id === l.to)!;
  const u = center(a),
    v = center(b),
    horizontal = Math.abs(u.x - v.x) > Math.abs(u.y - v.y);
  const axis = horizontal ? "x" : "y",
    size = horizontal ? "w" : "h";
  const sign = Math.sign(v[axis] - u[axis]) || 1;
  const gap = Math.abs(v[axis] - u[axis]) - (a[size] + b[size]) / 2;
  const space = Math.max(0, n[size] + 88 - gap);
  const extra = gridSize ? Math.ceil(space / gridSize) * gridSize : space;
  const middle = {
    ...n,
    [axis]:
      u[axis] +
      sign * (a[size] / 2 + Math.max(44, (gap - n[size]) / 2) + n[size] / 2) -
      n[size] / 2,
  };
  if (horizontal && Math.abs(u.y - v.y) < 2) middle.y = u.y - n.h / 2;
  if (!horizontal && Math.abs(u.x - v.x) < 2) middle.x = u.x - n.w / 2;
  if (gridSize) Object.assign(middle, snapPoint(middle, gridSize));
  const items = p.items
    .filter((i) => i.id !== n.id)
    .map((i) =>
      !i.locked && (center(i)[axis] - v[axis]) * sign >= 0
        ? { ...i, [axis]: i[axis] + extra * sign }
        : i,
    );
  return {
    ...p,
    items: [...items, middle],
    links: [
      ...p.links.filter((e) => e.id !== l.id),
      { ...plain, to: n.id, end: undefined },
      { ...plain, id: id(), from: n.id, start: undefined, label: "" },
    ],
  };
}
export function remove(p: Page, ids: string[]) {
  const gone = new Set(
    p.items.filter((i) => ids.includes(i.id) && !i.locked).map((i) => i.id),
  );
  let links = p.links.filter(
    (l) => !ids.includes(l.id) && !gone.has(l.from) && !gone.has(l.to),
  );
  if (gone.size === 1) {
    const ins = p.links.filter((l) => gone.has(l.to)),
      outs = p.links.filter((l) => gone.has(l.from));
    if (
      ins.length === 1 &&
      outs.length === 1 &&
      ins[0].from !== outs[0].to &&
      !links.some((l) => l.from === ins[0].from && l.to === outs[0].to)
    )
      links.push({
        ...ins[0],
        to: outs[0].to,
        end: outs[0].end,
        label: ins[0].label || outs[0].label,
      });
  }
  return { ...p, items: p.items.filter((i) => !gone.has(i.id)), links };
}
