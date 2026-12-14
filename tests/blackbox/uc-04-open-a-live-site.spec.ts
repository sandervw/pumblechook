import { test } from "@playwright/test";
import { projects } from "./support/content";
import { followAndReturn, reachArm, stubOutsideSites } from "./support/visitor";

test("UC-04 every project name opens its live site", async ({ page }) => {
  await stubOutsideSites(page);
  for (const project of projects) {
    await page.goto("/");
    const nameLink = page.getByRole("link", { name: project.name, exact: true });

    await reachArm(page, nameLink);
    await followAndReturn(page, nameLink, project.liveSiteLink);
  }
});
