import { expect, test } from "@playwright/test";
import { CHANGED_DRAFT, FIRST_DRAFT, button, entry, reachNote, sendLine, shown, standInCreature } from "./support/contact";
import { contact } from "./support/content";
import { STILL_DESKTOP } from "./support/visitor";

const CHANGE = "Make it a long project next autumn.";

// Motion off skips the swell; UC-19 watches it.
test.use(STILL_DESKTOP);

test("UC-22 a change goes to the creature and the new draft replaces the note", async ({ page }) => {
  const exchange = await standInCreature(page, [
    { words: "Here is what I will carry up.", draft: FIRST_DRAFT },
    { words: "Changed, as you asked.", draft: CHANGED_DRAFT },
  ]);
  await page.goto("/");
  await reachNote(page, FIRST_DRAFT);

  await button(page, contact.changeIt).click();
  await expect(entry(page)).toBeFocused();
  await sendLine(page, CHANGE);

  // The line went to the creature.
  await expect(shown(page, CHANGED_DRAFT.body)).toBeVisible();
  expect(exchange.replies).toHaveLength(2);
  expect(exchange.replies[1].turns.at(-1)).toMatchObject({ speaker: "visitor", words: CHANGE });

  // The new draft replaced the first; nothing was sent.
  await expect(shown(page, FIRST_DRAFT.body)).toHaveCount(0);
  await page.waitForTimeout(1000);
  expect(exchange.sends).toHaveLength(0);
});
