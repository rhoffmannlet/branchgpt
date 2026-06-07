import { useGraphStore } from '@/stores/graphStore'

export function GraphControls() {
  const reorganizeGraph = useGraphStore((s) => s.reorganizeGraph)

  return (
    <button type="button" className="btn btn-secondary" onClick={reorganizeGraph}>
      Reorganizar grafo
    </button>
  )
}
