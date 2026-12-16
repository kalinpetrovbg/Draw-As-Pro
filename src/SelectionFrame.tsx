import { type Item, ports, sides } from "./model";

const angles = { n: -90, e: 0, s: 90, w: 180 };

// Screen-space geometry keeps touch targets the same size while zooming.
export function SelectionFrame({
  item,
  zoom,
  selected,
  tool,
  wiring,
  resizing,
}: {
  item: Item;
  zoom: number;
  selected: boolean;
  tool: string;
  wiring: boolean;
  resizing?: string;
}) {
  const box = { x: 0, y: 0, w: item.w * zoom + 8, h: item.h * zoom + 8 };
  const resize = selected && !item.locked && tool === "select" && !wiring;
  const connect =
    (tool === "connect" || (selected && tool === "select")) &&
    !wiring &&
    !resizing;
  return (
    <g
      data-node={item.id}
      transform={`translate(${item.x} ${item.y}) scale(${1 / zoom}) translate(-4 -4)`}
    >
      <rect
        x={0}
        y={0}
        width={box.w}
        height={box.h}
        fill="none"
        stroke={resizing ? "#694be1" : "#8774de"}
        strokeWidth={1.2}
        rx={3}
        strokeDasharray={resizing ? undefined : "4 3"}
        pointerEvents="none"
      />
      {resize &&
        [
          [0, 0],
          [box.w, 0],
          [box.w, box.h],
          [0, box.h],
        ].map(([x, y], j) => (
          <g
            key={j}
            className="resizeDot"
            data-corner={String(j)}
            data-active={resizing === String(j)}
            cursor={j % 2 ? "nesw-resize" : "nwse-resize"}
            transform={`translate(${x} ${y})`}
          >
            <title>Resize width and height</title>
            <circle r={10} fill="transparent" />
            <circle r={4.1} fill="#7960e5" stroke="white" strokeWidth={1.5} />
          </g>
        ))}
      {sides.map((s) => {
        const { x, y } = ports(box, s);
        const horizontal = s === "e" || s === "w";
        return (
          <g key={s} transform={`translate(${x} ${y})`}>
            {resize && (
              <g
                className="resizeDot"
                data-resize={s}
                data-active={resizing === s}
                cursor={horizontal ? "ew-resize" : "ns-resize"}
              >
                <title>{horizontal ? "Resize width" : "Resize height"}</title>
                <circle
                  r={Math.min(11, (horizontal ? box.h : box.w) / 4)}
                  fill="transparent"
                />
                <circle
                  r={3.6}
                  fill="white"
                  stroke="#7960e5"
                  strokeWidth={1.4}
                />
              </g>
            )}
            {connect && (
              <g transform={`rotate(${angles[s]})`}>
                <path
                  d="M5 0H15"
                  stroke="#b8afe5"
                  strokeWidth={1}
                  pointerEvents="none"
                />
                <g
                  className="connectArrow"
                  data-side={s}
                  cursor="crosshair"
                  transform="translate(24 0)"
                >
                  <title>Drag to connect</title>
                  <circle r={13} fill="transparent" />
                  <circle
                    className="arrowDisc"
                    r={9}
                    fill="#fcfbff"
                    stroke="#c6bcef"
                    strokeWidth={1}
                  />
                  <path
                    d="M-1.35 -3.25L1.9 0L-1.35 3.25"
                    fill="none"
                    stroke="#6f58ce"
                    strokeWidth={1.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              </g>
            )}
          </g>
        );
      })}
    </g>
  );
}
