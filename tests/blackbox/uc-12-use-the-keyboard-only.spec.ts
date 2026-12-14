import { expect, test, type Page } from "@playwright/test";
import { ownerMark, projects } from "./support/content";
import { normalise, stubOutsideSites } from "./support/visitor";

interface TabStop {
  address: string;
  focusedLook: Buffer;
  area: { x: number; y: number; width: number; height: number };
}

// More Tab presses than the page has links.
const TAB_LIMIT = 80;

/** Presses Tab through the whole page, noting each stop. */
async function tabThroughPage(page: Page): Promise<TabStop[]> {
  const stops: TabStop[] = [];
  for (let presses = 0; presses < TAB_LIMIT; presses += 1) {
    await page.keyboard.press("Tab");
    const focused = page.locator(":focus");
    if ((await focused.count()) === 0) break;
    // The bottle links within the page.
    const address = new URL((await focused.getAttribute("href")) ?? "about:blank", page.url()).href;
    if (stops.some((stop) => stop.address === address)) break;
    const box = await focused.boundingBox();
    if (!box) throw new Error(`focused link has no box: ${address}`);
    const area = {
      x: Math.max(0, box.x - 6),
      y: Math.max(0, box.y - 6),
      width: box.width + 12,
      height: box.height + 12,
    };
    await expectProjectReadable(page, address);
    const focusedLook = await page.screenshot({ clip: area });
    stops.push({ address, focusedLook, area });
  }
  return stops;
}

/** Checks the focused project's name and logline are readable. */
async function expectProjectReadable(page: Page, address: string) {
  const project = projects.find(
    (candidate) =>
      normalise(candidate.liveSiteLink) === address ||
      (candidate.repositoryLink && normalise(candidate.repositoryLink) === address),
  );
  if (!project) return;
  const nameLink = page.getByRole("link", { name: project.name, exact: true });
  await expect(nameLink).toBeVisible();
  await expect(page.getByText(project.logline)).toBeVisible();
}

test("UC-12 Tab visits every link in sheet order with a mark, and Enter opens one", async ({ page }) => {
  await stubOutsideSites(page);
  // Stillness, so only the focus mark can differ.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const stops = await tabThroughPage(page);
  const visited = stops.map((stop) => stop.address);

  const liveSites = projects.map((project) => normalise(project.liveSiteLink));
  const repositories = projects
    .flatMap((project) => (project.repositoryLink ? [project.repositoryLink] : []))
    .map(normalise);
  for (const address of [...liveSites, ...repositories, normalise(ownerMark.profileLink)]) {
    expect(visited).toContain(address);
  }

  // Projects come in the order of the content sheet.
  const projectOrder = visited.filter((address) => liveSites.includes(address));
  expect(projectOrder).toEqual(liveSites);

  // Unfocused, each link looks different from focused.
  await page.reload();
  for (const stop of stops) {
    const restingLook = await page.screenshot({ clip: stop.area });
    expect(
      restingLook.equals(stop.focusedLook),
      `no visible focus mark on ${stop.address}`,
    ).toBe(false);
  }

  // Enter on a focused link opens it.
  await page.emulateMedia({ reducedMotion: null });
  await page.goto("/");
  const firstProject = projects[0];
  const nameLink = page.getByRole("link", { name: firstProject.name, exact: true });

  for (let presses = 0; presses < TAB_LIMIT; presses += 1) {
    await page.keyboard.press("Tab");
    if (await nameLink.evaluate((link) => link === document.activeElement)) {
      break;
    }
  }
  await expect(nameLink).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(normalise(firstProject.liveSiteLink));
});
