"""Synthetic regression tests for the annual archive series; no local configuration or private source data."""
import unittest

from sync import build_analytics


def film(identifier, year, country="日本", rating=4):
    return {
        "doubanId": identifier,
        "title": "测试影片-" + identifier,
        "year": year,
        "date": year + "-01-01" if year.isascii() and year.isdigit() else "",
        "month": 1 if year.isascii() and year.isdigit() else 0,
        "country": country,
        "rating": rating,
        "hasComment": False,
        "comment": "",
        "commentLen": 0,
        "isComingOfAge": False,
        "comingOfAgeType": "",
        "isFormalCut": False,
        "media": "电影",
        "waveId": None,
        "tags": [],
        "hasPoster": False,
    }


class YearlyAnalyticsTests(unittest.TestCase):
    def test_new_year_is_present_in_both_series(self):
        records = [film("1", "2027"), film("2", "2022", "中国香港"), film("3", "2027", "中国香港", 5),
                   film("4", "2028", "法国"), film("5", ""), film("6", "bad")]
        analytics = build_analytics(records, [])
        self.assertEqual([y["year"] for y in analytics["yearly"]], ["2022", "2027", "2028"])
        self.assertEqual([y["count"] for y in analytics["yearly"]], [1, 2, 1])
        self.assertEqual(analytics["yearly"][1]["avg"], 4.5)
        self.assertEqual([y["year"] for y in analytics["geoMigration"]], ["2022", "2027", "2028"])
        migration = analytics["geoMigration"][1]
        self.assertEqual(migration["日本"], 1)
        self.assertEqual(migration["中国香港"], 1)
        self.assertEqual(sum(migration[k] for k in analytics["geoMigrationKeys"]), 2)
        self.assertEqual(analytics["kpis"]["total"], 6)

    def test_empty_archive_has_no_phantom_years(self):
        analytics = build_analytics([], [])
        self.assertEqual(analytics["yearly"], [])
        self.assertEqual(analytics["geoMigration"], [])


if __name__ == "__main__":
    unittest.main()
