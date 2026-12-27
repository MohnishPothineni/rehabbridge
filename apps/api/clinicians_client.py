"""Stateless, $0 clinician locator using CMS NPPES, US Census Geocoder & OpenStreetMap."""

from __future__ import annotations

import asyncio
import math
import os
import re
from dataclasses import dataclass
from typing import Any, Literal, Protocol
from urllib.parse import quote_plus

import httpx

from schemas import (
    ClinicianResult,
    ClinicianSpecialtyFilter,
    FallbackDirectoryLink,
    NearbyCliniciansResponse,
    ProtocolId,
)

USER_AGENT = "RehabBridge/1.0 (+https://github.com/MohnishPothineni/rehabbridge)"
NOMINATIM_SEARCH_URL = "https://nominatim.openstreetmap.org/search"
NOMINATIM_REVERSE_URL = "https://nominatim.openstreetmap.org/reverse"
NPPES_API_URL = "https://npiregistry.cms.hhs.gov/api/"
CENSUS_GEOCODER_URL = "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress"
OVERPASS_API_URL = "https://overpass-api.de/api/interpreter"

FALLBACK_DIRECTORIES: list[FallbackDirectoryLink] = [
    FallbackDirectoryLink(
        name="APTA Find a Physical Therapist",
        url="https://aptaapps.apta.org/APTAPTDirectory/FindAPTDirectory.aspx",
        region="US",
    ),
    FallbackDirectoryLink(
        name="Medicare Care Compare",
        url="https://www.medicare.gov/care-compare/",
        region="US",
    ),
    FallbackDirectoryLink(
        name="NHS Find Services",
        url="https://www.nhs.uk/nhs-services/services-near-you/",
        region="UK",
    ),
]

DEFAULT_NOTICE = (
    "Directory from CMS NPPES / OpenStreetMap — call ahead to confirm hours, insurance, "
    "and appointment availability. Your location query is never saved."
)

US_ZIP_RE = re.compile(r"^\d{5}$")


@dataclass(frozen=True)
class SpecialtyPlan:
    taxonomies: tuple[str, ...]
    focus: str
    default_category: Literal["physical_therapy", "orthopedics", "urgent_care", "clinic"]


def resolve_specialty_plan(
    protocol_id: ProtocolId,
    urgent_only: bool = False,
    specialty: ClinicianSpecialtyFilter = "auto",
) -> SpecialtyPlan:
    """Choose priority provider taxonomies matching the movement screen or stop gate."""
    effective = specialty
    if effective == "auto" and urgent_only:
        effective = "urgent_care"

    if effective == "urgent_care":
        return SpecialtyPlan(
            taxonomies=("Urgent Care", "Orthopaedic Surgery"),
            focus="Urgent Care & Orthopedic Evaluation",
            default_category="urgent_care",
        )
    if effective == "orthopedics":
        return SpecialtyPlan(
            taxonomies=(
                "Orthopaedic Surgery",
                "Sports Medicine",
                "Physical Medicine & Rehabilitation",
            ),
            focus="Orthopedic & Sports Medicine",
            default_category="orthopedics",
        )
    if protocol_id in ("sit_to_stand_5x", "balance_hold"):
        return SpecialtyPlan(
            taxonomies=(
                "Physical Therapist, Geriatrics",
                "Physical Therapist",
                "Physical Medicine & Rehabilitation",
            ),
            focus="Balance & Fall-Prevention Physical Therapy",
            default_category="physical_therapy",
        )
    return SpecialtyPlan(
        taxonomies=(
            "Physical Therapist, Orthopedic",
            "Physical Therapist",
            "Orthopaedic Surgery",
        ),
        focus="Physical Therapy & Orthopedic Rehab",
        default_category="physical_therapy",
    )


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1 = math.radians(lat1)
    p2 = math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(2 * r * math.asin(min(1.0, math.sqrt(a))), 2)


def _format_phone(raw: str | None) -> str | None:
    if not raw:
        return None
    digits = re.sub(r"\D", "", raw)
    if len(digits) == 10:
        return f"({digits[:3]}) {digits[3:6]}-{digits[6:]}"
    if len(digits) == 11 and digits.startswith("1"):
        return f"+1 ({digits[1:4]}) {digits[4:7]}-{digits[7:]}"
    cleaned = raw.strip()
    return cleaned if cleaned else None


