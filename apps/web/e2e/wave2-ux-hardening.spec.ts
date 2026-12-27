import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";

let sampleVideoPath = "";

test.describe("Wave 2 — Custom 404, pre-upload preview, upload progress & skeleton-only toggle", () => {
  test.beforeAll(() => {
    sampleVideoPath = path.join(os.tmpdir(), `rehabbridge-w2-${Date.now()}.mp4`);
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

  test("renders custom Transit Triage Board 404 page on expired or missing session URL", async ({
    page,
  }) => {
    const res = await page.goto("/session/s_expired_missing_999");
    expect(res?.status()).toBe(404);
    await expect(page.getByTestId("session-not-found")).toBeVisible();
    await expect(page.getByTestId("session-not-found")).toContainText(/24 hours/i);

    await page.getByRole("link", { name: "Return to triage board" }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("shows local pre-upload preview, completes upload, and toggles Original vs Skeleton-only video", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByLabel("Pain level today").fill("2");
    await page.locator("#consent-24h").check();
    await page.getByRole("button", { name: "Begin screening" }).click();
    await page.waitForURL(/\/session\/s_/);

    await page.locator("#video-upload-input").setInputFiles(sampleVideoPath);
    await expect(page.getByTestId("preupload-video-preview")).toBeVisible();
    await expect(page.getByTestId("preupload-video-preview").locator("video")).toBeVisible();

    await page.getByRole("button", { name: "Upload movement clip" }).click();
    await expect(page.getByTestId("upload-confirmed")).toBeVisible();

    await page.getByRole("button", { name: "Run 3D pose analysis" }).click();
    await expect(page.getByTestId("goniometer-angle-callout")).toBeVisible({ timeout: 25_000 });

    const origBtn = page.getByTestId("video-mode-original");
    const skelBtn = page.getByTestId("video-mode-skeleton");
    await expect(origBtn).toBeVisible();
    await expect(skelBtn).toBeVisible();
    await expect(page.locator("video")).toHaveAttribute("src", /playback\.mp4/);

    await skelBtn.click();
    await expect(page.locator("video")).toHaveAttribute("src", /skeleton\.mp4/);
    await expect(page.getByText(/Skeleton-only preview · no home background/i)).toBeVisible();

    await origBtn.click();
    await expect(page.locator("video")).toHaveAttribute("src", /playback\.mp4/);
    await expect(page.getByTestId("goniometer-angle-callout")).toBeVisible();

    await page.getByRole("button", { name: "Delete My Video & Data Now" }).click();
    await expect(page.getByTestId("session-deleted-panel")).toBeVisible();
  });
});
