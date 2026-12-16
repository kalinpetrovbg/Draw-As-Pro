import { useState, type ReactNode } from "react";
import {
  AlignLeft,
  AlignRight,
  AlignCenter,
  Bold,
  Italic,
  ChevronDown,
  Lock,
  LockOpen,
  Search,
  LayoutTemplate,
  Shapes,
  Layers,
  X,
  Check,
  SlidersHorizontal,
  Move,
  Type,
  Palette,
  FolderTree,
  Trash2,
  Copy,
  ScanEye,
  ArrowUpToLine,
  ArrowDownToLine,
} from "lucide-react";
import {
  type Page,
  type Item,
  type Link,
  type Kind,
  type Theme,
  names,
  palette,
  themes,
  symbols,
} from "./model";
import { Figure } from "./art";
import { maxSize } from "./grid";
const groups: Record<string, Kind[]> = {
  "Basic shapes": [
    "rect",
    "round",
    "ellipse",
    "diamond",
    "triangle",
    "hex",
    "star",
    "cloud",
    "note",
  ],
  Flowchart: ["pill", "process", "data", "paper", "db"],
  Arrows: ["arrow", "left", "both"],
};
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details open data-section={title}>
      <summary>
        {title}
        <ChevronDown size={15} />
      </summary>
      {children}
    </details>
  );
}
export function Library({
  p,
  sel,
  select,
  tool,
  choose,
  templates,
  lock,
  layers,
  close,
}: {
  p: Page;
  sel: string[];
  select: (ids: string[]) => void;
  tool: string;
  choose: (k: Kind) => void;
  templates: () => void;
  lock: (i: Item) => void;
  layers: boolean;
  close: () => void;
}) {
  const [search, query] = useState(""),
    [category, setCategory] = useState("All");
  const matches = (value: string) =>
    value.toLowerCase().includes(search.trim().toLowerCase());
  const entries = Object.entries(groups)
    .filter(([g]) => category === "All" || category === g || search)
    .flatMap(([, ks]) => ks)
    .filter((k) => matches(names[k]));
  const items = [...p.items]
    .reverse()
    .filter((n) => matches(n.label + " " + names[n.kind]));
  return (
    <aside className={"library island " + (layers ? "stack" : "catalog")}>
      <div className="row paneltitle">
        <strong>
          {layers ? (
            <>
              <Layers />
              Layers
            </>
          ) : (
            <>
              <Shapes />
              Insert shape
            </>
          )}
        </strong>
        <button title="Close library" onClick={close}>
          <X />
        </button>
      </div>
      <label className="search">
        <Search />
        <input
          autoFocus={innerWidth > 700}
          placeholder={layers ? "Find a layer" : "Search shapes"}
          value={search}
          onChange={(e) => query(e.target.value)}
        />
      </label>
      {!layers && (
        <div className="filter">
          {["All", ...Object.keys(groups)].map((g) => (
            <button
              key={g}
              className={category === g && !search ? "on" : ""}
              onClick={() => {
                query("");
                setCategory(g);
              }}
            >
              {g === "Basic shapes" ? "Basic" : g}
            </button>
          ))}
        </div>
      )}
      <div className="scroll">
        {layers ? (
          <>
            {items.map((n) => (
              <div
                key={n.id}
                className={"row layer " + (sel.includes(n.id) ? "on" : "")}
              >
                <i style={{ background: n.fill, borderColor: n.stroke }} />
                <button className="grow" onClick={() => select([n.id])}>
                  {n.label || names[n.kind]}
                </button>
                <button
                  title={n.locked ? "Unlock" : "Lock"}
                  onClick={() => lock(n)}
                >
                  {n.locked ? <Lock /> : <LockOpen />}
                </button>
              </div>
            ))}
            {!items.length && <p>No layers found</p>}
          </>
        ) : (
          <>
            <div className="tiles">
              {entries.map((k) => {
                const w = ["triangle", "star", "diamond", "db"].includes(k)
                    ? 27
                    : 35,
                  h = ["arrow", "left", "both", "pill"].includes(k)
                    ? 18
                    : k === "db"
                      ? 29
                      : 24;
                const [fill, stroke] =
                  palette[1 + (Object.keys(names).indexOf(k) % 6)];
                return (
                  <button
                    key={k}
                    className={tool === k ? "on" : ""}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("application/draw", k);
                      const el = e.currentTarget.closest("aside")!;
                      requestAnimationFrame(() => el.classList.add("dragging"));
                    }}
                    onDragEnd={(e) =>
                      e.currentTarget
                        .closest("aside")
                        ?.classList.remove("dragging")
                    }
                    onClick={() => choose(k)}
                    title={"Drag or choose " + names[k]}
                  >
                    <svg
                      width={w}
                      height={h}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth="1.7"
                      strokeLinejoin="round"
                    >
                      <Figure kind={k} w={w} h={h} r={k === "round" ? 7 : 1} />
                    </svg>
                    {names[k]}
                  </button>
                );
              })}
            </div>
            {!entries.length && <p>No matching shapes</p>}
          </>
        )}
      </div>
      {!layers && (
        <div className="bottom">
          <button className="outline" onClick={templates}>
            <LayoutTemplate />
            Browse templates
          </button>
        </div>
      )}
    </aside>
  );
}
function Color({
  value,
  change,
}: {
  value: string;
  change: (c: string) => void;
}) {
  return (
    <label className="field grow">
      <input
        type="color"
        value={value}
        onChange={(e) => change(e.target.value)}
      />
      {value.toUpperCase()}
    </label>
  );
}
function Num({
  label,
  value,
  change,
  min = -100000,
  max = 100000,
}: {
  label: string;
  value: number;
  change: (v: number) => void;
  min?: number;
  max?: number;
}) {
  return (
    <label className="field grow">
      {label}
      <input
        aria-label={label}
        type="number"
        key={value}
        defaultValue={Math.round(value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        onBlur={(e) => {
          const v = Math.min(max, Math.max(min, +e.target.value));
          if (v !== Math.round(value)) change(v);
        }}
      />
    </label>
  );
}
function GridSize({
  size,
  change,
}: {
  size: number;
  change: (value: number) => void;
}) {
  const [input, setInput] = useState<string | null>(null);
  return (
    <>
      <label className="row">
        Snap size
        <span className="field gridSize">
          <input
            type="number"
            inputMode="numeric"
            aria-label="Snap size"
            min={1}
            max={maxSize}
            value={input ?? size}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => {
              const n = e.currentTarget.valueAsNumber;
              setInput(e.currentTarget.value);
              if (Number.isInteger(n) && n >= 1 && n <= maxSize) change(n);
            }}
            onBlur={(e) => {
              const n = e.currentTarget.valueAsNumber;
              if (Number.isFinite(n))
                change(Math.min(maxSize, Math.max(1, Math.round(n))));
              setInput(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
          />
          px
        </span>
      </label>
      <div className="gridSteps" role="group" aria-label="Snap size presets">
        {[5, 10, 20, 25, 50].map((n) => (
          <button key={n} aria-pressed={size === n} onClick={() => change(n)}>
            {n}
          </button>
        ))}
      </div>
    </>
  );
}
export function Inspector({
  opposite,
  mode,
  popup,
  enter,
  p,
  sel,
  edit,
  grid,
  snap,
  gridSize,
  setGridSize,
  toggleGrid,
  toggleSnap,
  theme,
  onTheme,
  gridSaved,
  duplicate,
  remove,
  focus,
  toggleFocus,
}: {
  p: Page;
  sel: string[];
  edit: (p: Page) => void;
  grid: boolean;
  snap: boolean;
  gridSize: number;
  setGridSize: (size: number) => void;
  toggleGrid: () => void;
  toggleSnap: () => void;
  theme?: Theme;
  onTheme: (theme: Theme) => void;
  gridSaved: boolean;
  duplicate: () => void;
  remove: () => void;
  focus: boolean;
  toggleFocus: () => void;
  opposite: boolean;
  mode: string;
  popup: (m: string) => void;
  enter: (n: Item) => void;
}) {
  const canvas = mode === "canvas";
  const [tab, setTab] = useState("Style");
  const n = p.items.find((n) => sel.includes(n.id)),
    l = p.links.find((n) => sel.includes(n.id)),
    a = n || l;
  const patch = (props: Partial<Item & Link>) =>
    edit({
      ...p,
      items: p.items.map((i) =>
        sel.includes(i.id) && (!i.locked || "locked" in props)
          ? { ...i, ...props }
          : i,
      ),
      links: p.links.map((i) =>
        !n && sel.includes(i.id) ? { ...i, ...props } : i,
      ),
    });
  const order = (front: boolean) => {
    const rest = p.items.filter((i) => !sel.includes(i.id)),
      chosen = p.items.filter((i) => sel.includes(i.id));
    edit({ ...p, items: front ? [...rest, ...chosen] : [...chosen, ...rest] });
  };
  const paint = (index: number) => {
    const [fill, stroke, color] = palette[index];
    patch(
      !n || n.kind === "pen"
        ? { stroke }
        : n.kind === "text"
          ? { color }
          : { fill, stroke, color },
    );
  };
  const tabs = n
    ? ["Style", "Layout", ...(n.kind === "pen" ? [] : ["Text"])]
    : ["Style"];
  return (
    <>
      {a && !canvas && (
        <div
          className="context island"
          role="toolbar"
          aria-label="Selection tools"
        >
          <button
            className={"customize " + (mode === "design" ? "on" : "")}
            title="Edit properties"
            onClick={() => popup("design")}
          >
            <SlidersHorizontal />
            <span>
              {sel.length > 1
                ? sel.length + " selected"
                : n
                  ? names[n.kind]
                  : "Connector"}
            </span>
          </button>
          <i className="divider" />
          <div className="tones">
            {[1, 2, 3, 4, 5, 6, 7].map((i) => {
              const [fill, stroke, color] = palette[i],
                chosen =
                  n && n.kind !== "pen"
                    ? n.kind === "text"
                      ? color === n.color
                      : n.fill === fill
                    : a.stroke === stroke;
              return (
                <button
                  key={i}
                  title={
                    [
                      "",
                      "Violet",
                      "Blue",
                      "Mint",
                      "Amber",
                      "Coral",
                      "Pink",
                      "Slate",
                    ][i]
                  }
                  disabled={n?.locked}
                  style={{
                    background: stroke,
                    outlineColor: chosen ? stroke : "transparent",
                  }}
                  onClick={() => paint(i)}
                >
                  {chosen && <Check />}
                </button>
              );
            })}
          </div>
          <i className="divider" />
          {n && (
            <>
              <button
                title="Focus neighbors"
                className={focus ? "on" : ""}
                onClick={toggleFocus}
              >
                <ScanEye />
              </button>
              {sel.length === 1 && (!n.locked || n.child) && (
                <button
                  title="Nested diagram (Ctrl+Enter)"
                  onClick={() => enter(n)}
                >
                  <FolderTree />
                </button>
              )}
              <button title="Duplicate" onClick={duplicate}>
                <Copy />
              </button>
            </>
          )}
          <button title="Delete" disabled={n?.locked} onClick={remove}>
            <Trash2 />
          </button>
        </div>
      )}
      {(canvas || (mode === "design" && a)) && (
        <aside
          className={
            "inspector island " +
            (canvas ? "paper" : opposite ? "properties opposite" : "properties")
          }
          data-tab={tab}
        >
          <div className="row paneltitle">
            <strong>{canvas ? "Canvas settings" : "Properties"}</strong>
            <button title="Close properties" onClick={() => popup("")}>
              <X />
            </button>
          </div>
          {!canvas && tabs.length > 1 && (
            <div className="filter">
              {tabs.map((t, i) => {
                const Icon = [Palette, Move, Type][i];
                return (
                  <button
                    key={t}
                    className={tab === t ? "on" : ""}
                    onClick={() => setTab(t)}
                  >
                    <Icon />
                    {t}
                  </button>
                );
              })}
            </div>
          )}
          <div className="scroll">
            {canvas || !a ? (
              <>
                <Section title="Canvas">
                  <div className="canvasScope">Shared across all pages</div>
                  <label className="row">
                    Show dots
                    <input
                      type="checkbox"
                      checked={grid}
                      onChange={toggleGrid}
                    />
                  </label>
                  <label className="row">
                    Snap to grid
                    <input
                      type="checkbox"
                      checked={snap}
                      onChange={toggleSnap}
                    />
                  </label>
                  <GridSize size={gridSize} change={setGridSize} />
                  {!gridSaved && (
                    <div role="alert">Grid preferences could not be saved.</div>
                  )}
                </Section>
                <Section title="Diagram theme">
                  {Object.entries(themes).map(([t, colors]) => (
                    <button
                      key={t}
                      className="theme"
                      aria-pressed={theme === t}
                      onClick={() => onTheme(t as Theme)}
                    >
                      <span>
                        {t}
                        {theme === t && <Check size={14} />}
                      </span>
                      <span>
                        {colors.map((c) => (
                          <i
                            key={c}
                            style={{
                              background: palette[c][0],
                              borderColor: palette[c][1],
                            }}
                          />
                        ))}
                      </span>
                    </button>
                  ))}
                </Section>
                <p>
                  Drag a shape onto a connector to insert a step. Double-click
                  any shape or connector to edit its label.
                </p>
              </>
            ) : (
              <>
                <div className="row heading">
                  {n && n.kind !== "pen" ? (
                    <select
                      aria-label="Shape"
                      value={n.kind}
                      onChange={(e) =>
                        patch({
                          kind: e.target.value as Kind,
                          radius: e.target.value === "round" ? 14 : 0,
                        })
                      }
                    >
                      {Object.entries(names)
                        .filter(([k]) => k !== "pen")
                        .map(([k, v]) => (
                          <option key={k} value={k}>
                            {k === "round" ? "Rounded rectangle" : v}
                          </option>
                        ))}
                    </select>
                  ) : n ? (
                    "Drawing"
                  ) : (
                    "Connector"
                  )}
                  {n && (
                    <button
                      title="Lock or unlock"
                      onClick={() => patch({ locked: !n.locked })}
                    >
                      {n.locked ? <Lock /> : <LockOpen />}
                    </button>
                  )}
                </div>
                <fieldset disabled={n?.locked}>
                  {n && (
                    <Section title="Layout">
                      {sel.length === 1 && (
                        <div className="row">
                          <Num
                            label="X"
                            value={n.x}
                            change={(x) => patch({ x })}
                          />
                          <Num
                            label="Y"
                            value={n.y}
                            change={(y) => patch({ y })}
                          />
                        </div>
                      )}
                      <div className="row">
                        <Num
                          label="W"
                          min={10}
                          value={n.w}
                          change={(w) => patch({ w })}
                        />
                        <Num
                          label="H"
                          min={10}
                          value={n.h}
                          change={(h) => patch({ h })}
                        />
                      </div>
                    </Section>
                  )}
                  {n && n.kind !== "pen" && n.kind !== "text" && (
                    <Section title="Fill">
                      <div className="row">
                        <Color
                          value={n.fill}
                          change={(fill) => patch({ fill })}
                        />
                        {["rect", "round"].includes(n.kind) && (
                          <Num
                            label="Radius"
                            min={0}
                            value={n.radius}
                            change={(radius) => patch({ radius })}
                          />
                        )}
                      </div>
                      <div className="swatches">
                        {palette.map(([fill, stroke, color]) => (
                          <button
                            key={fill}
                            title={fill}
                            className={fill === n.fill ? "chosen" : ""}
                            style={{ background: fill, borderColor: stroke }}
                            onClick={() => patch({ fill, stroke, color })}
                          />
                        ))}
                      </div>
                    </Section>
                  )}
                  <Section title="Stroke">
                    <div className="row">
                      <Color
                        value={a.stroke}
                        change={(stroke) => patch({ stroke })}
                      />
                      <Num
                        label="px"
                        min={0}
                        max={30}
                        value={a.weight}
                        change={(weight) => patch({ weight })}
                      />
                    </div>
                    <div className="row">
                      {[false, true].map((dash) => (
                        <button
                          key={String(dash)}
                          title={dash ? "Dashed" : "Solid"}
                          className={
                            "field grow " + (dash === a.dash ? "on" : "")
                          }
                          onClick={() => patch({ dash })}
                        >
                          <svg width="50" height="8">
                            <path
                              d="M0 4H50"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeDasharray={dash ? "6 4" : undefined}
                            />
                          </svg>
                        </button>
                      ))}
                    </div>
                    {!n && (
                      <label className="row">
                        Arrowhead
                        <input
                          type="checkbox"
                          checked={l?.arrow}
                          onChange={() => patch({ arrow: !l?.arrow })}
                        />
                      </label>
                    )}
                  </Section>
                  {n && n.kind !== "pen" && (
                    <Section title="Text">
                      <div className="row">
                        <Color
                          value={n.color}
                          change={(color) => patch({ color })}
                        />
                        <Num
                          label="Size"
                          min={6}
                          max={128}
                          value={n.size}
                          change={(size) => patch({ size })}
                        />
                      </div>
                      <div className="row">
                        <button
                          title="Bold"
                          className={n.bold ? "on" : ""}
                          onClick={() => patch({ bold: !n.bold })}
                        >
                          <Bold />
                        </button>
                        <button
                          title="Italic"
                          className={n.italic ? "on" : ""}
                          onClick={() => patch({ italic: !n.italic })}
                        >
                          <Italic />
                        </button>
                        {[AlignLeft, AlignCenter, AlignRight].map((Icon, j) => {
                          const align = (["left", "center", "right"] as const)[
                            j
                          ];
                          return (
                            <button
                              title={"Align " + align}
                              key={j}
                              className={n.align === align ? "on" : ""}
                              onClick={() => patch({ align })}
                            >
                              <Icon />
                            </button>
                          );
                        })}
                      </div>
                      <label className="row">
                        Icon
                        <select
                          aria-label="Icon"
                          value={n.icon || ""}
                          onChange={(e) =>
                            patch({
                              icon:
                                (e.target.value as Item["icon"]) || undefined,
                            })
                          }
                        >
                          <option value="">None</option>
                          {symbols.map((ic) => (
                            <option key={ic}>{ic}</option>
                          ))}
                        </select>
                      </label>
                    </Section>
                  )}
                </fieldset>
              </>
            )}
          </div>
          {n && !canvas && (
            <div className="bottom row">
              <button title="Bring to front" onClick={() => order(true)}>
                <ArrowUpToLine />
                To front
              </button>
              <button title="Send to back" onClick={() => order(false)}>
                <ArrowDownToLine />
                To back
              </button>
            </div>
          )}
        </aside>
      )}
    </>
  );
}
