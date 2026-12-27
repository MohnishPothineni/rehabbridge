import { expect, test } from "@playwright/test";

test.describe("Batch B — Usability & Accessibility (5-language i18n, recording tips, save-link/print, email)", () => {
  test("translates Home and 02 VIDEO READY UI in ES/AR RTL with recording tips and save-link notice", async ({
    page,
  }) => {
    await page.goto("/");

    const lang = page.getByLabel("Language");
    await lang.selectOption("es");
    await expect(page.getByText("Verificación de seguridad de 15 segundos")).toBeVisible();
    await expect(page.getByRole("button", { name: "Comenzar evaluación" })).toBeVisible();
    await expect(page.getByText(/Chasquido repentino/)).toBeVisible();
    await expect(page.locator("section").first().getByText(/Rodilla rígida/)).toBeVisible();

    await lang.selectOption("ar");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.getByText(/فحص سلامة سريع/)).toBeVisible();
    await expect(page.getByText(/دوخة أو إغماء/)).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    const homeOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    );
    expect(homeOverflow).toBe(true);

    // Reset to English and create cleared session to check recording tips + save-link banner
    await page.setViewportSize({ width: 1280, height: 720 });
    await lang.selectOption("en");
    await page.getByLabel("Pain level today").fill("2");
    await page.locator("#consent-24h").check();
    await page.getByRole("button", { name: "Begin screening" }).click();
    await page.waitForURL(/\/session\/s_/);

    await expect(page.getByTestId("save-session-link-banner")).toContainText(/private URL/i);
    const tips = page.getByTestId("recording-tips-box");
    await expect(tips).toBeVisible();
    await expect(tips).toContainText("1080p");
    await expect(tips).toContainText("30 MB");
    await expect(tips).toContainText(/rear camera/i);

    await page.getByLabel("Language").selectOption("es");
    await expect(page.getByTestId("protocol-guide-card")).toContainText(
      "Cómo realizar y grabar esta prueba",
    );
    await expect(page.getByTestId("recording-tips-box")).toContainText("cámara trasera");

    await page.getByLabel("Language").selectOption("en");
    await page.getByRole("button", { name: "Delete My Video & Data Now" }).click();
    await expect(page.getByTestId("session-deleted-panel")).toBeVisible();
  });

  test("exposes Copy link and Print/Save PDF without duplicate hidden DOM, and translates drill steps", async ({
    page,
  }) => {
    await page.goto("/session/case-a-knee-valgus");

    await expect(page.getByTestId("copy-session-link-btn")).toBeVisible();
    await expect(page.getByTestId("print-session-btn")).toBeVisible();
    await expect(page.getByTestId("print-handout")).toHaveCount(0);

    await page.evaluate(() => {
      (window as unknown as { __printCalled?: number }).__printCalled = 0;
      window.print = () => {
        (window as unknown as { __printCalled?: number }).__printCalled =
          ((window as unknown as { __printCalled?: number }).__printCalled ?? 0) + 1;
      };
    });
    await page.getByTestId("print-session-btn").click();
    await page.waitForTimeout(100);
    const printCalls = await page.evaluate(
      () => (window as unknown as { __printCalled?: number }).__printCalled ?? 0,
    );
    expect(printCalls).toBe(1);

    await page.getByLabel("Language").selectOption("es");
    await page.getByRole("tab", { name: "Evidencia" }).click();
    await page
      .locator("li")
      .filter({ hasText: "Seated Heel Slide (Pain-Free Range)" })
      .getByRole("button", { name: /Cómo hacerlo/ })
      .click();
    const panel = page.getByTestId("drill-guide-panel");
    await expect(panel).toContainText("Deslice lentamente un talón");
    await expect(panel).toContainText("Versión más fácil:");
    await page.getByLabel("Language").selectOption("en");
  });

  test("forwards optional clinician email on Care Plan and Safety Stop referral", async ({
    page,
  }) => {
    await page.goto("/session/case-a-knee-valgus");
    await page.getByRole("tab", { name: "Care Plan" }).click();
    await page.locator("#clinician-email-input").fill("dr.patel@rehabclinic.org");
    await page.getByRole("button", { name: /Email skeleton-only clinician report/ }).click();
    await expect(page.getByTestId("care-receipts")).toContainText(
      "to dr.patel@rehabclinic.org (skeleton_only)",
    );

    await page.goto("/session/case-c-red-flag-stop");
    await page.locator("#clinician-email-input").fill("urgent@clinic.org");
    await page.getByRole("button", { name: /Email red-flag summary to clinician/ }).click();
    await expect(page.getByTestId("referral-receipts")).toContainText(
      "to urgent@clinic.org (skeleton_only)",
    );
  });
});
