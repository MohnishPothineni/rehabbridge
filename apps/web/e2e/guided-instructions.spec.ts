import { expect, test } from "@playwright/test";

test.describe("Guided demos, plain-English board labels & drill instructions", () => {
  test("shows plain-English subtitles on all 4 protocols and updates intake hint", async ({
    page,
  }) => {
    await page.goto("/");

    const timetable = page.locator("section").first();
    await expect(timetable.getByText(/Stiff knee on stairs/)).toBeVisible();
    await expect(timetable.getByText(/Trouble reaching shelves/)).toBeVisible();
    await expect(timetable.getByText(/Getting up from chairs/)).toBeVisible();
    await expect(timetable.getByText(/Feeling unsteady/)).toBeVisible();

    const hint = page.getByTestId("intake-protocol-hint");
    await expect(hint).toContainText("Stiff knee on stairs");

    await page.locator("#protocol-select").selectOption("sit_to_stand_5x");
    await expect(hint).toContainText("Getting up from chairs");
    await expect(hint).toContainText("5 steady stand-ups");
  });

  test("renders animated protocol guide on 02 VIDEO READY with mobile zero-overflow and cleans up", async ({
    page,
  }) => {
    await page.goto("/");
    await page.locator("#protocol-select").selectOption("balance_hold");
    await page.getByLabel("Pain level today").fill("1");
    await page.locator("#consent-24h").check();
    await page.getByRole("button", { name: "Begin screening" }).click();
    await page.waitForURL(/\/session\/s_/);

    const card = page.getByTestId("protocol-guide-card");
    await expect(card).toBeVisible();
    await expect(card.getByRole("img", { name: /Animated demonstration figure/ })).toBeVisible();
    await expect(card).toContainText("How to perform & film this screen");
    await expect(card).toContainText("Camera & floor setup");
    await expect(card).toContainText("Unsure or unsteady?");
    await expect(card.locator("ol li")).toHaveCount(3);

    const pauseBtn = card.getByRole("button", { name: "Pause demo" });
    await pauseBtn.click();
    const playBtn = card.getByRole("button", { name: "Play demo" });
    await expect(playBtn).toHaveAttribute("aria-pressed", "true");
    await playBtn.click();
    await expect(card.getByRole("button", { name: "Pause demo" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );

    await page.setViewportSize({ width: 390, height: 844 });
    const noOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    );
    expect(noOverflow).toBe(true);

    await page.getByRole("button", { name: "Delete My Video & Data Now" }).click();
    await expect(page.getByTestId("session-deleted-panel")).toBeVisible();
  });

  test("expands drill instructions conditionally on Evidence tab keeping single nhs.uk link collapsed", async ({
    page,
  }) => {
    await page.goto("/session/case-a-knee-valgus");
    await page.getByRole("tab", { name: "Evidence" }).click();

    await expect(page.getByTestId("drill-guide-panel")).toHaveCount(0);
    await expect(page.locator('a[href*="nhs.uk"]')).toHaveCount(1);

    const heelSlideItem = page
      .locator("li")
      .filter({ hasText: "Seated Heel Slide (Pain-Free Range)" });
    await heelSlideItem
      .getByRole("button", { name: /How to do this \(3 steps\) & easier version/ })
      .click();

    const panel = page.getByTestId("drill-guide-panel");
    await expect(panel).toBeVisible();
    await expect(panel.locator("ol li")).toHaveCount(3);
    await expect(panel).toContainText("Easier version:");
    await expect(panel).toContainText("Skip & ask a clinician if:");
    await expect(panel.locator('a[href*="nhs.uk"]')).toContainText("Read illustrated guide on nhs.uk");
  });
});
