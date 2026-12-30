from datetime import datetime, timezone

from chronograph.utils.time import months_before, parse_iso, to_iso, year_bounds


def test_iso_roundtrip() -> None:
    value = datetime(2023, 10, 1, 18, 31, tzinfo=timezone.utc)
    assert parse_iso(to_iso(value)) == value


def test_to_iso_assumes_utc_for_naive_datetimes() -> None:
    value = datetime(2023, 3, 10, 15, 18)
    assert to_iso(value) == "2023-03-10T15:18:00Z"


def test_months_before_handles_year_rollover() -> None:
    value = datetime(2023, 2, 15, tzinfo=timezone.utc)
    assert months_before(value, 3) == datetime(2022, 11, 15, tzinfo=timezone.utc)


def test_year_bounds() -> None:
    start, end = year_bounds(2023)
    assert start.isoformat().startswith("2023-01-01")
    assert end.isoformat().startswith("2023-12-31")
