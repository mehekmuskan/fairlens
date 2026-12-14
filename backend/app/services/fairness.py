"""Group fairness metrics computed with Pandas and NumPy.

For each group we build a confusion matrix of the system's decision (predicted
positive) against the actual outcome (truly positive):

    approval_rate        = P(decision positive)
    false_positive_rate  = FP / (FP + TN)   approved although the outcome was negative
    false_negative_rate  = FN / (FN + TP)   rejected although the outcome was positive
    error_rate           = (FP + FN) / n

The fairness ratio (disparate impact) compares each group's approval rate to the
reference group, the reliable group with the highest approval rate. Ratios below
the threshold (0.8 by default, the "four-fifths rule") indicate potential bias.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pandas as pd

from app.schemas import GroupMetric

INTERSECTION_SEPARATOR = " × "


@dataclass
class GroupResult:
    groups: list[GroupMetric]
    reference_group: str | None
    disparate_impact_ratio: float | None
    max_error_rate_gap: float | None
    reliable_group_count: int


def _safe_divide(numerator: np.ndarray, denominator: np.ndarray) -> np.ndarray:
    with np.errstate(divide="ignore", invalid="ignore"):
        result = numerator / denominator
    return np.where(denominator > 0, result, np.nan)


def _optional(value: float) -> float | None:
    return None if np.isnan(value) else round(float(value), 4)


def compute_group_metrics(
    labels: pd.Series,
    decision_positive: pd.Series,
    outcome_positive: pd.Series,
    min_sample_size: int,
) -> GroupResult:
    frame = pd.DataFrame(
        {
            "group": labels.to_numpy(),
            "pred": decision_positive.to_numpy(dtype=bool),
            "actual": outcome_positive.to_numpy(dtype=bool),
        }
    )
    frame["tp"] = frame["pred"] & frame["actual"]
    frame["fp"] = frame["pred"] & ~frame["actual"]
    frame["fn"] = ~frame["pred"] & frame["actual"]
    frame["tn"] = ~frame["pred"] & ~frame["actual"]

    agg = (
        frame.groupby("group", sort=False)
        .agg(count=("pred", "size"), approved=("pred", "sum"), tp=("tp", "sum"), fp=("fp", "sum"),
             fn=("fn", "sum"), tn=("tn", "sum"))
        .sort_index(key=lambda idx: idx.str.lower())
    )

    count = agg["count"].to_numpy(dtype=float)
    tp, fp, fn, tn = (agg[col].to_numpy(dtype=float) for col in ("tp", "fp", "fn", "tn"))
    share = count / count.sum()
    approval = agg["approved"].to_numpy(dtype=float) / count
    fpr = _safe_divide(fp, fp + tn)
    fnr = _safe_divide(fn, fn + tp)
    error = (fp + fn) / count
    small = count < min_sample_size
    reliable = ~small

    reference_pool = reliable if reliable.any() else np.ones_like(reliable)
    reference_index = int(np.argmax(np.where(reference_pool, approval, -1.0)))
    reference_rate = approval[reference_index]
    ratio = _safe_divide(approval, np.full_like(approval, reference_rate))
    ratio = np.where(np.isnan(ratio), 1.0, ratio)

    comparison_pool = reliable if reliable.sum() >= 2 else np.ones_like(reliable)
    disparate_impact = float(np.min(ratio[comparison_pool]))

    gaps = []
    for rates in (fpr, fnr):
        values = rates[reliable & ~np.isnan(rates)]
        if values.size >= 2:
            gaps.append(float(values.max() - values.min()))
    max_gap = round(max(gaps), 4) if gaps else None

    groups = [
        GroupMetric(
            group=str(name),
            count=int(count[i]),
            share=round(float(share[i]), 4),
            approval_rate=round(float(approval[i]), 4),
            ratio_to_reference=round(float(ratio[i]), 4),
            error_rate=_optional(error[i]),
            false_positive_rate=_optional(fpr[i]),
            false_negative_rate=_optional(fnr[i]),
            small_sample=bool(small[i]),
        )
        for i, name in enumerate(agg.index)
    ]

    return GroupResult(
        groups=groups,
        reference_group=str(agg.index[reference_index]),
        disparate_impact_ratio=round(disparate_impact, 4),
        max_error_rate_gap=max_gap,
        reliable_group_count=int(reliable.sum()),
    )


def intersection_labels(df: pd.DataFrame, columns: list[str]) -> pd.Series:
    labels = df[columns[0]].astype(str)
    for column in columns[1:]:
        labels = labels + INTERSECTION_SEPARATOR + df[column].astype(str)
    return labels
