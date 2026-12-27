import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";

let sampleVideoPath = "";

test.describe("Ticket 06 — Token Factory grounding, Tavily citations & translations", () => {
  test.beforeAll(() => {
    sampleVideoPath = path.join(os.tmpdir(), `rehabbridge-t06-${Date.now()}.mp4`);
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

  test("renders grounded drills, approved citations, EN/ES/FR/HI/AR translations, and trace receipts", async ({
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
    await expect(page.getByTestId("goniometer-angle-callout")).toBeVisible({ timeout: 25_000 });

    // Verify translations across ES, FR, HI, and AR (with RTL direction)
    const lang = page.getByLabel("Language");
    await lang.selectOption("es");
    await expect(page.locator("p").filter({ hasText: "[ES]" })).toBeVisible();
    await lang.selectOption("fr");
    await expect(page.locator("p").filter({ hasText: "[FR]" })).toBeVisible();
    await lang.selectOption("hi");
    await expect(page.locator("p").filter({ hasText: "[HI]" })).toBeVisible();
    await lang.selectOption("ar");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.locator("p").filter({ hasText: "[AR]" })).toBeVisible();
    await lang.selectOption("en");

    // Verify Evidence tab shows observations, grounded drills, and approved clinical links
    await page.getByRole("tab", { name: "Evidence" }).click();
    await expect(page.getByText("Seated Heel Slide (Pain-Free Range)")).toBeVisible();
    await expect(page.locator('a[href*="nhs.uk"]')).toBeVisible();

    // Verify Pipeline Trace shows all 3 Token Factory calls + Tavily retrieval stats
    await page.getByRole("button", { name: "Pipeline Trace" }).click();
    const dialog = page.getByRole("dialog", { name: "Pipeline Trace" });
    await expect(dialog).toContainText("query_generation");
    await expect(dialog).toContainText("multimodal_assessment");
    await expect(dialog).toContainText("translation");
    await expect(dialog).toContainText("2 hits · 2 pages extracted");
    await page.keyboard.press("Escape");

    // Clean purge
    await page.getByRole("button", { name: "Delete My Video & Data Now" }).click();
    await expect(page.getByTestId("session-deleted-panel")).toBeVisible();
  });
});
