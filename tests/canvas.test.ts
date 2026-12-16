import test from "node:test";
import assert from "node:assert/strict";
import {
  type Doc,
  sample,
  themeDocument,
  themeItem,
  themePage,
  shape,
  palette,
} from "../src/model";
import { parse } from "../src/files";
import { useEditor } from "../src/store";
import { loadGrid, saveGrid } from "../src/grid";

test("one theme reaches all pages including nested pages and is undone in a single step", () => {
  const first = sample(),
    child = sample(),
    another = sample();
  first.items[0].child = child.id;
  another.items[1].locked = true;
  const doc: Doc = {
    version: 1,
    name: "Workspace",
    pages: [first, child, another],
  };
  const next = themeDocument(doc, "Mono");
  for (const p of next.pages) assert.equal(p.items[0].fill, palette[0][0]);
  assert.equal(next.pages[2].items[1], another.items[1]);
  assert.deepEqual(parse(JSON.stringify(next)).theme, "Mono");
  assert.throws(() => parse(JSON.stringify({ ...next, theme: "__proto__" })));
  useEditor.setState({ doc, past: [], future: [] });
  useEditor.getState().commit(next);
  useEditor.getState().history(false);
  assert.equal(useEditor.getState().doc, doc);
  useEditor.getState().history(true);
  assert.equal(useEditor.getState().doc, next);
});

test("templates and new shapes inherit the theme without changing existing custom colors on load", () => {
  const template = themePage(sample(), "Ocean");
  assert.equal(template.items[0].fill, palette[2][0]);
  const n = themeItem(shape("rect", { x: 0, y: 0 }), 1, "Ocean");
  assert.equal(n.fill, palette[3][0]);
  template.items[2].fill = "#123456";
  const loaded = parse(
    JSON.stringify({
      version: 1,
      name: "Colors",
      pages: [template],
      theme: "Ocean",
    }),
  );
  assert.equal(loaded.pages[0].items[2].fill, "#123456");
});

test("Android grid preferences survive without browser storage", () => {
  let json = "";
  const bridge = {
    readGrid: () => json,
    writeGrid: (size: number, snap: boolean, dots: boolean) => {
      json = JSON.stringify({ size, snap, dots });
      return true;
    },
  };
  const prefs = { size: 17, snap: true, dots: false };
  assert(saveGrid(prefs, bridge));
  assert.deepEqual(loadGrid(bridge), prefs);
  assert.equal(saveGrid(prefs, { writeGrid: () => false }), false);
});
