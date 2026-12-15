import { expect, test, type Locator } from "@playwright/test";
import { bottle, restOnBottle, standInCreature } from "./support/contact";
import { projects } from "./support/content";
import { DESKTOP_WINDOW, partOf, pictureArea } from "./support/visitor";

// The large eye's middle, where the arms reach out from.
const BODY_MIDDLE = [0.125, 0.22, 0.125, 0.22];

test.use({ viewport: DESKTOP_WINDOW });

test("UC-18 a swaying bottle reading Contact floats between two arms", async ({ page }) => {
  test.slow();
  await standInCreature(page, []);
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);

  // A bottle floats there, its paper reading "Contact", underlined.
  await expect(bottle(page)).toBeVisible();
  await expect(bottle(page)).toHaveText("Contact");
  const underlined = await bottle(page)
    .getByText("Contact", { exact: true })
    .evaluate((paper) => getComputedStyle(paper).textDecorationLine);
  expect(underlined).toContain("underline");

  // Seen from the body, it lies between the third and fourth arms.
  const picture = await pictureArea(page);
  const body = partOf(picture, BODY_MIDDLE);
  const bearing = async (thing: Locator) => {
    const box = await thing.boundingBox();
    if (!box) throw new Error("nothing to take a bearing on");
    return Math.atan2(box.y + box.height / 2 - body.y, box.x + box.width / 2 - body.x);
  };
  const thirdArm = await bearing(page.getByText(projects[2].logline));
  const fourthArm = await bearing(page.getByText(projects[3].logline));
  const bottleBearing = await bearing(bottle(page));
  expect(bottleBearing, "the bottle is not past the third arm").toBeGreaterThan(thirdArm);
  expect(bottleBearing, "the bottle is not before the fourth arm").toBeLessThan(fourthArm);

  // Over ten seconds it sways on its own.
  const atFirst = await bottle(page).boundingBox();
  const places = [];
  for (let seconds = 0; seconds < 10; seconds += 1) {
    await page.waitForTimeout(1000);
    places.push(await bottle(page).boundingBox());
  }
  expect(places.some((place) => JSON.stringify(place) !== JSON.stringify(atFirst)), "the bottle never swayed").toBe(true);

  // Under the pointer it comes to rest and stays there.
  await restOnBottle(page);
  const atRest = await bottle(page).boundingBox();
  await page.waitForTimeout(1000);
  expect(await bottle(page).boundingBox(), "the bottle moved under the pointer").toEqual(atRest);
});
