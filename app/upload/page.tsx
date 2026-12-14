import type { Metadata } from 'next'
import { DemoNotice } from '@/components/demo-notice'
import { PageHeader } from '@/components/page-header'
import { UploadFlow } from '@/components/upload/upload-flow'

export const metadata: Metadata = { title: 'New analysis' }

export default function UploadPage() {
  return (
    <>
      <PageHeader
        title="New fairness analysis"
        description="Upload a CSV of past decisions and choose which columns describe the group, the decision and the real outcome."
      />
      <div className="flex w-full max-w-6xl flex-col gap-6 px-4 py-6 md:px-8">
        <DemoNotice />
        <UploadFlow />
      </div>
    </>
  )
}
