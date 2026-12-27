import { expect, test } from "@playwright/test";

const MOCK_CLINICIANS = {
  query_label: "94107, San Francisco, CA",
  center_lat: 37.7655,
  center_lon: -122.3963,
  specialty_focus: "Physical Therapy & Orthopedic Rehab",
  source: "cms_nppes",
  clinicians: [
    {
      id: "npi-1001",
      name: "Ace Physical Therapy & Sports Medicine",
      specialty: "Physical Therapist, Orthopedic",
      category: "physical_therapy",
      phone: "(415) 777-5009",
      address: "645 5th St, San Francisco, CA 94107",
      lat: 37.7757,
      lon: -122.3976,
      distance_km: 1.1,
      source: "cms_nppes",
      npi: "1001",
      directions_url: "https://www.google.com/maps/dir/?api=1&destination=645+5th+St",
      website_url: "https://acept-example.org",
      search_website_url: "https://www.google.com/search?q=Ace+Physical+Therapy+San+Francisco",
      profile_url: "https://npiregistry.cms.hhs.gov/provider-view/1001",
    },
    {
      id: "npi-1002",
      name: "Harbor Orthopedic Evaluation",
      specialty: "Urgent Care",
      category: "urgent_care",
      phone: "(415) 555-0198",
      address: "1200 18th St, San Francisco, CA 94107",
      lat: 37.7625,
      lon: -122.3901,
      distance_km: 0.7,
      source: "cms_nppes",
      npi: "1002",
      directions_url: "https://www.google.com/maps/dir/?api=1&destination=1200+18th+St",
      website_url: null,
      search_website_url: "https://www.google.com/search?q=Harbor+Orthopedic+San+Francisco",
      profile_url: "https://npiregistry.cms.hhs.gov/provider-view/1002",
    },
  ],
  notice:
    "Directory from CMS NPPES / OpenStreetMap — call ahead to confirm hours, insurance, and appointment availability.",
  fallback_directories: [
    {
      name: "APTA Find a Physical Therapist",
      url: "https://aptaapps.apta.org/APTAPTDirectory/FindAPTDirectory.aspx",
      region: "US",
    },
  ],
};

test.describe("Find Care Near Me interactive clinician map popup", () => {
  test("home board clarifies users only pick one matching screen", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("protocol-pick-one-note")).toContainText(
      "Pick the one screen that matches your concern",
    );
  });

  test("Case A opens clinician popup above the fold with top-left X, live map, and calendar action", async ({
    page,
  }) => {
    let postedCalendarPayload: Record<string, unknown> | null = null;
    await page.route("**/api/clinicians/nearby*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(MOCK_CLINICIANS),
      });
    });
    await page.route("**/api/sessions/case-a-knee-valgus/actions/composio", async (route) => {
      postedCalendarPayload = JSON.parse(route.request().postData() || "{}");
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          session_id: "case-a-knee-valgus",
          mode: "demo_workspace",
          user_id: "rehabbridge_demo_workspace",
          receipts: [
            {
              tool: "GOOGLECALENDAR_CREATE_EVENT",
              mode: "demo_workspace",
              status: "ok",
              external_url: "https://calendar.example/event/1",
              detail: "Clinic visit scheduled",
              privacy_mode: "metrics_only",
            },
          ],
        }),
      });
    });

    await page.goto("/session/case-a-knee-valgus");
    // Popup is NOT rendered inline at the bottom on load
    await expect(page.getByTestId("clinician-modal")).toHaveCount(0);

    // Open directly from the top action bar with zero scrolling
    await page.getByTestId("open-clinician-modal-btn").click();
    const modal = page.getByTestId("clinician-modal");
    await expect(modal).toBeVisible();

    // Assert X close button sits to the left of the title (top-left corner)
    const closeBtn = page.getByTestId("clinician-modal-close");
    const titleEl = page.getByTestId("clinician-modal-title");
    const closeBox = await closeBtn.boundingBox();
    const titleBox = await titleEl.boundingBox();
    expect(closeBox).not.toBeNull();
    expect(titleBox).not.toBeNull();
    expect(closeBox!.x).toBeLessThan(titleBox!.x);

    await expect(page.getByTestId("clinician-privacy-note")).toContainText("never saved");
    await page.locator("#clinician-location-input").fill("94107");
    await page.getByTestId("clinician-search-btn").click();

    await expect(page.getByTestId("clinician-map")).toBeVisible();
    await expect(page.locator(".rehab-map-pin")).toHaveCount(2);
    await expect(page.getByTestId("clinician-list")).toContainText(
      "Ace Physical Therapy & Sports Medicine",
    );
    await expect(page.locator('a[href="tel:4157775009"]')).toBeVisible();
    await expect(page.locator('a[href*="google.com/maps/dir"]').first()).toBeVisible();
    await expect(page.locator('a[href="https://acept-example.org"]')).toContainText("Website");
    await expect(page.getByRole("link", { name: "Find website" })).toBeVisible();
    await expect(page.getByRole("link", { name: "NPI Profile" }).first()).toHaveAttribute(
      "href",
      "https://npiregistry.cms.hhs.gov/provider-view/1001",
    );

    // Schedule reminder for first clinic
    await page
      .getByTestId("clinician-list")
      .locator("li")
      .first()
      .getByRole("button", { name: "Schedule visit reminder" })
      .click();
    await expect(page.getByText("Reminder added")).toBeVisible();
    expect(postedCalendarPayload).not.toBeNull();
    expect(postedCalendarPayload?.clinic_name).toBe("Ace Physical Therapy & Sports Medicine");
    expect(postedCalendarPayload?.clinic_phone).toBe("(415) 777-5009");

    // Zero horizontal overflow on 390x844 mobile while modal is open
    await page.setViewportSize({ width: 390, height: 844 });
    const noOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    );
    expect(noOverflow).toBe(true);

    // Close via top-left X returns straight to the simulation
    await closeBtn.click();
    await expect(page.getByTestId("clinician-modal")).toHaveCount(0);
    await expect(page.getByTestId("goniometer-angle-callout")).toBeVisible();
  });

  test("Case C Safety Stop opens urgent popup via button, geolocates, and closes with Escape", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation({ latitude: 37.7655, longitude: -122.3963 });

    let capturedQueryUrl = "";
    await page.route("**/api/clinicians/nearby*", async (route) => {
      capturedQueryUrl = route.request().url();
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ...MOCK_CLINICIANS,
          specialty_focus: "Urgent Care & Orthopedic Evaluation",
        }),
      });
    });

    await page.goto("/session/case-c-red-flag-stop");
    await expect(page.getByTestId("clinician-modal")).toHaveCount(0);

    await page.getByTestId("stop-find-care-btn").click();
    await expect(page.getByTestId("clinician-modal")).toBeVisible();
    await expect(page.getByTestId("clinician-modal-title")).toContainText(
      "Find urgent or orthopedic care near me",
    );

    await page.getByTestId("clinician-geolocate-btn").click();
    await expect(page.getByTestId("clinician-map")).toBeVisible();
    await expect(page.locator(".rehab-map-pin--urgent")).toHaveCount(2);
    expect(capturedQueryUrl).toContain("urgent_only=true");
    expect(capturedQueryUrl).toContain("lat=37.7655");

    await page.keyboard.press("Escape");
    await expect(page.getByTestId("clinician-modal")).toHaveCount(0);
  });
});