def _categorize_taxonomy(
    desc: str, fallback: Literal["physical_therapy", "orthopedics", "urgent_care", "clinic"]
) -> Literal["physical_therapy", "orthopedics", "urgent_care", "clinic"]:
    low = desc.lower()
    if "urgent" in low or "emergency" in low:
        return "urgent_care"
    if "orthop" in low or "sports" in low:
        return "orthopedics"
    if "physical therap" in low or "physio" in low or "rehab" in low:
        return "physical_therapy"
    return fallback


def _directions_url(address: str, lat: float, lon: float) -> str:
    dest = quote_plus(address) if address else f"{lat},{lon}"
    return f"https://www.google.com/maps/dir/?api=1&destination={dest}"


_ACRONYM_MAP = {
    "llc": "LLC",
    "llp": "LLP",
    "pllc": "PLLC",
    "pc": "PC",
    "pa": "PA",
    "md": "MD",
    "do": "DO",
    "pt": "PT",
    "dpt": "DPT",
    "ot": "OT",
    "otr": "OTR",
    "atc": "ATC",
    "ocs": "OCS",
    "mba": "MBA",
    "frcsc": "FRCSC",
    "d.p.t.": "D.P.T.",
    "p.t.": "P.T.",
    "m.d.": "M.D.",
}


def _clean_provider_name(raw: str) -> str:
    cleaned = raw.title() if raw.isupper() else raw
    def repl(match: re.Match[str]) -> str:
        token = match.group(0)
        return _ACRONYM_MAP.get(token.lower(), token)
    return re.sub(r"\b(?:[A-Za-z]\.){2,}[A-Za-z]\.?|\b[A-Za-z]{2,5}\b", repl, cleaned)


def _normalize_http_url(raw: str | None) -> str | None:
    if not raw:
        return None
    val = str(raw).strip()
    if not val:
        return None
    if val.startswith(("http://", "https://")):
        return val
    if "." in val and " " not in val:
        return f"https://{val}"
    return None


def _search_website_url(name: str, address: str) -> str:
    parts = address.split(",")
    locality = ", ".join(p.strip() for p in parts[1:] if p.strip()) if len(parts) > 1 else address
    q = quote_plus(f'"{name}" {locality}'.strip())
    return f"https://www.google.com/search?q={q}"


def _ring_offset(center_lat: float, center_lon: float, idx: int) -> tuple[float, float]:
    """Deterministic small non-overlapping ring when street geocoding misses."""
    radius_km = 0.35 + (idx % 4) * 0.22
    angle = (idx * 2.399963) % (2 * math.pi)  # golden angle spread
    d_lat = (radius_km / 111.0) * math.cos(angle)
    cos_lat = max(0.2, math.cos(math.radians(center_lat)))
    d_lon = (radius_km / (111.0 * cos_lat)) * math.sin(angle)
    return round(center_lat + d_lat, 6), round(center_lon + d_lon, 6)


def _extract_nppes_provider(
    item: dict[str, Any],
    fallback_category: Literal["physical_therapy", "orthopedics", "urgent_care", "clinic"],
) -> dict[str, Any] | None:
    npi = str(item.get("number") or "").strip()
    basic = item.get("basic") or {}
    org_name = str(basic.get("organization_name") or "").strip()
    if org_name:
        name = org_name
    else:
        first = str(basic.get("first_name") or "").strip()
        last = str(basic.get("last_name") or "").strip()
        cred = str(basic.get("credential") or "").strip()
        name = " ".join(p for p in (first, last) if p).strip()
        if cred and name:
            name = f"{name}, {cred}"
    if not name:
        return None

    addresses = item.get("addresses") or []
    location_addr = next(
        (a for a in addresses if str(a.get("address_purpose") or "").upper() == "LOCATION"),
        None,
    )
    addr = location_addr or (addresses[0] if addresses else {})
    line1 = str(addr.get("address_1") or "").strip()
    line2 = str(addr.get("address_2") or "").strip()
    city = str(addr.get("city") or "").strip()
    state = str(addr.get("state") or "").strip()
    postal = str(addr.get("postal_code") or "").strip()[:5]
    street = " ".join(p for p in (line1, line2) if p).strip()
    city_state_zip = " ".join(
        p for p in (f"{city}, {state}" if city and state else (city or state), postal) if p
    ).strip()
    full_addr = ", ".join(p for p in (street, city_state_zip) if p).strip()
    if not full_addr:
        return None

    phone = _format_phone(addr.get("telephone_number"))
    taxonomies = item.get("taxonomies") or []
    primary_tax = next((t for t in taxonomies if t.get("primary")), None) or (
        taxonomies[0] if taxonomies else {}
    )
    tax_desc = str(primary_tax.get("desc") or "").strip() or "Licensed Rehab Clinician"
    category = _categorize_taxonomy(tax_desc, fallback_category)
    clean_name = _clean_provider_name(name)
    website_url: str | None = None
    for ep in item.get("endpoints") or []:
        if isinstance(ep, dict):
            ep_url = _normalize_http_url(ep.get("endpoint"))
            if ep_url and ep_url.startswith(("http://", "https://")):
                website_url = ep_url
                break
    profile_url = f"https://npiregistry.cms.hhs.gov/provider-view/{npi}" if npi else None
    return {
        "id": f"npi-{npi}" if npi else re.sub(r"[^a-z0-9]+", "-", clean_name.lower()).strip("-"),
        "npi": npi or None,
        "name": clean_name,
        "specialty": tax_desc,
        "category": category,
        "phone": phone,
        "address": full_addr,
        "website_url": website_url,
        "search_website_url": _search_website_url(clean_name, full_addr),
        "profile_url": profile_url,
    }


