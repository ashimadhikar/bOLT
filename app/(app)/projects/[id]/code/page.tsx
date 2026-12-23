import { CodeWorkspace } from '@/components/code/code-workspace'

export default async function CodePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ file?: string }>
}) {
  const { id } = await params
  const { file } = await searchParams
  return <CodeWorkspace id={id} initialFile={file} />
}
