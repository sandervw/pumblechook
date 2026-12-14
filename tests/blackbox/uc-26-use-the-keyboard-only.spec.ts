import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  CHANGED_DRAFT,
  FIRST_DRAFT,
  bottle,
  button,
  entry,
  shown,
  standInCreature,
} from "./support/contact";
import { contact, projects } from "./support/content";
import { DESKTOP_WINDOW, normalise } from "./support/visitor";

// More Tab presses than the page has stops.
const TAB_LIMIT = 40;
const LAST_PROJECT_LINK = normalise(projects[4].repositoryLink ?? projects[4].liveSiteLink);

test.use({ viewport: DESKTOP_WINDOW });

/** Presses Tab until a thing holds focus, noting each stop. */
async function tabTo(page: Page, thing: Locator): Promise<string[]> {
  const stops: string[] = [];
  for (let presses = 0; presses < TAB_LIMIT; presses += 1) {
    await page.keyboard.press("Tab");
    if (await thing.evaluate((element) => element === document.activeElement)) return stops;
    const focused = page.locator(":focus");
    const address = (await focused.count()) === 0 ? null : await focused.getAttribute("href");
    stops.push(address ? new URL(address, page.url()).href : "");
  }
  throw new Error("Tab never reached it");
}

/** Opens the chat, sends a line by Enter, and reaches the note. */
async function reachNoteByKeyboard(page: Page) {
  const stops = await tabTo(page, bottle(page));
  expect(stops, "the bottle does not follow the last project link").toContain(LAST_PROJECT_LINK);
  await page.keyboard.press("Enter");
  await expect(shown(page, contact.openingLine)).toBeVisible();
  await expect(entry(page)).toBeFocused({ timeout: 6000 });
  await page.keyboard.type("I would like to write to Sander.");
  await page.keyboard.press("Enter");
  await expect(shown(page, FIRST_DRAFT.body)).toBeVisible();
}

test("UC-26 the keyboard alone reaches the bottle and sends a note", async ({ page }) => {
  const exchange = await standInCreature(page, [{ words: "Here is what I will carry up.", draft: FIRST_DRAFT }]);
  await page.goto("/");
  await reachNoteByKeyboard(page);
  expect(exchange.replies).toHaveLength(1);

  await tabTo(page, button(page, contact.sendIt));
  await page.keyboard.press("Enter");
  await expect(shown(page, contact.sent)).toBeVisible();
  expect(exchange.sends.map((send) => send.draft)).toEqual([FIRST_DRAFT]);
});

test("UC-26 the keyboard alone reaches Change it", async ({ page }) => {
  const exchange = await standInCreature(page, [
    { words: "Here is what I will carry up.", draft: FIRST_DRAFT },
    { words: "Changed, as you asked.", draft: CHANGED_DRAFT },
  ]);
  await page.goto("/");
  await reachNoteByKeyboard(page);

  await tabTo(page, button(page, contact.changeIt));
  await page.keyboard.press("Enter");
  await expect(entry(page)).toBeFocused();
  await page.keyboard.type("Make it a long project next autumn.");
  await page.keyboard.press("Enter");
  await expect(shown(page, CHANGED_DRAFT.body)).toBeVisible();
  expect(exchange.sends).toHaveLength(0);
});
