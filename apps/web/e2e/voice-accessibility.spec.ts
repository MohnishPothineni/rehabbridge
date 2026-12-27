import { expect, test } from "@playwright/test";

test.describe("Hands-free voice accessibility (STT/TTS + 20-tool control)", () => {
  test("drives multi-tool intake, reads protocol aloud, and enforces two-step voice delete", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByTestId("voice-toggle-btn").click();
    await expect(page.getByTestId("voice-control-strip")).toBeVisible();
    await expect(page.getByTestId("voice-backend-badge")).toContainText(/SPEECH/i);

    const input = page.getByTestId("voice-command-input");
    const submit = page.getByTestId("voice-command-submit");

    // Multi-tool hands-free intake + submit
    await input.fill(
      "shoulder test, age 65 plus, pain 2, I consent to 24 hour delete, begin screening",
    );
    await submit.click();

    await page.waitForURL(/\/session\/s_/);
    await expect(page.getByText("Overhead Shoulder Abduction").first()).toBeVisible();
    await expect(page.getByText("65+").first()).toBeVisible();

    // Read protocol instructions aloud via voice tool
    await input.fill("read protocol instructions");
    await submit.click();
    await expect(page.getByTestId("voice-reply")).toContainText(/shoulder/i);
    await expect(page.getByTestId("voice-tool-badges")).toContainText("read_aloud");

    // First delete request asks for confirmation instead of deleting
    await input.fill("delete my video");
    await submit.click();
    await expect(page.getByTestId("voice-reply")).toContainText(/confirm delete/i);
    await expect(page.getByTestId("session-deleted-panel")).toHaveCount(0);

    // Explicit second step permanently purges session
    await input.fill("confirm delete");
    await submit.click();
    await expect(page.getByTestId("session-deleted-panel")).toBeVisible();
  });

  test("controls Case A tabs, large text, language, trace, read-aloud, and has zero 390px overflow", async ({
    page,
  }) => {
    await page.goto("/session/case-a-knee-valgus");
    await page.getByTestId("studio-read-aloud-btn").click();

    await page.getByTestId("voice-toggle-btn").click();
    const input = page.getByTestId("voice-command-input");
    const submit = page.getByTestId("voice-command-submit");

    await input.fill(
      "open evidence tab, turn on large text, switch to Spanish, and open pipeline trace",
    );
    await submit.click();

    await expect(page.getByRole("tab", { name: /Evidencia/i })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.locator("html")).toHaveAttribute("data-large-text", "true");
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await expect(page.getByRole("dialog", { name: "Pipeline Trace" })).toBeVisible();

    // Close trace and restore EN/default size cleanly
    await page.keyboard.press("Escape");
    await input.fill("switch to English and turn off large text");
    await submit.click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");

    // Verify 390x844 mobile zero horizontal overflow on Case A with Voice Strip open and closed
    await page.setViewportSize({ width: 390, height: 844 });
    const overflowOpen = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflowOpen).toBe(false);

    await page.getByRole("button", { name: "Close voice control" }).click();
    const overflowClosed = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflowClosed).toBe(false);

    await page.goto("/");
    const homeOverflowClosed = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(homeOverflowClosed).toBe(false);
  });
});
