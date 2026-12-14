import { expect, test, type Page } from "@playwright/test";
import { bottle, button, ink, openChat, standInCreature } from "./support/contact";
import { contact, projects } from "./support/content";
import { DESKTOP_WINDOW, linkTo } from "./support/visitor";

test.use({ viewport: DESKTOP_WINDOW });

/** Checks the ink is gone and the whole scene reads again. */
async function expectSceneBack(page: Page) {
  await expect(ink(page)).toHaveCount(0, { timeout: 5000 });
  for (const project of projects) {
    await expect(linkTo(page, project.liveSiteLink)).toBeVisible();
    await expect(page.getByText(project.logline)).toBeVisible();
  }
  await expect(bottle(page)).toBeFocused();
}

test("UC-23 (close) and Escape both thin the ink away", async ({ page }) => {
  await standInCreature(page, []);
  await page.goto("/");

  await openChat(page);
  await button(page, contact.close).click();
  await expectSceneBack(page);

  await openChat(page);
  await page.keyboard.press("Escape");
  await expectSceneBack(page);
});
