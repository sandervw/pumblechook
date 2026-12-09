import { expect, test } from "@playwright/test";
import { HOME } from "./support/home";
import { PAGE_TITLE, pictureArea } from "./support/visitor";

const OTHER_ADDRESSES = ["https://pumblechook.dev", "https://pumblechook.dev/anything", "https://www.pumblechook.com"];

for (const address of OTHER_ADDRESSES) {
  test(`UC-08 ${address} lands on pumblechook.com`, async ({ page }) => {
    await page.goto(address);

    await expect(page).toHaveURL(HOME);
    await expect(page).toHaveTitle(PAGE_TITLE);
    await pictureArea(page);
  });
}
