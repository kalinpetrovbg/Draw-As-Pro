const { chromium } = require(process.argv[2] || "playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 805 },
      hasTouch: true,
      isMobile: true,
    });
    page.setDefaultTimeout(4500);
    page.on("pageerror", console.error);
    let approveDelete = false;
    page.on("dialog", async (d) => {
      if (approveDelete && d.type() === "confirm") return d.accept();
      console.log("dialog", d.message());
      await d.dismiss();
    });
    const saves = [];
    await page.exposeFunction("nativeSave", (name, b64) =>
      saves.push({ name, buffer: Buffer.from(b64, "base64") }),
    );
    await page.addInitScript(
      () => (window.DrawAsProAndroid = { save: window.nativeSave }),
    );
    const fs = require("fs");
    fs.mkdirSync(".qa", { recursive: true });
    await page.route("https://appassets.androidplatform.net/**", (route) => {
      const path = ".qa/web" + new URL(route.request().url()).pathname;
      if (!fs.existsSync(path)) return route.abort();
      return route.fulfill({ path });
    });
    try {
      await page.goto("https://appassets.androidplatform.net/index.html");
      const tap = (title) =>
        page
          .locator('[title^="' + title + '"]')
          .first()
          .tap();
      await page.locator("#art").waitFor();
      await page.waitForTimeout(350);
      await page.screenshot({ path: ".qa/phone.png" });
      const count = () => page.locator("#art [data-node]").count();
      const before = await count();
      assert(before > 0);
      console.log("Initial nodes", before);
      const cdp = await page.context().newCDPSession(page);
      const pageMenu = () => tap("Pages");
      const remove = page.getByRole("button", { name: "Delete page" });
      await pageMenu();
      assert(await remove.isDisabled());
      await page.getByText("Duplicate page").tap();
      assert.match(await page.locator(".pageName").innerText(), /copy/);
      assert.equal(await count(), before);
      await pageMenu();
      await page.screenshot({ path: ".qa/pages.png" });
      await remove.tap();
      assert.match(await page.locator(".pageName").innerText(), /copy/);
      approveDelete = true;
      await pageMenu();
      await remove.tap();
      assert.doesNotMatch(await page.locator(".pageName").innerText(), /copy/);
      await tap("Undo");
      assert.match(await page.locator(".pageName").innerText(), /copy/);
      await tap("Redo");
      await pageMenu();
      assert(await remove.isDisabled());
      await pageMenu();
      await tap("Rectangle");
      await page.touchscreen.tap(155, 205);
      await page.waitForTimeout(200);
      assert.equal(await count(), before + 1);
      await tap("Undo");
      assert.equal(await count(), before);
      await tap("Redo");
      assert.equal(await count(), before + 1);
      await page.waitForTimeout(350);
      await page.reload();
      await page.locator("#art").waitFor();
      assert.equal(await count(), before + 1);
      const transform = () =>
        page
          .locator("#art")
          .evaluate((e) => e.parentElement.getAttribute("transform"));
      const prior = await transform();
      for (const [type, d] of [
        ["touchStart", 42],
        ["touchMove", 65],
        ["touchMove", 98],
        ["touchEnd", 0],
      ]) {
        await cdp.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: d
            ? [
                { x: 180 - d, y: 320, id: 1 },
                { x: 180 + d, y: 320, id: 2 },
              ]
            : [],
        });
        await page.waitForTimeout(80);
      }
      console.log("Pinch", prior, await transform());
      assert.notEqual(prior, await transform());
      assert.equal(await count(), before + 1);
      await tap("Document menu");
      assert.equal(
        await page.evaluate(() =>
          window.dispatchEvent(
            new Event("drawaspro-back", { cancelable: true }),
          ),
        ),
        false,
      );
      for (const ext of ["JSON", "SVG", "PNG", "PDF"]) {
        await tap("Export");
        await page.locator(".popup button").filter({ hasText: ext }).tap();
        for (
          let i = 0;
          i < 60 && !saves.at(-1)?.name.endsWith("." + ext.toLowerCase());
          i++
        )
          await page.waitForTimeout(100);
        const { name, buffer } = saves.at(-1);
        console.log(name, buffer.length, buffer.subarray(0, 5).toString("hex"));
        assert(name.endsWith("." + ext.toLowerCase()));
        const signatures = {
          JSON: "7b",
          SVG: "3c737667",
          PNG: "89504e470d0a1a0a",
          PDF: "25504446",
        };
        assert(buffer.toString("hex", 0, 8).startsWith(signatures[ext]));
      }
      await tap("Document menu");
      await page.getByText("New blank page").tap();
      assert.equal(await count(), 0);
      await page
        .locator("input[type=file]")
        .setInputFiles({ ...saves[0], mimeType: "application/json" });
      await page.waitForTimeout(300);
      assert.equal(await count(), before + 1);
      await page.setViewportSize({ width: 805, height: 390 });
      await page.waitForTimeout(350);
      await tap("Rectangle");
      await page.touchscreen.tap(399, 162);
      await page.waitForTimeout(300);
      await page.screenshot({ path: ".qa/landscape.png" });
      await page.setViewportSize({ width: 390, height: 805 });
      await page.reload();
      await page.locator("#art").waitFor();
      await page.waitForTimeout(350);
      const frame = () =>
        page
          .locator("g[data-node] > rect[fill=none][pointer-events=none]")
          .first()
          .boundingBox();
      const drag = async (selector, dx, dy) => {
        const r = await page.locator(selector).first().boundingBox();
        const x = r.x + r.width / 2,
          y = r.y + r.height / 2;
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchStart",
          touchPoints: [{ x, y }],
        });
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x: x + dx, y: y + dy }],
        });
        if (
          selector.includes("data-resize") ||
          selector.includes("data-corner")
        ) {
          await page.locator(".resizeSize").waitFor();
          assert.equal(await page.locator(".connectArrow").count(), 0);
          await page.screenshot({ path: ".qa/resizing.png" });
        }
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchEnd",
          touchPoints: [],
        });
        await page.waitForTimeout(100);
      };
      assert.equal(await page.locator("[data-resize]").count(), 4);
      assert.equal(await page.locator("[data-side]").count(), 4);
      assert.equal(await page.locator(".resizeDot").count(), 8);
      assert.equal(await page.locator(".connectArrow").count(), 4);
      const initial = await frame();
      await drag('[data-resize="e"]', 35, 18);
      const wider = await frame();
      assert(Math.abs(wider.width - initial.width - 35) < 1);
      assert.equal(wider.height, initial.height);
      assert.equal(wider.y, initial.y);
      await drag('[data-resize="n"]', -25, -14);
      const taller = await frame();
      assert(Math.abs(taller.height - wider.height - 14) < 1);
      assert.equal(taller.width, wider.width);
      assert.equal(taller.x, wider.x);
      await drag('[data-corner="2"]', 18, 12);
      const larger = await frame();
      assert(larger.width > taller.width && larger.height > taller.height);
      await page.screenshot({ path: ".qa/resized.png" });
      await page.locator('[title="Canvas settings"]').click();
      const snap = page.getByLabel("Snap to grid");
      const size = page.getByLabel("Snap size", { exact: true });
      await snap.check();
      await page.locator(".gridSteps").getByText("25", { exact: true }).click();
      assert.equal(await size.inputValue(), "25");
      await page.getByRole("button", { name: "Ocean", exact: true }).click();
      await size.fill("17");
      await size.press("Enter");
      await page.screenshot({ path: ".qa/grid-settings.png" });
      await page.reload();
      await page.locator("#art").waitFor();
      await page.locator('[title="Canvas settings"]').click();
      assert(await snap.isChecked());
      assert.equal(
        await page
          .getByRole("button", { name: "Ocean", exact: true })
          .getAttribute("aria-pressed"),
        "true",
      );
      assert.equal(await size.inputValue(), "17");
      await page.locator('[title="Close properties"]').click();
      await page.locator('[title="Add page"]').click();
      await page.locator('[title="Zoom out"]').click();
      await page.locator('[title^="Rectangle"]').click();
      await page.touchscreen.tap(155, 303);
      const onGrid = async () => {
        const bounds = await page
          .locator("#art [data-node]")
          .first()
          .evaluate((el) => {
            const pos = el.transform.baseVal.consolidate().matrix;
            const box = el.getBBox();
            return [pos.e, pos.f, box.width, box.height];
          });
        assert.equal(
          await page.locator("#canvas-dots").getAttribute("width"),
          "17",
        );
        for (const v of bounds)
          assert(Math.abs(v % 17) < 0.001, "off grid: " + bounds);
        return bounds;
      };
      const placed = await onGrid();
      assert.equal(
        await page.locator("#art [data-node] > g").first().getAttribute("fill"),
        "#e3efff",
      );
      await drag("#art [data-node]", 48, 37);
      const moved = await onGrid();
      assert.notDeepEqual(placed.slice(0, 2), moved.slice(0, 2));
      assert.deepEqual(placed.slice(2), moved.slice(2));
      await drag('[data-resize="e"]', 24, 21);
      const sized = await onGrid();
      assert(sized[2] > moved[2] && sized[3] === moved[3]);
      await page.screenshot({ path: ".qa/snapped.png" });
      await page.locator('[title^="Rectangle"]').click();
      await page.touchscreen.tap(188, 520);
      const arrow = await page.locator('[data-side="n"]').first().boundingBox();
      const target = await page
        .locator("#art [data-node]")
        .first()
        .boundingBox();
      await drag(
        '[data-side="n"]',
        target.x + target.width / 2 - arrow.x - arrow.width / 2,
        target.y + target.height / 2 - arrow.y - arrow.height / 2,
      );
      assert.equal(await page.locator("#art [data-edge]").count(), 1);
      console.log("PASS");
    } finally {
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
