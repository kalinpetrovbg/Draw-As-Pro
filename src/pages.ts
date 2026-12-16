import { type Doc, type Page, id } from "./model";
import { ancestry } from "./features";

// Copy the selected subtree as a separate top-level page. History stays with its originals.
export function duplicatePage(doc: Doc, source: Page) {
  const pages = new Map(doc.pages.map((p) => [p.id, p]));
  const ids = new Map([[source.id, id()]]);
  const queue = [source];
  for (const p of queue) {
    for (const n of p.items) {
      if (n.child && !ids.has(n.child)) {
        ids.set(n.child, id());
        queue.push(pages.get(n.child)!);
      }
    }
  }
  let suffix = 1;
  let name = source.name.slice(0, 9980) + " (copy)";
  const names = new Set(doc.pages.map((p) => p.name));
  while (names.has(name))
    name = source.name.slice(0, 9980) + " (copy " + ++suffix + ")";
  const copies = queue.map((p) => {
    const nodes = new Map(p.items.map((n) => [n.id, id()]));
    return {
      ...p,
      id: ids.get(p.id)!,
      name: p === source ? name : p.name,
      items: p.items.map((n) => ({
        ...n,
        id: nodes.get(n.id)!,
        child: n.child ? ids.get(n.child) : undefined,
        points: n.points?.map((pt) => ({ ...pt })),
      })),
      links: p.links.map((l) => ({
        ...l,
        id: id(),
        from: nodes.get(l.from)!,
        to: nodes.get(l.to)!,
        via: l.via?.map((pt) => ({ ...pt })),
      })),
    };
  });
  return { doc: { ...doc, pages: [...doc.pages, ...copies] }, page: copies[0] };
}

export function deletePage(doc: Doc, source: Page) {
  if (doc.pages.length <= 1 || !doc.pages.some((p) => p.id === source.id))
    return;
  // Children become independent pages. No live or historical link may target a removed page.
  const detach = (p: Page) =>
    p.items.some((n) => n.child === source.id)
      ? {
          ...p,
          items: p.items.map((n) =>
            n.child === source.id ? { ...n, child: undefined } : n,
          ),
        }
      : p;
  const pages = doc.pages.filter((p) => p.id !== source.id).map(detach);
  const snapshots = doc.snapshots
    ?.filter((s) => s.page.id !== source.id)
    .map((s) => ({ ...s, page: detach(s.page) }));
  const parent = ancestry(doc, source).at(-2);
  const page =
    pages.find((p) => p.id === parent?.id) ??
    pages.find(
      (p) => !pages.some((q) => q.items.some((n) => n.child === p.id)),
    )!;
  return { doc: { ...doc, pages, snapshots }, page };
}
