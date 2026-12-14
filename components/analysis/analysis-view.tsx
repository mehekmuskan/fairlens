'use client'

import Link from 'next/link'
import { ApprovalChart, ErrorRateChart, RepresentationChart } from '@/components/analysis/charts'
import { Explanations } from '@/components/analysis/explanations'
import { FairnessRatio } from '@/components/analysis/fairness-ratio'
import { GroupTable } from '@/components/analysis/group-table'
import { IntersectionalTable } from '@/components/analysis/intersectional-table'
import { WarningsList } from '@/components/analysis/warnings-list'
import { DemoNotice } from '@/components/demo-notice'
import { PageHeader } from '@/components/page-header'
import { ReportDownloads } from '@/components/report-downloads'
import { ErrorPanel, LoadingPanel } from '@/components/state-panel'
import { Button } from '@/components/ui/button'
import { useAnalysis } from '@/hooks/use-fairlens'
import { formatDate, formatNumber } from '@/lib/format'

export function AnalysisView({ id }: { id: string }) {
  const { data: analysis, error, isLoading } = useAnalysis(id)

  if (isLoading) {
    return (
      <div className="p-4 md:p-8">
        <LoadingPanel label="Loading analysis…" />
      </div>
    )
  }

  if (error || !analysis) {
    return (
      <div className="p-4 md:p-8">
        <ErrorPanel
          message={error?.message ?? 'Analysis not found.'}
          action={
            <Button variant="outline" nativeButton={false} render={<Link href="/" />}>
              Back to dashboard
            </Button>
          }
        />
      </div>
    )
  }

  return (
    <>
      <PageHeader
        title={analysis.dataset_name}
        description={`${formatDate(analysis.created_at)} · ${formatNumber(analysis.row_count)} rows · grouped by ${analysis.group_column} · decision "${analysis.config.decision_column} = ${analysis.config.positive_decision}"`}
        actions={<ReportDownloads analysisId={analysis.id} datasetName={analysis.dataset_name} />}
      />
      <div className="flex flex-col gap-6 px-4 py-6 md:px-8">
        <DemoNotice />
        <div className="grid gap-6 xl:grid-cols-[24rem_1fr]">
          <FairnessRatio analysis={analysis} />
          <ApprovalChart analysis={analysis} />
        </div>
        <WarningsList analysis={analysis} />
        <Explanations analysis={analysis} />
        <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
          <RepresentationChart analysis={analysis} />
          <ErrorRateChart analysis={analysis} />
        </div>
        <GroupTable analysis={analysis} />
        <IntersectionalTable analysis={analysis} />
      </div>
    </>
  )
}
