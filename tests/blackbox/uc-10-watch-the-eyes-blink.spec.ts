import { expect, test } from "@playwright/test";
import { partOf, pictureArea, shareOfPaint } from "./support/visitor";

const WATCH_TIME = 30_000;
// Shares of the picture: left, top, right, bottom.
const LARGE_EYE = [0.0625, 0.176, 0.1875, 0.278];
const FISH_WATER = [0.734, 0.417, 0.893, 0.58];

/** Watches a paint until it dips and comes back. */
async function seesBlink(samplePaint: () => Promise<number>, dip: number): Promise<boolean> {
  const started = Date.now();
  let fullest = 0;
  let closed = false;
  while (Date.now() - started < WATCH_TIME) {
    const share = await samplePaint();
    fullest = Math.max(fullest, share);
    closed = closed || share < fullest * dip;
    if (closed && share > fullest * 0.97) return true;
  }
  return false;
}

test("UC-10 the creature's eyes and a dweller's close and reopen", async ({ page, browser }) => {
  test.slow();
  await page.goto("/");
  const eye = partOf(await pictureArea(page), LARGE_EYE);
  const sheet = await browser.newPage();

  // The open eye is yellow; its lid is not.
  expect(await shareOfPaint(page, sheet, eye, "yellow")).toBeGreaterThan(0.5);
  const blinked = await seesBlink(() => shareOfPaint(page, sheet, eye, "yellow"), 0.5);
  expect(blinked, "the creature's eye never closed and reopened").toBe(true);

  // Fish hold still with scripts off, so a blink shows alone.
  const still = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 1920, height: 1080 } });
  await still.goto(page.url());
  const water = partOf(await pictureArea(still), FISH_WATER);

  // A fish's eye is cream; its lid is lime like its body.
  expect(await shareOfPaint(still, sheet, water, "cream")).toBeGreaterThan(0);
  const fishBlinked = await seesBlink(() => shareOfPaint(still, sheet, water, "cream"), 0.93);
  await sheet.close();
  await still.close();
  expect(fishBlinked, "no fish's eye closed and reopened").toBe(true);
});