def _normalize_us_state(raw_state: str, address: dict[str, Any]) -> str:
    iso = str(address.get("ISO3166-2-lvl4") or "").strip()
    if iso.startswith("US-") and len(iso) == 5:
        return iso[3:]
    if len(raw_state) == 2 and raw_state.isalpha():
        return raw_state.upper()
    return raw_state


class ClinicianDirectoryAdapter(Protocol):
    async def find_nearby(
        self,
        *,
        query: str | None,
        lat: float | None,
        lon: float | None,
        protocol_id: ProtocolId,
        urgent_only: bool,
        specialty: ClinicianSpecialtyFilter,
        radius_km: float,
        limit: int,
    ) -> NearbyCliniciansResponse: ...


class LiveClinicianDirectoryAdapter:
    """Stateless live lookup via CMS NPPES + US Census Geocoder + OpenStreetMap."""

    def __init__(self, transport: httpx.AsyncBaseTransport | None = None) -> None:
        self._transport = transport

    def _client(self, timeout: float = 10.0) -> httpx.AsyncClient:
        return httpx.AsyncClient(
            timeout=timeout,
            headers={"User-Agent": USER_AGENT},
            transport=self._transport,
        )

    async def _resolve_area(
        self,
        client: httpx.AsyncClient,
        query: str | None,
        lat: float | None,
        lon: float | None,
    ) -> dict[str, Any]:
        if lat is not None and lon is not None:
            try:
                res = await client.get(
                    NOMINATIM_REVERSE_URL,
                    params={"lat": lat, "lon": lon, "format": "json", "addressdetails": 1},
                    timeout=8.0,
                )
                res.raise_for_status()
                payload = res.json() if res.content else {}
                addr = payload.get("address") or {}
            except Exception:
                addr = {}
            city = str(
                addr.get("city") or addr.get("town") or addr.get("village") or ""
            ).strip()
            raw_state = str(addr.get("state") or "").strip()
            state = _normalize_us_state(raw_state, addr)
            postcode = str(addr.get("postcode") or "").strip()[:5]
            country_code = str(addr.get("country_code") or "").lower()
            label = ", ".join(p for p in (city, state) if p) or f"{lat:.3f}, {lon:.3f}"
            return {
                "lat": float(lat),
                "lon": float(lon),
                "city": city,
                "state": state,
                "postcode": postcode,
                "country_code": country_code,
                "label": label,
            }

        clean_q = (query or "").strip()
        is_us_zip = bool(US_ZIP_RE.match(clean_q))
        search_q = f"{clean_q}, US" if is_us_zip else clean_q
        res = await client.get(
            NOMINATIM_SEARCH_URL,
            params={
                "q": search_q,
                "format": "json",
                "addressdetails": 1,
                "limit": 1,
            },
            timeout=8.0,
        )
        res.raise_for_status()
        items = res.json() if res.content else []
        if not isinstance(items, list) or not items:
            raise ValueError(
                "Location not found. Try a 5-digit US ZIP code or city and state (e.g., 94107 or Boston, MA)."
            )
        hit = items[0]
        addr = hit.get("address") or {}
        city = str(
            addr.get("city") or addr.get("town") or addr.get("village") or ""
        ).strip()
        raw_state = str(addr.get("state") or "").strip()
        state = _normalize_us_state(raw_state, addr)
        postcode = (
            clean_q if is_us_zip else str(addr.get("postcode") or "").strip()[:5]
        )
        country_code = str(addr.get("country_code") or ("us" if is_us_zip else "")).lower()
        label = (
            ", ".join(p for p in (postcode if is_us_zip else "", city, state) if p)
            or str(hit.get("display_name") or clean_q).split(",")[0]
        )
        return {
            "lat": float(hit["lat"]),
            "lon": float(hit["lon"]),
            "city": city,
            "state": state,
            "postcode": postcode,
            "country_code": country_code,
            "label": label,
        }

    async def _query_nppes(
        self,
        client: httpx.AsyncClient,
        area: dict[str, Any],
        plan: SpecialtyPlan,
        limit: int,
    ) -> list[dict[str, Any]]:
        seen: set[str] = set()
        collected: list[dict[str, Any]] = []

        async def run_params(params: dict[str, Any]) -> None:
            try:
                res = await client.get(NPPES_API_URL, params=params, timeout=10.0)
                res.raise_for_status()
                data = res.json() if res.content else {}
            except Exception:
                return
            for raw_item in data.get("results") or []:
                parsed = _extract_nppes_provider(raw_item, plan.default_category)
                if parsed is None:
                    continue
                dedupe_key = parsed["npi"] or f"{parsed['name'].lower()}|{parsed['address'].lower()}"
                if dedupe_key in seen:
                    continue
                seen.add(dedupe_key)
                collected.append(parsed)

        postcode = area.get("postcode") or ""
        if postcode:
            for tax in plan.taxonomies:
                await run_params(
                    {
                        "version": "2.1",
                        "address_purpose": "LOCATION",
                        "taxonomy_description": tax,
                        "postal_code": postcode,
                        "limit": max(10, limit * 2),
                    }
                )
                if len(collected) >= limit * 2:
                    break

        if len(collected) < 4 and area.get("city") and len(str(area.get("state") or "")) == 2:
            for tax in plan.taxonomies[:2]:
                await run_params(
                    {
                        "version": "2.1",
                        "address_purpose": "LOCATION",
                        "taxonomy_description": tax,
                        "city": area["city"],
                        "state": area["state"],
                        "limit": max(10, limit * 2),
                    }
                )
                if len(collected) >= limit * 2:
                    break

        # Prefer clinics with listed phone numbers first; keep extra headroom for distance filtering.
        collected.sort(key=lambda r: (0 if r["phone"] else 1, r["name"]))
        return collected[: min(limit * 2, 16)]

    async def _geocode_us_address(
        self,
        client: httpx.AsyncClient,
        address: str,
    ) -> tuple[float, float] | None:
        try:
            res = await client.get(
                CENSUS_GEOCODER_URL,
                params={
                    "address": address,
                    "benchmark": "Public_AR_Current",
                    "format": "json",
                },
                timeout=5.0,
            )
            res.raise_for_status()
            data = res.json() if res.content else {}
            matches = (data.get("result") or {}).get("addressMatches") or []
            if matches:
                coords = matches[0].get("coordinates") or {}
                x = coords.get("x")
                y = coords.get("y")
                if x is not None and y is not None:
                    return float(y), float(x)
        except Exception:
            return None
        return None

    async def _query_overpass(
        self,
        client: httpx.AsyncClient,
        center_lat: float,
        center_lon: float,
        radius_km: float,
        plan: SpecialtyPlan,
        limit: int,
    ) -> list[ClinicianResult]:
        radius_m = int(max(1000, min(50000, radius_km * 1000)))
        ql = (
            f"[out:json][timeout:10];"
            f"("
            f'node["healthcare"~"physiotherapist|rehabilitation|clinic|hospital|doctor"](around:{radius_m},{center_lat},{center_lon});'
            f'way["healthcare"~"physiotherapist|rehabilitation|clinic|hospital|doctor"](around:{radius_m},{center_lat},{center_lon});'
            f'node["amenity"~"clinic|hospital|doctors"](around:{radius_m},{center_lat},{center_lon});'
            f'way["amenity"~"clinic|hospital|doctors"](around:{radius_m},{center_lat},{center_lon});'
            f");"
            f"out center {max(20, limit * 4)};"
        )
        try:
            res = await client.post(OVERPASS_API_URL, data={"data": ql}, timeout=12.0)
            res.raise_for_status()
            data = res.json() if res.content else {}
        except Exception:
            return []

        results: list[ClinicianResult] = []
        seen: set[str] = set()
        for elem in data.get("elements") or []:
            tags = elem.get("tags") or {}
            name = str(tags.get("name") or "").strip()
            if not name:
                continue
            lat = elem.get("lat") if elem.get("lat") is not None else (elem.get("center") or {}).get("lat")
            lon = elem.get("lon") if elem.get("lon") is not None else (elem.get("center") or {}).get("lon")
            if lat is None or lon is None:
                continue
            key = f"{name.lower()}|{round(float(lat), 4)}|{round(float(lon), 4)}"
            if key in seen:
                continue
            seen.add(key)

            hc = str(tags.get("healthcare:speciality") or tags.get("healthcare") or tags.get("amenity") or "clinic")
            specialty_label = hc.replace("_", " ").replace(";", " · ").title()
            street = " ".join(
                p for p in (str(tags.get("addr:housenumber") or "").strip(), str(tags.get("addr:street") or "").strip()) if p
            ).strip()
            city = str(tags.get("addr:city") or "").strip()
            postcode = str(tags.get("addr:postcode") or "").strip()
            address = ", ".join(p for p in (street, city, postcode) if p).strip() or f"{float(lat):.4f}, {float(lon):.4f}"
            phone = _format_phone(tags.get("phone") or tags.get("contact:phone"))
            website_url = _normalize_http_url(tags.get("website") or tags.get("contact:website"))
            dist = haversine_km(center_lat, center_lon, float(lat), float(lon))
            results.append(
                ClinicianResult(
                    id=f"osm-{elem.get('type', 'n')}-{elem.get('id', len(results))}",
                    name=name,
                    specialty=specialty_label,
                    category=_categorize_taxonomy(specialty_label, plan.default_category),
                    phone=phone,
                    address=address,
                    lat=round(float(lat), 6),
                    lon=round(float(lon), 6),
                    distance_km=dist,
                    source="openstreetmap",
                    npi=None,
                    directions_url=_directions_url(address, float(lat), float(lon)),
                    website_url=website_url,
                    search_website_url=_search_website_url(name, address),
                    profile_url=None,
                )
            )
        results.sort(key=lambda c: c.distance_km)
        return results[:limit]

    async def find_nearby(
        self,
        *,
        query: str | None,
        lat: float | None,
        lon: float | None,
        protocol_id: ProtocolId,
        urgent_only: bool,
        specialty: ClinicianSpecialtyFilter,
        radius_km: float,
        limit: int,
    ) -> NearbyCliniciansResponse:
        plan = resolve_specialty_plan(protocol_id, urgent_only=urgent_only, specialty=specialty)
        async with self._client() as client:
            try:
                area = await self._resolve_area(client, query=query, lat=lat, lon=lon)
            except ValueError:
                raise
            except Exception:
                return NearbyCliniciansResponse(
                    query_label=(query or "Selected area").strip(),
                    center_lat=float(lat or 39.8283),
                    center_lon=float(lon or -98.5795),
                    specialty_focus=plan.focus,
                    source="unavailable",
                    clinicians=[],
                    notice="Location lookup is temporarily unavailable. Try again or use an official directory below.",
                    fallback_directories=FALLBACK_DIRECTORIES,
                )

            center_lat = area["lat"]
            center_lon = area["lon"]
            is_us = area["country_code"] == "us" or bool(US_ZIP_RE.match((query or "").strip()))

            clinicians: list[ClinicianResult] = []
            source_label = "cms_nppes"

            if is_us:
                raw_providers = await self._query_nppes(client, area, plan, limit)
                if raw_providers:
                    geo_results = await asyncio.gather(
                        *(self._geocode_us_address(client, p["address"]) for p in raw_providers)
                    )
                    max_dist_km = max(radius_km, 20.0)
                    for idx, (prov, coords) in enumerate(zip(raw_providers, geo_results)):
                        if coords is not None:
                            plat, plon = coords
                        else:
                            plat, plon = _ring_offset(center_lat, center_lon, idx)
                        dist = haversine_km(center_lat, center_lon, plat, plon)
                        # Drop faraway NPPES records whose mailing ZIP matched while practice is elsewhere.
                        if dist > max_dist_km:
                            continue
                        clinicians.append(
                            ClinicianResult(
                                id=prov["id"],
                                name=prov["name"],
                                specialty=prov["specialty"],
                                category=prov["category"],
                                phone=prov["phone"],
                                address=prov["address"],
                                lat=round(plat, 6),
                                lon=round(plon, 6),
                                distance_km=dist,
                                source="cms_nppes",
                                npi=prov["npi"],
                                directions_url=_directions_url(prov["address"], plat, plon),
                                website_url=prov["website_url"],
                                search_website_url=prov["search_website_url"],
                                profile_url=prov["profile_url"],
                            )
                        )
                    clinicians.sort(key=lambda c: c.distance_km)
                    clinicians = clinicians[:limit]

            if not clinicians:
                source_label = "openstreetmap"
                clinicians = await self._query_overpass(
                    client, center_lat, center_lon, radius_km, plan, limit
                )

            notice = (
                DEFAULT_NOTICE
                if clinicians
                else "No matching clinics returned for this area. Try widening the specialty filter or use an official directory below."
            )
            return NearbyCliniciansResponse(
                query_label=area["label"],
                center_lat=round(center_lat, 6),
                center_lon=round(center_lon, 6),
                specialty_focus=plan.focus,
                source=source_label if clinicians else "none",
                clinicians=clinicians,
                notice=notice,
                fallback_directories=FALLBACK_DIRECTORIES,
            )


