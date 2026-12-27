"""Two-stage domain-locked Tavily clinical retrieval (NIH, NCBI, MedlinePlus, WHO, APTA, AAOS, NHS)."""

from __future__ import annotations

import os
import time
from dataclasses import dataclass, field
from typing import Any
from urllib.parse import urlparse

from schemas import ClinicalCitation, ProtocolId

APPROVED_CLINICAL_DOMAINS: tuple[str, ...] = (
    "nih.gov",
    "ncbi.nlm.nih.gov",
    "medlineplus.gov",
    "who.int",
    "choosept.com",
    "apta.org",
    "orthoinfo.aaos.org",
    "nhs.uk",
)

DOMAIN_PREFIX_MAP: dict[str, str] = {
    "nih.gov": "NIH",
    "ncbi.nlm.nih.gov": "NCBI",
    "medlineplus.gov": "MEDLINE",
    "who.int": "WHO",
    "choosept.com": "APTA",
    "apta.org": "APTA",
    "orthoinfo.aaos.org": "AAOS",
    "nhs.uk": "NHS",
}


def is_approved_clinical_url(url: str) -> tuple[bool, str]:
    """Verify URL uses http(s) and belongs strictly to an approved public-health host."""
    try:
        parsed = urlparse(url.strip())
    except Exception:
        return False, ""
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        return False, ""
    host = parsed.hostname.lower().rstrip(".")
    for approved in APPROVED_CLINICAL_DOMAINS:
        if host == approved or host.endswith(f".{approved}"):
            return True, approved
    return False, host


def _is_pdf_url(url: str) -> bool:
    try:
        return urlparse(url.strip()).path.lower().endswith(".pdf")
    except Exception:
        return False


def _clean_citation_title(raw_title: str | None, url: str, domain: str) -> str:
    cleaned = " ".join(str(raw_title or "").split()).strip()
    if cleaned and not cleaned.lower().startswith(("http://", "https://")) and not cleaned.lower().endswith(".pdf"):
        return cleaned
    try:
        path = urlparse(url.strip()).path
    except Exception:
        path = ""
    stem = path.rsplit("/", 1)[-1]
    if stem.lower().endswith(".pdf"):
        stem = stem[:-4]
    words = [w for w in stem.replace("-", " ").replace("_", " ").split() if w]
    if words:
        label = " ".join(words).title()
        return f"{label} ({domain} PDF)" if _is_pdf_url(url) else label
    return f"Clinical guidance ({domain})"


def _clip_snippet(text: str, max_chars: int = 260) -> str:
    cleaned = " ".join(text.split())
    if len(cleaned) <= max_chars:
        return cleaned
    return cleaned[: max_chars - 1].rstrip() + "…"


@dataclass
class TavilyGroundingResult:
    query: str
    citations: list[ClinicalCitation]
    extracted_contexts: list[dict[str, str]]
    search_hits: int
    extracted_pages: int
    domains: list[str] = field(default_factory=lambda: list(APPROVED_CLINICAL_DOMAINS))


def _curated_urgent_citations(protocol_id: ProtocolId) -> list[ClinicalCitation]:
    if protocol_id == "shoulder_abduction":
        return [
            ClinicalCitation(
                id="MEDLINE_1",
                title="Shoulder injuries and disorders (MedlinePlus)",
                domain="medlineplus.gov",
                url="https://medlineplus.gov/shoulderinjuriesanddisorders.html",
                extracted_snippet="Seek prompt evaluation after sudden trauma, loss of arm strength, numbness, or severe pain.",
            ),
            ClinicalCitation(
                id="NHS_1",
                title="When to get urgent help for shoulder pain",
                domain="nhs.uk",
                url="https://www.nhs.uk/conditions/shoulder-pain/",
                extracted_snippet="Get urgent advice if pain is sudden or severe, the shoulder looks deformed, or you cannot move your arm.",
            ),
        ]
    return [
        ClinicalCitation(
            id="MEDLINE_1",
            title="Joint injuries and urgent red flags (MedlinePlus)",
            domain="medlineplus.gov",
            url="https://medlineplus.gov/kneeinjuriesanddisorders.html",
            extracted_snippet="Seek prompt evaluation for acute swelling, inability to bear weight, instability, or a popping sensation at injury.",
        ),
        ClinicalCitation(
            id="NHS_1",
            title="When to get urgent help for joint or leg pain",
            domain="nhs.uk",
            url="https://www.nhs.uk/conditions/knee-pain/",
            extracted_snippet="Get urgent advice if you heard a pop, have calf swelling or warmth, cannot put weight on the leg, or experience numbness.",
        ),
    ]


