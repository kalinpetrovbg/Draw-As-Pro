# DrawAsPro roadmap

DrawAsPro starts with the task of drawing. Each milestone should be usable without an account, hosted database or AI service.

## v0.2 progress

All ten diagram tools have initial implementations. See the [usage guide](README.md#ten-diagram-tools-in-v02). The first three milestones have working editor flows. Milestone 4 includes closed-stroke conversion and obstacle-aware routing with waypoints. Milestone 5 includes named per-page snapshots and selective restore. Larger libraries, reusable components, performance profiling, accessibility work and localization remain open.

## 1 · Everyday editing

- Open directly into an editable example or start a blank page.
- Pan, zoom, fit, select multiple objects, move, resize and label shapes.
- Connect shapes, label arrows, change styles, reorder and lock layers.
- Undo, redo, autosave in IndexedDB and exchange editable JSON files.

**Exit test** — create and reload a branching flowchart without losing work.

## 2 · Faster diagramming

- Smart Insert splits a connector when a shape lands on it. Deleting a simple middle step restores the connection.
- Magic Cleanup previews automatic layout before applying it.
- Shape morphing preserves identity and connections. Focus mode isolates related objects.
- Templates, diagram themes, presentation and SVG, PNG and PDF exports.

**Exit test** — demonstrate the full workflow on an existing diagram, undo layout and export a clean copy.

## 3 · Nested diagrams and semantic zoom

- Associate a child canvas with any shape, navigate with breadcrumbs and retain each camera.
- Add a zoom threshold with hysteresis for inline previews, explicit entry and a reduced-motion option.
- Preserve external connections while changing detail levels.

**Exit test** — navigate three nested diagrams without losing context or changing edge endpoints.

## 4 · Advanced drawing

- Convert hand-drawn strokes into shapes with a reversible suggestion.
- Route connectors around obstacles and labels. Allow manual waypoints.
- Expand UML, ERD, infrastructure, mind map and organizational chart libraries.
- Add reusable components, swimlanes and comments.

## 5 · Visual history and scale

- Compare named snapshots by stable object ID, highlight additions, edits and removals, and restore individual changes.
- Profile large graphs, add viewport culling and move layout to a worker where measured.
- Extend touch, keyboard and screen-reader testing. Add Bulgarian localization.

The README tracks shipped functionality. This file describes direction, not a release commitment.