class LocalDemoClinicianAdapter:
    """Deterministic offline fixture adapter when REHABBRIDGE_OFFLINE_AI=true."""

    async def find_nearby(
        self,
        *,
        query: str | None,
        lat: float | None,
        lon: float | None,
        protocol_id: ProtocolId,
        urgent_only: bool,
        specialty: ClinicianSpecialtyFilter,
        radius_km: float,
        limit: int,
    ) -> NearbyCliniciansResponse:
        plan = resolve_specialty_plan(protocol_id, urgent_only=urgent_only, specialty=specialty)
        c_lat = float(lat if lat is not None else 37.7655)
        c_lon = float(lon if lon is not None else -122.3963)
        label = (query or f"{c_lat:.3f}, {c_lon:.3f}").strip()
        demo = [
            ClinicianResult(
                id="demo-clinic-1",
                name="Bayfront Physical Therapy (Offline Demo)",
                specialty="Physical Therapist, Orthopedic",
                category="physical_therapy",
                phone="(415) 555-0142",
                address="645 5th St, San Francisco, CA 94107",
                lat=round(c_lat + 0.008, 6),
                lon=round(c_lon - 0.004, 6),
                distance_km=0.9,
                source="offline_demo",
                npi=None,
                directions_url=_directions_url("645 5th St, San Francisco, CA 94107", c_lat + 0.008, c_lon - 0.004),
                website_url=None,
                search_website_url=_search_website_url("Bayfront Physical Therapy", "645 5th St, San Francisco, CA 94107"),
                profile_url=None,
            ),
            ClinicianResult(
                id="demo-clinic-2",
                name="Harbor Orthopedic & Urgent Evaluation (Offline Demo)",
                specialty="Urgent Care" if urgent_only else "Orthopaedic Surgery",
                category="urgent_care" if urgent_only else "orthopedics",
                phone="(415) 555-0198",
                address="1200 18th St, San Francisco, CA 94107",
                lat=round(c_lat - 0.005, 6),
                lon=round(c_lon + 0.007, 6),
                distance_km=1.2,
                source="offline_demo",
                npi=None,
                directions_url=_directions_url("1200 18th St, San Francisco, CA 94107", c_lat - 0.005, c_lon + 0.007),
                website_url=None,
                search_website_url=_search_website_url("Harbor Orthopedic & Urgent Evaluation", "1200 18th St, San Francisco, CA 94107"),
                profile_url=None,
            ),
        ]
        return NearbyCliniciansResponse(
            query_label=label,
            center_lat=round(c_lat, 6),
            center_lon=round(c_lon, 6),
            specialty_focus=plan.focus,
            source="offline_demo",
            clinicians=demo[:limit],
            notice="Offline demo mode — synthetic sample clinics shown.",
            fallback_directories=FALLBACK_DIRECTORIES,
        )


def build_default_clinician_adapter() -> LiveClinicianDirectoryAdapter | LocalDemoClinicianAdapter:
    offline = os.environ.get("REHABBRIDGE_OFFLINE_AI", "").strip().lower() == "true"
    if offline:
        return LocalDemoClinicianAdapter()
    return LiveClinicianDirectoryAdapter()
