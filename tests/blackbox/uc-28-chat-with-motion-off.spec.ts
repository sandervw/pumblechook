import { expect, test } from "@playwright/test";
import { bottle, ink, shown, standInCreature } from "./support/contact";
import { contact } from "./support/content";
import { DESKTOP_WINDOW } from "./support/visitor";

test.use({ viewport: DESKTOP_WINDOW, contextOptions: { reducedMotion: "reduce" } });

test("UC-28 with motion off the bottle is still and the ink appears at once", async ({ page }) => {
  test.slow();
  await standInCreature(page, []);
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);

  // Watched for ten seconds, the bottle does not move.
  const atFirst = await bottle(page).boundingBox();
  if (!atFirst) throw new Error("the bottle has no box");
  const firstLook = await page.screenshot({ clip: atFirst });
  for (let seconds = 0; seconds < 10; seconds += 1) {
    await page.waitForTimeout(1000);
    expect(await bottle(page).boundingBox(), "the bottle moved").toEqual(atFirst);
  }
  expect((await page.screenshot({ clip: atFirst })).equals(firstLook), "the bottle looks different").toBe(true);

  // Follow "Contact": ink and opening line are there at once.
  await bottle(page).click();
  await expect(shown(page, contact.openingLine)).toBeVisible({ timeout: 300 });
  const atOnce = await ink(page).boundingBox();
  if (!atOnce) throw new Error("the ink has no box");
  const onceLook = await page.screenshot({ clip: atOnce });
  await page.waitForTimeout(3000);
  expect(await ink(page).boundingBox(), "the ink swelled").toEqual(atOnce);
  expect((await page.screenshot({ clip: atOnce })).equals(onceLook), "the ink changed after opening").toBe(true);
});
