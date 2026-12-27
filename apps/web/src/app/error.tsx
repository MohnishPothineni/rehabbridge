"use client";

import Link from "next/link";
import { useAccessibility } from "@/components/AccessibilityProvider";
import { BoardHeader } from "@/components/BoardHeader";
import { getUiStrings } from "@/lib/i18n";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { language } = useAccessibility();
  const t = getUiStrings(language);

  return (
    <div className="min-h-screen bg-[var(--board-bg)] text-[var(--ink-primary)]">
      <BoardHeader activeStation={1} />
      <main className="mx-auto max-w-[1400px] px-4 pb-16 pt-12 sm:px-6 lg:px-8">
        <div
          data-testid="app-error-boundary"
          role="alert"
          className="max-w-[640px] rounded-[4px] border-[1.5px] bg-[var(--plate-bg)] p-8"
          style={{ borderColor: "var(--status-drift)" }}
        >
          <h1 className="font-display text-[1.75rem] font-bold leading-tight text-[var(--ink-primary)]">
            {t.errorPage.title}
          </h1>
          <p className="mt-3 max-w-[56ch] text-[0.96rem] leading-relaxed text-[var(--ink-muted)] [text-wrap:pretty]">
            {t.errorPage.body}
          </p>
          {error.digest && (
            <p className="font-mono-tabular mt-4 inline-block rounded-[2px] border border-[var(--rule-hairline)] bg-[var(--tray-bg)] px-2.5 py-1 text-[0.75rem] font-semibold text-[var(--ink-tray-muted)]">
              ref {error.digest}
            </p>
          )}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={reset}
              className="inline-flex min-h-[48px] cursor-pointer items-center justify-center rounded-[3px] bg-[var(--status-active)] px-5 text-[0.92rem] font-bold text-white transition-colors duration-150 hover:bg-[var(--status-active-hover)]"
            >
              {t.errorPage.retry}
            </button>
            <Link
              href="/"
              className="inline-flex min-h-[48px] items-center justify-center rounded-[3px] border-[1.5px] bg-[var(--plate-bg)] px-4 text-[0.9rem] font-bold text-[var(--ink-primary)] no-underline transition-colors duration-150 hover:bg-[var(--tray-bg)]"
              style={{ borderColor: "var(--rule-strong)" }}
            >
              {t.errorPage.returnBoard}
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
