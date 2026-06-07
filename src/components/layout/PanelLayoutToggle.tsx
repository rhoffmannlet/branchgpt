import { useUiStore, type PanelLayout } from '@/stores/uiStore'

const MODES: { layout: PanelLayout; label: string }[] = [
  { layout: 'split', label: 'Dividido' },
  { layout: 'graph-only', label: 'Solo grafo' },
  { layout: 'chat-only', label: 'Solo chat' },
]

export function PanelLayoutToggle() {
  const panelLayout = useUiStore((s) => s.panelLayout)
  const setPanelLayout = useUiStore((s) => s.setPanelLayout)

  return (
    <div className="panel-layout-toggle" role="group" aria-label="Modo de vista">
      {MODES.map(({ layout, label }) => (
        <button
          key={layout}
          type="button"
          className={`btn btn-sm ${panelLayout === layout ? 'btn-primary is-active' : 'btn-secondary'}`}
          aria-pressed={panelLayout === layout}
          onClick={() => setPanelLayout(layout)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
