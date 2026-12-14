import { expect, test } from "@playwright/test";
import { HOME } from "./support/home";

test("UC-17 robots.txt lets crawlers in and sitemap.xml lists the one page", async ({ request }) => {
  const robots = await request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  expect(robots.headers()["content-type"]).toContain("text/plain");
  const rules = await robots.text();
  expect(rules).toContain("User-agent: *");
  expect(rules).not.toMatch(/Disallow: \S/);
  expect(rules).toContain(`Sitemap: ${HOME}sitemap.xml`);

  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  expect(sitemap.headers()["content-type"]).toContain("xml");
  const listing = await sitemap.text();
  expect(listing.match(/<loc>[^<]*<\/loc>/g)).toEqual([`<loc>${HOME}</loc>`]);
});
