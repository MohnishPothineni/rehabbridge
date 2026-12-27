"use client";

import { useState } from "react";
import { Calendar, ExternalLink, MapPin, Navigation, Phone, Search } from "lucide-react";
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
  protocolId,
  isStop,
  onScheduleClinic,
  calendarBusy = false,
}: ClinicianLocatorProps) {
  const { language } = useAccessibility();
  const t = getUiStrings(language).clinicianFinder;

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

  const fallbackLinks = result?.fallback_directories?.length
    ? result.fallback_directories
    : DEFAULT_FALLBACK_LINKS;

  return (
    <section
      id="clinician-locator"
      data-testid="clinician-locator"
      className="border-t-[1.5px] pt-5"
      style={{
        borderColor: isStop ? "var(--status-stop)" : "var(--rule-strong)",
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-[1.22rem] font-bold text-[var(--ink-primary)]">
            {isStop ? t.stopHeading : t.heading}
          </h2>
          <p className="mt-1 text-[0.88rem] leading-relaxed text-[var(--ink-muted)]">
            {isStop ? t.stopSubheading : t.subheading}
          </p>
        </div>
      </div>

      <p
        data-testid="clinician-privacy-note"
        className="mt-2.5 rounded-[3px] bg-[var(--tray-bg)] px-3 py-2 text-[0.8rem] text-[var(--ink-tray-muted)]"
      >
        {t.privacyNote}
      </p>

      <form onSubmit={handleSubmit} className="mt-3.5 space-y-2.5">
        <div className="flex flex-wrap gap-2">
          <label htmlFor="clinician-location-input" className="sr-only">
            {t.placeholder}
          </label>
          <input
            id="clinician-location-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.placeholder}
            className="min-h-[46px] flex-1 basis-[180px] rounded-[3px] border bg-[var(--plate-bg)] px-3 py-2 text-[0.9rem] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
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
        </div>

        <button
          type="button"
          data-testid="clinician-geolocate-btn"
          disabled={loading || locating}
          onClick={handleUseLocation}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-[3px] border bg-[var(--plate-bg)] px-3 text-[0.82rem] font-bold text-[var(--ink-primary)] transition-colors duration-150 hover:bg-[var(--tray-bg)] disabled:cursor-not-allowed disabled:opacity-50"
          style={{ borderColor: "var(--rule-strong)" }}
        >
          <Navigation className="h-3.5 w-3.5 text-[var(--status-active)]" strokeWidth={2} />
          <span>{locating ? t.locating : t.useLocationBtn}</span>
        </button>
      </form>

      {/* Specialty filter chips */}
      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Specialty filter">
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

      {error && (
        <div
          role="alert"
          className="mt-3 rounded-[3px] border-[1.5px] p-3 text-[0.86rem] font-bold"
          style={{
            borderColor: "var(--status-stop)",
            backgroundColor: "var(--status-stop-tint)",
            color: "var(--status-stop-ink)",
          }}
        >
          {error}
        </div>
      )}

      {result && (
        <div className="mt-4 space-y-3.5">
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

          {result.clinicians.length > 0 ? (
            <>
              <ClinicianMap
                centerLat={result.center_lat}
                centerLon={result.center_lon}
                clinicians={result.clinicians}
                selectedId={selectedId}
                isUrgent={isStop}
                onSelect={(id) => setSelectedId(id)}
              />

              <ul
                data-testid="clinician-list"
                className="divide-y border-y"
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
                      className="cursor-pointer py-3.5 px-2.5 transition-colors duration-150"
                      style={{
                        backgroundColor: isSelected ? "var(--status-active-tint)" : "transparent",
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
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
                            <h3 className="font-display text-[1rem] font-bold leading-snug text-[var(--ink-primary)]">
                              {clinic.name}
                            </h3>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <span
                                className="font-mono-tabular inline-block rounded-[2px] border px-1.5 py-0.5 text-[0.75rem] font-semibold"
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
                        </div>
                        <span className="font-mono-tabular shrink-0 text-[0.78rem] font-semibold text-[var(--ink-muted)]">
                          {kmToMiles(clinic.distance_km)} mi
                        </span>
                      </div>

                      <p className="mt-2 flex items-start gap-1.5 pl-9 text-[0.84rem] text-[var(--ink-muted)]">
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

                        <button
                          type="button"
                          disabled={calendarBusy}
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleSchedule(clinic);
                          }}
                          className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-[3px] border bg-[var(--plate-bg)] px-3 text-[0.8rem] font-bold text-[var(--ink-primary)] transition-colors duration-150 hover:bg-[var(--status-active-tint)] disabled:cursor-not-allowed disabled:opacity-50"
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
            </>
          ) : (
            <p className="rounded-[3px] border bg-[var(--tray-bg)] p-3 text-[0.86rem] text-[var(--ink-tray-muted)]" style={{ borderColor: "var(--rule-hairline)" }}>
              {t.emptyState}
            </p>
          )}

          <p className="text-[0.78rem] text-[var(--ink-muted)]">{result.notice}</p>
        </div>
      )}

      {/* Official fallback directories */}
      <div className="mt-4 border-t pt-3" style={{ borderColor: "var(--rule-hairline)" }}>
        <p className="text-[0.75rem] font-semibold uppercase tracking-[0.04em] text-[var(--ink-muted)]">
          {t.fallbackHeading}
        </p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5">
          {fallbackLinks.map((dir) => (
            <a
              key={dir.url}
              href={dir.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1 text-[0.82rem] font-bold text-[var(--status-active)] hover:underline"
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
    </section>
  );
}
