'use client'

import { useParams } from 'next/navigation'
import { ProjectWorkspacePage } from '@/components/projects/ProjectWorkspacePage'

export default function LifecycleProjectPage() {
  const params = useParams<{ id: string }>()
  return <ProjectWorkspacePage projectId={params.id} />
}
