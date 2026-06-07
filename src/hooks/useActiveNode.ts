import { useGraphStore } from '@/stores/graphStore'

export function useActiveNode() {
  const activeNodeId = useGraphStore((s) => s.activeNodeId)
  const nodesById = useGraphStore((s) => s.nodesById)
  return nodesById[activeNodeId] ?? null
}
