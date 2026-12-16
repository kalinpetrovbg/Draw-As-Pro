# DrawAsPro

[Open DrawAsPro](https://kalinpetrovbg.github.io/Draw-As-Pro/) to edit SVG diagrams in the browser. Start with the editable checkout flow, use **Templates** to add an example, or click **+** beside the page name to draw on a blank page.

## Android

[Download the signed Android APK](./android/DrawAsPro.apk) · [Build and test instructions](./android/README.md)

The APK runs this same diagram editor offline using Android System WebView. Pinch or pan with two fingers. To move a project between desktop and Android, export **JSON · Editable file** and open it from the document menu on the other device. Local workspaces do not sync.

## Run locally

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Open the localhost address Vite prints. To run tests and produce a static build, use `npm test` and `npm run build`. Serve the resulting `dist/` directory over HTTPS or localhost.

## Try it

1. Press **S** or click the shapes icon to open the searchable library. Drag a shape onto an arrow. **Smart Insert** creates two links and makes room for the new step. Delete a single step with one incoming and one outgoing link to reconnect its neighbors.
2. Double-click a shape or connector to edit its label. Drag an outside arrow to another shape to connect them. Drag a corner dot to resize both dimensions or a side dot to change only width or height.
3. Select several shapes with Shift or drag a selection box. Use the floating color strip for quick edits. Right-click a shape or use the sliders on the strip for **Style**, **Layout**, and **Text**. Use **L** to find and lock layers. Right-click empty space or press the comma key for canvas settings.
4. Choose **Magic cleanup** to preview a vertical or horizontal layout. Apply it or cancel. Use the eye button to focus on immediate neighbors.
5. Present with the play button. Use the left and right arrow keys to change pages and Escape to exit.

New connectors start at 3 px. On touchscreens a tap within 22 screen pixels of a connector selects the closest line. Existing diagrams retain their line widths.

Toggle **Flow** (double chevron on mobile) or press **G** in the editor or presentation to animate direction markers along arrows. This view setting starts off and leaves exports static.

Hold Space and drag to pan. Scroll to zoom. Press 0 to fit. Use Ctrl/Cmd-Z to undo, Ctrl/Cmd-D to duplicate and Ctrl/Cmd-S to download editable JSON.

## Storage and export

The web editor saves changes in IndexedDB for this browser profile and origin. Android stores the document in a private file and grid settings in SharedPreferences. There is one active document with multiple pages. Opening JSON from the document menu replaces it. Download a JSON backup before switching devices or clearing browser data. Undo history is in memory only.

SVG, PNG and PDF export the current page. PDF contains a raster image. JSON contains all pages. No account or server-side document storage is required.

## Ten diagram tools in v0.2

| Tool | How to use it |
| --- | --- |
| Smart Insert | Drop a shape on a link. Deleting a single intermediate step reconnects its neighbors. |
| Magic Cleanup | Preview a top-down or left-to-right layout. Applying a layout resets manual routing. |
| Shape Morph | Choose a new type in Properties. The shape keeps its ID and connections. |
| Focus Mode | Select a shape and press F to dim unrelated objects. Press F again to exit. |
| Guided Presentation | Click Present. Step through shapes with Down and Up. Left and Right switch pages. |
| Infinite Nesting | Select a shape and press Ctrl/Cmd-Enter. Return via breadcrumbs or Alt-Backspace. Removing the host leaves its child accessible as a separate page. |
| Semantic Zoom | At 155% a populated child appears inside its parent. Click to enter. The preview closes at 128%. |
| Sketch to Diagram | Press P, draw a single closed contour, then convert or keep it. Recognizes rectangles, ellipses, diamonds and triangles. Undo restores the original stroke. |
| Smart Routing | Orthogonal paths avoid shape bounds and earlier connector labels where possible. Select a link and choose Add waypoint, then click empty space. Auto route clears waypoints. |
| Visual History | Use the history icon beside Undo to save a named page snapshot. Compare it with the current page, revert one change or restore the page. Snapshots persist in JSON and local storage. |

Snapshots apply to a single page. Snapshot nested pages separately to record their contents. Duplicating a shape copies its appearance without its child. Splitting a link resets its waypoints. Dense or overlapping shapes can force a fallback route.

## Scope of v0.2

Desktop-first editor built with React, TypeScript, SVG, Zustand, Dagre and Vite. Includes a checkout flow, org chart, system map and mind map. Automatic routing uses orthogonal segments. Lines can cross objects, and locked shapes can overlap rearranged neighbors. Review layout before applying it.

See the [roadmap](ROADMAP.md) for further diagram libraries, collaboration features and performance work.
