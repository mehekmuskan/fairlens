import { RecentAnalyses } from '@/components/dashboard/recent-analyses'
import { StatCards } from '@/components/dashboard/stat-cards'
import { WorkflowCard } from '@/components/dashboard/workflow-card'
import { DemoNotice } from '@/components/demo-notice'
import { PageHeader } from '@/components/page-header'

export default function DashboardPage() {
  return (
    <>
      <PageHeader
        title="Fairness dashboard"
        description="Inspect automated decisions for unequal treatment across demographic groups."
      />
      <div className="flex flex-col gap-6 px-4 py-6 md:px-8">
        <DemoNotice />
        <StatCards />
        <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
          <RecentAnalyses />
          <WorkflowCard />
        </div>
      </div>
    </>
  )
}