def _curated_rehab_citations(protocol_id: ProtocolId) -> tuple[list[ClinicalCitation], list[dict[str, str]]]:
    if protocol_id == "shoulder_abduction":
        citations = [
            ClinicalCitation(
                id="AAOS_1",
                title="Rotator Cuff and Shoulder Conditioning Program",
                domain="orthoinfo.aaos.org",
                url="https://orthoinfo.aaos.org/en/recovery/rotator-cuff-and-shoulder-conditioning-program/",
                extracted_snippet="Perform range-of-motion drills gently and avoid shrugging the shoulder toward the ear.",
            ),
            ClinicalCitation(
                id="NHS_1",
                title="Shoulder pain exercises",
                domain="nhs.uk",
                url="https://www.nhs.uk/conditions/shoulder-pain/",
                extracted_snippet="Work within a comfortable range without leaning your torso to gain height.",
            ),
        ]
    elif protocol_id == "sit_to_stand_5x":
        citations = [
            ClinicalCitation(
                id="NIH_1",
                title="Strength and Chair-Rise Guidance for Older Adults (NIA/NIH)",
                domain="nih.gov",
                url="https://www.nia.nih.gov/health/exercise-and-physical-activity/four-types-exercise-can-improve-your-health-and-physical",
                extracted_snippet="Build lower-body strength gradually with slow, controlled chair rises on a sturdy, non-rolling seat.",
            ),
            ClinicalCitation(
                id="NHS_1",
                title="Strength and balance exercises to reduce falls (NHS)",
                domain="nhs.uk",
                url="https://www.nhs.uk/live-well/exercise/physical-activity-guidelines-older-adults/",
                extracted_snippet="Stand up slowly without rushing, keep feet hip-width apart, and stop if dizziness or sharp pain appears.",
            ),
        ]
    elif protocol_id == "balance_hold":
        citations = [
            ClinicalCitation(
                id="NIH_1",
                title="Balance Exercises for Fall Prevention (NIA/NIH)",
                domain="nih.gov",
                url="https://www.nia.nih.gov/health/exercise-and-physical-activity/four-types-exercise-can-improve-your-health-and-physical",
                extracted_snippet="Practice single-leg or tandem stands next to a sturdy counter or wall so steady fingertip support is available.",
            ),
            ClinicalCitation(
                id="WHO_1",
                title="Falls Fact Sheet & Prevention Guidance (WHO)",
                domain="who.int",
                url="https://www.who.int/news-room/fact-sheets/detail/falls",
                extracted_snippet="Remove loose rugs and slippery flooring hazards and pair balance training with supportive footwear.",
            ),
        ]
    else:
        citations = [
            ClinicalCitation(
                id="NHS_1",
                title="Exercises for knee pain",
                domain="nhs.uk",
                url="https://www.nhs.uk/conditions/knee-pain/",
                extracted_snippet="Move slowly within a comfortable range and reduce depth if discomfort rises.",
            ),
            ClinicalCitation(
                id="AAOS_1",
                title="Knee Conditioning Program (OrthoInfo)",
                domain="orthoinfo.aaos.org",
                url="https://orthoinfo.aaos.org/en/recovery/knee-conditioning-program/",
                extracted_snippet="Keep knees aligned over the second toe and maintain full foot contact on the floor.",
            ),
        ]
    contexts = [
        {"id": c.id, "domain": c.domain, "url": c.url, "content": c.extracted_snippet}
        for c in citations
    ]
    return citations, contexts


