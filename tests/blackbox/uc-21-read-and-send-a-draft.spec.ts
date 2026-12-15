import { expect, test } from "@playwright/test";
import { FIRST_DRAFT, button, entry, ink, reachNote, shown, standInCreature } from "./support/contact";
import { contact } from "./support/content";
import { STILL_DESKTOP } from "./support/visitor";

// Motion off skips the swell; UC-19 watches it.
test.use(STILL_DESKTOP);

test("UC-21 the note shows the draft and Send it sends it once", async ({ page }) => {
  const exchange = await standInCreature(page, [{ words: "Here is what I will carry up.", draft: FIRST_DRAFT }]);
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/contact/send", async (route) => {
    await held;
    await route.fallback();
  });
  await page.goto("/");
  await reachNote(page, FIRST_DRAFT);

  // The note shows name, company, email, and body word for word.
  await expect(shown(page, contact.noteHeading)).toBeVisible();
  for (const value of [FIRST_DRAFT.name, FIRST_DRAFT.company, FIRST_DRAFT.email]) {
    await expect(ink(page)).toContainText(value);
  }
  await expect(shown(page, FIRST_DRAFT.body)).toBeVisible();
  expect(exchange.sends).toHaveLength(0);

  // While the draft is on its way, "Change it" does nothing.
  await button(page, contact.sendIt).click();
  await button(page, contact.changeIt).click();
  await expect(entry(page)).toHaveCount(0);

  release();
  await expect(shown(page, contact.sent)).toBeVisible();
  expect(exchange.sends.map((send) => send.draft)).toEqual([FIRST_DRAFT]);
});
