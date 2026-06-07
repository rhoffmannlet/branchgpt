import { useRef, useState, type ChangeEvent } from 'react'
import { useGraphStore } from '@/stores/graphStore'
import { exportConversation } from '@/lib/persistence/exportImport'
import { readFileAsText, parseImportFile } from '@/lib/persistence/exportImport'
import { ApiKeyBanner } from './ApiKeyBanner'
import { PanelLayoutToggle } from './PanelLayoutToggle'
import { ConversationDrawer } from './ConversationDrawer'
import { GraphPanel } from '@/components/graph/GraphPanel'
import { ChatPanel } from '@/components/chat/ChatPanel'
import { useUiStore } from '@/stores/uiStore'
import type { UseConversationSessionResult } from '@/hooks/useConversationSession'
import type { ConversationState } from '@/types/graph'

interface AppLayoutProps {
  session: UseConversationSessionResult
}

export function AppLayout({ session }: AppLayoutProps) {
  const getConversationState = useGraphStore((s) => s.getConversationState)
  const graphPanelWidth = useUiStore((s) => s.graphPanelWidth)
  const setGraphPanelWidth = useUiStore((s) => s.setGraphPanelWidth)
  const panelLayout = useUiStore((s) => s.panelLayout)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [importPending, setImportPending] = useState<ConversationState | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)

  const handleExport = () => {
    exportConversation(getConversationState())
  }

  const handleImportClick = () => {
    fileInputRef.current?.click()
  }

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const text = await readFileAsText(file)
      const state = parseImportFile(text)
      setImportPending(state)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error al importar')
    }
    e.target.value = ''
  }

  const handleImportReplace = async () => {
    if (importPending) {
      await session.importReplaceActive(importPending)
      setImportPending(null)
    }
  }

  const handleImportAsNew = async () => {
    if (importPending) {
      await session.importAsNew(importPending)
      setImportPending(null)
      setDrawerOpen(true)
    }
  }

  const handleNewChat = async () => {
    await session.createNewChat()
    setDrawerOpen(false)
  }

  const handleSelectConversation = async (id: string) => {
    await session.switchConversation(id)
    setDrawerOpen(false)
  }

  const mainClassName = [
    'app-main',
    panelLayout === 'split' && 'app-main--split',
    panelLayout === 'graph-only' && 'app-main--graph-only',
    panelLayout === 'chat-only' && 'app-main--chat-only',
  ]
    .filter(Boolean)
    .join(' ')

  const gridStyle =
    panelLayout === 'split'
      ? { gridTemplateColumns: `${graphPanelWidth}% 4px 1fr` }
      : { gridTemplateColumns: '1fr' }

  return (
    <div className="app-layout">
      <header className="app-header">
        <div className="app-header__brand">
          <button
            type="button"
            className="btn btn-icon app-header__menu"
            aria-label="Abrir historial de conversaciones"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen(true)}
          >
            ☰
          </button>
          <h1>BranchGPT</h1>
          <span className="app-header__active-title" title={session.activeTitle}>
            {session.activeTitle}
          </span>
        </div>
        <div className="header-actions">
          <PanelLayoutToggle />
          <button type="button" className="btn btn-secondary" onClick={handleExport}>
            Exportar
          </button>
          <button type="button" className="btn btn-secondary" onClick={handleImportClick}>
            Importar
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={handleFileChange}
          />
        </div>
      </header>
      <ApiKeyBanner />
      <main className={mainClassName} style={gridStyle}>
        {panelLayout !== 'chat-only' && <GraphPanel />}
        {panelLayout === 'split' && (
          <div
            className="resize-handle"
            onMouseDown={(e) => {
              e.preventDefault()
              const startX = e.clientX
              const startWidth = graphPanelWidth
              const onMove = (ev: MouseEvent) => {
                const delta = ev.clientX - startX
                const containerWidth = window.innerWidth
                const newPct = startWidth + (delta / containerWidth) * 100
                setGraphPanelWidth(Math.min(70, Math.max(25, newPct)))
              }
              const onUp = () => {
                document.removeEventListener('mousemove', onMove)
                document.removeEventListener('mouseup', onUp)
              }
              document.addEventListener('mousemove', onMove)
              document.addEventListener('mouseup', onUp)
            }}
          />
        )}
        {panelLayout !== 'graph-only' && <ChatPanel />}
      </main>

      <ConversationDrawer
        open={drawerOpen}
        conversations={session.conversations}
        activeId={session.activeId}
        isStreamingBlocked={session.isStreamingBlocked}
        onClose={() => setDrawerOpen(false)}
        onNewChat={handleNewChat}
        onSelect={handleSelectConversation}
        onRename={session.renameConversation}
        onDelete={session.deleteConversation}
      />

      {importPending !== null && (
        <div
          className="dialog-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-dialog-title"
        >
          <div className="dialog import-choice-dialog">
            <h2 id="import-dialog-title">Importar conversación</h2>
            <p>¿Cómo deseas importar el archivo JSON?</p>
            <div className="dialog-actions import-choice-dialog__actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setImportPending(null)}
              >
                Cancelar
              </button>
              <button type="button" className="btn btn-secondary" onClick={handleImportAsNew}>
                Guardar como nueva
              </button>
              <button type="button" className="btn btn-primary" onClick={handleImportReplace}>
                Reemplazar activa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
