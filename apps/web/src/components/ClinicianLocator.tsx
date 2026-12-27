"use client";

import { useEffect, useRef, useState } from "react";
import { Calendar, ExternalLink, Globe, MapPin, Navigation, Phone, Search, X } from "lucide-react";
import { fetchNearbyClinicians } from "@/lib/api";
import { getUiStrings } from "@/lib/i18n";
import type {
  ClinicianResult,
  ClinicianSpecialtyFilter,
  NearbyCliniciansResponse,
  ProtocolId,
} from "@/lib/types";
import { useAccessibility } from "./AccessibilityProvider";
import { ClinicianMap } from "./ClinicianMap";

interface ClinicianLocatorProps {
  open: boolean;
  onClose: () => void;
  protocolId: ProtocolId;
  isStop: boolean;
  onScheduleClinic: (clinic: ClinicianResult) => Promise<void>;
  calendarBusy?: boolean;
}

const DEFAULT_FALLBACK_LINKS = [
  {
    name: "APTA Find a Physical Therapist",
    url: "https://aptaapps.apta.org/APTAPTDirectory/FindAPTDirectory.aspx",
    region: "US",
  },
  {
    name: "Medicare Care Compare",
    url: "https://www.medicare.gov/care-compare/",
    region: "US",
  },
  {
    name: "NHS Find Services",
    url: "https://www.nhs.uk/nhs-services/services-near-you/",
    region: "UK",
  },
];

function kmToMiles(km: number): string {
  return (km * 0.621371).toFixed(1);
}

