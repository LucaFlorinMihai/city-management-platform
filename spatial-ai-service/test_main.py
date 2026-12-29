import unittest

from main import IncidentPayload, calculate_priority


def score(title: str) -> int:
    return calculate_priority(IncidentPayload(title=title, description=""), 0, False)[0]


class PriorityTests(unittest.TestCase):
    def test_risk_terms_match_with_and_without_diacritics(self):
        for plain, accented in (
            ("groapa", "Groapă"),
            ("zid prabusit", "Zid prăbușit"),
            ("zid prabusit", "Zid prăbuşit"),
        ):
            with self.subTest(accented):
                self.assertGreater(score(accented), score("banca"))
                self.assertEqual(score(accented), score(plain))


if __name__ == "__main__":
    unittest.main()
