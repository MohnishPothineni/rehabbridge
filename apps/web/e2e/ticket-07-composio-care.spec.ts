import { expect, test } from "@playwright/test";

test.describe("Ticket 07 — Dual-mode Composio v3 care actions", () => {
  test("runs Demo Workspace care actions, defaults Gmail to skeleton-only, and links OAuth", async ({
    page,
  }) => {
    await page.goto("/session/case-a-knee-valgus");
    await page.getByRole("tab", { name: "Care Plan" }).click();

    await expect(page.locator("#skeleton-only-toggle")).toBeChecked();
    await page.getByRole("button", { name: "Run all 3 care actions" }).click();

    const receipts = page.getByTestId("care-receipts");
    await expect(receipts).toBeVisible();
    await expect(receipts).toContainText("GOOGLECALENDAR_CREATE_EVENT");
    await expect(receipts).toContainText("NOTION_CREATE_NOTION_PAGE");
    await expect(receipts).toContainText("GMAIL_SEND_EMAIL");
    await expect(receipts).toContainText("skeleton_only");

    // Pipeline Trace updates live with new receipt details
    await page.getByRole("button", { name: "Pipeline Trace" }).click();
    const dialog = page.getByRole("dialog", { name: "Pipeline Trace" });
    await expect(dialog).toContainText("demo_preview_ok");
    await expect(dialog).toContainText("calendar_id=primary");
    await page.keyboard.press("Escape");

    // Switch to My OAuth and request Gmail link
    await page.getByRole("button", { name: "My OAuth" }).click();
    await page.getByRole("button", { name: "Connect Gmail" }).click();
    await expect(page.getByTestId("oauth-redirect-card")).toBeVisible();
    await expect(page.getByTestId("oauth-redirect-card")).toContainText("rehabbridge_user_case-a-knee-valgus");
  });

  test("restricts red-flag stop screen to clinician referral actions only", async ({ page }) => {
    await page.goto("/session/case-c-red-flag-stop");

    await expect(page.getByText("Log ROM recovery tracker (Notion)")).toHaveCount(0);
    await expect(page.getByText("Schedule daily reminders (Google Calendar)")).toHaveCount(0);

    await page.getByRole("button", { name: /Book in-person clinician evaluation/ }).click();
    const refReceipts = page.getByTestId("referral-receipts");
    await expect(refReceipts).toBeVisible();
    await expect(refReceipts).toContainText("GOOGLECALENDAR_CREATE_EVENT");
    await expect(refReceipts).toContainText("calendar_id=primary");
  });
});
