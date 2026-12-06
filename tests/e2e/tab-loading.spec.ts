import { expect, test } from "./fixtures";

test.use({ serviceWorkers: "block" });

test("a failed tab download leaves Today and navigation available", async ({ dashboard: page }) => {
  await page.route("**/_next/static/chunks/*.js", (route) => route.abort());
  const navigation = page.getByRole("navigation");
  await navigation.getByRole("button", { name: "Lịch trình", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Không tải được tab này");
  await expect(page.getByRole("button", { name: "Tải lại Niks", exact: true })).toBeVisible();
  await navigation.getByRole("button", { name: "Hôm nay", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Hi Reviewer", exact: true })).toBeVisible();
});
