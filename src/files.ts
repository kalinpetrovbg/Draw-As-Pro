import { type Doc, type Page, names, symbols, sides, bounds } from "./model";
export function parse(input: string): Doc {
  const d = JSON.parse(input);
  const str = (v: unknown) => typeof v === "string" && v.length < 10000;
  const num = (v: unknown) =>
    typeof v === "number" && Number.isFinite(v) && Math.abs(v) < 1e7;
  const color = (v: string) => /^#[0-9a-f]{6}$/i.test(v);
  const seen = new Set<string>();
  function key(id: string) {
    if (!str(id) || !id || seen.has(id)) throw Error();
    seen.add(id);
  }
  if (
    d.version !== 1 ||
    !str(d.name) ||
    !Array.isArray(d.pages) ||
    !d.pages.length
  )
    throw Error();
  for (const p of d.pages as Page[]) {
    key(p.id);
    if (!str(p.name) || !Array.isArray(p.items) || !Array.isArray(p.links))
      throw Error();
    const nodes = new Set<string>();
    for (const n of p.items) {
      key(n.id);
      nodes.add(n.id);
      if (
        !str(n.kind) ||
        (n.icon !== undefined && !symbols.includes(n.icon)) ||
        !["left", "right", "center"].includes(n.align) ||
        !Object.hasOwn(names, n.kind) ||
        !str(n.label) ||
        ![n.x, n.y, n.w, n.h, n.size, n.weight, n.radius].every(num) ||
        Math.min(n.w, n.h, n.size) <= 0 ||
        ![n.fill, n.color, n.stroke].every(color) ||
        (n.icon && !symbols.includes(n.icon)) ||
        (n.points &&
          (!Array.isArray(n.points) ||
            n.points.some((q) => !num(q.x) || !num(q.y))))
      )
        throw Error();
    }
    for (const l of p.links) {
      key(l.id);
      if (
        !nodes.has(l.from) ||
        !nodes.has(l.to) ||
        !color(l.stroke) ||
        !num(l.weight) ||
        !str(l.label) ||
        (l.start && !sides.includes(l.start)) ||
        (l.end && !sides.includes(l.end))
      )
        throw Error();
    }
  }
  return d;
}
function download(file: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
export async function save(d: Doc, p: Page, format: string) {
  const name = d.name + "." + format;
  if (format === "json")
    return download(
      new Blob([JSON.stringify(d, null, 2)], { type: "application/json" }),
      name,
    );
  const art = document.querySelector("#art")!.cloneNode(true) as SVGGElement;
  art
    .querySelectorAll("[opacity]")
    .forEach((n) => n.removeAttribute("opacity"));
  const b = bounds(p.items),
    w = b.w + 100,
    h = b.h + 100;
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    w +
    '" height="' +
    h +
    '" viewBox="' +
    [b.x - 50, b.y - 50, w, h].join(" ") +
    '">' +
    new XMLSerializer().serializeToString(art) +
    "</svg>";
  const file = new Blob([svg], { type: "image/svg+xml" });
  if (format === "svg") return download(file, name);
  const img = new Image();
  img.src = URL.createObjectURL(file);
  try {
    await img.decode();
  } finally {
    URL.revokeObjectURL(img.src);
  }
  const c = document.createElement("canvas"),
    s = Math.min(2, 8192 / Math.max(w, h));
  c.width = Math.ceil(w * s);
  c.height = Math.ceil(h * s);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  if (format === "png") {
    const blob = await new Promise<Blob | null>((resolve) => c.toBlob(resolve));
    if (!blob) throw Error();
    return download(blob, name);
  }
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({
    orientation: w > h ? "landscape" : "portrait",
    unit: "pt",
    format: [c.width / 2, c.height / 2],
    compress: true,
  });
  pdf.addImage(c, "PNG", 0, 0, c.width / 2, c.height / 2);
  pdf.save(name);
}
