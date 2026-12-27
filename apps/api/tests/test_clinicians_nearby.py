from __future__ import annotations

import asyncio
import json
import sys
from pathlib import Path

import httpx
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from adapters import ExternalAdapters
from cases_data import REFERENCE_CASES
from clinicians_client import (
    LiveClinicianDirectoryAdapter,
    LocalDemoClinicianAdapter,
    _clean_provider_name,
    resolve_specialty_plan,
)
from composio_adapter import LocalDemoComposioAdapter, build_calendar_arguments
from compute import LocalComputeAdapter
from main import create_app
from storage import LocalDiskStorageAdapter
from tavily_client import LocalClinicalTavilyAdapter
from token_factory import LocalTokenFactoryAdapter


def test_resolve_specialty_plan_matches_protocol_and_urgent_override() -> None:
    assert _clean_provider_name("ADVANCED PHYSICAL THERAPY, LLC") == "Advanced Physical Therapy, LLC"
    assert _clean_provider_name("PEDRO CAMARGO, PT") == "Pedro Camargo, PT"
    assert _clean_provider_name("Amanda Chu, Pt, Dpt") == "Amanda Chu, PT, DPT"

    knee = resolve_specialty_plan("knee_mini_squat")
    assert knee.default_category == "physical_therapy"
    assert "Orthopedic" in knee.focus

    balance = resolve_specialty_plan("balance_hold")
    assert "Fall-Prevention" in balance.focus
    assert "Physical Therapist, Geriatrics" in balance.taxonomies

    stop_plan = resolve_specialty_plan("knee_mini_squat", urgent_only=True)
    assert stop_plan.default_category == "urgent_care"
    assert "Urgent Care" in stop_plan.taxonomies

    explicit_ortho = resolve_specialty_plan("balance_hold", urgent_only=True, specialty="orthopedics")
    assert explicit_ortho.default_category == "orthopedics"


def test_build_calendar_arguments_includes_selected_clinic_details() -> None:
    case_a = REFERENCE_CASES["case-a-knee-valgus"]
    args = build_calendar_arguments(
        case_a,
        is_referral=False,
        clinic_name="Bayfront Physical Therapy",
        clinic_address="645 5th St, San Francisco, CA 94107",
        clinic_phone="(415) 555-0142",
    )
    assert args["calendar_id"] == "primary"
    assert "Bayfront Physical Therapy" in args["summary"]
    assert "Clinic: Bayfront Physical Therapy" in args["description"]
    assert "Address: 645 5th St, San Francisco, CA 94107" in args["description"]
    assert "Phone: (415) 555-0142" in args["description"]


def test_live_adapter_nppes_location_priority_census_and_ring_fallback() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        url = str(request.url)
        if "nominatim.openstreetmap.org/search" in url:
            return httpx.Response(
                200,
                json=[
                    {
                        "lat": "37.7655",
                        "lon": "-122.3963",
                        "address": {
                            "city": "San Francisco",
                            "state": "California",
                            "ISO3166-2-lvl4": "US-CA",
                            "postcode": "94107",
                            "country_code": "us",
                        },
                    }
                ],
            )
        if "npiregistry.cms.hhs.gov" in url:
            return httpx.Response(
                200,
                json={
                    "result_count": 3,
                    "results": [
                        {
                            "number": "1111111111",
                            "basic": {"organization_name": "ALPHA ORTHO PT"},
                            "addresses": [
                                {
                                    "address_purpose": "MAILING",
                                    "address_1": "PO BOX 99",
                                    "city": "SACRAMENTO",
                                    "state": "CA",
                                    "postal_code": "95814",
                                    "telephone_number": "916-555-0000",
                                },
                                {
                                    "address_purpose": "LOCATION",
                                    "address_1": "645 5TH ST",
                                    "city": "SAN FRANCISCO",
                                    "state": "CA",
                                    "postal_code": "941071516",
                                    "telephone_number": "415-777-5009",
                                },
                            ],
                            "taxonomies": [
                                {
                                    "desc": "Physical Therapist, Orthopedic",
                                    "primary": True,
                                }
                            ],
                        },
                        {
                            "number": "2222222222",
                            "basic": {"organization_name": "BETA BALANCE CLINIC"},
                            "addresses": [
                                {
                                    "address_purpose": "LOCATION",
                                    "address_1": "100 UNKNOWN RD",
                                    "city": "SAN FRANCISCO",
                                    "state": "CA",
                                    "postal_code": "94107",
                                    "telephone_number": "4155551234",
                                }
                            ],
                            "taxonomies": [{"desc": "Physical Therapist", "primary": True}],
                        },
                        {
                            "number": "3333333333",
                            "basic": {"organization_name": "FARAWAY OUTLIER PT"},
                            "addresses": [
                                {
                                    "address_purpose": "LOCATION",
                                    "address_1": "965 E BROADWAY",
                                    "city": "LONG BEACH",
                                    "state": "CA",
                                    "postal_code": "90802",
                                    "telephone_number": "562-555-0199",
                                }
                            ],
                            "taxonomies": [{"desc": "Physical Therapist", "primary": True}],
                        },
                    ],
                },
            )
        if "geocoding.geo.census.gov" in url:
            addr = request.url.params.get("address", "")
            if "645 5TH ST" in addr:
                return httpx.Response(
                    200,
                    json={
                        "result": {
                            "addressMatches": [
                                {"coordinates": {"x": -122.3976, "y": 37.7757}}
                            ]
                        }
                    },
                )
            if "965 E BROADWAY" in addr:
                return httpx.Response(
                    200,
                    json={
                        "result": {
                            "addressMatches": [
                                {"coordinates": {"x": -118.181, "y": 33.769}}
                            ]
                        }
                    },
                )
            return httpx.Response(200, json={"result": {"addressMatches": []}})
        return httpx.Response(404)

    adapter = LiveClinicianDirectoryAdapter(transport=httpx.MockTransport(handler))
    res = asyncio.run(
        adapter.find_nearby(
            query="94107",
            lat=None,
            lon=None,
            protocol_id="knee_mini_squat",
            urgent_only=False,
            specialty="auto",
            radius_km=15.0,
            limit=8,
        )
    )
    assert res.source == "cms_nppes"
    assert len(res.clinicians) == 2
    assert all(c.npi != "3333333333" for c in res.clinicians)
    alpha = next(c for c in res.clinicians if c.npi == "1111111111")
    assert "645 5TH ST" in alpha.address
    assert "PO BOX" not in alpha.address
    assert alpha.phone == "(415) 777-5009"
    assert alpha.name == "Alpha Ortho PT"
    assert alpha.profile_url == "https://npiregistry.cms.hhs.gov/provider-view/1111111111"
    assert alpha.search_website_url and "google.com/search" in alpha.search_website_url
    assert alpha.lat == 37.7757
    assert alpha.lon == -122.3976

    beta = next(c for c in res.clinicians if c.npi == "2222222222")
    assert beta.phone == "(415) 555-1234"
    # Deterministic ring fallback places Beta near center without collapsing on exact center.
    assert (beta.lat, beta.lon) != (res.center_lat, res.center_lon)
    # Results are sorted ascending by distance.
    assert res.clinicians[0].distance_km <= res.clinicians[1].distance_km


