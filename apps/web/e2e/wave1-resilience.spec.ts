import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";

let sampleVideoPath = "";

test.describe("Wave 1 — Reload persistence, single low-confidence card & same-session retake", () => {
  test.beforeAll(() => {
    sampleVideoPath = path.join(os.tmpdir(), `rehabbridge-w1-${Date.now()}.mp4`);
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

  test("preserves uploaded clip across reload and completes analysis", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("Pain level today").fill("2");
    await page.locator("#consent-24h").check();
    await page.getByRole("button", { name: "Begin screening" }).click();
    await page.waitForURL(/\/session\/s_/);

    await page.locator("#video-upload-input").setInputFiles(sampleVideoPath);
    await page.getByRole("button", { name: "Upload movement clip" }).click();
    await expect(page.getByTestId("upload-confirmed")).toBeVisible();

    // Reloading should preserve uploaded clip state & Run button
    await page.reload();
    await expect(page.getByTestId("upload-confirmed")).toBeVisible();
    const runBtn = page.getByRole("button", { name: "Run 3D pose analysis" });
    await expect(runBtn).toBeVisible();
    await expect(runBtn).toBeEnabled();

    await runBtn.click();
    await expect(page.getByTestId("goniometer-angle-callout")).toBeVisible({ timeout: 25_000 });

    await page.getByRole("button", { name: "Delete My Video & Data Now" }).click();
    await expect(page.getByTestId("session-deleted-panel")).toBeVisible();
  });

  test("renders exactly one low-confidence card and lets user retake on the same session", async ({
    page,
    request,
  }) => {
    await page.goto("/");
    await page.getByLabel("Pain level today").fill("2");
    await page.locator("#consent-24h").check();
    await page.getByRole("button", { name: "Begin screening" }).click();
    await page.waitForURL(/\/session\/s_/);
    const sessionUrl = page.url();
    const sessionId = sessionUrl.split("/session/")[1];

    await page.locator("#video-upload-input").setInputFiles(sampleVideoPath);
    await page.getByRole("button", { name: "Upload movement clip" }).click();
    await expect(page.getByTestId("upload-confirmed")).toBeVisible();

    const lowConfSession = {
      id: sessionId,
      case_code: "LIVE",
      title: "Analyzed session — Knee Mini-Squat",
      protocol_name: "Knee Mini-Squat",
      is_reference_case: false,
      is_synthetic_demo: false,
      lifecycle_status: "complete",
      has_uploaded_clip: true,
      stage_events: [],
      intake: {
        protocol_id: "knee_mini_squat",
        language: "en",
        age_band: "35-49",
        pain_score: 2,
        acute_trauma_or_pop: false,
        radiating_nerve_symptoms: false,
        calf_swelling_or_warmth: false,
        unapproved_post_op: false,
        dizziness_or_chest_pain: false,
        patient_note: "",
        consent_24h_delete: true,
      },
      telemetry: {
        session_id: sessionId,
        protocol_id: "knee_mini_squat",
        backend: "local_cpu",
        model: "rtmpose3d-body",
        fps: 5,
        frame_count: 15,
        duration_sec: 3.0,
        quality: {
          mean_confidence: 0.48,
          framing_ok: false,
          usable_frame_ratio: 0.2,
          estimated_error_deg: 4.0,
          warnings: [
            "Mean keypoint confidence fell below 0.65. Retake in bright lighting with your full body visible.",
          ],
        },
        metrics: {
          primary_metric_label: "Peak knee flexion",
          left_label: "Left peak ROM",
          right_label: "Right peak ROM",
          left_peak_rom_deg: 0,
          right_peak_rom_deg: 0,
          asymmetry_delta_deg: 0,
          target_band_min_deg: 60,
          target_band_max_deg: 115,
          max_deviation_value: 0,
          max_deviation_label: "Drift",
          rep_count: 0,
          rep_peaks_sec: [],
        },
        flagged_events: [],
        keyframes: [],
        frames: [],
        video_url: null,
        skeleton_video_url: null,
      },
      assessment: {
        safety_status: "caution",
        red_flag_override: false,
        triggered_flags: [],
        headline: "Retake needed — pose confidence fell below 0.65.",
        plain_language_summary:
          "Mean keypoint confidence fell below 0.65. Retake in bright lighting with your full body visible.",
        translations: {
          en: "Mean keypoint confidence fell below 0.65. Retake in bright lighting with your full body visible.",
        },
        observations: [],
        environment_hazards: [],
        drills: [],
        citations: [],
        clinician_questions: [],
        disclaimer: "Screening and educational aid only; not a medical diagnosis.",
      },
      trace: {
        session_id: sessionId,
        total_ms: 1200,
        is_synthetic_demo: false,
        storage: {
          bucket: "local-disk-fallback",
          raw_key: `sessions/${sessionId}/input.mp4`,
          expires_at: "2027-01-01T00:00:00+00:00",
        },
        compute: {
          backend: "local_cpu",
          job_id: `local_cpu-${sessionId}`,
          preset: "local_cpu · local runtime",
          provision_ms: 10,
          run_ms: 1190,
          est_cost_usd: 0,
        },
        token_factory: [],
        tavily: { domains: [], search_hits: 0, extracted_pages: 0 },
        composio: [],
      },
    };

    await page.route(`**/api/sessions/${sessionId}/analyze`, async (route) => {
      await route.fulfill({
        status: 202,
        contentType: "application/json",
        body: JSON.stringify({ session_id: sessionId, status: "queued" }),
      });
    });
    await page.route(`**/api/sessions/${sessionId}/events`, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "text/event-stream",
        body: 'id: 0\nevent: stage\ndata: {"stage":"complete","status":"complete","detail":"Low confidence"}\n\n',
      });
    });
    await page.route(`**/api/sessions/${sessionId}`, async (route) => {
      if (route.request().method() === "GET") {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(lowConfSession),
        });
      } else {
        await route.continue();
      }
    });

    await page.getByRole("button", { name: "Run 3D pose analysis" }).click();

    await expect(page.getByTestId("low-confidence-card")).toHaveCount(1);
    await expect(page.getByTestId("retake-checklist-card")).toBeVisible();

    await page.getByTestId("retake-same-session-btn").click();
    await expect(page).toHaveURL(sessionUrl);
    await expect(page.getByText("02 VIDEO · READY")).toBeVisible();
    await expect(page.locator("#video-upload-input")).toBeAttached();

    await request.delete(`http://localhost:8000/api/sessions/${sessionId}`);
  });
});
