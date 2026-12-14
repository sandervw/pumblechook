import { expect, test } from "@playwright/test";
import { ownerMark, projects } from "./support/content";

test("UC-07 an unknown address shows the same scene as the root", async ({ page }) => {
  await page.goto("/");
  const rootTitle = await page.title();
  const rootWords = await page.locator("body").innerText();

  for (const extraPath of ["/squid", "/deep/sea/anything"]) {
    await page.goto(extraPath);
    await expect(page).toHaveTitle(rootTitle);
    expect(await page.locator("body").innerText()).toBe(rootWords);
    await expect(page.getByText(ownerMark.name, { exact: true }).filter({ visible: true })).toBeVisible();
    for (const project of projects) {
      const nameLink = page.getByRole("link", {
        name: project.name,
        exact: true,
      });
      await expect(nameLink).toBeVisible();
    }
  }
});
