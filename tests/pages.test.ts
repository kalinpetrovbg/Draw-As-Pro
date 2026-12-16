import test from "node:test";
import assert from "node:assert/strict";
import { type Doc, sample } from "../src/model";
import { nest } from "../src/features";
import { deletePage, duplicatePage } from "../src/pages";
import { parse } from "../src/files";

function nested() {
  const p = sample();
  const doc: Doc = { version: 1, name: "Pages", pages: [p] };
  const result = nest(doc, p, p.items[0]);
  const [parent, child] = result.doc.pages;
  return {
    ...result.doc,
    snapshots: [
      { id: "s1", name: "Parent", page: parent },
      { id: "s2", name: "Child", page: child },
    ],
  };
}
test("duplicate copies links and nested pages with independent identifiers", () => {
  const doc = nested();
  const copy = duplicatePage(doc, doc.pages[0]);
  assert.equal(copy.doc.pages.length, 4);
  assert.equal(copy.page.items[0].child, copy.doc.pages[3].id);
  assert.equal(copy.page.links.length, doc.pages[0].links.length);
  assert.notEqual(copy.page.links[0].from, doc.pages[0].links[0].from);
  assert.equal(copy.doc.snapshots?.length, 2);
  assert.notEqual(
    duplicatePage(copy.doc, doc.pages[0]).page.name,
    copy.page.name,
  );
  parse(JSON.stringify(copy.doc));
});
test("deleting a nested page detaches live and saved references without changing undo state", () => {
  const doc = nested();
  const result = deletePage(doc, doc.pages[1])!;
  assert.equal(result.page.items[0].child, undefined);
  assert.equal(result.doc.snapshots?.length, 1);
  assert.equal(result.doc.snapshots?.[0].page.items[0].child, undefined);
  assert.equal(doc.pages[0].items[0].child, doc.pages[1].id);
  parse(JSON.stringify(result.doc));
});
test("children survive deleting a parent and the last page cannot be deleted", () => {
  const doc = nested();
  const result = deletePage(doc, doc.pages[0])!;
  assert.equal(result.page.id, doc.pages[1].id);
  assert.equal(deletePage(result.doc, result.page), undefined);
  parse(JSON.stringify(result.doc));
});
