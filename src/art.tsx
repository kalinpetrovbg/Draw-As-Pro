import {
  Bell,
  CheckCircle2,
  Clock,
  ShoppingBag,
  CreditCard,
  User,
  Server,
  Mail,
  Globe,
  Play,
} from "lucide-react";
import {
  type Item,
  type Kind,
  type Link,
  type Pt,
  curve,
  segments,
  lerp,
} from "./model";
const icons = {
  bell: Bell,
  check: CheckCircle2,
  clock: Clock,
  bag: ShoppingBag,
  card: CreditCard,
  user: User,
  server: Server,
  mail: Mail,
  globe: Globe,
  play: Play,
};
const paths: Partial<Record<Kind, string>> = {
  diamond: "M50 0L100 50 50 100 0 50Z",
  triangle: "M50 0L100 100H0Z",
  hex: "M20 0H80L100 50 80 100H20L0 50Z",
  data: "M19 0H100L81 100H0Z",
  db: "M0 16C0 -5 100 -5 100 16V84C100 105 0 105 0 84ZM0 16C0 37 100 37 100 16",
  paper: "M0 0H100V88C63 50 45 122 0 90Z",
  process: "M0 0H100V100H0ZM14 0V100M86 0V100",
  cloud:
    "M19 94C-5 94 -6 44 14 43Q11 16 32 21C40 -11 78 -3 80 33C107 29 107 94 83 94Z",
  arrow: "M0 28H60V0L100 50 60 100V72H0Z",
  left: "M100 28H40V0L0 50 40 100V72H100Z",
  both: "M0 50L30 0V28H70V0L100 50 70 100V72H30V100Z",
  star: "M50 0L64 34 100 37 72 61 80 100 50 79 20 100 28 61 0 37 36 34Z",
  note: "M0 0H100V74L76 100H0ZM76 100V74H100",
};
export function Figure({
  kind: k,
  w,
  h,
  r = 5,
  points,
}: {
  kind: Kind;
  w: number;
  h: number;
  r?: number;
  points?: Pt[];
}) {
  if (k === "ellipse")
    return <ellipse cx={w / 2} cy={h / 2} rx={w / 2} ry={h / 2} />;
  if (k === "pen")
    return (
      <polyline
        fill="none"
        points={points?.map((p) => p.x * w + "," + p.y * h).join(" ")}
      />
    );
  if (k === "text")
    return <rect width={w} height={h} fill="transparent" stroke="none" />;
  if (paths[k])
    return (
      <svg
        width={w}
        height={h}
        overflow="visible"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        <path d={paths[k]} vectorEffect="non-scaling-stroke" />
      </svg>
    );
  return <rect width={w} height={h} rx={k === "pill" ? h / 2 : r} />;
}
const ctx = document.createElement("canvas").getContext("2d")!;
export function NodeArt({ n }: { n: Item }) {
  const Icon = n.icon && icons[n.icon],
    s = n.size,
    weight = n.bold ? 620 : 420;
  ctx.font = weight + " " + s + 'px "Inter Variable", Arial';
  const measure = (l: string) => ctx.measureText(l).width;
  const pad = Icon ? s + 12 : 0,
    max = Math.max(s, n.w * (n.kind === "diamond" ? 0.65 : 0.94) - pad - 6);
  const lines: string[] = [];
  for (const row of n.label.split("\n")) {
    let line = "";
    for (const word of row.split(" ")) {
      if (line && measure(line + " " + word) > max) {
        lines.push(line);
        line = "";
      }
      line += (line ? " " : "") + word;
    }
    lines.push(line);
  }
  const scale = Math.min(
    1,
    max / Math.max(1, ...lines.map(measure)),
    (n.h * 0.9) / (lines.length * s * 1.25),
  );
  const width = Math.max(...lines.map(measure)) * scale + pad;
  const x =
    n.align === "center"
      ? (n.w - width) / 2
      : n.align === "left"
        ? 10
        : n.w - width - 10;
  return (
    <g transform={"translate(" + n.x + " " + n.y + ")"} data-node={n.id}>
      <g
        fill={n.fill}
        stroke={n.stroke}
        strokeWidth={n.weight}
        strokeLinejoin="round"
        strokeLinecap="round"
        strokeDasharray={n.dash ? "7 5" : undefined}
      >
        <Figure {...n} r={n.radius} />
      </g>
      <g
        pointerEvents="none"
        transform={"translate(" + x + " " + n.h / 2 + ")"}
        fill={n.color}
      >
        {Icon && (
          <Icon
            y={-s / 2 - 1}
            width={s + 2}
            height={s + 2}
            color={n.color}
            fill={n.icon === "play" ? n.color : "none"}
          />
        )}
        {lines.map((l, i) => (
          <text
            key={i}
            fontFamily="Inter Variable, Arial, sans-serif"
            fontWeight={weight}
            fontStyle={n.italic ? "italic" : "normal"}
            textAnchor={
              n.align === "center"
                ? "middle"
                : n.align === "left"
                  ? "start"
                  : "end"
            }
            x={
              pad +
              (width - pad) *
                (n.align === "center" ? 0.5 : n.align === "left" ? 0 : 1)
            }
            y={
              (i - (lines.length - 1) / 2) * s * 1.25 * scale + s * 0.35 * scale
            }
            fontSize={s * scale}
          >
            {l}
          </text>
        ))}
      </g>
    </g>
  );
}
function FlowMarkers({
  path,
  length,
  weight,
}: {
  path: string;
  length: number;
  weight: number;
}) {
  const count = Math.min(12, Math.ceil(length / 155));
  const duration = Math.max(1.05, length / 94);
  const dur = duration + "s";
  return (
    <g data-flow="" pointerEvents="none">
      {Array.from({ length: count }, (_, i) => {
        const begin = -((duration * i) / count) + "s";
        return (
          <g key={i}>
            <animateMotion
              path={path}
              rotate="auto"
              dur={dur}
              begin={begin}
              repeatCount="indefinite"
            />
            <animate
              attributeName="opacity"
              values="0;0.65;0.65;0"
              keyTimes="0;0.14;0.8;1"
              dur={dur}
              begin={begin}
              repeatCount="indefinite"
            />
            <g
              transform={
                "scale(" + 0.8 * Math.min(1.8, Math.max(1, weight / 5)) + ")"
              }
            >
              <path
                d="M-5 -6 L5 0 L-5 6"
                fill="none"
                stroke="white"
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M-5 -6 L5 0 L-5 6"
                fill="none"
                stroke="#6745ed"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          </g>
        );
      })}
    </g>
  );
}
export function Edge({
  l,
  ps,
  active,
  flow = false,
}: {
  l: Link;
  ps: Pt[];
  active?: boolean;
  flow?: boolean;
}) {
  const last = ps.at(-1)!,
    prev = ps.at(-2);
  if (!prev) return null;
  const path = curve(ps),
    parts = segments(ps);
  const { a, b } = parts.sort((a, b) => b.length - a.length)[0],
    p = lerp(a, b, 0.5);
  const stroke = active ? "#7047ff" : l.stroke,
    w = l.label.length * 8 + 20,
    tone =
      l.label === "Yes"
        ? ["#d9f7ee", "#11775c"]
        : l.label === "No"
          ? ["#ffe3e5", "#b7364b"]
          : ["#eff0fa", "#454562"];
  return (
    <g data-edge={l.id}>
      <path
        d={path}
        fill="none"
        stroke="transparent"
        strokeWidth="16"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d={path}
        fill="none"
        stroke={stroke}
        strokeWidth={active ? Math.max(4, l.weight + 1) : l.weight}
        strokeDasharray={l.dash ? "6 5" : undefined}
      />
      {flow && l.arrow && l.weight > 0 && (
        <FlowMarkers
          path={path}
          length={parts.reduce((sum, s) => sum + s.length, 0)}
          weight={l.weight}
        />
      )}
      {l.arrow && (
        <path
          d="M0 0L-10 -5L-10 5Z"
          fill={stroke}
          transform={
            "translate(" +
            last.x +
            " " +
            last.y +
            ") rotate(" +
            (Math.atan2(last.y - prev.y, last.x - prev.x) * 180) / Math.PI +
            ")"
          }
        />
      )}
      {l.label && (
        <g transform={"translate(" + p.x + " " + p.y + ")"}>
          <rect
            x={-w / 2}
            y="-12"
            width={w}
            height="24"
            rx="8"
            fill={tone[0]}
          />
          <text
            textAnchor="middle"
            y="4.5"
            fontFamily="Inter Variable, Arial"
            fontSize="13"
            fontWeight="650"
            fill={tone[1]}
          >
            {l.label}
          </text>
        </g>
      )}
    </g>
  );
}
