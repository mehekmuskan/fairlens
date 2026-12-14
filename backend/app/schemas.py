"""Pydantic response models. These mirror `lib/api/types.ts` in the frontend.

Rates and shares are fractions between 0 and 1.
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

Verdict = Literal["fair", "potential_bias", "insufficient_data"]
WarningLevel = Literal["info", "warning", "critical"]
ColumnKind = Literal["binary", "categorical", "numeric", "identifier", "text", "empty"]


class HealthResponse(BaseModel):
    status: str
    version: str


class AnalysisConfig(BaseModel):
    group_column: str = Field(min_length=1, max_length=200)
    decision_column: str = Field(min_length=1, max_length=200)
    outcome_column: str = Field(min_length=1, max_length=200)
    positive_decision: str = Field(min_length=1, max_length=200)
    positive_outcome: str = Field(min_length=1, max_length=200)
    intersectional_column: str | None = Field(default=None, max_length=200)


class GroupMetric(BaseModel):
    group: str
    count: int
    share: float
    approval_rate: float
    ratio_to_reference: float
    error_rate: float | None
    false_positive_rate: float | None
    false_negative_rate: float | None
    small_sample: bool


class AnalysisWarning(BaseModel):
    level: WarningLevel
    title: str
    message: str


class Explanation(BaseModel):
    title: str
    body: str


class IntersectionalAnalysis(BaseModel):
    columns: list[str]
    reference_group: str | None
    disparate_impact_ratio: float | None
    groups: list[GroupMetric]


class AnalysisSummary(BaseModel):
    id: str
    dataset_name: str
    created_at: str
    row_count: int
    group_column: str
    group_count: int
    disparate_impact_ratio: float
    verdict: Verdict


class FairnessAnalysis(AnalysisSummary):
    config: AnalysisConfig
    reference_group: str
    fairness_threshold: float
    min_sample_size: int
    max_error_rate_gap: float | None
    groups: list[GroupMetric]
    intersectional: IntersectionalAnalysis | None = None
    warnings: list[AnalysisWarning]
    explanations: list[Explanation]


class DashboardStats(BaseModel):
    total_analyses: int
    datasets_uploaded: int
    flagged_analyses: int
    rows_analyzed: int


class ColumnProfile(BaseModel):
    name: str
    kind: ColumnKind
    unique_count: int
    missing_count: int
    sample_values: list[str]
    suggested_role: Literal["group", "decision", "outcome"] | None = None


class SuggestedMapping(BaseModel):
    group_column: str | None = None
    decision_column: str | None = None
    outcome_column: str | None = None
    positive_decision: str | None = None
    positive_outcome: str | None = None
    intersectional_column: str | None = None


class UploadResponse(BaseModel):
    dataset_id: str
    dataset_name: str
    row_count: int
    column_count: int
    columns: list[ColumnProfile]
    suggested: SuggestedMapping
    preview: list[dict[str, str]]
