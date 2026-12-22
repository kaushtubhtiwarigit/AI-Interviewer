import unittest

from app.scoring import score_concepts


class ScoringTest(unittest.TestCase):
    def test_coverage_excludes_unassessed_concepts(self):
        result = score_concepts(
            [
                {"marks": 40, "status": "demonstrated"},
                {"marks": 20, "status": "partial"},
                {"marks": 40, "status": "insufficient_evidence", "critical": True},
            ]
        )
        self.assertEqual(result["earned"], 50)
        self.assertEqual(result["assessed_score_percent"], 83.33)
        self.assertEqual(result["coverage_percent"], 60)
        self.assertTrue(result["requires_manual_review"])

    def test_no_evidence_has_no_score(self):
        result = score_concepts([{"marks": 100, "status": "insufficient_evidence"}])
        self.assertIsNone(result["assessed_score_percent"])
        self.assertEqual(result["coverage_percent"], 0)


if __name__ == "__main__":
    unittest.main()
