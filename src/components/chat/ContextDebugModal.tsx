import { useMemo } from 'react'
import { buildLlmContext, getPathToRoot } from '@/lib/graph/context'
import { formatLlmContentForDisplay, sanitizeContextForJsonExport } from '@/lib/llm/debugFormat'
import type { GraphNode } from '@/types/graph'

interface ContextDebugModalProps {
  open: boolean
  nodesById: Record<string, GraphNode>
  activeNodeId: string
  onClose: () => void
}

export function ContextDebugModal({
  open,
  nodesById,
  activeNodeId,
  onClose,
}: ContextDebugModalProps) {
  const path = useMemo(
    () => getPathToRoot(nodesById, activeNodeId),
    [nodesById, activeNodeId],
  )
  const context = useMemo(
    () => buildLlmContext(nodesById, activeNodeId),
    [nodesById, activeNodeId],
  )
  const sanitizedJson = useMemo(() => sanitizeContextForJsonExport(context), [context])

  if (!open) return null

  const handleCopy = async () => {
    await navigator.clipboard.writeText(JSON.stringify(sanitizedJson, null, 2))
  }

  const pathLabel = path
    .map((node) => node.title ?? (node.parentId === null ? 'Raíz' : node.id.slice(0, 8)))
    .join(' → ')

  return (
    <div
      className="dialog-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="context-debug-title"
      onClick={onClose}
    >
      <div
        className="dialog dialog-wide context-debug-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="context-debug-header">
          <div>
            <h2 id="context-debug-title">Contexto LLM (debug)</h2>
            <p className="context-debug-meta">
              Nodo activo: <code>{activeNodeId}</code> · {context.length} mensajes
            </p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
            Cerrar
          </button>
        </header>

        <section className="context-debug-section">
          <h3>Ruta en el grafo</h3>
          <p className="context-debug-path">{pathLabel}</p>
        </section>

        <section className="context-debug-section">
          <h3>Mensajes enviados al modelo</h3>
          <ul className="context-debug-messages">
            {context.map((msg, index) => (
              <li key={`${msg.role}-${index}`} className={`context-debug-msg context-debug-msg--${msg.role}`}>
                <span className="context-debug-role">{msg.role}</span>
                <pre className="context-debug-content">
                  {formatLlmContentForDisplay(msg.content)}
                </pre>
              </li>
            ))}
          </ul>
        </section>

        <section className="context-debug-section">
          <div className="context-debug-section-head">
            <h3>JSON</h3>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopy}>
              Copiar
            </button>
          </div>
          <pre className="context-debug-json">{JSON.stringify(sanitizedJson, null, 2)}</pre>
        </section>
      </div>
    </div>
  )
}
