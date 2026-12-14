import type { AnalysisSummary, DashboardStats, FairnessAnalysis } from './types'

/**
 * Static sample responses shaped exactly like the FastAPI backend output.
 * Used only when NEXT_PUBLIC_FAIRLENS_API_URL is not configured, so the UI can be explored.
 * These values are precomputed fixtures — no fairness math runs in the browser.
 */

const loanAnalysis: FairnessAnalysis = {
  id: 'demo-loan-approvals',
  dataset_name: 'loan_applications_2026.csv',
  created_at: '2026-12-11T14:32:00Z',
  row_count: 1240,
  group_column: 'age_band',
  group_count: 4,
  disparate_impact_ratio: 0.56,
  verdict: 'potential_bias',
  config: {
    group_column: 'age_band',
    decision_column: 'model_decision',
    outcome_column: 'repaid_loan',
    positive_decision: 'approved',
    positive_outcome: 'yes',
  },
  reference_group: '26–40',
  fairness_threshold: 0.8,
  min_sample_size: 30,
  max_error_rate_gap: 0.15,
  groups: [
    {
      group: '18–25',
      count: 312,
      share: 0.252,
      approval_rate: 0.47,
      ratio_to_reference: 0.69,
      error_rate: 0.21,
      false_positive_rate: 0.09,
      false_negative_rate: 0.31,
      small_sample: false,
    },
    {
      group: '26–40',
      count: 498,
      share: 0.402,
      approval_rate: 0.68,
      ratio_to_reference: 1,
      error_rate: 0.12,
      false_positive_rate: 0.11,
      false_negative_rate: 0.13,
      small_sample: false,
    },
    {
      group: '41–60',
      count: 408,
      share: 0.329,
      approval_rate: 0.64,
      ratio_to_reference: 0.94,
      error_rate: 0.14,
      false_positive_rate: 0.1,
      false_negative_rate: 0.17,
      small_sample: false,
    },
    {
      group: '60+',
      count: 22,
      share: 0.018,
      approval_rate: 0.38,
      ratio_to_reference: 0.56,
      error_rate: 0.27,
      false_positive_rate: 0.05,
      false_negative_rate: 0.45,
      small_sample: true,
    },
  ],
  warnings: [
    {
      level: 'critical',
      title: 'Approval gap fails the four-fifths rule',
      message:
        'Applicants aged 18–25 are approved at 69% of the rate of the 26–40 group, below the 80% threshold.',
    },
    {
      level: 'warning',
      title: 'Small sample: 60+',
      message:
        'Only 22 rows belong to the 60+ group (minimum 30). Its rates are unstable and should not be relied on alone.',
    },
    {
      level: 'warning',
      title: 'Uneven error rates',
      message:
        'The model wrongly rejects 31% of creditworthy 18–25 applicants versus 13% for 26–40.',
    },
  ],
  explanations: [
    {
      title: 'What we found',
      body: 'The model approves younger applicants (18–25) noticeably less often than applicants aged 26–40, even after accounting for how often each group actually repaid. This pattern meets the common legal benchmark for potential disparate impact.',
    },
    {
      title: 'Why it matters',
      body: 'When one group is rejected more often and the model is also more often wrong about that group, qualified people are being turned away. That is both a fairness risk and a lost-business risk.',
    },
    {
      title: 'What to do next',
      body: 'Review which features drive rejections for 18–25 applicants, check whether proxies for age (e.g. credit history length) dominate, and collect more data for the 60+ group before drawing conclusions about it.',
    },
  ],
}

const hiringAnalysis: FairnessAnalysis = {
  id: 'demo-hiring-screen',
  dataset_name: 'hiring_screen_q3.csv',
  created_at: '2026-12-02T09:10:00Z',
  row_count: 864,
  group_column: 'gender',
  group_count: 3,
  disparate_impact_ratio: 0.91,
  verdict: 'fair',
  config: {
    group_column: 'gender',
    decision_column: 'advanced_to_interview',
    outcome_column: 'hired',
    positive_decision: '1',
    positive_outcome: '1',
  },
  reference_group: 'Men',
  fairness_threshold: 0.8,
  min_sample_size: 30,
  max_error_rate_gap: 0.04,
  groups: [
    {
      group: 'Women',
      count: 402,
      share: 0.465,
      approval_rate: 0.41,
      ratio_to_reference: 0.93,
      error_rate: 0.16,
      false_positive_rate: 0.12,
      false_negative_rate: 0.19,
      small_sample: false,
    },
    {
      group: 'Men',
      count: 444,
      share: 0.514,
      approval_rate: 0.44,
      ratio_to_reference: 1,
      error_rate: 0.15,
      false_positive_rate: 0.13,
      false_negative_rate: 0.17,
      small_sample: false,
    },
    {
      group: 'Non-binary',
      count: 18,
      share: 0.021,
      approval_rate: 0.4,
      ratio_to_reference: 0.91,
      error_rate: 0.17,
      false_positive_rate: 0.11,
      false_negative_rate: 0.21,
      small_sample: true,
    },
  ],
  warnings: [
    {
      level: 'warning',
      title: 'Small sample: Non-binary',
      message: 'Only 18 rows belong to the Non-binary group (minimum 30). Treat its rates as indicative only.',
    },
    {
      level: 'info',
      title: 'Selection rates within threshold',
      message: 'Every group is selected at 91% or more of the reference rate.',
    },
  ],
  explanations: [
    {
      title: 'What we found',
      body: 'Candidates of all genders advance to interview at broadly similar rates, and the screening model makes mistakes at similar rates for each group.',
    },
    {
      title: 'Why it matters',
      body: 'Passing this check does not prove the process is fair, but it shows no measurable gap on the two most common fairness tests.',
    },
    {
      title: 'What to do next',
      body: 'Keep monitoring each quarter and grow the Non-binary sample so its numbers become reliable.',
    },
  ],
}

export const demoAnalyses: FairnessAnalysis[] = [loanAnalysis, hiringAnalysis]

export const demoSummaries: AnalysisSummary[] = demoAnalyses.map(
  ({ id, dataset_name, created_at, row_count, group_column, group_count, disparate_impact_ratio, verdict }) => ({
    id,
    dataset_name,
    created_at,
    row_count,
    group_column,
    group_count,
    disparate_impact_ratio,
    verdict,
  }),
)

export const demoStats: DashboardStats = {
  total_analyses: 2,
  datasets_uploaded: 2,
  flagged_analyses: 1,
  rows_analyzed: 2104,
}
