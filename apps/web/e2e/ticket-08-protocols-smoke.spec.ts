import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";

let sampleVideoPath = "";

test.describe("Ticket 08 — All 4 protocols, instant cases & smoke check", () => {
  test.beforeAll(() => {
    sampleVideoPath = path.join(os.tmpdir(), `rehabbridge-t08-${Date.now()}.mp4`);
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

  test("shows all 4 protocols live, runs balance_hold end-to-end, and purges cleanly", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByText("PLANNED")).toHaveCount(0);
    await expect(page.getByText("5x Sit-to-Stand Fall-Risk Screen", { exact: true })).toBeVisible();
    await expect(page.getByText("Single-Leg / Tandem Balance", { exact: true })).toBeVisible();

    // Selecting Bay 04 preselects balance_hold in intake form
    const row04 = page.locator("li").filter({ hasText: "Single-Leg / Tandem Balance" });
    await row04.getByRole("link", { name: "Start screen" }).click();
    await expect(page.locator("#protocol-select")).toHaveValue("balance_hold");

    await page.getByLabel("Pain level today").fill("2");
    await page.locator("#consent-24h").check();
    await page.getByRole("button", { name: "Begin screening" }).click();
    await page.waitForURL(/\/session\/s_/);

    await page.locator("#video-upload-input").setInputFiles(sampleVideoPath);
    await page.getByRole("button", { name: "Upload movement clip" }).click();
    await expect(page.getByTestId("upload-confirmed")).toBeVisible();

    await page.getByRole("button", { name: "Run 3D pose analysis" }).click();
    await expect(page.getByTestId("goniometer-delta-pill")).toContainText("Tilt", {
      timeout: 25_000,
    });
    await expect(page.getByText("Pelvic tilt (°)")).toBeVisible();
    await expect(page.getByText("Lateral sway (%)")).toBeVisible();

    // Delete cleanly and confirm 404
    const sessionUrl = page.url();
    await page.getByRole("button", { name: "Delete My Video & Data Now" }).click();
    await expect(page.getByTestId("session-deleted-panel")).toBeVisible();
    const res = await page.goto(sessionUrl);
    expect(res?.status()).toBe(404);
  });

  test("loads all 3 reference cases quickly with zero mobile overflow", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const cid of [
      "case-a-knee-valgus",
      "case-b-shoulder-abduction",
      "case-c-red-flag-stop",
    ]) {
      const start = Date.now();
      const resp = await page.goto(`/session/${cid}`);
      expect(resp?.status()).toBe(200);
      expect(Date.now() - start).toBeLessThan(2000);
      const noOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      );
      expect(noOverflow).toBe(true);
    }
  });
});
