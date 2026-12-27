import { expect, test } from "@playwright/test";

test.describe("Safety & clinical upgrades (emergency clarity, dizziness gate, age band, 24h pain rule)", () => {
  test("persists selected age band and shows 24-hour check in upload guide", async ({ page }) => {
    await page.goto("/");
    await page.locator("#age-band-select").selectOption("65+");
    await page.getByLabel("Pain level today").fill("2");
    await page.locator("#consent-24h").check();
    await page.getByRole("button", { name: "Begin screening" }).click();
    await page.waitForURL(/\/session\/s_/);

    await expect(page.locator("dl").filter({ hasText: "Age band" })).toContainText("65+");
    await expect(page.getByTestId("protocol-guide-card")).toContainText("24-hour check:");

    await page.getByRole("button", { name: "Delete My Video & Data Now" }).click();
    await expect(page.getByTestId("session-deleted-panel")).toBeVisible();
  });

  test("dizziness/chest-pain red flag triggers safety stop with emergency-vs-clinic guidance", async ({
    page,
  }) => {
    await page.goto("/");
    await page.locator("#flag-dizziness").check();
    await expect(page.locator("main").getByRole("alert")).toContainText(/911|emergency services/i);

    await page.locator("#consent-24h").check();
    await page.getByRole("button", { name: "Open referral dossier" }).click();
    await page.waitForURL(/\/session\/s_/);

    await expect(page.getByText("SAFETY STOP", { exact: true })).toBeVisible();
    const emCard = page.getByTestId("emergency-vs-clinic-card");
    await expect(emCard).toBeVisible();
    await expect(emCard).toContainText("911");
    await expect(emCard).toContainText("in-person clinic exam");

    await page.setViewportSize({ width: 390, height: 844 });
    const noOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    );
    expect(noOverflow).toBe(true);

    await page.getByRole("button", { name: "Delete My Video & Data Now" }).click();
    await expect(page.getByTestId("session-deleted-panel")).toBeVisible();
  });

  test("displays 24-hour pain-monitoring rule under drills on Evidence tab", async ({ page }) => {
    await page.goto("/session/case-a-knee-valgus");
    await page.getByRole("tab", { name: "Evidence" }).click();

    const rule = page.getByTestId("pain-monitoring-rule");
    await expect(rule).toBeVisible();
    await expect(rule).toContainText("3/10");
    await expect(rule).toContainText("24 hours");
    await expect(rule).toContainText("next morning");
  });
});
