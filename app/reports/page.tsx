import type { Metadata } from 'next'
import { DemoNotice } from '@/components/demo-notice'
import { PageHeader } from '@/components/page-header'
import { ReportsTable } from '@/components/reports/reports-table'

export const metadata: Metadata = { title: 'Reports' }

export default function ReportsPage() {
  return (
    <>
      <PageHeader
        title="Reports"
        description="Every analysis, ready to download as CSV for spreadsheets, JSON for pipelines, or PDF for stakeholders."
      />
      <div className="flex flex-col gap-6 px-4 py-6 md:px-8">
        <DemoNotice />
        <ReportsTable />
      </div>
    </>
  )
}
