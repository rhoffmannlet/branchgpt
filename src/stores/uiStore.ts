import { create } from 'zustand'
import { persist } from 'zustand/middleware'

const VALID_PANEL_LAYOUTS = ['split', 'graph-only', 'chat-only'] as const

export type PanelLayout = (typeof VALID_PANEL_LAYOUTS)[number]

function isValidPanelLayout(value: unknown): value is PanelLayout {
  return typeof value === 'string' && VALID_PANEL_LAYOUTS.includes(value as PanelLayout)
}

interface UiState {
  graphPanelWidth: number
  panelLayout: PanelLayout
  setGraphPanelWidth: (width: number) => void
  setPanelLayout: (layout: PanelLayout) => void
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      graphPanelWidth: 45,
      panelLayout: 'split',
      setGraphPanelWidth: (width) => set({ graphPanelWidth: width }),
      setPanelLayout: (layout) => set({ panelLayout: layout }),
    }),
    {
      name: 'branchgpt-ui',
      merge: (persisted, current) => {
        const p = persisted as Partial<UiState>
        return {
          ...current,
          ...p,
          panelLayout: isValidPanelLayout(p?.panelLayout) ? p.panelLayout : 'split',
          graphPanelWidth: p?.graphPanelWidth ?? 45,
        }
      },
    },
  ),
)
