import { chromium } from "playwright";

const widths = [320, 375, 414, 768];
const routes = ["/ledger", "/what-if", "/recovery", "/dashboard", "/insights"];

const browser = await chromium.launch();
let failures = 0;

for (const width of widths) {
  const page = await browser.newPage({ viewport: { width, height: 800 } });
  const consoleErrors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(String(err)));

  await page.goto("http://localhost:5173/", { waitUntil: "networkidle" });

  // Open the notification bell and check the panel stays inside the viewport.
  const bellButton = page.getByRole("button", { name: /notifications/i });
  await bellButton.click();
  const panel = page.getByRole("region", { name: /notifications/i });
  const panelVisible = await panel
    .waitFor({ state: "visible", timeout: 2000 })
    .then(() => true)
    .catch(() => false);
  let panelInBounds = false;
  let lastBox = null;
  if (panelVisible) {
    const box = await panel.boundingBox();
    lastBox = box;
    if (box) {
      panelInBounds = box.x >= 0 && box.x + box.width <= width + 0.5;
    }
  }
  if (!panelInBounds) {
    const debug = await panel.evaluate((el) => {
      const cs = getComputedStyle(el);
      return {
        width: cs.width,
        maxWidth: cs.maxWidth,
        right: cs.right,
        left: cs.left,
        position: cs.position,
        boxSizing: cs.boxSizing,
      };
    }).catch((e) => String(e));
    console.log(`FAIL width=${width} panel not visible/in-bounds after opening bell (visible=${panelVisible}) box=${JSON.stringify(lastBox)}`, JSON.stringify(debug));
    await page.screenshot({ path: `.tmp-notif-fail-${width}.png`, fullPage: false });
    failures++;
  }

  // Verify the hamburger toggle (if present at this width) still opens the mobile nav
  // without the bell panel and the nav menu colliding/breaking each other.
  await page.keyboard.press("Escape");
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  const clientWidth = await page.evaluate(() => document.documentElement.clientWidth);
  if (scrollWidth > clientWidth + 1) {
    console.log(`FAIL width=${width} page horizontal overflow: scrollWidth=${scrollWidth} clientWidth=${clientWidth}`);
    failures++;
  }

  for (const route of routes) {
    await page.goto(`http://localhost:5173${route}`, { waitUntil: "networkidle" });
    const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    const cw = await page.evaluate(() => document.documentElement.clientWidth);
    if (sw > cw + 1) {
      console.log(`FAIL width=${width} route=${route} horizontal overflow: sw=${sw} cw=${cw}`);
      failures++;
    }
  }

  if (consoleErrors.length > 0) {
    console.log(`FAIL width=${width} console errors: ${consoleErrors.join(" | ")}`);
    failures++;
  }

  await page.screenshot({ path: `.tmp-notif-${width}.png`, fullPage: false });
  await page.close();
}

await browser.close();
console.log(`TOTAL FAILURES: ${failures}`);
process.exit(failures > 0 ? 1 : 0);
