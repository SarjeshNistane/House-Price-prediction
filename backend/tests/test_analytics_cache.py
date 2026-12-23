"""Unit tests verifying mtime-keyed in-memory caching for EstateIQ analytics reports."""

from pathlib import Path

from backend.app.services import analytics_service


def test_analytics_csv_and_json_reads_are_cached() -> None:
    reports_dir = Path(__file__).resolve().parent.parent.parent / "reports"
    analytics_service._read_csv_records_cached.cache_clear()
    analytics_service._read_json_cached.cache_clear()

    perf_first = analytics_service.get_performance_report(reports_dir)
    perf_second = analytics_service.get_performance_report(reports_dir)
    mkt_first = analytics_service.get_market_summary(reports_dir)
    mkt_second = analytics_service.get_market_summary(reports_dir)

    assert perf_first == perf_second
    assert mkt_first == mkt_second

    csv_info = analytics_service._read_csv_records_cached.cache_info()
    json_info = analytics_service._read_json_cached.cache_info()
    assert csv_info.hits >= 5
    assert json_info.hits >= 1
