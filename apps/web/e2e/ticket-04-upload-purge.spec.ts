import { expect, test } from "@playwright/test";

test.describe("Ticket 04 — Direct upload & 1-click privacy purge", () => {
  test("validates clip type, uploads MP4, updates trace, purges session, and preserves Case A", async ({
    page,
  }) => {
    await page.goto("/");

    // Fill safe intake and accept 24h auto-delete consent
    await page.getByLabel("Pain level today").fill("2");
    await page.locator("#consent-24h").check();
    await page.getByRole("button", { name: "Begin screening" }).click();

    await page.waitForURL(/\/session\/s_/);
    const sessionUrl = page.url();
    const sessionId = sessionUrl.split("/session/")[1];
    expect(sessionId.startsWith("s_")).toBe(true);

    // Unsupported PNG triggers inline alert without uploading
    const fileInput = page.locator("#video-upload-input");
    await fileInput.setInputFiles({
      name: "not-a-video.png",
      mimeType: "image/png",
      buffer: Buffer.from("fake-png-bytes"),
    });
    await expect(page.locator("main").getByRole("alert")).toContainText(/MP4 or MOV/i);

    // Valid MP4 uploads cleanly and updates Pipeline Trace
    await fileInput.setInputFiles({
      name: "mini-squat.mp4",
      mimeType: "video/mp4",
      buffer: Buffer.concat([Buffer.from("\x00\x00\x00\x18ftypmp42"), Buffer.alloc(1024, 1)]),
    });
    await page.getByRole("button", { name: "Upload movement clip" }).click();

    await expect(page.getByTestId("upload-confirmed")).toBeVisible();
    await expect(page.getByTestId("upload-confirmed")).toContainText(
      `sessions/${sessionId}/input.mp4`,
    );

    await page.getByRole("button", { name: "Pipeline Trace" }).click();
    const dialog = page.getByRole("dialog", { name: "Pipeline Trace" });
    await expect(dialog).toContainText(`sessions/${sessionId}/input.mp4`);
    await page.keyboard.press("Escape");

    // 1-click purge removes stored object + DB row
    await page.getByRole("button", { name: "Delete My Video & Data Now" }).click();
    await expect(page.getByTestId("session-deleted-panel")).toBeVisible();
    await expect(page.getByTestId("session-deleted-panel")).toContainText("1 stored object");

    // Reloading purged session returns HTTP 404
    const reloaded = await page.goto(sessionUrl);
    expect(reloaded?.status()).toBe(404);

    // Protected reference Case A stays intact and read-only
    const caseARes = await page.goto("/session/case-a-knee-valgus");
    expect(caseARes?.status()).toBe(200);
    await expect(
      page.getByRole("button", { name: "Delete My Video & Data Now" }),
    ).toBeDisabled();
  });
});
