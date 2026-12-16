import {
  useEffect,
  useMemo,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import { createRoot } from "react-dom/client";
import {
  MousePointer2,
  Hand,
  Square,
  Circle,
  Waypoints,
  Pencil,
  Type,
  StickyNote,
  Undo2,
  Redo2,
  CloudCheck,
  Sparkles,
  Play,
  Download,
  ChevronDown,
  Plus,
  Minus,
  Maximize,
  Keyboard,
  Layers,
  Shapes,
  LayoutTemplate,
  Settings2,
  X,
  FilePlus,
  Copy,
  Trash2,
  RefreshCw,
  FolderOpen,
  Check,
  File,
  PenLine,
  Workflow,
  Network,
  Server,
  BrainCircuit,
} from "lucide-react";
import {
  type Item,
  type Page,
  type Link,
  type Pt,
  type Box,
  type Kind,
  type Side,
  shape,
  sample,
  layout,
  split,
  remove,
  curve,
  link,
  center,
  ports,
  resizeSide,
  id,
  names,
  bounds,
  nearest,
  dist,
  sides,
} from "./model";
import { Library, Inspector } from "./panels";
import { useEditor, restore } from "./store";
import {
  History,
  ChevronsRight,
  Pause,
  FolderTree,
  Route,
  ChevronRight,
  ChevronLeft,
} from "lucide-react";
import { Detail, VisualHistory } from "./details";
import { routes, nest, ancestry, tour, recognize } from "./features";
import { Edge, NodeArt } from "./art";
import { duplicatePage, deletePage } from "./pages";
import {
  gridDelta,
  gridKey,
  loadGrid,
  newGridBox,
  resizeOnGrid,
  snapPoint,
} from "./grid";
import { save, parse } from "./files";
import "@fontsource-variable/inter";
import "./style.css";

const tools = [
  ["select", MousePointer2, "Select", "V"],
  ["hand", Hand, "Pan", "H"],
  ["rect", Square, "Rectangle", "R"],
  ["ellipse", Circle, "Ellipse", "O"],
  ["connect", Waypoints, "Connector", "C"],
  ["pen", Pencil, "Pencil", "P"],
  ["text", Type, "Text", "T"],
  ["note", StickyNote, "Note", "N"],
] as const;
const templates = [
  "Blank page",
  "Checkout flow",
  "Team structure",
  "System map",
  "Mind map",
];
type Gesture = {
  mode: string;
  start: Pt;
  ids: string[];
  origin: Pt;
  node?: Item;
  side?: Side;
  corner?: number;
  grip?: Side;
  points?: Pt[];
  draft?: Page;
  insert?: Link;
};
const corners = (b: Box) => [
  [b.x, b.y],
  [b.x + b.w, b.y],
  [b.x + b.w, b.y + b.h],
  [b.x, b.y + b.h],
];
const box = (a: Pt, b: Pt) => ({
  x: Math.min(a.x, b.x),
  y: Math.min(a.y, b.y),
  w: Math.abs(a.x - b.x),
  h: Math.abs(a.y - b.y),
});
const point = (e: { clientX: number; clientY: number }) => ({
  x: e.clientX,
  y: e.clientY,
});
const has = (p: Pt, b: Box, d = 0) =>
  p.x >= b.x - d &&
  p.y >= b.y - d &&
  p.x <= b.x + b.w + d &&
  p.y <= b.y + b.h + d;
const androidBridge = (
  window as Window & { DrawAsProAndroid?: { checkUpdates?: () => void } }
).DrawAsProAndroid;
const android = !!androidBridge;
function App() {
  const { doc, commit, history, edit, past, future, status } = useEditor();

  const [flow, setFlow] = useState(false);
  const [pid, pageId] = useState(doc.pages[0].id),
    base = doc.pages.find((p) => p.id === pid) || doc.pages[0];
  const [draft, setDraft] = useState<Page>(),
    [preview, showPreview] = useState<Page>(),
    page = preview || draft || base;
  const [sel, select] = useState<string[]>(
      base.items[1] ? [base.items[1].id] : [],
    ),
    [tool, choose] = useState("select");
  const [menu, open] = useState(""),
    [editing, label] = useState(""),
    [focus, focusOn] = useState(false);
  const [settings, setSettings] = useState(loadGrid);
  const { dots: grid, snap, size: gridSize } = settings;
  useEffect(() => {
    try {
      localStorage.setItem(gridKey, JSON.stringify(settings));
    } catch {
      // Editing remains available without persistent preferences.
    }
  }, [settings]);
  const [present, play] = useState(false);
  const [view, camera] = useState({ x: 0, y: 0, z: 1 }),
    [marquee, mark] = useState<Box>(),
    [wire, line] = useState<Pt[]>(),
    [hot, highlight] = useState(""),
    [hover, over] = useState(""),
    [space, hold] = useState(false);
  const svg = useRef<SVGSVGElement>(null),
    file = useRef<HTMLInputElement>(null),
    gesture = useRef<Gesture | null>(null),
    clipboard = useRef<Page | null>(null);
  const nodes = new Map(page.items.map((n) => [n.id, n]));
  const paths = useMemo(() => routes(page), [page]);
  const [deep, detail] = useState(false),
    [pin, pinning] = useState(false),
    [index, stepTo] = useState(-1);
  const cameras = useRef(new Map<string, typeof view>());
  const trail = ancestry(doc, base),
    single = sel.length === 1 ? nodes.get(sel[0]) : undefined,
    edgeSelected = base.links.find((l) => sel.length === 1 && sel[0] === l.id),
    suggest = single && !single.locked ? recognize(single) : undefined;
  const order = useMemo(() => tour(base), [base]);
  function enter(n: Item) {
    if (n.locked && !n.child) return;
    const result = nest(doc, base, n);
    if (result.doc !== doc) commit(result.doc);
    go(result.page);
  }
  function updateEdge(via?: Pt[]) {
    if (edgeSelected)
      edit({
        ...base,
        links: base.links.map((l) => (l === edgeSelected ? { ...l, via } : l)),
      });
    pinning(false);
  }
  useEffect(() => {
    if (view.z >= 1.55) detail(true);
    if (view.z <= 1.28) detail(false);
  }, [view.z]);
  useEffect(() => {
    pinning(false);
  }, [edgeSelected?.id]);
  useEffect(() => {
    stepTo(-1);
  }, [present, base.id]);

  const world = (e: { clientX: number; clientY: number }) => {
    const b = svg.current!.getBoundingClientRect();
    return {
      x: (e.clientX - b.left - view.x) / view.z,
      y: (e.clientY - b.top - view.y) / view.z,
    };
  };
  function fit(p = page) {
    const { width, height } = svg.current!.getBoundingClientRect(),
      landscape = android && !present && width >= 550 && height <= 520,
      b = bounds([
        ...p.items,
        ...p.links.flatMap(
          (l) => l.via?.map((v) => ({ ...v, w: 1, h: 1 })) || [],
        ),
      ]),
      c = center(b);
    const z = Math.max(
      0.02,
      Math.min(
        present ? 1.6 : 1.12,
        (width - (present ? 64 : landscape ? 218 : width > 900 ? 192 : 44)) /
          b.w,
        (height -
          (present
            ? 110
            : landscape
              ? Math.min(height * 0.65, 156)
              : width <= 900
                ? 306
                : 208)) /
          b.h,
      ),
    );
    camera({
      x: width / 2 - c.x * z,
      y:
        height / 2 -
        c.y * z +
        (present || landscape ? 0 : width <= 900 ? -38 : 0),
      z,
    });
  }
  useLayoutEffect(() => {
    const saved = cameras.current.get(base.id);
    if (saved && !preview && !present) {
      camera(saved);
      cameras.current.delete(base.id);
    } else fit();
    const resize = () =>
      fit(useEditor.getState().doc.pages.find((q) => q.id === base.id) || base);
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [base.id, preview, present]);
  function zoom(factor: number, at?: Pt) {
    const b = svg.current!.getBoundingClientRect(),
      x = at?.x ?? b.width / 2,
      y = at?.y ?? b.height / 2;
    const z = Math.max(0.02, Math.min(5, view.z * factor));
    camera({
      x: x - ((x - view.x) * z) / view.z,
      y: y - ((y - view.y) * z) / view.z,
      z,
    });
  }
  const pinch = useRef<{ anchor: Pt; span: number; scale: number } | null>(
    null,
  );
  function twoFingers(touches: React.TouchList) {
    const [a, b] = [touches[0], touches[1]];
    return {
      clientX: (a.clientX + b.clientX) / 2,
      clientY: (a.clientY + b.clientY) / 2,
      span: Math.max(1, dist(point(a), point(b))),
    };
  }
  function reset() {
    gesture.current = null;
    setDraft(undefined);
    line(undefined);
    mark(undefined);
    highlight("");
    over("");
  }
  function clear() {
    reset();
    choose("select");
    open("");
    select([]);
    label("");
    focusOn(false);
    showPreview(undefined);
    play(false);
  }
  function go(p: Page) {
    if (!present && !preview) cameras.current.set(base.id, view);
    clear();
    pageId(p.id);

    fit(p);
  }
  function travel(redo: boolean) {
    const previous = base;
    history(redo);
    select([]);
    const pages = useEditor.getState().doc.pages;
    const after = pages.find((p) => p.id === previous.id);
    const restored = pages.find((p) => !doc.pages.some((q) => p.id === q.id));
    if (restored || !after) {
      go(restored ?? pages[0]);
      return;
    }
    if (after && after !== previous) fit(after);
  }
  function changePage(action: "delete" | "duplicate") {
    open("");
    if (action === "delete") {
      const note = base.items.some((n) => n.child)
        ? " Nested pages will be kept as separate pages."
        : "";
      if (
        doc.pages.length === 1 ||
        !confirm(
          'Delete "' +
            base.name +
            '" and its saved snapshots?' +
            note +
            " You can undo this.",
        )
      )
        return;
    }
    const result =
      action === "delete" ? deletePage(doc, base) : duplicatePage(doc, base);
    if (!result) return;
    commit(result.doc);
    go(result.page);
  }
  function add(t = "Blank page") {
    const p = sample(t);
    p.name = t === "Blank page" ? "Page " + (doc.pages.length + 1) : t;
    commit({ ...doc, pages: [...doc.pages, p] });
    go(p);
  }
  const delet = () => {
    edit(remove(base, sel));
    select([]);
  };
  function copy() {
    const items = base.items.filter((n) => sel.includes(n.id));
    if (items.length)
      clipboard.current = {
        ...base,
        items,
        links: base.links.filter(
          (l) => sel.includes(l.from) && sel.includes(l.to),
        ),
      };
  }
  function paste() {
    const c = clipboard.current;
    if (!c) return;
    const offset = snap ? Math.max(32, gridSize) : 32;
    const delta = { x: offset, y: offset };
    const shift = snap ? gridDelta(c.items[0], delta, gridSize) : delta;
    const ids = new Map(c.items.map((n) => [n.id, id()]));
    const items = c.items.map((n) => ({
      ...n,
      child: undefined,
      id: ids.get(n.id)!,
      x: n.x + shift.x,
      y: n.y + shift.y,
      locked: false,
    }));
    const links = c.links.map((l) => ({
      ...l,
      via: l.via?.map((p) => ({ x: p.x + shift.x, y: p.y + shift.y })),
      id: id(),
      from: ids.get(l.from)!,
      to: ids.get(l.to)!,
    }));
    edit({
      ...base,
      items: [...base.items, ...items],
      links: [...base.links, ...links],
    });
    select(items.map((n) => n.id));
    clipboard.current = { ...c, items, links };
  }
  const duplicate = () => {
    copy();
    paste();
  };
  const near = (p: Pt, skip = "", radius = 14) => {
    let best = radius / view.z,
      hit: Link | undefined;
    for (const { l, ps } of paths) {
      if (l.from === skip || l.to === skip) continue;
      const d = nearest(p, ps);
      if (d < best) {
        best = d;
        hit = l;
      }
    }
    return hit;
  };
  function place(n: Item, on?: Link) {
    if (snap) n = { ...n, ...newGridBox(n, gridSize) };
    const result = on
      ? split(base, n, on, snap ? gridSize : undefined)
      : { ...base, items: [...base.items, n] };
    edit(result);
    if (on) fit(result);
    select([n.id]);
    choose("select");
    if (n.kind === "text" || n.kind === "note") label(n.id);
  }
  const find = (p: Pt, skip = "") =>
    [...base.items]
      .reverse()
      .find((n) => n.id !== skip && has(p, n, 9 / view.z));
  function down(e: PointerEvent<SVGSVGElement>) {
    open("");
    if (present || preview || gesture.current || e.button === 2) return;
    const el = e.target as Element,
      attr = (k: string) =>
        el.closest("[data-" + k + "]")?.getAttribute("data-" + k);
    const node = nodes.get(attr("node") || ""),
      side = attr("side") as Side,
      corner = attr("corner"),
      grip = attr("resize") as Side | undefined,
      edge =
        e.pointerType === "touch" && !node
          ? (near(world(e), "", 22)?.id ?? attr("edge"))
          : attr("edge");
    const start = world(e),
      g: Gesture = { mode: "box", start, origin: point(e), ids: sel };
    if (pin && edgeSelected) {
      if (!node)
        updateEdge([
          ...(edgeSelected.via || []),
          snap ? snapPoint(start, gridSize) : start,
        ]);
      return;
    }
    if (space || tool === "hand" || e.button === 1) g.mode = "pan";
    else if (node && (side || tool === "connect")) {
      g.mode = "wire";
      g.node = node;
      g.side =
        side ||
        [...sides].sort(
          (a, b) => dist(start, ports(node, a)) - dist(start, ports(node, b)),
        )[0];
      select([node.id]);
    } else if (tool === "pen") {
      g.mode = "pen";
      g.points = [start];
      g.node = shape("pen", start);
    } else if (Object.hasOwn(names, tool)) {
      g.mode = "create";
      g.node = shape(tool as Kind, start);
    } else if (node) {
      const ids = e.shiftKey
        ? sel.includes(node.id)
          ? sel.filter((i) => i !== node.id)
          : [...sel, node.id]
        : sel.includes(node.id)
          ? sel
          : [node.id];
      select(ids);
      g.ids = ids;
      g.node = node;
      g.mode = grip || corner ? "resize" : "move";
      g.grip = grip;
      g.corner = Number(corner);
      if (node.locked || !ids.includes(node.id)) return;
    } else if (edge) {
      select([edge]);
      return;
    } else if (!e.shiftKey) {
      select([]);
      g.ids = [];
    }
    gesture.current = g;
    svg.current!.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent<SVGSVGElement>) {
    const g = gesture.current,
      p = world(e);
    if (!g) {
      over(
        (e.target as Element)
          .closest("[data-node]")
          ?.getAttribute("data-node") || "",
      );
      return;
    }
    const { mode, start, origin, node: n, ids } = g;
    if (mode === "pan") {
      camera((v) => ({
        ...v,
        x: v.x + e.clientX - origin.x,
        y: v.y + e.clientY - origin.y,
      }));
      g.origin = point(e);
      return;
    }
    if (mode === "wire") {
      line([ports(n!, g.side!), p]);
      highlight(find(p, n!.id)?.id || "");
      return;
    }
    const horizontal = g.grip === "w" || g.grip === "e";
    const distance = g.grip
      ? Math.abs(horizontal ? p.x - start.x : p.y - start.y)
      : dist(start, p);
    if (distance * view.z < 3 && !g.draft) return;
    const b = box(start, p);
    if (mode === "box") {
      mark(b);
      select([
        ...new Set([
          ...ids,
          ...base.items.filter((n) => has(center(n), b)).map((n) => n.id),
        ]),
      ]);
      return;
    }
    if (!n) return;
    const delta = { x: p.x - start.x, y: p.y - start.y };
    if (mode === "move") {
      const { x: dx, y: dy } = gridDelta(n, delta, snap ? gridSize : 1);
      g.draft = {
        ...base,
        items: base.items.map((i) =>
          !i.locked && ids.includes(i.id)
            ? { ...i, x: i.x + dx, y: i.y + dy }
            : i,
        ),
      };
      g.insert =
        ids.length === 1 &&
        !base.links.some((l) => l.from === n.id || l.to === n.id)
          ? near({ x: center(n).x + dx, y: center(n).y + dy }, n.id)
          : undefined;
      highlight(g.insert?.id || "");
    } else if (mode === "resize") {
      let size: Box;
      if (snap) {
        const cornerSides: Side[][] = [
          ["w", "n"],
          ["e", "n"],
          ["e", "s"],
          ["w", "s"],
        ];
        size = resizeOnGrid(
          n,
          g.grip ? [g.grip] : cornerSides[g.corner!],
          delta,
          gridSize,
        );
      } else if (g.grip) {
        size = resizeSide(n, g.grip, delta);
      } else {
        const [x, y] = corners(n)[(g.corner! + 2) % 4];
        const q = box({ x, y }, p);
        size = { ...q, w: Math.max(q.w, 20), h: Math.max(q.h, 18) };
      }
      g.draft = {
        ...base,
        items: base.items.map((i) => (i.id === n.id ? { ...n, ...size } : i)),
      };
    } else if (mode === "create") {
      const size = snap
        ? newGridBox(
            box(snapPoint(start, gridSize), snapPoint(p, gridSize)),
            gridSize,
          )
        : { ...b, w: Math.max(b.w, 24), h: Math.max(b.h, 20) };
      g.draft = {
        ...base,
        items: [...base.items, { ...n, ...size }],
      };
    } else if (mode === "pen") {
      const ps = g.points!;
      ps.push(p);
      const q = bounds(ps.map((v) => ({ ...v, w: 1, h: 1 })));
      g.draft = {
        ...base,
        items: [
          ...base.items,
          {
            ...n,
            ...q,
            weight: 3,
            points: ps.map((v) => ({
              x: (v.x - q.x) / q.w,
              y: (v.y - q.y) / q.h,
            })),
          },
        ],
      };
    }
    setDraft(g.draft);
  }
  function up(e: PointerEvent<SVGSVGElement>) {
    const g = gesture.current;
    if (!g) return;
    const p = world(e),
      n = g.node;
    if (n && g.mode === "wire") {
      const to = find(p, n.id);
      if (to) {
        const end = [...sides].sort(
          (a, b) => dist(p, ports(to, a)) - dist(p, ports(to, b)),
        )[0];
        const l = link(
          n.id,
          to.id,
          "",
          g.side,
          dist(p, ports(to, end)) < 18 / view.z ? end : undefined,
        );
        edit({ ...base, links: [...base.links, l] });
        select([l.id]);
        choose("select");
      }
    } else if (n && g.mode === "create")
      place(g.draft?.items.at(-1) || n, g.draft ? undefined : near(p));
    else if (g.draft) {
      const result = g.insert
        ? split(
            base,
            g.draft.items.find((i) => i.id === n!.id)!,
            g.insert,
            snap ? gridSize : undefined,
          )
        : g.draft;
      edit(result);
      if (g.insert) fit(result);
      if (g.mode === "pen") {
        const stroke = result.items.at(-1)!;
        select(recognize(stroke) ? [stroke.id] : []);
      }
    }
    reset();
  }
  function rename(key: string, value: string) {
    const update = <T extends Item | Link>(i: T) =>
      i.id === key ? { ...i, label: value } : i;
    edit({
      ...base,
      items: base.items.map(update),
      links: base.links.map(update),
    });
    label("");
  }
  useEffect(() => {
    function androidBack(e: Event) {
      if (editing) (document.activeElement as HTMLElement)?.blur();
      else if (menu) open("");
      else if (present || preview || focus || sel.length || tool !== "select")
        clear();
      else if (trail.length > 1) go(trail.at(-2)!);
      else return;
      e.preventDefault();
    }
    window.addEventListener("drawaspro-back", androidBack);
    return () => window.removeEventListener("drawaspro-back", androidBack);
  });
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === "Escape" && menu) {
        open("");
        return;
      }
      if ((e.target as Element).matches("input,textarea,select")) return;
      const k = e.key.toLowerCase(),
        ctrl = e.ctrlKey || e.metaKey;
      if (k === "escape") {
        pinning(false);
        clear();
        return;
      }
      if (
        k === "g" &&
        !ctrl &&
        !e.altKey &&
        !menu &&
        !preview &&
        !gesture.current &&
        !e.repeat
      ) {
        setFlow((v) => !v);
        return;
      }
      if (present && ["arrowdown", "arrowup", " "].includes(k)) {
        e.preventDefault();
        stepTo((i) =>
          Math.max(
            -1,
            Math.min(order.length - 1, i + (k === "arrowup" ? -1 : 1)),
          ),
        );
        return;
      }
      if (present && ["arrowleft", "arrowright"].includes(k)) {
        const next =
          doc.pages[doc.pages.indexOf(base) + (k === "arrowright" ? 1 : -1)];
        if (next) pageId(next.id);
        return;
      }
      if (present || preview || gesture.current) return;
      if (menu && menu !== "design" && menu !== "canvas") return;
      if (menu && k !== " ") open("");
      if (!ctrl && ["s", "l", ","].includes(k)) {
        open(k === "s" ? "shapes" : k === "l" ? "layers" : "canvas");
        return;
      }
      if (k === "f" && sel.length && !ctrl) focusOn(!focus);
      if (k === "enter" && ctrl && single) {
        enter(single);
        return;
      }
      if (k === "backspace" && e.altKey && trail.length > 1) {
        e.preventDefault();
        go(trail.at(-2)!);
        return;
      }
      if (ctrl) {
        if (!["z", "y", "a", "c", "v", "d", "s"].includes(k)) return;
        e.preventDefault();
        if (k === "z" || k === "y") {
          travel(k === "y" || e.shiftKey);
        }
        if (k === "a") select(base.items.map((n) => n.id));
        if (k === "c") copy();
        if (k === "v") paste();
        if (k === "d" && sel.some((i) => nodes.has(i))) duplicate();
        if (k === "s") void save(doc, base, "json");
        return;
      }
      if (k === " ") {
        e.preventDefault();
        hold(true);
      }
      if (k === "delete" || k === "backspace") delet();
      if (k === "enter" && sel[0] && !nodes.get(sel[0])?.locked) label(sel[0]);
      if (k === "0") fit();
      if (k.startsWith("arrow")) {
        e.preventDefault();
        const anchor = base.items.find((i) => sel.includes(i.id) && !i.locked);
        if (!anchor) return;
        const step = (snap ? gridSize : 1) * (e.shiftKey ? 10 : 1);
        const delta = {
          x: step * (k === "arrowright" ? 1 : k === "arrowleft" ? -1 : 0),
          y: step * (k === "arrowdown" ? 1 : k === "arrowup" ? -1 : 0),
        };
        const shift = snap ? gridDelta(anchor, delta, gridSize) : delta;
        edit({
          ...base,
          items: base.items.map((i) =>
            sel.includes(i.id) && !i.locked
              ? {
                  ...i,
                  x: i.x + shift.x,
                  y: i.y + shift.y,
                }
              : i,
          ),
        });
      }
      const t = tools.find((t) => t[3].toLowerCase() === k);
      if (t) choose(t[0]);
    }
    const release = () => hold(false);
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", release);
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", release);
      window.removeEventListener("blur", release);
    };
  });
  const current =
    nodes.get(editing) || page.links.find((l) => l.id === editing);
  const loc =
    current &&
    ("kind" in current
      ? center(current)
      : center(bounds([nodes.get(current.from)!, nodes.get(current.to)!])));
  const related = new Set([
    ...sel,
    ...page.links
      .filter((l) => sel.includes(l.from) || sel.includes(l.to))
      .flatMap((l) => [l.from, l.to, l.id]),
  ]);
  const dim = (key: string) =>
    present && order[index]
      ? key === order[index] ||
        page.links.some((l) => l.id === key && l.to === order[index])
        ? 1
        : 0.17
      : focus && sel.length && !related.has(key)
        ? 0.13
        : 1;
  const z = view.z,
    // At very small scales show major dots only, without changing the snap interval.
    step = gridSize * Math.ceil(2 / (gridSize * z)),
    show = !preview && !present;
  const active = gesture.current;
  const aligned =
    snap &&
    draft &&
    active?.node &&
    (active.mode === "move" || active.mode === "create")
      ? nodes.get(active.node.id)
      : undefined;
  const popup = (m: string) => open(menu === m ? "" : m);
  const flowControl = (
    <button
      className={"flowControl " + (flow ? "on" : "")}
      aria-pressed={flow}
      aria-label="Animate flow"
      title={flow ? "Stop flow (G)" : "Animate flow (G)"}
      disabled={!!preview}
      onClick={() => {
        open("");
        setFlow((v) => !v);
      }}
    >
      {flow ? <Pause /> : <ChevronsRight />}
      <span>Flow</span>
    </button>
  );
  const cleanup = (dir = "TB") => {
    select([]);
    choose("select");
    showPreview(layout(base, dir));
  };
  return (
    <main className={(android ? "android " : "") + (present ? "present" : "")}>
      {!present && (
        <header>
          <div className="island document">
            <div className="brand">
              <img src="./mark.svg" />
              <span>
                DrawAs<b>Pro</b>
              </span>
            </div>

            <div className="relative">
              <button
                className="title"
                onClick={() => popup("file")}
                title="Document menu"
              >
                <span>{doc.name}</span>
                <ChevronDown size={14} />
              </button>
              {menu === "file" && (
                <div className="popup">
                  <button
                    onClick={() => {
                      const name = prompt("Diagram name", doc.name);
                      if (name?.trim()) commit({ ...doc, name });
                      open("");
                    }}
                  >
                    <PenLine />
                    Rename
                  </button>
                  <button onClick={() => add()}>
                    <FilePlus />
                    New blank page
                  </button>
                  <button
                    onClick={() => {
                      open("");
                      file.current?.click();
                    }}
                  >
                    <FolderOpen />
                    Open JSON
                  </button>
                  {androidBridge?.checkUpdates && (
                    <button
                      onClick={() => {
                        open("");
                        androidBridge.checkUpdates?.();
                      }}
                    >
                      <RefreshCw />
                      Check for updates
                    </button>
                  )}
                </div>
              )}
            </div>
            <input
              hidden
              ref={file}
              type="file"
              accept=".json"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                try {
                  const d = parse(await f.text());
                  commit(d);
                  go(d.pages[0]);
                } catch {
                  alert("Invalid DrawAsPro file");
                }
              }}
            />
            <span className="saved" title="Local browser storage">
              <CloudCheck size={17} />
              {status}
            </span>
          </div>
          <div className="island actions">
            <button
              title="Visual history"
              disabled={!!preview}
              onClick={() => open("history")}
            >
              <History />
            </button>
            <button
              title="Undo"
              disabled={!past.length || !!preview}
              onClick={() => {
                travel(false);
              }}
            >
              <Undo2 />
            </button>
            <button
              title="Redo"
              disabled={!future.length || !!preview}
              onClick={() => {
                travel(true);
              }}
            >
              <Redo2 />
            </button>
            <i className="divider" />
            {flowControl}
            <button
              className="magic"
              title="Magic cleanup"
              disabled={!base.items.length}
              onClick={() => {
                open("");
                cleanup();
              }}
            >
              <Sparkles />
              <span>Magic cleanup</span>
            </button>
            <button
              className="outline"
              title="Present"
              onClick={() => {
                clear();
                play(true);
              }}
            >
              <Play size={16} />
              <span>Present</span>
            </button>
            <div className="relative">
              <button
                className="primary"
                title="Export"
                disabled={!!preview}
                onClick={() => popup("export")}
              >
                <Download />
                <span>Export</span>
                <ChevronDown size={14} />
              </button>
              {menu === "export" && (
                <div className="popup end">
                  {["svg", "png", "pdf", "json"].map((t) => (
                    <button
                      key={t}
                      onClick={() => {
                        open("");
                        save(doc, base, t).catch(() =>
                          alert("Export failed. Try SVG or JSON."),
                        );
                      }}
                    >
                      {t.toUpperCase()}
                      {t === "json" ? " · Editable file" : ""}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </header>
      )}
      <div className="workspace">
        {show && ["shapes", "layers"].includes(menu) && (
          <div inert={!!preview}>
            <Library
              layers={menu === "layers"}
              close={() => open("")}
              p={page}
              sel={sel}
              select={(ids) => {
                select(ids);
                choose("select");
                open("");
                const n = nodes.get(ids[0]);
                if (n) {
                  const c = center(n),
                    b = svg.current!.getBoundingClientRect();
                  camera({
                    ...view,
                    x: b.width / 2 - c.x * view.z,
                    y: b.height / 2 - c.y * view.z,
                  });
                }
              }}
              tool={tool}
              choose={(k) => {
                choose(k);
                open("");
              }}
              templates={() => open("templates")}
              lock={(n) =>
                edit({
                  ...base,
                  items: base.items.map((i) =>
                    i === n ? { ...i, locked: !i.locked } : i,
                  ),
                })
              }
            />
          </div>
        )}
        <section className="stage">
          <svg
            className="board"
            ref={svg}
            style={{
              cursor:
                space || tool === "hand"
                  ? "grab"
                  : tool === "select"
                    ? "default"
                    : "crosshair",
            }}
            onPointerDown={down}
            onTouchStart={(e) => {
              if (e.touches.length !== 2) return;
              reset();
              const mid = twoFingers(e.touches);
              pinch.current = {
                anchor: world(mid),
                span: mid.span,
                scale: view.z,
              };
            }}
            onTouchMove={(e) => {
              const start = pinch.current;
              if (!start || e.touches.length !== 2) return;
              const mid = twoFingers(e.touches);
              const b = e.currentTarget.getBoundingClientRect();
              const z = Math.max(
                0.02,
                Math.min(5, (start.scale * mid.span) / start.span),
              );
              camera({
                x: mid.clientX - b.left - start.anchor.x * z,
                y: mid.clientY - b.top - start.anchor.y * z,
                z,
              });
            }}
            onTouchEnd={() => {
              pinch.current = null;
            }}
            onTouchCancel={() => {
              pinch.current = null;
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              if (!show) return;
              const n = find(world(e)),
                l = near(world(e));
              choose("select");
              select(n ? [n.id] : l ? [l.id] : []);
              open(n || l ? "design" : "canvas");
            }}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={reset}
            onPointerLeave={() => over("")}
            onDoubleClick={(e) => {
              if (!show || tool !== "select") return;
              const p = world(e),
                n = find(p);
              if (n?.locked) return;
              const key =
                n?.id ||
                (e.target as Element)
                  .closest("[data-edge]")
                  ?.getAttribute("data-edge") ||
                near(p)?.id;
              if (key) {
                select([key]);
                label(key);
              } else place(shape("text", p));
            }}
            onDragOver={(e) => {
              if (!show) return;
              e.preventDefault();
              highlight(near(world(e))?.id || "");
            }}
            onDragLeave={() => highlight("")}
            onDrop={(e) => {
              e.preventDefault();
              highlight("");
              open("");
              const k = e.dataTransfer.getData("application/draw") as Kind;
              if (show && Object.hasOwn(names, k))
                place(shape(k, world(e)), near(world(e)));
            }}
            onWheel={(e) => {
              const b = e.currentTarget.getBoundingClientRect();
              zoom(Math.exp(-e.deltaY * 0.0015), {
                x: e.clientX - b.left,
                y: e.clientY - b.top,
              });
            }}
          >
            <g
              transform={
                "translate(" + view.x + " " + view.y + ") scale(" + z + ")"
              }
            >
              {grid && !present && (
                <>
                  <defs>
                    <pattern
                      id="canvas-dots"
                      patternUnits="userSpaceOnUse"
                      x={-step / 2}
                      y={-step / 2}
                      width={step}
                      height={step}
                    >
                      <circle
                        cx={step / 2}
                        cy={step / 2}
                        r={Math.min(1, (step * z) / 6) / z}
                        fill="#cfd2e0"
                      />
                    </pattern>
                  </defs>
                  <rect
                    x={-view.x / z}
                    y={-view.y / z}
                    width={100 / z + "%"}
                    height={100 / z + "%"}
                    fill="url(#canvas-dots)"
                    pointerEvents="none"
                  />
                </>
              )}
              <g id="art">
                {paths.map(({ l, ps }) => (
                  <g key={l.id} opacity={dim(l.id)}>
                    <Edge
                      l={l}
                      ps={ps}
                      flow={
                        flow && (!show || (!sel.includes(l.id) && hot !== l.id))
                      }
                    />
                  </g>
                ))}
                {page.items.map((n) => (
                  <g key={n.id} opacity={dim(n.id)}>
                    <NodeArt n={n} />
                  </g>
                ))}
              </g>
              {show && (
                <>
                  {page.items.map((n) => {
                    const child =
                      n.child && doc.pages.find((q) => q.id === n.child);
                    return child ? (
                      <Detail
                        key={n.id}
                        n={n}
                        child={child}
                        deep={deep}
                        enter={() => enter(n)}
                      />
                    ) : null;
                  })}
                  {edgeSelected?.via?.map((q, i) => (
                    <circle
                      key={i}
                      cx={q.x}
                      cy={q.y}
                      fill="#6745ed"
                      r={6 / z}
                      stroke="white"
                      strokeWidth={2 / z}
                    />
                  ))}
                  {paths
                    .filter(({ l }) => sel.includes(l.id) || hot === l.id)
                    .map(({ l, ps }) => (
                      <Edge key={l.id} l={l} ps={ps} active flow={flow} />
                    ))}
                  {page.items
                    .filter(
                      (n) =>
                        sel.includes(n.id) || hover === n.id || hot === n.id,
                    )
                    .map((n) => (
                      <g
                        key={n.id}
                        data-node={n.id}
                        stroke="#7047ff"
                        strokeWidth={1.6 / z}
                        fill="white"
                      >
                        {(sel.includes(n.id) || hot === n.id) && (
                          <rect
                            x={n.x - 4 / z}
                            y={n.y - 4 / z}
                            width={n.w + 8 / z}
                            height={n.h + 8 / z}
                            fill="none"
                            pointerEvents="none"
                          />
                        )}
                        {!n.locked &&
                          sel.includes(n.id) &&
                          corners(n).map(([x, y], j) => (
                            <rect
                              key={j}
                              x={x + (x === n.x ? -8 : 0) / z}
                              y={y + (y === n.y ? -8 : 0) / z}
                              rx={1 / z}
                              width={8 / z}
                              height={8 / z}
                              data-corner={String(j)}
                              cursor={j % 2 ? "nesw-resize" : "nwse-resize"}
                            />
                          ))}
                        {tool === "select" &&
                          !n.locked &&
                          sel.includes(n.id) &&
                          sides.map((s) => {
                            const q = ports(n, s);
                            const width = s === "e" || s === "w";
                            const dx = s === "w" ? -20 : s === "e" ? 20 : 0;
                            const dy = s === "n" ? -20 : s === "s" ? 20 : 0;
                            return (
                              <g
                                key={"resize-" + s}
                                data-resize={s}
                                className="resizeGrip"
                                transform={`translate(${q.x} ${q.y}) scale(${1 / z}) translate(${dx} ${dy}) rotate(${width ? 90 : 0})`}
                                cursor={width ? "ew-resize" : "ns-resize"}
                              >
                                <title>
                                  {width ? "Resize width" : "Resize height"}
                                </title>
                                <rect
                                  x={-15}
                                  y={-11}
                                  width={30}
                                  height={22}
                                  fill="transparent"
                                  stroke="none"
                                />
                                <rect
                                  x={-10}
                                  y={-3.5}
                                  width={20}
                                  height={7}
                                  rx={3.5}
                                  stroke="white"
                                  strokeWidth={1.5}
                                  fill="#7047ff"
                                />
                              </g>
                            );
                          })}
                        {tool === "select" || tool === "connect"
                          ? sides.map((s) => {
                              const q = ports(n, s);
                              return (
                                <circle
                                  key={s}
                                  cx={q.x}
                                  cy={q.y}
                                  r={4.5 / z}
                                  cursor="crosshair"
                                  data-side={s}
                                />
                              );
                            })
                          : null}
                      </g>
                    ))}
                  {aligned && grid && (
                    <g
                      pointerEvents="none"
                      stroke="#6745ed"
                      strokeWidth={1 / z}
                    >
                      <path
                        d={`M${aligned.x} ${-view.y / z} V${aligned.y} H${-view.x / z}`}
                        strokeDasharray={`${3 / z} ${4 / z}`}
                        fill="none"
                        opacity={0.55}
                      />
                      <circle
                        cx={aligned.x}
                        cy={aligned.y}
                        r={3.5 / z}
                        fill="#6745ed"
                        stroke="white"
                      />
                    </g>
                  )}
                  {wire && (
                    <path
                      d={curve(wire)}
                      stroke="#7144ff"
                      strokeDasharray="6 4"
                      strokeWidth="2"
                    />
                  )}
                  {marquee && (
                    <rect
                      x={marquee.x}
                      y={marquee.y}
                      width={marquee.w}
                      height={marquee.h}
                      fill="#754aff15"
                      stroke="#7347ff"
                    />
                  )}
                </>
              )}
            </g>
          </svg>
          {current && loc && (
            <textarea
              key={current.id}
              autoFocus
              onFocus={(e) => e.target.select()}
              defaultValue={current.label}
              style={{ left: view.x + loc.x * z, top: view.y + loc.y * z }}
              onBlur={(e) => {
                if (editing) rename(current.id, e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  e.currentTarget.blur();
                }
                if (e.key === "Escape") label("");
              }}
            />
          )}
          {show &&
            tool === "select" &&
            (trail.length > 1 || edgeSelected || focus) && (
              <div className="crumbs">
                {trail.length > 1 &&
                  trail.map((q, i) => (
                    <button
                      key={q.id}
                      disabled={q === base}
                      onClick={() => go(q)}
                    >
                      {i > 0 && <ChevronRight />}
                      {q.name}
                    </button>
                  ))}
                {edgeSelected && (
                  <>
                    <button
                      className={pin ? "on" : ""}
                      onClick={() => pinning(!pin)}
                    >
                      <Route />
                      {pin ? "Click empty canvas" : "Add waypoint"}
                    </button>
                    {!!edgeSelected.via?.length && (
                      <button onClick={() => updateEdge()}>Auto route</button>
                    )}
                  </>
                )}
                {focus && (
                  <button className="on" onClick={() => focusOn(false)}>
                    Exit focus
                  </button>
                )}
              </div>
            )}
          {show && suggest && single && (
            <div className="convert">
              <button
                className="primary"
                onClick={() => {
                  edit({
                    ...base,
                    items: base.items.map((n) =>
                      n.id === single.id
                        ? { ...n, kind: suggest, points: undefined, weight: 2 }
                        : n,
                    ),
                  });
                  choose("select");
                }}
              >
                <Sparkles />
                Convert to {names[suggest]}
              </button>
              <button onClick={() => select([])}>Keep sketch</button>
            </div>
          )}
          {present ? (
            <>
              <div className="dock">
                {flowControl}
                <button
                  title="Previous step"
                  disabled={index < 0}
                  onClick={() => stepTo(index - 1)}
                >
                  <ChevronLeft />
                </button>
                <span>
                  {index < 0 ? "Overview" : index + 1 + " / " + order.length}
                </span>
                <button
                  title="Next step"
                  disabled={index >= order.length - 1}
                  onClick={() => stepTo(index + 1)}
                >
                  <ChevronRight />
                </button>
              </div>
              <button className="exit outline" onClick={() => play(false)}>
                <X />
                Exit
              </button>
            </>
          ) : preview ? (
            <div className="dock">
              <span>Preview</span>
              <button onClick={() => cleanup()}>↓</button>
              <button onClick={() => cleanup("LR")}>→</button>
              <button onClick={() => showPreview(undefined)}>Cancel</button>
              <button
                className="active"
                onClick={() => {
                  cameras.current.delete(base.id);
                  edit(preview);
                  showPreview(undefined);
                }}
              >
                <Check />
                Apply
              </button>
            </div>
          ) : (
            <>
              {tool !== "select" && tool !== "hand" && (
                <div className="hint">
                  {tool === "connect"
                    ? "Drag between two shapes"
                    : tool === "pen"
                      ? "Draw freely"
                      : names[tool as Kind] + " · Click or drag to draw"}
                  <button onClick={() => choose("select")}>
                    <X size={14} />
                  </button>
                </div>
              )}
              <div className="dock rail">
                <button
                  className={"insert " + (menu === "shapes" ? "active" : "")}
                  title="Insert shape (S)"
                  onClick={() => popup("shapes")}
                >
                  <Shapes />
                </button>
                {tools.map(([k, Icon, title, key], i) => (
                  <button
                    key={k}
                    className={
                      (tool === k ? "active " : "") +
                      ([2, 5].includes(i) ? "separate" : "")
                    }
                    title={title + " (" + key + ")"}
                    onClick={() => {
                      open("");
                      choose(k);
                    }}
                  >
                    <Icon fill={k === "select" ? "currentColor" : "none"} />
                  </button>
                ))}
                <button
                  title="Templates"
                  className="separate"
                  onClick={() => open("templates")}
                >
                  <LayoutTemplate />
                </button>
              </div>
            </>
          )}
        </section>
        {show && (tool === "select" || menu === "canvas") && (
          <div inert={!!preview}>
            <Inspector
              opposite={
                !!single && view.x + center(single).x * view.z > innerWidth / 2
              }
              mode={menu}
              popup={popup}
              enter={enter}
              key={sel.join()}
              p={base}
              sel={sel}
              edit={edit}
              grid={grid}
              snap={snap}
              gridSize={gridSize}
              setGridSize={(size) => setSettings((s) => ({ ...s, size }))}
              toggleGrid={() => setSettings((s) => ({ ...s, dots: !s.dots }))}
              toggleSnap={() => setSettings((s) => ({ ...s, snap: !s.snap }))}
              duplicate={() => {
                duplicate();
                open("");
              }}
              remove={() => {
                delet();
                open("");
              }}
              focus={focus}
              toggleFocus={() => {
                focusOn(!focus);
                open("");
              }}
            />
          </div>
        )}
      </div>
      {!present && (
        <footer inert={!!preview}>
          <div className="island folio">
            <button
              title="Layers (L)"
              className={menu === "layers" ? "on" : ""}
              onClick={() => popup("layers")}
            >
              <Layers />
            </button>
            <i className="divider" />
            <button
              className="pageName"
              title="Pages"
              onClick={() => popup("pages")}
            >
              <File />
              <span>{base.name}</span>
              <ChevronDown />
            </button>
            {menu === "pages" && (
              <div className="pages popup">
                {doc.pages
                  .filter(
                    (p) =>
                      !doc.pages.some((parent) =>
                        parent.items.some((n) => n.child === p.id),
                      ),
                  )
                  .map((p) => (
                    <button
                      key={p.id}
                      className={p === base ? "on" : ""}
                      onClick={() => go(p)}
                      onDoubleClick={() => {
                        const name = prompt("Page name", p.name);
                        if (name) edit({ ...p, name });
                      }}
                    >
                      <File size={15} />
                      <span className="pageLabel">{p.name}</span>
                    </button>
                  ))}
                <button
                  onClick={() => {
                    const name = prompt("Page name", base.name);
                    if (name) edit({ ...base, name });
                    open("");
                  }}
                >
                  <PenLine />
                  Rename current page
                </button>
                <button onClick={() => changePage("duplicate")}>
                  <Copy />
                  Duplicate page
                </button>
                <button
                  className="deletePage"
                  disabled={doc.pages.length === 1}
                  onClick={() => changePage("delete")}
                >
                  <Trash2 />
                  Delete page
                </button>
              </div>
            )}
            <button title="Add page" onClick={() => add()}>
              <Plus />
            </button>
          </div>
          <div className="island zoom">
            <button title="Canvas settings" onClick={() => popup("canvas")}>
              <Settings2 />
            </button>
            <button title="Keyboard shortcuts" onClick={() => open("help")}>
              <Keyboard />
            </button>
            <i className="divider" />
            <button title="Zoom out" onClick={() => zoom(0.8)}>
              <Minus />
            </button>
            <button onClick={() => zoom(1 / z)}>{Math.round(z * 100)}%</button>
            <button title="Zoom in" onClick={() => zoom(1.25)}>
              <Plus />
            </button>
            <button title="Fit to view" onClick={() => fit()}>
              <Maximize />
            </button>
          </div>
        </footer>
      )}
      {["help", "templates"].includes(menu) && (
        <div className="veil" onClick={() => open("")}>
          <article onClick={(e) => e.stopPropagation()}>
            <div className="row">
              <h2>
                {menu === "help" ? "Keyboard shortcuts" : "Start a new page"}
              </h2>
              <button onClick={() => open("")}>
                <X />
              </button>
            </div>
            {menu === "help"
              ? [
                  ["Pan", "Space + drag"],
                  ["Select multiple", "Shift + click"],
                  ["Fit diagram", "0"],
                  ["Edit label", "Enter"],
                  ["Nested diagram", "Ctrl Enter"],
                  ["Parent diagram", "Alt Backspace"],
                  ["Focus neighbors", "F"],
                  ["Present steps", "↑ / ↓"],
                  ["Animate flow", "G"],
                  ["Shapes / layers", "S / L"],
                  ["Canvas settings", ","],
                  ["Duplicate", "Ctrl D"],
                  ["Undo / redo", "Ctrl Z / Ctrl Y"],
                  ["Save JSON", "Ctrl S"],
                  ["Cancel", "Esc"],
                  ...tools.map((t) => [t[2], t[3]]),
                ].map(([a, b]) => (
                  <div key={b} className="row">
                    {a}
                    <kbd>{b}</kbd>
                  </div>
                ))
              : templates.map((t, i) => {
                  const Icon = [File, Workflow, Network, Server, BrainCircuit][
                    i
                  ];
                  return (
                    <button key={t} onClick={() => add(t)}>
                      <Icon />
                      {t}
                    </button>
                  );
                })}
          </article>
        </div>
      )}
      {menu === "history" && (
        <VisualHistory p={base} fit={fit} close={() => open("")} />
      )}
    </main>
  );
}
restore().then(() =>
  createRoot(document.getElementById("root")!).render(<App />),
);
