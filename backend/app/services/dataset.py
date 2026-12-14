"""CSV parsing, validation and column detection."""

from __future__ import annotations

import io
import re

import numpy as np
import pandas as pd

from app.config import settings
from app.schemas import AnalysisConfig, ColumnProfile, SuggestedMapping


class DatasetError(ValueError):
    """A user-facing problem with the uploaded dataset or column mapping."""


GROUP_HINTS = re.compile(
    r"gender|sex|race|ethnic|age|nationality|religion|disab|marital|country|region|group|demograph|protected",
    re.IGNORECASE,
)
DECISION_HINTS = re.compile(
    r"decision|approv|predict|pred|select|hired|hire|accept|grant|model|score_label|offer|admit",
    re.IGNORECASE,
)
OUTCOME_HINTS = re.compile(
    r"outcome|actual|label|truth|repaid|repay|default|target|result|performance|success|true_",
    re.IGNORECASE,
)
POSITIVE_VALUES = [
    "approved", "approve", "accepted", "accept", "hired", "hire", "selected", "yes", "y", "true",
    "1", "pass", "passed", "granted", "repaid", "good", "success", "positive", "admitted", "offer",
]
SAMPLE_VALUE_LIMIT = 8


def read_csv(content: bytes) -> pd.DataFrame:
    if not content.strip():
        raise DatasetError("The file is empty.")
    if len(content) > settings.max_upload_bytes:
        raise DatasetError(f"The file is larger than {settings.max_upload_bytes // (1024 * 1024)} MB.")

    try:
        text = content.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = content.decode("latin-1")

    try:
        df = pd.read_csv(
            io.StringIO(text),
            dtype=str,
            keep_default_na=False,
            skipinitialspace=True,
            on_bad_lines="error",
            nrows=settings.max_rows + 1,
        )
    except pd.errors.ParserError as exc:
        raise DatasetError(f"The CSV could not be parsed: {str(exc).splitlines()[0]}") from exc
    except pd.errors.EmptyDataError as exc:
        raise DatasetError("The file has no columns.") from exc

    df.columns = [str(col).strip() for col in df.columns]
    if any(col == "" or col.startswith("Unnamed:") for col in df.columns):
        raise DatasetError("Every column needs a header name in the first row.")
    if len(set(df.columns)) != len(df.columns):
        raise DatasetError("Column names must be unique.")
    if len(df.columns) < 3:
        raise DatasetError("FairLens needs at least three columns: a group, a decision and an actual outcome.")
    if len(df.columns) > settings.max_columns:
        raise DatasetError(f"The file has more than {settings.max_columns} columns.")
    if len(df) == 0:
        raise DatasetError("The file has a header row but no data rows.")
    if len(df) > settings.max_rows:
        raise DatasetError(f"The file has more than {settings.max_rows:,} rows.")

    return df.apply(lambda col: col.str.strip())


def _column_kind(series: pd.Series, unique_count: int, non_missing: int) -> str:
    if non_missing == 0:
        return "empty"
    if unique_count == 2:
        return "binary"
    numeric = pd.to_numeric(series[series != ""], errors="coerce")
    if numeric.notna().mean() > 0.95 and unique_count > 20:
        return "numeric"
    if unique_count == non_missing and non_missing > 20:
        return "identifier"
    if unique_count <= max(20, int(np.sqrt(non_missing))):
        return "categorical"
    return "text"


def profile_columns(df: pd.DataFrame) -> list[ColumnProfile]:
    profiles: list[ColumnProfile] = []
    for name in df.columns:
        series = df[name]
        present = series[series != ""]
        unique_count = int(present.nunique())
        kind = _column_kind(series, unique_count, len(present))
        profiles.append(
            ColumnProfile(
                name=name,
                kind=kind,  # type: ignore[arg-type]
                unique_count=unique_count,
                missing_count=int((series == "").sum()),
                sample_values=[str(v) for v in present.value_counts().index[:SAMPLE_VALUE_LIMIT]],
            )
        )
    return profiles


def _pick(profiles: list[ColumnProfile], pattern: re.Pattern[str], kinds: set[str], taken: set[str]) -> str | None:
    candidates = [p for p in profiles if p.name not in taken and p.kind in kinds]
    for profile in candidates:
        if pattern.search(profile.name):
            return profile.name
    return None


def _positive_value(values: list[str]) -> str | None:
    lowered = {v.lower(): v for v in values}
    for candidate in POSITIVE_VALUES:
        if candidate in lowered:
            return lowered[candidate]
    return None


def suggest_mapping(profiles: list[ColumnProfile]) -> SuggestedMapping:
    taken: set[str] = set()
    decision = _pick(profiles, DECISION_HINTS, {"binary"}, taken)
    if decision:
        taken.add(decision)
    outcome = _pick(profiles, OUTCOME_HINTS, {"binary"}, taken)
    if outcome:
        taken.add(outcome)
    group = _pick(profiles, GROUP_HINTS, {"categorical", "binary"}, taken)
    if group:
        taken.add(group)
    second = _pick(profiles, GROUP_HINTS, {"categorical", "binary"}, taken)

    by_name = {p.name: p for p in profiles}
    for profile in profiles:
        if profile.name == group:
            profile.suggested_role = "group"
        elif profile.name == decision:
            profile.suggested_role = "decision"
        elif profile.name == outcome:
            profile.suggested_role = "outcome"

    return SuggestedMapping(
        group_column=group,
        decision_column=decision,
        outcome_column=outcome,
        positive_decision=_positive_value(by_name[decision].sample_values) if decision else None,
        positive_outcome=_positive_value(by_name[outcome].sample_values) if outcome else None,
        intersectional_column=second,
    )


def validate_config(df: pd.DataFrame, config: AnalysisConfig) -> None:
    roles = {
        "group": config.group_column,
        "decision": config.decision_column,
        "outcome": config.outcome_column,
    }
    if config.intersectional_column:
        roles["second attribute"] = config.intersectional_column

    missing = [f"{role} column '{col}'" for role, col in roles.items() if col not in df.columns]
    if missing:
        raise DatasetError(f"Not found in the dataset: {', '.join(missing)}.")
    if len(set(roles.values())) != len(roles):
        raise DatasetError("Each role needs a different column.")

    if not (df[config.decision_column] == config.positive_decision).any():
        raise DatasetError(
            f"No rows have '{config.positive_decision}' in the decision column '{config.decision_column}'."
        )
    if not (df[config.outcome_column] == config.positive_outcome).any():
        raise DatasetError(
            f"No rows have '{config.positive_outcome}' in the outcome column '{config.outcome_column}'."
        )

    group_count = df.loc[df[config.group_column] != "", config.group_column].nunique()
    if group_count < 2:
        raise DatasetError(f"The group column '{config.group_column}' needs at least two different groups.")
    if group_count > settings.max_groups:
        raise DatasetError(
            f"The group column '{config.group_column}' has {group_count} distinct values. "
            f"Pick a categorical attribute with at most {settings.max_groups} groups."
        )
