import { expect, type Locator, type Page } from "@playwright/test";
import { contact } from "./content";
import { stubOutsideSites } from "./visitor";

/** The address of the outside bot-check script. */
export const BOT_CHECK_SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

/** The token the stand-in bot check hands out. */
export const STAND_IN_TOKEN = "stand-in-token";

// Renders widgets, and answers each check with the stand-in token.
const BOT_CHECK_STAND_IN = `
(() => {
  const widgets = [];
  window.turnstile = {
    render(container, options) {
      widgets.push({ container, options });
      return "widget-" + widgets.length;
    },
    execute(container) {
      const widget = widgets.find((each) => each.container === container) ?? widgets[widgets.length - 1];
      if (widget) setTimeout(() => widget.options.callback(${JSON.stringify(STAND_IN_TOKEN)}), 0);
    },
    reset() {},
  };
})();
`;

/** One line of the chat, as the page sends it. */
export interface Turn {
  speaker: "creature" | "visitor";
  words: string;
  draft?: Draft | null;
}

/** The message the creature offers to carry. */
export interface Draft {
  name: string;
  company: string;
  email: string;
  body: string;
}

/** One answer the stand-in creature gives to a line. */
export type Reply =
  | { words: string; draft: Draft | null }
  | { status: 503 | 429; error: string };

/** What the page sent to the stand-in creature. */
export interface Exchange {
  replies: { turns: Turn[]; token: string }[];
  sends: { draft: Draft; token: string }[];
}

/** A first draft the stand-in offers. */
export const FIRST_DRAFT: Draft = {
  name: "Ada Lovelace",
  company: "Analytical Engines Ltd",
  email: "ada@example.com",
  body: "Hello Sander, I would like to talk about a short project next spring.",
};

/** A changed draft the stand-in offers after a change. */
export const CHANGED_DRAFT: Draft = {
  ...FIRST_DRAFT,
  body: "Hello Sander, I would like to talk about a long project next autumn.",
};

/** Answers the bot check and both contact routes with stand-ins. */
export async function standInCreature(
  page: Page,
  replies: Reply[],
  sendStatus: 200 | 500 = 200,
): Promise<Exchange> {
  const exchange: Exchange = { replies: [], sends: [] };
  await stubOutsideSites(page);
  await page.context().route(BOT_CHECK_SCRIPT, (route) =>
    route.fulfill({ status: 200, contentType: "text/javascript", body: BOT_CHECK_STAND_IN }),
  );
  await page.route("**/api/contact/reply", (route) => {
    exchange.replies.push(route.request().postDataJSON());
    const reply = replies[Math.min(exchange.replies.length, replies.length) - 1];
    if ("status" in reply) return route.fulfill({ status: reply.status, json: { error: reply.error } });
    return route.fulfill({ status: 200, json: reply });
  });
  await page.route("**/api/contact/send", (route) => {
    exchange.sends.push(route.request().postDataJSON());
    if (sendStatus === 500) return route.fulfill({ status: 500, json: { error: "refused" } });
    return route.fulfill({ status: 200, json: { sent: true } });
  });
  return exchange;
}

/** Finds the bottle's "Contact" paper a visitor would follow. */
export function bottle(page: Page): Locator {
  return page.getByRole("link", { name: contact.bottle, exact: true }).filter({ visible: true });
}

/** Finds the place to type a line. */
export function entry(page: Page): Locator {
  return page.getByRole("textbox").filter({ visible: true });
}

/** Finds a visible button by its exact words. */
export function button(page: Page, words: string): Locator {
  return page.getByRole("button", { name: words, exact: true }).filter({ visible: true });
}

/** Finds visible words on the page. */
export function shown(page: Page, words: string): Locator {
  return page.getByText(words, { exact: true }).filter({ visible: true });
}

/** Finds the dark ink the chat is written in. */
export function ink(page: Page): Locator {
  return page.getByRole("dialog").filter({ visible: true });
}

/** Rests the pointer on the bottle until it stops swaying. */
export async function restOnBottle(page: Page) {
  const box = await bottle(page).boundingBox();
  if (!box) throw new Error("the bottle has no box to point at");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await expect(async () => {
    const before = await bottle(page).boundingBox();
    await page.waitForTimeout(300);
    expect(await bottle(page).boundingBox()).toEqual(before);
  }).toPass({ timeout: 5000 });
}

/** Checks a thing on the page lies inside the dark ink. */
export async function expectInsideInk(page: Page, thing: Locator) {
  await expect(async () => {
    const outer = await ink(page).boundingBox();
    const inner = await thing.boundingBox();
    if (!outer || !inner) throw new Error("the ink or the line has no box");
    expect(inner.x).toBeGreaterThanOrEqual(outer.x);
    expect(inner.y).toBeGreaterThanOrEqual(outer.y);
    expect(inner.x + inner.width).toBeLessThanOrEqual(outer.x + outer.width);
    expect(inner.y + inner.height).toBeLessThanOrEqual(outer.y + outer.height);
  }).toPass({ timeout: 5000 });
}

/** Sends lines until the stand-in offers its draft on a note. */
export async function reachNote(page: Page, draft: Draft) {
  await openChat(page);
  await sendLine(page, "I would like to write to Sander.");
  await expect(shown(page, draft.body)).toBeVisible();
}

/** Opens the chat by keyboard and waits for the opening line. */
export async function openChat(page: Page) {
  await bottle(page).focus();
  await page.keyboard.press("Enter");
  await expect(shown(page, contact.openingLine)).toBeVisible();
  await expect(entry(page)).toBeFocused({ timeout: 6000 });
}

/** Types a line and sends it with the send button. */
export async function sendLine(page: Page, words: string) {
  await entry(page).fill(words);
  await button(page, contact.sendLine).click();
}
