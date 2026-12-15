import { expect, test } from "@playwright/test";
import { FIRST_DRAFT, button, reachNote, shown, standInCreature } from "./support/contact";
import { contact } from "./support/content";
import { STILL_DESKTOP } from "./support/visitor";

// Motion off skips the swell; UC-19 watches it.
test.use(STILL_DESKTOP);

test("UC-25 a refused send says so and can be tried again", async ({ page }) => {
  const exchange = await standInCreature(page, [{ words: "Here is what I will carry up.", draft: FIRST_DRAFT }], 500);
  await page.goto("/");
  await reachNote(page, FIRST_DRAFT);

  await button(page, contact.sendIt).click();
  await expect(shown(page, contact.failed)).toBeVisible();
  await expect(shown(page, FIRST_DRAFT.body)).toBeVisible();
  await expect(shown(page, contact.sent)).toHaveCount(0);

  // "Send it" can be chosen again.
  await expect(button(page, contact.sendIt)).toBeEnabled();
  await button(page, contact.sendIt).click();
  await expect.poll(() => exchange.sends.length).toBe(2);
  expect(exchange.sends.map((send) => send.draft)).toEqual([FIRST_DRAFT, FIRST_DRAFT]);
});
