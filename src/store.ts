import { create } from "zustand";
import { get, set } from "idb-keyval";
import { sample, type Doc, type Page } from "./model";
type State = {
  doc: Doc;
  past: Doc[];
  future: Doc[];
  commit: (doc: Doc) => void;
  edit: (page: Page) => void;
  history: (redo: boolean) => void;
  status: string;
};
const initial: Doc = { version: 1, name: "Checkout flow", pages: [sample()] };
export const useEditor = create<State>((update, read) => ({
  doc: initial,
  past: [],
  future: [],
  status: "Saved",
  commit: (doc) =>
    update((s) => ({ doc, past: [...s.past.slice(-79), s.doc], future: [] })),
  edit: (p) => {
    const { doc, commit } = read();
    commit({
      ...doc,
      pages: doc.pages.map((page) => (page.id === p.id ? p : page)),
    });
  },
  history: (redo) =>
    update((s) => {
      const a = redo ? "future" : "past",
        b = redo ? "past" : "future";
      return s[a].length
        ? {
            ...s,
            doc: s[a].at(-1)!,
            [a]: s[a].slice(0, -1),
            [b]: [...s[b], s.doc],
          }
        : s;
    }),
}));
type Workspace = {
  readDocument: () => string | null;
  writeDocument: (json: string) => boolean;
};

export async function restore() {
  const key = "draw-as-pro-v1";
  const bridge = (window as Window & { DrawAsProAndroid?: Partial<Workspace> })
    .DrawAsProAndroid;
  const native =
    bridge?.readDocument && bridge.writeDocument
      ? (bridge as Workspace)
      : undefined;
  try {
    const stored = native?.readDocument();
    if (stored === null) throw Error("Cannot read workspace");
    // On the first Android launch after upgrading, import the previous IndexedDB workspace.
    const doc: Doc | undefined = stored
      ? JSON.parse(stored)
      : await get<Doc>(key);
    if (doc) {
      useEditor.setState({ doc });
      if (native && !stored && !native.writeDocument(JSON.stringify(doc)))
        useEditor.setState({ status: "Save failed" });
    }
  } catch {
    useEditor.setState({ status: "Storage unavailable" });
    // Do not replace an unreadable workspace with the starter diagram.
    if (native) {
      alert(
        "Could not read the saved workspace. Automatic saving is paused. Export changes as JSON before closing.",
      );
      return;
    }
  }
  useEditor.subscribe(({ doc }, old) => {
    if (doc === old.doc) return;
    useEditor.setState({ status: "Saving…" });
    const done = (status: string) => {
      if (doc === useEditor.getState().doc) useEditor.setState({ status });
    };
    if (native) {
      try {
        done(
          native.writeDocument(JSON.stringify(doc)) ? "Saved" : "Save failed",
        );
      } catch {
        done("Save failed");
      }
      return;
    }
    set(key, doc).then(
      () => done("Saved"),
      () => done("Save failed"),
    );
  });
}