def test_live_adapter_overpass_fallback_for_non_us() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        url = str(request.url)
        if "nominatim.openstreetmap.org/search" in url:
            return httpx.Response(
                200,
                json=[
                    {
                        "lat": "51.5074",
                        "lon": "-0.1278",
                        "address": {"city": "London", "country_code": "gb"},
                    }
                ],
            )
        if "overpass-api.de" in url:
            return httpx.Response(
                200,
                json={
                    "elements": [
                        {
                            "type": "node",
                            "id": 42,
                            "lat": 51.51,
                            "lon": -0.13,
                            "tags": {
                                "name": "Westminster Physio",
                                "healthcare": "physiotherapist",
                                "phone": "+44 20 7946 0000",
                                "website": "westminster-physio.example.uk",
                                "addr:street": "Victoria St",
                                "addr:city": "London",
                            },
                        }
                    ]
                },
            )
        raise AssertionError(f"Unexpected URL: {url}")

    adapter = LiveClinicianDirectoryAdapter(transport=httpx.MockTransport(handler))
    res = asyncio.run(
        adapter.find_nearby(
            query="London, UK",
            lat=None,
            lon=None,
            protocol_id="shoulder_abduction",
            urgent_only=False,
            specialty="auto",
            radius_km=10.0,
            limit=6,
        )
    )
    assert res.source == "openstreetmap"
    assert len(res.clinicians) == 1
    assert res.clinicians[0].name == "Westminster Physio"
    assert res.clinicians[0].phone == "+44 20 7946 0000"
    assert res.clinicians[0].website_url == "https://westminster-physio.example.uk"
    assert res.clinicians[0].profile_url is None


def test_nearby_endpoint_validation_unknown_location_and_zero_db_writes(tmp_path: Path) -> None:
    storage = LocalDiskStorageAdapter(base_dir=tmp_path / "store", secret=b"clin-secret")
    db_path = tmp_path / "sessions.db"

    class _UnknownLocationAdapter(LocalDemoClinicianAdapter):
        async def find_nearby(self, **kwargs):
            if kwargs.get("query") == "zzzzzz":
                raise ValueError("Location not found.")
            return await super().find_nearby(**kwargs)

    adapters = ExternalAdapters(
        storage=storage,
        compute=LocalComputeAdapter(backend="local_cpu", data_root=storage.base_dir),
        token_factory=LocalTokenFactoryAdapter(),
        tavily=LocalClinicalTavilyAdapter(),
        composio=LocalDemoComposioAdapter(),
        clinicians=_UnknownLocationAdapter(),
    )
    app = create_app(db_path=db_path, adapters=adapters)
    client = TestClient(app)

    assert client.get("/api/clinicians/nearby").status_code == 422
    assert client.get("/api/clinicians/nearby?lat=999&lon=0").status_code == 422
    assert client.get("/api/clinicians/nearby?query=zzzzzz").status_code == 404

    ok_q = client.get("/api/clinicians/nearby?query=94107&protocol_id=balance_hold")
    assert ok_q.status_code == 200
    body = ok_q.json()
    assert len(body["clinicians"]) == 2
    assert "Fall-Prevention" in body["specialty_focus"]

    ok_geo = client.get("/api/clinicians/nearby?lat=37.76&lon=-122.39&urgent_only=true")
    assert ok_geo.status_code == 200
    assert ok_geo.json()["clinicians"][1]["category"] == "urgent_care"

    # Verify statelessness: zero sessions created by clinician lookup
    import sqlite3
    with sqlite3.connect(db_path) as conn:
        count = conn.execute("SELECT COUNT(*) FROM sessions").fetchone()[0]
    assert count == 0
