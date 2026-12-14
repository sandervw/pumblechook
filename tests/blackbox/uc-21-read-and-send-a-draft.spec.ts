import { expect, test } from "@playwright/test";
import { FIRST_DRAFT, button, ink, reachNote, shown, standInCreature } from "./support/contact";
import { contact } from "./support/content";
import { DESKTOP_WINDOW } from "./support/visitor";

test.use({ viewport: DESKTOP_WINDOW });

test("UC-21 the note shows the draft and Send it sends it once", async ({ page }) => {
  const exchange = await standInCreature(page, [{ words: "Here is what I will carry up.", draft: FIRST_DRAFT }]);
  await page.goto("/");
  await reachNote(page, FIRST_DRAFT);

  // The note shows name, company, email, and body word for word.
  await expect(shown(page, contact.noteHeading)).toBeVisible();
  for (const value of [FIRST_DRAFT.name, FIRST_DRAFT.company, FIRST_DRAFT.email]) {
    await expect(ink(page)).toContainText(value);
  }
  await expect(shown(page, FIRST_DRAFT.body)).toBeVisible();

  // Nothing is sent before "Send it".
  await page.waitForTimeout(1000);
  expect(exchange.sends).toHaveLength(0);

  await button(page, contact.sendIt).click();
  await expect(shown(page, contact.sent)).toBeVisible();
  await page.waitForTimeout(1000);
  expect(exchange.sends.map((send) => send.draft)).toEqual([FIRST_DRAFT]);
});
