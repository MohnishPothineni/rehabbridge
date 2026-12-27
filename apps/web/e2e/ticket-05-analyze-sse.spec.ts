import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";

let sampleVideoPath = "";

test.describe("Ticket 05 — 3D pose worker, SSE replay, and video overlay", () => {
  test.beforeAll(() => {
    sampleVideoPath = path.join(os.tmpdir(), `rehabbridge-e2e-${Date.now()}.mp4`);
    execFileSync(
      "ffmpeg",
      [
        "-y",
        "-f",
        "lavfi",
        "-i",
        "testsrc2=duration=3:size=640x360:rate=10",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        sampleVideoPath,
      ],
      { stdio: "ignore" },
    );
  });

  test.afterAll(() => {
    if (sampleVideoPath && fs.existsSync(sampleVideoPath)) {
      fs.unlinkSync(sampleVideoPath);
    }
  });

  test("uploads clip, streams SSE progress, renders video overlay, persists on reload, and purges", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByLabel("Pain level today").fill("2");
    await page.locator("#consent-24h").check();
    await page.getByRole("button", { name: "Begin screening" }).click();
    await page.waitForURL(/\/session\/s_/);

    await page.locator("#video-upload-input").setInputFiles(sampleVideoPath);
    await page.getByRole("button", { name: "Upload movement clip" }).click();
    await expect(page.getByTestId("upload-confirmed")).toBeVisible();

    await page.getByRole("button", { name: "Run 3D pose analysis" }).click();

    // Transitions seamlessly into <video> + synchronized SVG Digital Goniometer
    await expect(page.getByTestId("goniometer-angle-callout")).toBeVisible({ timeout: 25_000 });
    await expect(page.locator("video")).toBeVisible();
    await expect(page.getByText("Live video · 3D overlay")).toBeVisible();

    // Pipeline Trace displays real local_cpu job ID
    await page.getByRole("button", { name: "Pipeline Trace" }).click();
    const dialog = page.getByRole("dialog", { name: "Pipeline Trace" });
    await expect(dialog).toContainText("local_cpu-");
    await page.keyboard.press("Escape");

    // Reload confirms DB persistence
    await page.reload();
    await expect(page.getByTestId("goniometer-angle-callout")).toBeVisible();
    await expect(page.locator("video")).toBeVisible();

    // Cleanly delete session & generated artifacts
    await page.getByRole("button", { name: "Delete My Video & Data Now" }).click();
    await expect(page.getByTestId("session-deleted-panel")).toBeVisible();
  });
});
