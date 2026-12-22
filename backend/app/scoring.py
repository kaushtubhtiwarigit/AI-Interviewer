"""Deterministic rubric scoring with explicit coverage."""

from decimal import Decimal, ROUND_HALF_UP

CREDIT_MULTIPLIERS = {
    "demonstrated": Decimal("1"),
    "partial": Decimal("0.5"),
    "incorrect": Decimal("0"),
    "not_demonstrated": Decimal("0"),
}


def awarded_marks(concept: dict) -> Decimal | None:
    if concept["status"] == "insufficient_evidence":
        return None
    if concept["status"] not in CREDIT_MULTIPLIERS:
        raise ValueError("Unknown assessment status")
    return Decimal(str(concept["marks"])) * CREDIT_MULTIPLIERS[concept["status"]]


def score_concepts(concepts: list[dict]) -> dict:
    earned = Decimal("0")
    assessed = Decimal("0")
    total = Decimal("0")
    missing_critical = False
    for concept in concepts:
        maximum = Decimal(str(concept["marks"]))
        if maximum < 0:
            raise ValueError("Marks cannot be negative")
        total += maximum
        award = awarded_marks(concept)
        if award is None:
            missing_critical |= bool(concept.get("critical"))
            continue
        assessed += maximum
        earned += award

    def percent(numerator: Decimal, denominator: Decimal):
        if denominator == 0:
            return None
        return float(
            (numerator * 100 / denominator).quantize(
                Decimal("0.01"), rounding=ROUND_HALF_UP
            )
        )

    return {
        "earned": float(earned),
        "assessed_marks": float(assessed),
        "total_marks": float(total),
        "assessed_score_percent": percent(earned, assessed),
        "coverage_percent": percent(assessed, total),
        "requires_manual_review": missing_critical or assessed < total,
    }
