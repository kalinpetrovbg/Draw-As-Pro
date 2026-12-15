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
  ChevronUp,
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
  names,
  palette,
  themes,
  symbols,
} from "./model";
import { Figure } from "./art";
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
    <details open>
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
}: {
  p: Page;
  sel: string[];
  select: (ids: string[]) => void;
  tool: string;
  choose: (k: Kind) => void;
  templates: () => void;
  lock: (i: Item) => void;
}) {
  const [layers, setLayers] = useState(false),
    [search, query] = useState("");
  return (
    <aside className="library">
      <div className="tabs">
        <button
          className={!layers ? "on" : ""}
          onClick={() => setLayers(false)}
        >
          <Shapes />
          Shapes
        </button>
        <button className={layers ? "on" : ""} onClick={() => setLayers(true)}>
          <Layers />
          Layers
        </button>
      </div>
      <div className="scroll">
        {layers ? (
          [...p.items].reverse().map((n) => (
            <div
              key={n.id}
              className={"row layer " + (sel.includes(n.id) ? "on" : "")}
            >
              <button className="grow" onClick={() => select([n.id])}>
                {n.label || names[n.kind]}
              </button>
              <button onClick={() => lock(n)}>
                {n.locked ? <Lock /> : <LockOpen />}
              </button>
            </div>
          ))
        ) : (
          <>
            <label className="search">
              <Search />
              <input
                placeholder="Search shapes"
                value={search}
                onChange={(e) => query(e.target.value)}
              />
            </label>
            {Object.entries(groups).map(([title, kinds]) => {
              const visible = kinds.filter((k) =>
                names[k].toLowerCase().includes(search.toLowerCase()),
              );
              return visible.length ? (
                <Section key={title} title={title}>
                  <div className="tiles">
                    {visible.map((k) => {
                      const w = ["triangle", "star", "diamond", "db"].includes(
                          k,
                        )
                          ? 27
                          : 34,
                        h = ["arrow", "left", "both", "pill"].includes(k)
                          ? 18
                          : k === "db"
                            ? 29
                            : 24;
                      return (
                        <button
                          key={k}
                          className={tool === k ? "on" : ""}
                          draggable
                          onDragStart={(e) =>
                            e.dataTransfer.setData("application/draw", k)
                          }
                          onClick={() => choose(k)}
                          title={"Drag or choose " + names[k]}
                        >
                          <svg
                            width={w}
                            height={h}
                            fill="#f3f5fb"
                            stroke="#616b82"
                            strokeWidth="1.5"
                            strokeLinejoin="round"
                          >
                            <Figure
                              kind={k}
                              w={w}
                              h={h}
                              r={k === "round" ? 7 : 1}
                            />
                          </svg>
                          {names[k]}
                        </button>
                      );
                    })}
                  </div>
                </Section>
              ) : null;
            })}
          </>
        )}
      </div>
      <div className="bottom">
        <button className="outline" onClick={templates}>
          <LayoutTemplate />
          Templates
        </button>
      </div>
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
export function Inspector({
  p,
  sel,
  edit,
  grid,
  snap,
  toggleGrid,
  toggleSnap,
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
  toggleGrid: () => void;
  toggleSnap: () => void;
  duplicate: () => void;
  remove: () => void;
  focus: boolean;
  toggleFocus: () => void;
}) {
  const [canvas, setCanvas] = useState(false);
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
  return (
    <aside className="inspector">
      <div className="tabs">
        <button
          className={!canvas ? "on" : ""}
          onClick={() => setCanvas(false)}
        >
          Design
        </button>
        <button className={canvas ? "on" : ""} onClick={() => setCanvas(true)}>
          Canvas
        </button>
      </div>
      <div className="scroll">
        {canvas || !a ? (
          <>
            <Section title="Canvas">
              <label className="row">
                Show dots
                <input type="checkbox" checked={grid} onChange={toggleGrid} />
              </label>
              <label className="row">
                Snap to grid
                <input type="checkbox" checked={snap} onChange={toggleSnap} />
              </label>
            </Section>
            <Section title="Diagram theme">
              {Object.entries(themes).map(([t, colors]) => (
                <button
                  key={t}
                  className="theme"
                  onClick={() =>
                    edit({
                      ...p,
                      items: p.items.map((i, j) => {
                        const [fill, stroke, color] =
                          palette[colors[j % colors.length]];
                        return i.locked ? i : { ...i, fill, stroke, color };
                      }),
                    })
                  }
                >
                  {t}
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
              Drag a shape onto a connector to insert a step. Double-click any
              shape or connector to edit its label.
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
                      <Num label="X" value={n.x} change={(x) => patch({ x })} />
                      <Num label="Y" value={n.y} change={(y) => patch({ y })} />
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
                    <Color value={n.fill} change={(fill) => patch({ fill })} />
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
                      className={"field grow " + (dash === a.dash ? "on" : "")}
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
                      const align = (["left", "center", "right"] as const)[j];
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
                          icon: (e.target.value as Item["icon"]) || undefined,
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
      {a && !canvas && (
        <div className="bottom row">
          {n && (
            <>
              <button title="Bring to front" onClick={() => order(true)}>
                <ArrowUpToLine />
              </button>
              <button title="Send to back" onClick={() => order(false)}>
                <ArrowDownToLine />
              </button>
              <button
                title="Focus neighbors"
                className={focus ? "on" : ""}
                onClick={toggleFocus}
              >
                <ScanEye />
              </button>
              <button title="Duplicate" onClick={duplicate}>
                <Copy />
              </button>
            </>
          )}
          <button title="Delete" onClick={remove}>
            <Trash2 />
          </button>
        </div>
      )}
    </aside>
  );
}
