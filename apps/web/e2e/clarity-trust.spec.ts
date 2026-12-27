import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";

let sampleVideoPath = "";

test.describe("Batch C — Clarity & Trust (units, plain-English metrics, trace labels, delete scope)", () => {
  test.beforeAll(() => {
    sampleVideoPath = path.join(os.tmpdir(), `rehabbridge-bc-${Date.now()}.mp4`);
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

  test("shows plain-English metric notes on Case A and removes stale pending_ticket_07 trace status", async ({
    page,
  }) => {
    await page.goto("/session/case-a-knee-valgus");

    const explainer = page.getByTestId("metric-explainer");
    await expect(explainer).toBeVisible();
    await expect(explainer).toContainText("Δ");
    await expect(explainer).toContainText("±4°");
    await expect(explainer).toContainText("0.65");

    await page.getByRole("button", { name: "Pipeline Trace" }).click();
    const dialog = page.getByRole("dialog", { name: "Pipeline Trace" });
    await expect(dialog.getByTestId("trace-execution-mode")).toContainText("SYNTHETIC DEMO RECORD");
    await expect(dialog).toContainText("ready_in_care_plan");
    await expect(dialog).not.toContainText("pending_ticket");
    await page.keyboard.press("Escape");
  });

  test("shows honest trace mode and external delete-scope disclaimer on awaiting-upload sessions", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByLabel("Pain level today").fill("2");
    await page.locator("#consent-24h").check();
    await page.getByRole("button", { name: "Begin screening" }).click();
    await page.waitForURL(/\/session\/s_/);

    await expect(page.locator("main")).toContainText(/not emails or calendar events/i);

    await page.getByRole("button", { name: "Pipeline Trace" }).click();
    const dialog = page.getByRole("dialog", { name: "Pipeline Trace" });
    await expect(dialog.getByTestId("trace-execution-mode")).toContainText("AWAITING VIDEO UPLOAD");
    await expect(dialog.getByTestId("trace-execution-mode")).not.toContainText("LIVE NEBIUS EXECUTION");
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Delete My Video & Data Now" }).click();
    const deleted = page.getByTestId("session-deleted-panel");
    await expect(deleted).toBeVisible();
    await expect(deleted).toContainText(/external accounts/i);
  });

  test("formats balance_hold non-angle metrics cleanly and labels local CPU trace honestly", async ({
    page,
  }) => {
    await page.goto("/");
    await page.locator("#protocol-select").selectOption("balance_hold");
    await page.getByLabel("Pain level today").fill("1");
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

    // Steady hold row uses seconds (no °) and lateral sway uses %
    const holdRow = page.locator("dl div").filter({ hasText: "Steady hold (s)" });
    await expect(holdRow.locator("dd")).toContainText("s");
    await expect(holdRow.locator("dd")).not.toContainText("°");

    const swayRow = page.locator("dl div").filter({ hasText: "Lateral CoM sway std (% hip width)" });
    await expect(swayRow.locator("dd")).toContainText("%");

    // AngleTraceChart Y-axis avoids ° on shared ° / % axis
    const chart = page.getByTestId("angle-trace-svg");
    await expect(chart).toContainText("° / %");
    await expect(chart).not.toContainText("25°");

    // Honest local fallback execution header in Pipeline Trace
    await page.getByRole("button", { name: "Pipeline Trace" }).click();
    const dialog = page.getByRole("dialog", { name: "Pipeline Trace" });
    await expect(dialog.getByTestId("trace-execution-mode")).toContainText("LOCAL FALLBACK EXECUTION");
    await expect(dialog.getByTestId("trace-execution-mode")).not.toContainText("LIVE NEBIUS EXECUTION");
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Delete My Video & Data Now" }).click();
    await expect(page.getByTestId("session-deleted-panel")).toBeVisible();
  });
});
