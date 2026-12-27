import { expect, test } from "@playwright/test";

test.describe("In-browser camera recorder + real-time framing guide", () => {
  test("shows top-left X, framing overlay, and graceful permission error alert", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "mediaDevices", {
        configurable: true,
        value: {
          getUserMedia: () =>
            Promise.reject(new DOMException("Permission denied", "NotAllowedError")),
        },
      });
    });

    await page.goto("/");
    await page.locator("#consent-24h").check();
    await page.getByRole("button", { name: "Begin screening" }).click();
    await page.waitForURL(/\/session\/s_/);

    await page.getByTestId("open-camera-recorder-btn").click();
    const modal = page.getByTestId("camera-recorder-modal");
    await expect(modal).toBeVisible();

    const closeBtn = page.getByTestId("camera-modal-close");
    const titleEl = page.getByTestId("camera-modal-title");
    const closeBox = await closeBtn.boundingBox();
    const titleBox = await titleEl.boundingBox();
    expect(closeBox).not.toBeNull();
    expect(titleBox).not.toBeNull();
    expect(closeBox!.x).toBeLessThan(titleBox!.x);

    await expect(page.getByTestId("camera-framing-overlay")).toBeVisible();
    await expect(page.getByTestId("camera-error-alert")).toContainText("Camera access was denied");

    await closeBtn.click();
    await expect(modal).toHaveCount(0);

    await page.getByRole("button", { name: "Delete My Video & Data Now" }).click();
    await expect(page.getByTestId("session-deleted-panel")).toBeVisible();
  });

  test("records WebM clip in-browser, previews it, uploads to input.webm, and purges cleanly", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 640;
      canvas.height = 400;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#e5e9f0";
        ctx.fillRect(0, 0, 640, 400);
        ctx.strokeStyle = "#101418";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(320, 120, 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(320, 146);
        ctx.lineTo(320, 260);
        ctx.stroke();
      }
      const stream = canvas.captureStream(15);

      Object.defineProperty(navigator, "mediaDevices", {
        configurable: true,
        value: {
          getUserMedia: () => Promise.resolve(stream),
        },
      });

      class FakeMediaRecorder {
        state: "inactive" | "recording" = "inactive";
        mimeType = "video/webm";
        ondataavailable: ((e: { data: Blob }) => void) | null = null;
        onstop: (() => void) | null = null;
        static isTypeSupported(t: string) {
          return t.startsWith("video/webm");
        }
        constructor(_stream: MediaStream, _opts?: MediaRecorderOptions) {}
        start() {
          this.state = "recording";
        }
        stop() {
          this.state = "inactive";
          this.ondataavailable?.({
            data: new Blob([new Uint8Array(2048).fill(7)], { type: "video/webm" }),
          });
          this.onstop?.();
        }
      }
      (window as unknown as { MediaRecorder: typeof FakeMediaRecorder }).MediaRecorder =
        FakeMediaRecorder;
    });

    await page.goto("/");
    await page.locator("#protocol-select").selectOption("knee_mini_squat");
    await page.locator("#consent-24h").check();
    await page.getByRole("button", { name: "Begin screening" }).click();
    await page.waitForURL(/\/session\/s_/);
    const sessionId = page.url().split("/session/")[1];

    await page.getByTestId("open-camera-recorder-btn").click();
    await expect(page.getByTestId("camera-recorder-modal")).toBeVisible();
    await expect(page.getByTestId("camera-framing-overlay")).toBeVisible();

    // Switch countdown off to record immediately
    await page.getByTestId("camera-countdown-toggle").click();
    await page.getByTestId("camera-start-btn").click();
    await expect(page.getByTestId("camera-rec-badge")).toBeVisible();

    // Check mobile layout while recording modal is open
    await page.setViewportSize({ width: 390, height: 844 });
    const noOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    );
    expect(noOverflow).toBe(true);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.getByTestId("camera-stop-btn").click();
    await expect(page.getByTestId("camera-review-video")).toBeVisible();
    await page.getByTestId("camera-use-clip-btn").click();

    await expect(page.getByTestId("camera-recorder-modal")).toHaveCount(0);
    await expect(page.getByTestId("preupload-video-preview")).toBeVisible();
    await expect(page.getByText(/recorded-knee_mini_squat\.webm/)).toBeVisible();

    await page.getByRole("button", { name: "Upload movement clip" }).click();
    await expect(page.getByTestId("upload-confirmed")).toBeVisible();
    await expect(page.getByTestId("upload-confirmed")).toContainText(
      `sessions/${sessionId}/input.webm`,
    );

    await page.getByRole("button", { name: "Delete My Video & Data Now" }).click();
    await expect(page.getByTestId("session-deleted-panel")).toBeVisible();
  });
});
