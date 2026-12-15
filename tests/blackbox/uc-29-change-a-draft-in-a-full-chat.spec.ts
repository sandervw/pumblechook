import { expect, test } from "@playwright/test";
import { FIRST_DRAFT, button, openChat, sendLine, shown, standInCreature } from "./support/contact";
import { contact } from "./support/content";
import { STILL_DESKTOP } from "./support/visitor";

const LINES_BEFORE_THE_DRAFT = 9;
const CHANGED_MESSAGE = "Hello Sander, make it a long project next autumn.";

// Motion off skips the swell; UC-19 watches it.
test.use(STILL_DESKTOP);

test("UC-29 changing a draft in a full chat opens the form holding the draft", async ({ page }) => {
  const asks = Array.from({ length: LINES_BEFORE_THE_DRAFT }, (_, line) => ({ words: `Go on, ${line + 1}.`, draft: null }));
  const exchange = await standInCreature(page, [...asks, { words: "Here is what I will carry up.", draft: FIRST_DRAFT }]);
  await page.goto("/");
  await openChat(page);
  for (const ask of asks) {
    await sendLine(page, "A little more.");
    await expect(shown(page, ask.words)).toBeVisible();
  }
  await sendLine(page, "That is all.");
  await expect(shown(page, FIRST_DRAFT.body)).toBeVisible();

  await button(page, contact.changeIt).click();

  // The form holds the draft's four values.
  await expect(shown(page, contact.formIntro)).toBeVisible();
  const [name, company, email, message] = contact.formFields.map((field) =>
    page.getByRole("textbox", { name: field, exact: true }).filter({ visible: true }),
  );
  await expect(name).toHaveValue(FIRST_DRAFT.name);
  await expect(company).toHaveValue(FIRST_DRAFT.company);
  await expect(email).toHaveValue(FIRST_DRAFT.email);
  await expect(message).toHaveValue(FIRST_DRAFT.body);

  // The changed draft goes without another line to the creature.
  await message.fill(CHANGED_MESSAGE);
  await button(page, contact.sendIt).click();
  await expect(shown(page, contact.sent)).toBeVisible();
  expect(exchange.sends.map((send) => send.draft)).toEqual([{ ...FIRST_DRAFT, body: CHANGED_MESSAGE }]);
  expect(exchange.replies).toHaveLength(LINES_BEFORE_THE_DRAFT + 1);
});
