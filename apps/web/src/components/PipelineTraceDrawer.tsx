"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import type { PipelineTrace } from "@/lib/types";

interface PipelineTraceDrawerProps {
  open: boolean;
  onClose: () => void;
  trace: PipelineTrace;
  dataSource: "api" | "bundled_fallback";
}

function resolveExecutionModeLabel(trace: PipelineTrace): string {
  if (trace.is_synthetic_demo) return "SYNTHETIC DEMO RECORD";
  const backend = trace.compute.backend.toLowerCase();
  if (backend.includes("safety_gate") || backend.includes("skipped")) {
    return "SAFETY GATE SHORT-CIRCUIT";
  }
  if (backend.includes("awaiting")) return "AWAITING VIDEO UPLOAD";
  if (backend.includes("local")) return "LOCAL FALLBACK EXECUTION";
  return "LIVE NEBIUS EXECUTION";
}

export function PipelineTraceDrawer({
  open,
  onClose,
  trace,
  dataSource,
}: PipelineTraceDrawerProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="no-print fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Pipeline Trace">
      <button
        type="button"
        aria-label="Close Pipeline Trace backdrop"
        onClick={onClose}
        className="flex-1 cursor-default bg-[rgba(16,20,24,0.28)]"
      />
      <aside
        className="flex h-full w-full max-w-[440px] flex-col overflow-y-auto border-l-[1.5px] bg-[var(--tray-bg)] p-6"
        style={{ borderColor: "var(--rule-strong)" }}
      >
        <div className="flex items-center justify-between border-b pb-4" style={{ borderColor: "var(--rule-strong)" }}>
          <div>
            <h2 className="font-display text-[1.25rem] font-bold text-[var(--ink-primary)]">
              Pipeline Trace
            </h2>
            <p
              data-testid="trace-execution-mode"
              className="font-mono-tabular mt-0.5 text-[0.75rem] text-[var(--ink-muted)]"
            >
              {resolveExecutionModeLabel(trace)} · {(trace.total_ms / 1000).toFixed(1)}s
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close Pipeline Trace"
            className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[3px] border bg-[var(--plate-bg)] text-[var(--ink-primary)] hover:bg-[var(--board-bg)]"
            style={{ borderColor: "var(--rule-strong)" }}
          >
            <X className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>

        <div className="font-mono-tabular mt-5 space-y-5 text-[0.78rem] leading-relaxed text-[var(--ink-primary)]">
          <section className="border-b pb-4" style={{ borderColor: "var(--rule-hairline)" }}>
            <h3 className="font-semibold uppercase tracking-[0.04em] text-[var(--ink-muted)]">
              1. Nebius Object Storage
            </h3>
            <dl className="mt-2 space-y-1">
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--ink-muted)]">bucket</dt>
                <dd className="text-right">{trace.storage.bucket}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--ink-muted)]">raw_key</dt>
                <dd className="break-all text-right">{trace.storage.raw_key}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--ink-muted)]">ttl</dt>
                <dd className="text-right">{trace.storage.expires_at}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--ink-muted)]">api_source</dt>
                <dd className="text-right">{dataSource}</dd>
              </div>
            </dl>
          </section>

          <section className="border-b pb-4" style={{ borderColor: "var(--rule-hairline)" }}>
            <h3 className="font-semibold uppercase tracking-[0.04em] text-[var(--ink-muted)]">
              2. Nebius AI Cloud (Serverless GPU)
            </h3>
            <dl className="mt-2 space-y-1">
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--ink-muted)]">backend</dt>
                <dd className="text-right">{trace.compute.backend}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--ink-muted)]">job_id</dt>
                <dd className="text-right">{trace.compute.job_id}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--ink-muted)]">preset</dt>
                <dd className="text-right">{trace.compute.preset}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--ink-muted)]">timing</dt>
                <dd className="text-right">
                  provision {(trace.compute.provision_ms / 1000).toFixed(1)}s · run {(trace.compute.run_ms / 1000).toFixed(1)}s
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--ink-muted)]">est_cost</dt>
                <dd className="font-semibold text-[var(--status-safe)]">
                  ${trace.compute.est_cost_usd.toFixed(3)}
                </dd>
              </div>
            </dl>
          </section>

          <section className="border-b pb-4" style={{ borderColor: "var(--rule-hairline)" }}>
            <h3 className="font-semibold uppercase tracking-[0.04em] text-[var(--ink-muted)]">
              3. Nebius Token Factory (Direct)
            </h3>
            <div className="mt-2 space-y-2.5">
              {trace.token_factory.map((call, idx) => (
                <div
                  key={`${call.model}-${idx}`}
                  className="rounded-[3px] border bg-[var(--plate-bg)] p-2.5"
                  style={{ borderColor: "var(--rule-hairline)" }}
                >
                  <div className="font-semibold">{call.model}</div>
                  <div className="mt-1 text-[var(--ink-muted)]">
                    {call.role} · {(call.latency_ms / 1000).toFixed(2)}s
                  </div>
                  <div className="mt-0.5 text-[var(--ink-muted)]">
                    in {call.input_tokens} tok · out {call.output_tokens} tok
                    {call.keyframes > 0 ? ` · ${call.keyframes} keyframes` : ""}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="border-b pb-4" style={{ borderColor: "var(--rule-hairline)" }}>
            <h3 className="font-semibold uppercase tracking-[0.04em] text-[var(--ink-muted)]">
              4. Tavily Clinical Retrieval
            </h3>
            <p className="mt-2 text-[var(--ink-muted)]">
              {trace.tavily.search_hits} hits · {trace.tavily.extracted_pages} pages extracted
            </p>
            <p className="mt-1 break-words text-[0.75rem] text-[var(--ink-primary)]">
              {trace.tavily.domains.join(", ")}
            </p>
          </section>

          <section>
            <h3 className="font-semibold uppercase tracking-[0.04em] text-[var(--ink-muted)]">
              5. Composio v3/v3.1 Actions
            </h3>
            {trace.composio.length === 0 ? (
              <p className="mt-2 text-[var(--ink-muted)]">No care actions triggered yet.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {trace.composio.map((item, idx) => (
                  <li
                    key={`${item.tool}-${idx}`}
                    className="rounded-[3px] border bg-[var(--plate-bg)] p-2.5"
                    style={{ borderColor: "var(--rule-hairline)" }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">{item.tool}</span>
                      <span className="text-[var(--ink-muted)]">{item.status}</span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center justify-between gap-2 text-[0.75rem] text-[var(--ink-muted)]">
                      <span>
                        {item.mode}
                        {item.privacy_mode ? ` · ${item.privacy_mode}` : ""}
                      </span>
                      {item.external_url && (
                        <a
                          href={item.external_url}
                          target="_blank"
                          rel="noreferrer"
                          className="font-semibold text-[var(--status-active)] hover:underline"
                        >
                          Open
                        </a>
                      )}
                    </div>
                    {item.detail && (
                      <div className="mt-0.5 break-words text-[0.75rem] text-[var(--ink-muted)]">
                        {item.detail}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
}
