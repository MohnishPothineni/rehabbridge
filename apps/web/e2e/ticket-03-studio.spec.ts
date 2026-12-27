import { expect, test } from "@playwright/test";

function parseCurrentTime(text: string | null): number {
  const match = (text ?? "").match(/([0-9.]+)s\s*\//);
  return match ? Number(match[1]) : Number.NaN;
}

function parseAngleCallout(text: string | null): number {
  const match = (text ?? "").match(/([0-9.]+)°/);
  return match ? Number(match[1]) : Number.NaN;
}

test.describe("Ticket 03 — Examination Studio", () => {
  test("syncs playback, pointer-drag angle chart scrubbing, and Case B framing", async ({ page }) => {
    await page.goto("/session/case-a-knee-valgus");

    await expect(page.getByTestId("goniometer-angle-callout")).toHaveText("94.2° ±4°");
    await expect(page.getByTestId("goniometer-delta-pill")).toHaveText("Δ 18.6° DRIFT");
    await expect(page.getByTestId("playback-time")).toHaveText("10.6s / 22.0s");

    const cursorBefore = Number(await page.getByTestId("angle-trace-cursor").getAttribute("x1"));

    // Play -> advances time & chart cursor -> Pause
    await page.getByRole("button", { name: "Play" }).click();
    await page.waitForTimeout(450);
    await page.getByRole("button", { name: "Pause" }).click();

    const playedTime = parseCurrentTime(await page.getByTestId("playback-time").textContent());
    const cursorAfter = Number(await page.getByTestId("angle-trace-cursor").getAttribute("x1"));
    expect(playedTime).toBeGreaterThan(10.8);
    expect(cursorAfter).toBeGreaterThan(cursorBefore);

    // Pointer-drag across the angle trace SVG toward standing start (~1.0s)
    const chart = page.getByTestId("angle-trace-svg");
    await chart.scrollIntoViewIfNeeded();
    const box = await chart.boundingBox();
    expect(box).not.toBeNull();
    if (!box) return;

    const startX = box.x + box.width * 0.55;
    const endX = box.x + box.width * 0.1;
    const y = box.y + box.height * 0.5;

    await page.mouse.move(startX, y);
    await page.mouse.down();
    await page.mouse.move(endX, y, { steps: 6 });
    await page.mouse.up();

    const scrubbedTime = parseCurrentTime(await page.getByTestId("playback-time").textContent());
    expect(scrubbedTime).toBeLessThan(2.5);
    await expect(page.getByTestId("goniometer-delta-pill")).toContainText("ALIGNED");
    const standingAngle = parseAngleCallout(
      await page.getByTestId("goniometer-angle-callout").textContent(),
    );
    expect(standingAngle).toBeLessThan(40);

    // Case B overhead wrist padding & initial callout
    await page.goto("/session/case-b-shoulder-abduction");
    await expect(page.getByTestId("goniometer-angle-callout")).toHaveText("124.5° ±4°");
    const viewBox = await page
      .locator('svg[aria-label^="Digital goniometer"]')
      .getAttribute("viewBox");
    expect(viewBox?.startsWith("0 -52")).toBe(true);
  });

  test("jumps cleanly to flagged deviation markers", async ({ page }) => {
    await page.goto("/session/case-a-knee-valgus");

    const driftBtn = page.getByRole("button", { name: /8\.4s\s*Inward knee drift/ });
    const heelBtn = page.getByRole("button", { name: /15\.1s\s*Right heel lift/ });

    await driftBtn.click();
    await expect(page.getByTestId("playback-time")).toHaveText("8.4s / 22.0s");
    await expect(driftBtn).toHaveAttribute("aria-current", "true");

    await heelBtn.click();
    await expect(page.getByTestId("playback-time")).toHaveText("15.1s / 22.0s");
    await expect(heelBtn).toHaveAttribute("aria-current", "true");
    await expect(driftBtn).not.toHaveAttribute("aria-current", "true");
  });

  test("toggles Goniometer, Landmarks, and Ref Band independently without pausing playback", async ({
    page,
  }) => {
    await page.goto("/session/case-a-knee-valgus");

    const goniBtn = page.getByRole("button", { name: "Goniometer" });
    const lmBtn = page.getByRole("button", { name: "Landmarks" });
    const refBtn = page.getByRole("button", { name: "Ref Band" });

    await page.getByRole("button", { name: "Play" }).click();
    await page.waitForTimeout(150);
    const t0 = parseCurrentTime(await page.getByTestId("playback-time").textContent());

    await goniBtn.click();
    await expect(goniBtn).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByTestId("goniometer-arc")).toBeHidden();
    await expect(page.getByTestId("goniometer-ref-band")).toBeVisible();

    await lmBtn.click();
    await expect(lmBtn).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByTestId("goniometer-landmarks")).toBeHidden();

    await refBtn.click();
    await expect(refBtn).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByTestId("goniometer-ref-band")).toBeHidden();

    await page.waitForTimeout(300);
    await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
    const t1 = parseCurrentTime(await page.getByTestId("playback-time").textContent());
    expect(t1).toBeGreaterThan(t0);

    await goniBtn.click();
    await lmBtn.click();
    await refBtn.click();
    await expect(page.getByTestId("goniometer-arc")).toBeVisible();
    await expect(page.getByTestId("goniometer-landmarks")).toBeVisible();
    await expect(page.getByTestId("goniometer-ref-band")).toBeVisible();
    await page.getByRole("button", { name: "Pause" }).click();
  });

  test("persists A+ Text and EN/ES/AR RTL across reloads and handles keyboard scrubbing", async ({
    page,
  }) => {
    await page.goto("/session/case-a-knee-valgus");

    // Toggle A+ Text
    await page.getByRole("button", { name: "A+ Text" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-large-text", "true");
    const fontSize = await page.evaluate(() => getComputedStyle(document.documentElement).fontSize);
    expect(fontSize).toBe("18.5px");

    // Switch to ES then AR
    const langSelect = page.getByLabel("Language");
    await langSelect.selectOption("es");
    await expect(page.locator("p").filter({ hasText: "En las repeticiones 2 y 3" })).toBeVisible();

    await langSelect.selectOption("ar");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.locator("html")).toHaveAttribute("lang", "ar");
    await expect(page.locator("p").filter({ hasText: "في التكرارين 2 و3" })).toBeVisible();

    // Reload preserves A+ Text + RTL + Arabic
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-large-text", "true");
    const reloadedSize = await page.evaluate(
      () => getComputedStyle(document.documentElement).fontSize,
    );
    expect(reloadedSize).toBe("18.5px");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.locator("p").filter({ hasText: "في التكرارين 2 و3" })).toBeVisible();

    // Reset back to default EN and normal text
    await page.getByLabel("Language").selectOption("en");
    await page.getByRole("button", { name: "A+ Text" }).click();
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    await expect(page.locator("html")).not.toHaveAttribute("data-large-text", "true");

    // Keyboard shortcuts: Space, ArrowRight/ArrowLeft, J/K
    await page.keyboard.press("Space");
    await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
    await page.waitForTimeout(250);
    await page.keyboard.press("Space");
    await expect(page.getByRole("button", { name: "Play" })).toBeVisible();

    const baseTime = Number(await page.getByTestId("angle-trace-cursor").getAttribute("data-time"));
    await page.keyboard.press("ArrowRight");
    const steppedUp = Number(await page.getByTestId("angle-trace-cursor").getAttribute("data-time"));
    expect(steppedUp).toBeCloseTo(Math.min(22, baseTime + 0.25), 1);

    await page.keyboard.press("ArrowLeft");
    const steppedDown = Number(
      await page.getByTestId("angle-trace-cursor").getAttribute("data-time"),
    );
    expect(steppedDown).toBeCloseTo(baseTime, 1);

    // Seek to 0s via slider, then step J -> 8.4s -> J -> 15.1s -> K -> 8.4s
    const slider = page.getByLabel("Playback timeline");
    await slider.fill("0");
    await slider.blur();
    await expect(page.getByTestId("playback-time")).toHaveText("0.0s / 22.0s");

    await page.keyboard.press("j");
    await expect(page.getByTestId("playback-time")).toHaveText("8.4s / 22.0s");

    await page.keyboard.press("j");
    await expect(page.getByTestId("playback-time")).toHaveText("15.1s / 22.0s");

    await page.keyboard.press("k");
    await expect(page.getByTestId("playback-time")).toHaveText("8.4s / 22.0s");
  });

  test("keeps Pipeline Trace closed by default, displays all 5 sections, and restores focus on Escape", async ({
    page,
  }) => {
    await page.goto("/session/case-a-knee-valgus");

    const dialog = page.getByRole("dialog", { name: "Pipeline Trace" });
    await expect(dialog).toBeHidden();

    const traceBtn = page.getByRole("button", { name: "Pipeline Trace" });
    await traceBtn.click();
    await expect(dialog).toBeVisible();

    await expect(dialog).toContainText("1. Nebius Object Storage");
    await expect(dialog).toContainText("2. Nebius AI Cloud (Serverless GPU)");
    await expect(dialog).toContainText("3. Nebius Token Factory (Direct)");
    await expect(dialog).toContainText("4. Tavily Clinical Retrieval");
    await expect(dialog).toContainText("5. Composio v3/v3.1 Actions");
    await expect(dialog).toContainText("demo-l40s-case-a");
    await expect(dialog).toContainText("nvidia/nemotron-3.5-super-vl-120b-a12b");
    await expect(dialog).toContainText("NOTION_CREATE_A_PAGE");

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(traceBtn).toBeFocused();
  });

  test("renders cleanly without horizontal overflow on 390x844 mobile", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    await page.goto("/");
    const homeOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    );
    expect(homeOverflow).toBe(true);

    await page.goto("/session/case-a-knee-valgus");
    const studioOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    );
    expect(studioOverflow).toBe(true);
    await expect(page.getByTestId("goniometer-angle-callout")).toBeVisible();
    await expect(page.getByRole("button", { name: "Play" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Trace" })).toBeVisible();
  });
});
