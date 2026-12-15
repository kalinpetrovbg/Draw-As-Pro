import { useState } from "react";
import { X, History, Undo2, Camera, Trash2 } from "lucide-react";
import { type Page, type Item, bounds, id } from "./model";
import { diff, revert, routes } from "./features";
import { NodeArt, Edge } from "./art";
import { useEditor } from "./store";
const colors: Record<string, string> = {
  Added: "#12a979",
  Removed: "#e54861",
  Changed: "#8054f6",
};
function Mini({
  p,
  changes = [],
}: {
  p: Page;
  changes?: ReturnType<typeof diff>;
}) {
  const b = bounds(p.items);
  const status = (id: string) => changes.find((c) => c.id === id)?.status;
  return (
    <svg
      width="100%"
      height="100%"
      viewBox={[b.x - 24, b.y - 24, b.w + 48, b.h + 48].join(" ")}
    >
      {routes(p).map(({ l, ps }) => (
        <Edge
          key={l.id}
          l={
            status(l.id)
              ? { ...l, stroke: colors[status(l.id)!], weight: 5 }
              : l
          }
          ps={ps}
        />
      ))}
      {p.items.map((n) => (
        <g key={n.id}>
          <NodeArt n={n} />
          {n.child && (
            <circle cx={n.x + n.w - 10} cy={n.y + 10} r={8} fill="#6841ed" />
          )}
          {status(n.id) && (
            <rect
              x={n.x - 5}
              y={n.y - 5}
              width={n.w + 10}
              height={n.h + 10}
              rx="6"
              strokeWidth="4"
              fill="none"
              stroke={colors[status(n.id)!]}
            />
          )}
        </g>
      ))}
    </svg>
  );
}
export function Detail({
  n,
  child,
  deep,
  enter,
}: {
  n: Item;
  child: Page;
  deep: boolean;
  enter: () => void;
}) {
  return (
    <g
      cursor="pointer"
      onPointerDown={(e) => {
        e.stopPropagation();
        enter();
      }}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <title>Open {child.name}</title>
      {deep && child.items.length > 0 && (
        <svg
          className="inside"
          x={n.x + n.w * 0.1}
          y={n.y + n.h * 0.1}
          width={n.w * 0.8}
          height={n.h * 0.8}
        >
          <rect width="100%" height="100%" fill="white" rx="5" />
          <Mini p={child} />
        </svg>
      )}
      <circle
        cx={n.x + n.w - 10}
        cy={n.y + 10}
        r={9}
        fill="#6841ed"
        stroke="white"
      />
      <text
        x={n.x + n.w - 10}
        y={n.y + 14}
        textAnchor="middle"
        fill="white"
        fontSize="12"
      >
        ↗
      </text>
    </g>
  );
}
export function VisualHistory({
  p,
  close,
  fit,
}: {
  p: Page;
  close: () => void;
  fit: (q: Page) => void;
}) {
  const { doc, commit, edit } = useEditor(),
    all = doc.snapshots || [],
    list = all.filter((s) => s.page.id === p.id);
  const [active, pick] = useState(""),
    [name, setName] = useState("");
  const snap = list.find((s) => s.id === active) || list[0],
    changes = snap ? diff(p, snap.page) : [];
  function capture() {
    const s = {
      id: id(),
      name: name.trim() || "Version " + (list.length + 1),
      page: p,
    };
    commit({ ...doc, snapshots: [s, ...all] });
    pick(s.id);
    setName("");
  }
  function apply(q: Page) {
    edit(q);
    fit(q);
  }
  return (
    <div className="veil" onClick={close}>
      <article className="history" onClick={(e) => e.stopPropagation()}>
        <div className="row">
          <h2>
            <History /> Visual history
          </h2>
          <button title="Close history" onClick={close}>
            <X />
          </button>
        </div>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            capture();
          }}
        >
          <input
            className="field grow"
            placeholder="Name this version"
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button className="primary">
            <Camera />
            Save snapshot
          </button>
        </form>
        {snap ? (
          <>
            <div className="row">
              <select
                className="grow"
                aria-label="Snapshot"
                value={snap.id}
                onChange={(e) => pick(e.target.value)}
              >
                {list.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <button
                title="Delete snapshot"
                onClick={() =>
                  commit({
                    ...doc,
                    snapshots: all.filter((s) => s.id !== snap.id),
                  })
                }
              >
                <Trash2 />
              </button>
              <button
                className="outline"
                disabled={!changes.length && snap.page.name === p.name}
                onClick={() => {
                  apply(snap.page);
                  close();
                }}
              >
                Restore page
              </button>
            </div>
            <div className="comparison">
              {[snap.page, p].map((q, i) => (
                <div key={i}>
                  <strong>{i ? "Current" : snap.name}</strong>
                  <Mini p={q} changes={changes} />
                </div>
              ))}
            </div>
            {changes.length ? (
              changes.map((c) => (
                <div className="row" key={c.id}>
                  <b style={{ color: colors[c.status] }}>{c.status}</b>
                  <span className="grow">{c.name}</span>
                  <button onClick={() => apply(revert(p, snap.page, c.id))}>
                    <Undo2 />
                    Revert
                  </button>
                </div>
              ))
            ) : (
              <p>No changes since this snapshot.</p>
            )}
          </>
        ) : (
          <p>
            Save a snapshot of this page. Come back after editing to compare
            versions and revert individual changes.
          </p>
        )}
      </article>
    </div>
  );
}
