import { expect, test } from "@playwright/test";
import { entry, expectInsideInk, openChat, sendLine, shown, standInCreature } from "./support/contact";
import { contact } from "./support/content";
import { STILL_DESKTOP } from "./support/visitor";

const VISITOR_LINE = "Hello down there, who are you?";
const CREATURE_REPLY = "Something with many arms. What would you like to tell Sander?";

// Motion off skips the swell; UC-19 watches it.
test.use(STILL_DESKTOP);

test("UC-20 a line and its reply appear inside the ink", async ({ page }) => {
  const exchange = await standInCreature(page, [{ words: CREATURE_REPLY, draft: null }]);
  await page.goto("/");
  await openChat(page);
  await sendLine(page, VISITOR_LINE);

  // The visitor's line, then the reply beneath it, word for word.
  const visitorLine = shown(page, VISITOR_LINE);
  const reply = shown(page, CREATURE_REPLY);
  await expect(visitorLine).toBeVisible();
  await expect(reply).toBeVisible();
  const visitorBox = await visitorLine.boundingBox();
  const replyBox = await reply.boundingBox();
  if (!visitorBox || !replyBox) throw new Error("a line has no box");
  expect(replyBox.y, "the reply is not beneath the line").toBeGreaterThanOrEqual(visitorBox.y + visitorBox.height);

  // Every line stays inside the dark ink.
  for (const line of [shown(page, contact.openingLine), visitorLine, reply]) {
    await expectInsideInk(page, line);
  }

  // The place to type is empty and focused again.
  await expect(entry(page)).toHaveValue("");
  await expect(entry(page)).toBeFocused();

  // The creature heard the line.
  expect(exchange.replies).toHaveLength(1);
  expect(exchange.replies[0].turns.at(-1)).toMatchObject({ speaker: "visitor", words: VISITOR_LINE });
});
