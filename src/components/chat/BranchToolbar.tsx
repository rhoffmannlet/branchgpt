import type { TextSelectionResult } from '@/lib/selection/offsets'

interface BranchToolbarProps {
  selection: TextSelectionResult | null
  onCreateBranch: () => void
}

export function BranchToolbar({ selection, onCreateBranch }: BranchToolbarProps) {
  if (!selection) return null

  return (
    <div className="branch-toolbar">
      <span className="branch-toolbar-preview">
        «{selection.selectedText.slice(0, 60)}
        {selection.selectedText.length > 60 ? '…' : ''}»
      </span>
      <button
        type="button"
        className="btn btn-primary"
        onMouseDown={(e) => e.preventDefault()}
        onClick={onCreateBranch}
      >
        Crear rama
      </button>
    </div>
  )
}
