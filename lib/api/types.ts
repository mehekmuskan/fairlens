/**
 * Response/request contract shared with the FairLens FastAPI backend.
 * All fairness metrics are computed server-side in Python; the frontend only renders them.
 * Rates and shares are fractions in the range 0–1.
 */

export type Verdict = 'fair' | 'potential_bias' | 'insufficient_data'

export type WarningLevel = 'info' | 'warning' | 'critical'

export interface AnalysisConfig {
  group_column: string
  decision_column: string
  outcome_column: string
  positive_decision: string
  positive_outcome: string
  intersectional_column?: string | null
}

export interface GroupMetric {
  group: string
  count: number
  share: number
  approval_rate: number
  /** Selection rate divided by the reference group's selection rate. */
  ratio_to_reference: number
  error_rate: number | null
  false_positive_rate: number | null
  false_negative_rate: number | null
  small_sample: boolean
}

export interface AnalysisWarning {
  level: WarningLevel
  title: string
  message: string
}

export interface Explanation {
  title: string
  body: string
}

export interface AnalysisSummary {
  id: string
  dataset_name: string
  created_at: string
  row_count: number
  group_column: string
  group_count: number
  disparate_impact_ratio: number
  verdict: Verdict
}

export interface IntersectionalAnalysis {
  columns: string[]
  reference_group: string | null
  disparate_impact_ratio: number | null
  groups: GroupMetric[]
}

export interface FairnessAnalysis extends AnalysisSummary {
  config: AnalysisConfig
  reference_group: string
  fairness_threshold: number
  min_sample_size: number
  max_error_rate_gap: number | null
  groups: GroupMetric[]
  intersectional?: IntersectionalAnalysis | null
  warnings: AnalysisWarning[]
  explanations: Explanation[]
}

export interface DashboardStats {
  total_analyses: number
  datasets_uploaded: number
  flagged_analyses: number
  rows_analyzed: number
}

export interface HealthResponse {
  status: string
  version?: string
}

export type ReportFormat = 'csv' | 'json' | 'pdf'
