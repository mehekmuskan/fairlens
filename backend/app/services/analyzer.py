"""Runs a full fairness analysis: metrics, intersections, warnings and explanations."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

import pandas as pd

from app.config import settings
from app.schemas import (
    AnalysisConfig,
    AnalysisWarning,
    FairnessAnalysis,
    GroupMetric,
    IntersectionalAnalysis,
)
from app.services.dataset import DatasetError, validate_config
from app.services.explanations import build_explanations
from app.services.fairness import GroupResult, compute_group_metrics, intersection_labels


def _pct(value: float | None) -> str:
    return "n/a" if value is None else f"{value * 100:.0f}%"


def _build_warnings(
    result: GroupResult,
    config: AnalysisConfig,
    dropped_rows: int,
    intersectional: IntersectionalAnalysis | None,
) -> list[AnalysisWarning]:
    threshold = settings.fairness_threshold
    min_size = settings.min_sample_size
    reference = next(g for g in result.groups if g.group == result.reference_group)
    warnings: list[AnalysisWarning] = []

    failing = [g for g in result.groups if not g.small_sample and g.ratio_to_reference < threshold]
    for group in sorted(failing, key=lambda g: g.ratio_to_reference):
        warnings.append(
            AnalysisWarning(
                level="critical",
                title="Approval gap fails the four-fifths rule",
                message=(
                    f"{config.group_column} '{group.group}' is approved at {group.ratio_to_reference * 100:.0f}% "
                    f"of the rate of '{reference.group}' ({_pct(group.approval_rate)} vs "
                    f"{_pct(reference.approval_rate)}), below the {threshold * 100:.0f}% threshold."
                ),
            )
        )

    for group in (g for g in result.groups if g.small_sample):
        below = " Its approval ratio is below the threshold, but" if group.ratio_to_reference < threshold else ""
        warnings.append(
            AnalysisWarning(
                level="warning",
                title=f"Small sample: {group.group}",
                message=(
                    f"Only {group.count} rows belong to '{group.group}' (minimum {min_size}).{below} "
                    "its rates are unstable and should not be relied on alone."
                ).replace(". its", ". Its"),
            )
        )

    if result.reliable_group_count < 2:
        warnings.append(
            AnalysisWarning(
                level="warning",
                title="Not enough data to compare groups",
                message=(
                    f"Fewer than two groups have at least {min_size} rows, so FairLens cannot reliably "
                    "compare them. Collect more data before drawing conclusions."
                ),
            )
        )

    if result.max_error_rate_gap is not None and result.max_error_rate_gap > settings.error_gap_threshold:
        warnings.append(_error_gap_warning(result.groups))

    if intersectional and intersectional.disparate_impact_ratio is not None:
        worst = min(
            (g for g in intersectional.groups if not g.small_sample),
            key=lambda g: g.ratio_to_reference,
            default=None,
        )
        if worst and worst.ratio_to_reference < threshold and worst.ratio_to_reference < (
            result.disparate_impact_ratio or 1
        ):
            warnings.append(
                AnalysisWarning(
                    level="warning",
                    title="Hidden gap in a subgroup",
                    message=(
                        f"The combination '{worst.group}' is approved at {worst.ratio_to_reference * 100:.0f}% "
                        f"of the best-served subgroup, a larger gap than any single "
                        f"{config.group_column} group shows."
                    ),
                )
            )

    if dropped_rows:
        warnings.append(
            AnalysisWarning(
                level="info",
                title="Rows with missing values skipped",
                message=f"{dropped_rows:,} rows had an empty group, decision or outcome and were excluded.",
            )
        )

    return warnings


def _error_gap_warning(groups: list[GroupMetric]) -> AnalysisWarning:
    reliable = [g for g in groups if not g.small_sample]
    best: tuple[float, str] = (0.0, "")
    for attr, wording in (
        ("false_negative_rate", "wrongly rejects {hi} of qualified '{hi_group}' cases versus {lo} for '{lo_group}'"),
        ("false_positive_rate", "wrongly approves {hi} of unqualified '{hi_group}' cases versus {lo} for '{lo_group}'"),
    ):
        rated = [g for g in reliable if getattr(g, attr) is not None]
        if len(rated) < 2:
            continue
        hi = max(rated, key=lambda g: getattr(g, attr))
        lo = min(rated, key=lambda g: getattr(g, attr))
        gap = getattr(hi, attr) - getattr(lo, attr)
        if gap > best[0]:
            best = (
                gap,
                wording.format(
                    hi=_pct(getattr(hi, attr)), hi_group=hi.group, lo=_pct(getattr(lo, attr)), lo_group=lo.group
                ),
            )
    return AnalysisWarning(level="warning", title="Uneven error rates", message=f"The system {best[1]}.")


def _intersectional(
    df: pd.DataFrame, config: AnalysisConfig, decision: pd.Series, outcome: pd.Series
) -> IntersectionalAnalysis | None:
    if not config.intersectional_column:
        return None
    columns = [config.group_column, config.intersectional_column]
    mask = df[config.intersectional_column] != ""
    labels = intersection_labels(df[mask], columns)
    if labels.nunique() < 2:
        return None
    result = compute_group_metrics(labels, decision[mask], outcome[mask], settings.min_sample_size)
    return IntersectionalAnalysis(
        columns=columns,
        reference_group=result.reference_group,
        disparate_impact_ratio=result.disparate_impact_ratio if result.reliable_group_count >= 2 else None,
        groups=result.groups,
    )


def run_analysis(df: pd.DataFrame, config: AnalysisConfig, dataset_name: str) -> FairnessAnalysis:
    validate_config(df, config)

    required = [config.group_column, config.decision_column, config.outcome_column]
    complete = (df[required] != "").all(axis=1)
    dropped_rows = int((~complete).sum())
    data = df[complete].reset_index(drop=True)
    if data.empty:
        raise DatasetError("No rows have a value in all three of the group, decision and outcome columns.")

    decision = data[config.decision_column] == config.positive_decision
    outcome = data[config.outcome_column] == config.positive_outcome

    result = compute_group_metrics(data[config.group_column], decision, outcome, settings.min_sample_size)
    intersectional = _intersectional(data, config, decision, outcome)

    if result.reliable_group_count < 2:
        verdict = "insufficient_data"
    elif (result.disparate_impact_ratio or 1) < settings.fairness_threshold:
        verdict = "potential_bias"
    else:
        verdict = "fair"

    analysis = FairnessAnalysis(
        id=uuid.uuid4().hex[:12],
        dataset_name=dataset_name,
        created_at=datetime.now(timezone.utc).isoformat(timespec="seconds"),
        row_count=len(data),
        group_column=config.group_column,
        group_count=len(result.groups),
        disparate_impact_ratio=result.disparate_impact_ratio or 1.0,
        verdict=verdict,
        config=config,
        reference_group=result.reference_group or "",
        fairness_threshold=settings.fairness_threshold,
        min_sample_size=settings.min_sample_size,
        max_error_rate_gap=result.max_error_rate_gap,
        groups=result.groups,
        intersectional=intersectional,
        warnings=_build_warnings(result, config, dropped_rows, intersectional),
        explanations=[],
    )
    analysis.explanations = build_explanations(analysis)
    return analysis
