import { expect, test, type Locator } from "@playwright/test";
import { bottle, button, entry, ink, shown, standInCreature } from "./support/contact";
import { contact, projects } from "./support/content";
import { linkTo } from "./support/visitor";

const PHONE = { width: 390, height: 844 };
// Text smaller than this needs a pinch to read on a phone.
const SMALLEST_READABLE = 12;
const CREATURE_REPLY = "Something with many arms. What would you like to tell Sander?";

test.use({ viewport: PHONE, hasTouch: true, isMobile: true });

/** Checks a thing is on screen and large enough to read. */
async function expectReadable(thing: Locator) {
  await expect(thing).toBeVisible();
  const box = await thing.boundingBox();
  if (!box) throw new Error(`${await thing.textContent()} has no box`);
  expect(box.height, `${await thing.textContent()} is too small`).toBeGreaterThanOrEqual(SMALLEST_READABLE);
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(PHONE.width);
}

test("UC-27 the chat fits a phone and reads without a pinch", async ({ page }) => {
  await standInCreature(page, [{ words: CREATURE_REPLY, draft: null }]);
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);

  // The bottle floats past the tip of the third arm.
  const thirdArm = await linkTo(page, projects[2].liveSiteLink).boundingBox();
  const fourthArm = await linkTo(page, projects[3].liveSiteLink).boundingBox();
  const floating = await bottle(page).boundingBox();
  if (!thirdArm || !fourthArm || !floating) throw new Error("an arm or the bottle has no box");
  expect(floating.y, "the bottle is not below the third arm").toBeGreaterThan(thirdArm.y + thirdArm.height);
  expect(floating.y + floating.height, "the bottle is not above the fourth arm").toBeLessThan(fourthArm.y);
  expect(floating.x, "the bottle is not past the third arm").toBeGreaterThan(thirdArm.x + thirdArm.width);

  // Tap the bottle; a visitor taps once it shows, though it sways.
  await bottle(page).tap({ force: true });
  await expect(entry(page)).toBeFocused({ timeout: 6000 });
  await entry(page).fill("Hello down there.");
  await button(page, contact.sendLine).tap();
  await expect(shown(page, CREATURE_REPLY)).toBeVisible();

  // The ink covers most of the screen below the body.
  const cloud = await ink(page).boundingBox();
  if (!cloud) throw new Error("the ink has no box");
  const left = Math.max(0, cloud.x);
  const right = Math.min(PHONE.width, cloud.x + cloud.width);
  const bottom = Math.min(PHONE.height, cloud.y + cloud.height);
  expect(right - left, "the ink is too narrow").toBeGreaterThan(PHONE.width * 0.9);
  expect(bottom - cloud.y, "the ink is too short").toBeGreaterThan((PHONE.height - cloud.y) * 0.6);
  expect(cloud.y, "the ink covers the top of the screen").toBeGreaterThan(PHONE.height * 0.1);

  // Every line and button reads and taps without a pinch.
  for (const words of [contact.openingLine, "Hello down there.", CREATURE_REPLY]) {
    await expectReadable(shown(page, words));
  }
  for (const words of [contact.close, contact.sendLine]) {
    await expectReadable(button(page, words));
  }
  await expectReadable(entry(page));

  const sidewaysScroll = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(sidewaysScroll).toBeLessThanOrEqual(0);
});