class TavilyClinicalAdapter:
    """Two-stage Tavily client: live domain-restricted search + cached top-2 page extract."""

    def __init__(
        self,
        api_key: str | None = None,
        client: Any | None = None,
        extract_cache_ttl_sec: int = 86_400,
    ) -> None:
        self.extract_cache_ttl_sec = extract_cache_ttl_sec
        self._extract_cache: dict[str, tuple[float, str]] = {}
        if client is not None:
            self.client = client
        else:
            from tavily import TavilyClient  # type: ignore[import-not-found]

            self.client = TavilyClient(api_key=api_key or os.environ["TAVILY_API_KEY"])

    def _get_cached_extract(self, url: str) -> str | None:
        entry = self._extract_cache.get(url)
        if entry is None:
            return None
        ts, text = entry
        if time.time() - ts > self.extract_cache_ttl_sec:
            self._extract_cache.pop(url, None)
            return None
        return text

    def retrieve_clinical_guidance(
        self,
        query: str,
        protocol_id: ProtocolId,
        urgent_only: bool = False,
    ) -> TavilyGroundingResult:
        search_res = self.client.search(
            query=query,
            search_depth="advanced",
            topic="general",
            include_domains=list(APPROVED_CLINICAL_DOMAINS),
            include_domains_mode="restrict",
            max_results=6,
        )
        raw_results = search_res.get("results", []) if isinstance(search_res, dict) else []

        approved_hits: list[tuple[dict[str, Any], str]] = []
        for item in raw_results:
            url = str(item.get("url") or "")
            ok, matched_domain = is_approved_clinical_url(url)
            if ok:
                approved_hits.append((item, matched_domain))

        # Prefer HTML web pages over PDF files while preserving Tavily rank within each group.
        approved_hits.sort(key=lambda pair: 1 if _is_pdf_url(str(pair[0].get("url") or "")) else 0)
        top_two = approved_hits[:2]
        urls_to_extract: list[str] = []
        extracted_map: dict[str, str] = {}
        for item, _ in top_two:
            url = str(item["url"])
            cached = self._get_cached_extract(url)
            if cached is not None:
                extracted_map[url] = cached
            else:
                urls_to_extract.append(url)

        if urls_to_extract:
            extract_res = self.client.extract(urls=urls_to_extract, extract_depth="basic")
            ext_results = extract_res.get("results", []) if isinstance(extract_res, dict) else []
            now = time.time()
            for row in ext_results:
                url = str(row.get("url") or "")
                raw_text = str(row.get("raw_content") or "")
                if url and raw_text:
                    self._extract_cache[url] = (now, raw_text)
                    extracted_map[url] = raw_text

        prefix_counts: dict[str, int] = {}
        citations: list[ClinicalCitation] = []
        contexts: list[dict[str, str]] = []

        for item, matched_domain in top_two:
            url = str(item["url"])
            title = _clean_citation_title(item.get("title"), url, matched_domain)
            full_text = extracted_map.get(url) or str(item.get("content") or "")
            prefix = DOMAIN_PREFIX_MAP.get(matched_domain, "CLIN")
            prefix_counts[prefix] = prefix_counts.get(prefix, 0) + 1
            cid = f"{prefix}_{prefix_counts[prefix]}"
            citations.append(
                ClinicalCitation(
                    id=cid,
                    title=title,
                    domain=matched_domain,
                    url=url,
                    extracted_snippet=_clip_snippet(full_text or title, 260),
                )
            )
            contexts.append(
                {
                    "id": cid,
                    "domain": matched_domain,
                    "url": url,
                    "content": " ".join(full_text.split())[:2500],
                }
            )

        if not citations:
            if urgent_only:
                citations = _curated_urgent_citations(protocol_id)
                contexts = [
                    {"id": c.id, "domain": c.domain, "url": c.url, "content": c.extracted_snippet}
                    for c in citations
                ]
            else:
                citations, contexts = _curated_rehab_citations(protocol_id)

        return TavilyGroundingResult(
            query=query,
            citations=citations,
            extracted_contexts=contexts,
            search_hits=len(approved_hits),
            extracted_pages=len(top_two) if approved_hits else 0,
            domains=list(APPROVED_CLINICAL_DOMAINS),
        )

    def fetch_urgent_triage(self, protocol_id: ProtocolId) -> list[ClinicalCitation]:
        topic = "shoulder" if protocol_id == "shoulder_abduction" else "knee"
        query = f"urgent red flags when to see doctor {topic} pain pop swelling numbness"
        try:
            res = self.retrieve_clinical_guidance(query=query, protocol_id=protocol_id, urgent_only=True)
            return res.citations or _curated_urgent_citations(protocol_id)
        except Exception:
            return _curated_urgent_citations(protocol_id)


class LocalClinicalTavilyAdapter:
    """Zero-cloud fallback supplying approved public-health citations when TAVILY_API_KEY is unset."""

    def retrieve_clinical_guidance(
        self,
        query: str,
        protocol_id: ProtocolId,
        urgent_only: bool = False,
    ) -> TavilyGroundingResult:
        if urgent_only:
            citations = _curated_urgent_citations(protocol_id)
            contexts = [
                {"id": c.id, "domain": c.domain, "url": c.url, "content": c.extracted_snippet}
                for c in citations
            ]
        else:
            citations, contexts = _curated_rehab_citations(protocol_id)
        return TavilyGroundingResult(
            query=query,
            citations=citations,
            extracted_contexts=contexts,
            search_hits=len(citations),
            extracted_pages=len(contexts),
            domains=list(APPROVED_CLINICAL_DOMAINS),
        )

    def fetch_urgent_triage(self, protocol_id: ProtocolId) -> list[ClinicalCitation]:
        return _curated_urgent_citations(protocol_id)


def build_default_tavily_adapter() -> TavilyClinicalAdapter | LocalClinicalTavilyAdapter:
    offline = os.environ.get("REHABBRIDGE_OFFLINE_AI", "").strip().lower() == "true"
    api_key = os.environ.get("TAVILY_API_KEY", "").strip()
    if not offline and api_key:
        return TavilyClinicalAdapter(api_key=api_key)
    return LocalClinicalTavilyAdapter()
