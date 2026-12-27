import { expect, test } from "@playwright/test";

test.describe("Interactive 3D clinical mannequin (Guide + Studio 2D/3D toggle)", () => {
  test("guide 3D mannequin supports camera presets, drag orbit, pause/play, and mobile layout", async ({
    page,
  }) => {
    for (const protocol of ["knee_mini_squat", "sit_to_stand_5x"] as const) {
      await page.goto("/");
      await page.locator("#protocol-select").selectOption(protocol);
      await page.getByLabel("Pain level today").fill("1");
      await page.locator("#consent-24h").check();
      await page.getByRole("button", { name: "Begin screening" }).click();
      await page.waitForURL(/\/session\/s_/);

      const card = page.getByTestId("protocol-guide-card");
      const svg = card.getByTestId("mannequin-3d-svg");
      await expect(svg).toBeVisible();

      // Presets change yaw deterministically
      await card.getByTestId("camera-preset-front").click();
      await expect(svg).toHaveAttribute("data-yaw", "0");
      await card.getByTestId("camera-preset-3q").click();
      await expect(svg).toHaveAttribute("data-yaw", "-32");
      await card.getByTestId("camera-preset-side").click();
      await expect(svg).toHaveAttribute("data-yaw", "74");

      // Pointer drag orbits camera yaw
      const box = await svg.boundingBox();
      expect(box).not.toBeNull();
      const startYaw = Number(await svg.getAttribute("data-yaw"));
      await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
      await page.mouse.down();
      await page.mouse.move(box!.x + box!.width / 2 + 80, box!.y + box!.height / 2 + 10);
      await page.mouse.up();
      const draggedYaw = Number(await svg.getAttribute("data-yaw"));
      expect(draggedYaw).not.toBe(startYaw);

      // Pause/Play controls remain active
      await card.getByRole("button", { name: "Pause demo" }).click();
      await expect(card.getByRole("button", { name: "Play demo" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await card.getByRole("button", { name: "Play demo" }).click();
      await expect(card.getByRole("button", { name: "Pause demo" })).toHaveAttribute(
        "aria-pressed",
        "false",
      );

      // Mobile zero overflow
      await page.setViewportSize({ width: 390, height: 844 });
      const noOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      );
      expect(noOverflow).toBe(true);
      await page.setViewportSize({ width: 1280, height: 800 });

      await page.getByRole("button", { name: "Delete My Video & Data Now" }).click();
      await expect(page.getByTestId("session-deleted-panel")).toBeVisible();
    }
  });

  test("studio toggles 2D Goniometer / 3D Mannequin synced to scrubber, layers, and mobile on Case A", async ({
    page,
  }) => {
    await page.goto("/session/case-a-knee-valgus");

    // Defaults to 2D
    await expect(page.getByTestId("stage-mode-2d")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("stage-mode-3d")).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByTestId("mannequin-3d-svg")).toHaveCount(0);

    // Switch to 3D Mannequin
    await page.getByTestId("stage-mode-3d").click();
    await expect(page.getByTestId("stage-mode-3d")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("Angle-driven 3D mannequin")).toBeVisible();
    await expect(page.getByTestId("goniometer-delta-pill")).toHaveText("Δ 18.6° DRIFT");
    await expect(page.getByTestId("goniometer-angle-callout")).toHaveText("94.2° ±4°");

    const svg = page.getByTestId("mannequin-3d-svg");
    await expect(svg).toBeVisible();
    await page.getByTestId("camera-preset-front").click();
    await expect(svg).toHaveAttribute("data-yaw", "0");
    await page.getByTestId("camera-preset-side").click();
    await expect(svg).toHaveAttribute("data-yaw", "74");

    // Layer toggles drive 3D overlays independently
    await expect(page.getByTestId("mannequin-arc")).toBeVisible();
    await expect(page.getByTestId("mannequin-landmarks")).toBeVisible();
    await expect(page.getByTestId("mannequin-ref-band")).toBeVisible();

    await page.getByRole("button", { name: "Goniometer" }).click();
    await expect(page.getByTestId("mannequin-arc")).toBeHidden();
    await page.getByRole("button", { name: "Landmarks" }).click();
    await expect(page.getByTestId("mannequin-landmarks")).toBeHidden();
    await page.getByRole("button", { name: "Ref Band" }).click();
    await expect(page.getByTestId("mannequin-ref-band")).toBeHidden();

    // Restore layers and jump to flagged moment -> updates angle callout
    await page.getByRole("button", { name: "Goniometer" }).click();
    await page.getByRole("button", { name: "Landmarks" }).click();
    await page.getByRole("button", { name: "Ref Band" }).click();

    const slider = page.getByLabel("Playback timeline");
    await slider.fill("0");
    await slider.blur();
    await expect(page.getByTestId("goniometer-delta-pill")).toContainText("ALIGNED");
    expect(await page.getByTestId("goniometer-angle-callout").textContent()).not.toBe(
      "94.2° ±4°",
    );

    // Mobile zero overflow in 3D Studio mode
    await page.setViewportSize({ width: 390, height: 844 });
    const noOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    );
    expect(noOverflow).toBe(true);

    // Switch back to 2D
    await page.getByTestId("stage-mode-2d").click();
    await expect(page.getByTestId("mannequin-3d-svg")).toHaveCount(0);
    await expect(page.locator('svg[aria-label^="Digital goniometer"]')).toBeVisible();
  });

  test("studio 3D Mannequin renders Case B shoulder restriction accurately", async ({ page }) => {
    await page.goto("/session/case-b-shoulder-abduction");
    await page.getByTestId("stage-mode-3d").click();
    await expect(page.getByTestId("mannequin-3d-svg")).toBeVisible();
    await expect(page.getByTestId("goniometer-angle-callout")).toHaveText("124.5° ±4°");
  });

  test("home hero preview defaults to interactive 3D Mannequin and toggles cleanly to 2D Overlay", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByTestId("hero-mode-3d")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("hero-mode-2d")).toHaveAttribute("aria-pressed", "false");

    const svg = page.getByTestId("mannequin-3d-svg");
    await expect(svg).toBeVisible();
    await page.getByTestId("camera-preset-front").click();
    await expect(svg).toHaveAttribute("data-yaw", "0");
    await page.getByTestId("camera-preset-side").click();
    await expect(svg).toHaveAttribute("data-yaw", "74");

    await page.getByTestId("hero-mode-2d").click();
    await expect(page.getByTestId("mannequin-3d-svg")).toHaveCount(0);
    await expect(page.locator('svg[aria-label^="Digital goniometer"]')).toBeVisible();

    await page.getByTestId("hero-mode-3d").click();
    await page.setViewportSize({ width: 390, height: 844 });
    const noOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    );
    expect(noOverflow).toBe(true);
  });
});
