"""Plain-English summaries for non-technical readers."""

from __future__ import annotations

from app.schemas import Explanation, FairnessAnalysis, GroupMetric


def _pct(value: float | None) -> str:
    return "n/a" if value is None else f"{value * 100:.0f}%"


def _worst(groups: list[GroupMetric]) -> GroupMetric:
    reliable = [g for g in groups if not g.small_sample] or groups
    return min(reliable, key=lambda g: g.ratio_to_reference)


def build_explanations(analysis: FairnessAnalysis) -> list[Explanation]:
    column = analysis.group_column
    reference = next(g for g in analysis.groups if g.group == analysis.reference_group)
    worst = _worst(analysis.groups)
    small = [g.group for g in analysis.groups if g.small_sample]
    threshold = f"{analysis.fairness_threshold * 100:.0f}%"
    decision = f"{analysis.config.decision_column} = {analysis.config.positive_decision}"

    if analysis.verdict == "insufficient_data":
        found = (
            f"Most {column} groups have fewer than {analysis.min_sample_size} rows, so the differences in "
            f"approval rates may be down to chance rather than the system itself."
        )
        matters = "Conclusions drawn from very small groups are unreliable in either direction: they can hide or invent bias."
        next_step = f"Collect more decisions per {column} group, or merge very small groups, then run the analysis again."
    elif analysis.verdict == "potential_bias":
        found = (
            f"'{worst.group}' receives a favorable decision ({decision}) {_pct(worst.approval_rate)} of the time, "
            f"compared with {_pct(reference.approval_rate)} for '{reference.group}'. That is "
            f"{worst.ratio_to_reference * 100:.0f}% of the reference rate, below the {threshold} benchmark "
            "commonly used to flag potential disparate impact."
        )
        matters = (
            "When one group is approved noticeably less often, people in that group may be losing out on "
            "opportunities for reasons unrelated to merit. This is both a fairness risk and a compliance risk."
        )
        next_step = (
            f"Review which inputs drive decisions for '{worst.group}', check for proxies of {column} "
            "(such as postcode or tenure), and compare against the actual outcomes before changing the system."
        )
    else:
        found = (
            f"Every {column} group with enough data is approved at least {threshold} as often as "
            f"'{reference.group}', the best-served group. The lowest ratio is "
            f"{analysis.disparate_impact_ratio:.2f} for '{worst.group}'."
        )
        matters = (
            "Passing the four-fifths rule is a useful signal, but it only checks approval rates. "
            "Unequal error rates can still mean one group is judged less accurately."
        )
        next_step = "Keep monitoring with fresh data, and review the error-rate comparison for any group the model misjudges more often."

    gap = analysis.max_error_rate_gap
    if gap is not None and gap > 0.1 and analysis.verdict != "insufficient_data":
        matters += (
            f" The system's mistakes are also unevenly spread: error rates differ by up to {_pct(gap)} "
            "between groups, so qualified people in some groups are turned away more often."
        )

    if small and analysis.verdict != "insufficient_data":
        next_step += f" Treat results for {', '.join(repr(s) for s in small)} with caution; there are too few rows to be sure."

    explanations = [
        Explanation(title="What we found", body=found),
        Explanation(title="Why it matters", body=matters),
        Explanation(title="What to do next", body=next_step),
    ]

    inter = analysis.intersectional
    if inter and inter.disparate_impact_ratio is not None:
        inter_worst = _worst(inter.groups)
        explanations.append(
            Explanation(
                title="Looking at combinations",
                body=(
                    f"Combining {' and '.join(inter.columns)}, the least-favored subgroup is "
                    f"'{inter_worst.group}' at {_pct(inter_worst.approval_rate)} approval, "
                    f"{inter_worst.ratio_to_reference * 100:.0f}% of '{inter.reference_group}'. "
                    "Bias can be concentrated in specific combinations even when each attribute looks fair alone."
                ),
            )
        )

    return explanations
