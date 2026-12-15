import { expect, test } from "@playwright/test";
import { entry, expectInsideInk, ink, restOnBottle, shown, standInCreature } from "./support/contact";
import { contact } from "./support/content";
import { DESKTOP_WINDOW, partOf, pictureArea, shareOfPaint } from "./support/visitor";

// Shares of the picture: left, top, right, bottom.
const ARM_ROOT = [0.29, 0.4, 0.36, 0.5];
const MIDDLE = [0.45, 0.35, 0.6, 0.55];
const LARGE_EYE = [0.03, 0.01, 0.22, 0.34];
// How long a visitor watches the ink swell.
const SWELL_WATCH = 4000;

test.use({ viewport: DESKTOP_WINDOW });

test("UC-19 ink swells from the body and the chat opens in it", async ({ page, browser }) => {
  await standInCreature(page, []);
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  const picture = await pictureArea(page);
  const sheet = await browser.newPage();
  const rust = (shares: number[]) => shareOfPaint(page, sheet, partOf(picture, shares), "rust");
  const eyeBefore = await shareOfPaint(page, sheet, partOf(picture, LARGE_EYE), "yellow");
  const rootBefore = await rust(ARM_ROOT);
  expect(await rust(MIDDLE), "an arm should cross the middle").toBeGreaterThan(0.1);

  // Follow "Contact" with the pointer.
  await restOnBottle(page);
  await page.mouse.down();
  await page.mouse.up();
  const opened = Date.now();

  // Watch the ink reach the arm's root, then the middle.
  let rootCovered = Infinity;
  let middleCovered = Infinity;
  while (Date.now() - opened < SWELL_WATCH && middleCovered === Infinity) {
    // The root's look comes last, so slow looks cannot fail.
    const middle = await rust(MIDDLE);
    const root = await rust(ARM_ROOT);
    const now = Date.now() - opened;
    if (root < rootBefore / 2) rootCovered = Math.min(rootCovered, now);
    if (middle < 0.02) middleCovered = now;
  }
  expect(middleCovered, "the ink never covered the middle").toBeLessThan(SWELL_WATCH);
  expect(middleCovered, "the ink appeared without swelling").toBeGreaterThan(300);
  expect(rootCovered, "the ink did not start at the body").toBeLessThanOrEqual(middleCovered);

  // The opening line reads inside the ink; the entry holds focus.
  await expect(ink(page)).toBeVisible();
  const opening = shown(page, contact.openingLine);
  await expect(opening).toBeVisible();
  await expectInsideInk(page, opening);
  await expect(entry(page)).toBeFocused();

  // The big eye stays in view; one look may catch a blink.
  await expect
    .poll(() => shareOfPaint(page, sheet, partOf(picture, LARGE_EYE), "yellow"), "the ink hid the big eye")
    .toBeGreaterThan(eyeBefore * 0.8);
  await sheet.close();
});