export function ClinicianLocator({
  open,
  onClose,
  protocolId,
  isStop,
  onScheduleClinic,
  calendarBusy = false,
}: ClinicianLocatorProps) {
  const { language } = useAccessibility();
  const t = getUiStrings(language).clinicianFinder;
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  const [query, setQuery] = useState("");
  const [specialty, setSpecialty] = useState<ClinicianSpecialtyFilter>("auto");
  const [lastCoords, setLastCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [lastQuery, setLastQuery] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<NearbyCliniciansResponse | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [scheduledIds, setScheduledIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  const runSearch = async (opts: {
    searchQuery?: string;
    coords?: { lat: number; lon: number };
    nextSpecialty?: ClinicianSpecialtyFilter;
  }) => {
    const activeSpecialty = opts.nextSpecialty ?? specialty;
    setError(null);
    setLoading(true);
    try {
      const data = await fetchNearbyClinicians({
        query: opts.searchQuery,
        lat: opts.coords?.lat,
        lon: opts.coords?.lon,
        protocolId,
        urgentOnly: isStop,
        specialty: activeSpecialty,
      });
      setResult(data);
      setSelectedId(data.clinicians[0]?.id ?? null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to search nearby clinics right now.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setLastQuery(trimmed);
    setLastCoords(null);
    await runSearch({ searchQuery: trimmed });
  };

  const handleUseLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError(t.locationDenied);
      return;
    }
    setError(null);
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(5)),
          lon: Number(pos.coords.longitude.toFixed(5)),
        };
        setLastCoords(coords);
        setLastQuery(null);
        void runSearch({ coords });
      },
      () => {
        setLocating(false);
        setError(t.locationDenied);
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60_000 },
    );
  };

  const handleFilterClick = (next: ClinicianSpecialtyFilter) => {
    setSpecialty(next);
    if (lastCoords) {
      void runSearch({ coords: lastCoords, nextSpecialty: next });
    } else if (lastQuery) {
      void runSearch({ searchQuery: lastQuery, nextSpecialty: next });
    }
  };

  const handleSchedule = async (clinic: ClinicianResult) => {
    await onScheduleClinic(clinic);
    setScheduledIds((prev) => ({ ...prev, [clinic.id]: true }));
  };

  if (!open) return null;

  const fallbackLinks = result?.fallback_directories?.length
    ? result.fallback_directories
    : DEFAULT_FALLBACK_LINKS;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="clinician-modal-title"
      data-testid="clinician-modal"
    >
      <button
        type="button"
        aria-label="Close Find Care Near Me backdrop"
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-[rgba(16,20,24,0.36)]"
      />

      <div
        id="clinician-locator"
        data-testid="clinician-locator"
        className="relative z-10 flex max-h-[90vh] w-full max-w-[1080px] flex-col overflow-hidden rounded-[4px] border-[1.5px] bg-[var(--plate-bg)]"
        style={{
          borderColor: isStop ? "var(--status-stop)" : "var(--rule-strong)",
        }}
      >
        {/* Top bar with explicit top-left X button to return to the simulation */}
        <div
          className="flex shrink-0 items-center gap-3 border-b-[1.5px] bg-[var(--board-bg)] px-4 py-3 sm:px-5"
          style={{ borderColor: isStop ? "var(--status-stop)" : "var(--rule-strong)" }}
        >
          <button
            ref={closeBtnRef}
            type="button"
            data-testid="clinician-modal-close"
            onClick={onClose}
            aria-label="Close Find Care Near Me"
            className="flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[3px] border-[1.5px] bg-[var(--plate-bg)] text-[var(--ink-primary)] transition-colors duration-150 hover:bg-[var(--tray-bg)]"
            style={{ borderColor: "var(--rule-strong)" }}
          >
            <X className="h-5 w-5" strokeWidth={2} />
          </button>
          <div className="min-w-0">
            <h2
              id="clinician-modal-title"
              data-testid="clinician-modal-title"
              className="font-display text-[1.22rem] font-bold leading-snug text-[var(--ink-primary)]"
            >
              {isStop ? t.stopHeading : t.heading}
            </h2>
            <p className="mt-0.5 text-[0.84rem] leading-snug text-[var(--ink-muted)]">
              {isStop ? t.stopSubheading : t.subheading}
            </p>
          </div>
        </div>

        {/* Scrollable body on mobile; split map + scrollable list on desktop */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          <div className="space-y-3">
            <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-2">
              <label htmlFor="clinician-location-input" className="sr-only">
                {t.placeholder}
              </label>
              <input
                id="clinician-location-input"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.placeholder}
                className="min-h-[46px] flex-1 basis-[200px] rounded-[3px] border bg-[var(--plate-bg)] px-3 py-2 text-[0.9rem] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
                style={{ borderColor: "var(--rule-hairline)" }}
              />
              <button
                type="submit"
                data-testid="clinician-search-btn"
                disabled={loading || !query.trim()}
                className="inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-[3px] bg-[var(--status-active)] px-4 text-[0.86rem] font-bold text-white transition-colors duration-150 hover:bg-[var(--status-active-hover)] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Search className="h-4 w-4" strokeWidth={2} />
                <span>{loading ? t.searching : t.searchBtn}</span>
              </button>
              <button
                type="button"
                data-testid="clinician-geolocate-btn"
                disabled={loading || locating}
                onClick={handleUseLocation}
                className="inline-flex min-h-[46px] cursor-pointer items-center gap-1.5 rounded-[3px] border bg-[var(--plate-bg)] px-3.5 text-[0.84rem] font-bold text-[var(--ink-primary)] transition-colors duration-150 hover:bg-[var(--tray-bg)] disabled:cursor-not-allowed disabled:opacity-50"
                style={{ borderColor: "var(--rule-strong)" }}
              >
                <Navigation className="h-3.5 w-3.5 text-[var(--status-active)]" strokeWidth={2} />
                <span>{locating ? t.locating : t.useLocationBtn}</span>
              </button>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Specialty filter">
                {(
                  [
                    { id: "auto", label: t.filterAuto },
                    { id: "physical_therapy", label: t.filterPt },
                    { id: "orthopedics", label: t.filterOrtho },
                    { id: "urgent_care", label: t.filterUrgent },
                  ] as const
                ).map((item) => {
                  const active = specialty === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleFilterClick(item.id)}
                      className="min-h-[44px] cursor-pointer rounded-[3px] border px-3 text-[0.8rem] font-bold transition-colors duration-150"
                      style={{
                        borderColor: active ? "var(--status-active)" : "var(--rule-hairline)",
                        backgroundColor: active ? "var(--status-active-tint)" : "var(--plate-bg)",
                        color: active ? "var(--status-active)" : "var(--ink-muted)",
                      }}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <p
                data-testid="clinician-privacy-note"
                className="rounded-[3px] bg-[var(--tray-bg)] px-3 py-1.5 text-[0.78rem] text-[var(--ink-tray-muted)]"
              >
                {t.privacyNote}
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-[3px] border-[1.5px] p-3 text-[0.86rem] font-bold"
                style={{
                  borderColor: "var(--status-stop)",
                  backgroundColor: "var(--status-stop-tint)",
                  color: "var(--status-stop-ink)",
                }}
              >
                {error}
              </div>
            )}
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-12">
            {/* Left: Interactive daylight map */}
            <div className="space-y-2 lg:col-span-7">
              {result && (
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-[0.8rem]">
                  <span className="font-semibold text-[var(--ink-primary)]">
                    {result.specialty_focus} · {result.query_label}
                  </span>
                  <span className="font-mono-tabular text-[var(--ink-muted)]">
                    {result.clinicians.length} result{result.clinicians.length === 1 ? "" : "s"} ·{" "}
                    {result.source === "cms_nppes"
                      ? "CMS NPPES"
                      : result.source === "openstreetmap"
                        ? "OpenStreetMap"
                        : result.source === "offline_demo"
                          ? "Offline demo"
                          : "Directory"}
                  </span>
                </div>
              )}

              {result && result.clinicians.length > 0 ? (
                <ClinicianMap
                  centerLat={result.center_lat}
                  centerLon={result.center_lon}
                  clinicians={result.clinicians}
                  selectedId={selectedId}
                  isUrgent={isStop}
                  heightClass="h-[300px] lg:h-[440px]"
                  onSelect={(id) => setSelectedId(id)}
                />
              ) : (
                <div
                  className="flex h-[240px] flex-col items-center justify-center rounded-[3px] border-[1.5px] bg-[var(--board-bg)] px-6 text-center lg:h-[440px]"
                  style={{ borderColor: "var(--rule-hairline)" }}
                >
                  <MapPin
                    className="h-8 w-8 text-[var(--status-active)]"
                    strokeWidth={1.75}
                  />
                  <p className="mt-3 max-w-[38ch] text-[0.92rem] font-semibold text-[var(--ink-primary)]">
                    {result ? t.emptyState : "Enter a ZIP code, city, or tap Use my location to view nearby clinics on the map."}
                  </p>
                  <p className="mt-1.5 text-[0.8rem] text-[var(--ink-muted)]">
                    {result ? result.notice : "Powered by CMS NPPES & OpenStreetMap at $0 cost."}
                  </p>
                </div>
              )}

              {result && result.clinicians.length > 0 && (
                <p className="text-[0.76rem] text-[var(--ink-muted)]">{result.notice}</p>
              )}
            </div>

            {/* Right: Scrollable numbered clinic directory */}
            <div className="flex flex-col lg:col-span-5">
              {result && result.clinicians.length > 0 ? (
                <ul
                  data-testid="clinician-list"
                  className="divide-y border-y lg:max-h-[440px] lg:overflow-y-auto"
                  style={{ borderColor: "var(--rule-hairline)" }}
                >
                  {result.clinicians.map((clinic, idx) => {
                    const badge = String(idx + 1).padStart(2, "0");
                    const isSelected = selectedId === clinic.id;
                    const isScheduled = Boolean(scheduledIds[clinic.id]);
                    const phoneHref = clinic.phone
                      ? `tel:${clinic.phone.replace(/[^\d+]/g, "")}`
                      : null;
                    return (
                      <li
                        key={clinic.id}
                        onClick={() => setSelectedId(clinic.id)}
                        className="cursor-pointer px-2.5 py-3.5 transition-colors duration-150"
                        style={{
                          backgroundColor: isSelected ? "var(--status-active-tint)" : "transparent",
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 items-start gap-2.5">
                            <span
                              className="font-mono-tabular mt-0.5 inline-flex h-6 w-7 shrink-0 items-center justify-center rounded-[2px] border text-[0.75rem] font-semibold text-white"
                              style={{
                                borderColor: "var(--rule-strong)",
                                backgroundColor: isStop
                                  ? "var(--status-stop)"
                                  : "var(--status-active)",
                              }}
                            >
                              {badge}
                            </span>
                            <div className="min-w-0">
                              <h3 className="font-display text-[0.98rem] font-bold leading-snug text-[var(--ink-primary)]">
                                {clinic.name}
                              </h3>
                              <span
                                className="font-mono-tabular mt-1 inline-block rounded-[2px] border px-1.5 py-0.5 text-[0.75rem] font-semibold"
                                style={{
                                  borderColor:
                                    clinic.category === "urgent_care"
                                      ? "var(--status-stop)"
                                      : "var(--rule-hairline)",
                                  backgroundColor:
                                    clinic.category === "urgent_care"
                                      ? "var(--status-stop-tint)"
                                      : "var(--plate-bg)",
                                  color:
                                    clinic.category === "urgent_care"
                                      ? "var(--status-stop-ink)"
                                      : "var(--ink-tray-muted)",
                                }}
                              >
                                {clinic.specialty}
                              </span>
                            </div>
                          </div>
                          <span className="font-mono-tabular shrink-0 text-[0.78rem] font-semibold text-[var(--ink-muted)]">
                            {kmToMiles(clinic.distance_km)} mi
                          </span>
                        </div>

                        <p className="mt-2 flex items-start gap-1.5 pl-9 text-[0.82rem] text-[var(--ink-muted)]">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                          <span>{clinic.address}</span>
                        </p>

                        <div className="mt-2.5 flex flex-wrap items-center gap-2 pl-9">
                          {phoneHref ? (
                            <a
                              href={phoneHref}
                              onClick={(e) => e.stopPropagation()}
                              className="font-mono-tabular inline-flex min-h-[44px] items-center gap-1.5 rounded-[3px] border bg-[var(--plate-bg)] px-3 text-[0.8rem] font-semibold text-[var(--status-active)] no-underline hover:bg-[var(--tray-bg)]"
                              style={{ borderColor: "var(--rule-hairline)" }}
                            >
                              <Phone className="h-3.5 w-3.5" strokeWidth={1.75} />
                              <span>{clinic.phone}</span>
                            </a>
                          ) : (
                            <span className="font-mono-tabular inline-flex min-h-[44px] items-center px-2 text-[0.78rem] text-[var(--ink-muted)]">
                              {t.phoneUnlisted}
                            </span>
                          )}

                          <a
                            href={clinic.directions_url}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex min-h-[44px] items-center gap-1 rounded-[3px] border bg-[var(--plate-bg)] px-3 text-[0.8rem] font-bold text-[var(--ink-primary)] no-underline hover:bg-[var(--tray-bg)]"
                            style={{ borderColor: "var(--rule-hairline)" }}
                          >
                            <span>{t.directionsLabel}</span>
                            <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </a>

                          {clinic.website_url ? (
                            <a
                              href={clinic.website_url}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex min-h-[44px] items-center gap-1 rounded-[3px] border bg-[var(--plate-bg)] px-3 text-[0.8rem] font-bold text-[var(--status-active)] no-underline hover:bg-[var(--tray-bg)]"
                              style={{ borderColor: "var(--rule-hairline)" }}
                            >
                              <Globe className="h-3.5 w-3.5" strokeWidth={1.75} />
                              <span>{t.websiteLabel}</span>
                              <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
                            </a>
                          ) : clinic.search_website_url ? (
                            <a
                              href={clinic.search_website_url}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex min-h-[44px] items-center gap-1 rounded-[3px] border bg-[var(--plate-bg)] px-3 text-[0.8rem] font-bold text-[var(--ink-primary)] no-underline hover:bg-[var(--tray-bg)]"
                              style={{ borderColor: "var(--rule-hairline)" }}
                            >
                              <Globe className="h-3.5 w-3.5 text-[var(--status-active)]" strokeWidth={1.75} />
                              <span>{t.findWebsiteLabel}</span>
                              <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
                            </a>
                          ) : null}

                          {clinic.profile_url && (
                            <a
                              href={clinic.profile_url}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex min-h-[44px] items-center gap-1 rounded-[3px] border bg-[var(--plate-bg)] px-3 text-[0.8rem] font-bold text-[var(--ink-primary)] no-underline hover:bg-[var(--tray-bg)]"
                              style={{ borderColor: "var(--rule-hairline)" }}
                            >
                              <span>{t.npiProfileLabel}</span>
                              <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
                            </a>
                          )}

                          <button
                            type="button"
                            disabled={calendarBusy}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleSchedule(clinic);
                            }}
                            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-[3px] border bg-[var(--plate-bg)] px-3 text-[0.8rem] font-bold transition-colors duration-150 hover:bg-[var(--status-active-tint)] disabled:cursor-not-allowed disabled:opacity-50"
                            style={{
                              borderColor: isScheduled
                                ? "var(--status-safe)"
                                : "var(--status-active)",
                              color: isScheduled
                                ? "var(--status-safe)"
                                : "var(--status-active)",
                            }}
                          >
                            <Calendar className="h-3.5 w-3.5" strokeWidth={1.75} />
                            <span>{isScheduled ? t.scheduledBtn : t.scheduleVisitBtn}</span>
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : null}

              <div className="mt-3 border-t pt-3" style={{ borderColor: "var(--rule-hairline)" }}>
                <p className="text-[0.75rem] font-semibold uppercase tracking-[0.04em] text-[var(--ink-muted)]">
                  {t.fallbackHeading}
                </p>
                <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
                  {fallbackLinks.map((dir) => (
                    <a
                      key={dir.url}
                      href={dir.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-[44px] items-center gap-1 text-[0.8rem] font-bold text-[var(--status-active)] hover:underline"
                    >
                      <span>{dir.name}</span>
                      <span className="font-mono-tabular text-[0.75rem] text-[var(--ink-muted)]">
                        ({dir.region})
                      </span>
                      <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
