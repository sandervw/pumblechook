import { expect, test } from "@playwright/test";
import { FIRST_DRAFT, button, openChat, sendLine, shown, standInCreature } from "./support/contact";
import { contact } from "./support/content";
import { STILL_DESKTOP } from "./support/visitor";

// Motion off skips the swell; UC-19 watches it.
test.use(STILL_DESKTOP);

test("UC-24 with no voice the creature offers a form that sends", async ({ page }) => {
  const exchange = await standInCreature(page, [{ status: 503, error: "cannot reply" }]);
  await page.goto("/");
  await openChat(page);
  await sendLine(page, "Hello?");

  await expect(shown(page, contact.formIntro)).toBeVisible();
  const [name, company, email, message] = contact.formFields.map((field) =>
    page.getByRole("textbox", { name: field, exact: true }).filter({ visible: true }),
  );
  await name.fill(FIRST_DRAFT.name);
  await company.fill(FIRST_DRAFT.company);
  await email.fill(FIRST_DRAFT.email);
  await message.fill(FIRST_DRAFT.body);
  expect(exchange.sends).toHaveLength(0);

  await button(page, contact.sendIt).click();
  await expect(shown(page, contact.sent)).toBeVisible();
  await page.waitForTimeout(1000);
  expect(exchange.sends.map((send) => send.draft)).toEqual([FIRST_DRAFT]);
});
