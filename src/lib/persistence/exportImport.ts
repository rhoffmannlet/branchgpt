import type { ConversationState, ConversationStateV1, MessageImage } from '@/types/graph'
import type { ExportPayload } from '@/types/export'

export function exportConversation(state: ConversationState): void {
  const payload: ExportPayload = {
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    conversation: { ...state, schemaVersion: 2 },
  }
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `branchgpt-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(url)
}

export function parseImportFile(content: string): ConversationState {
  const parsed = JSON.parse(content) as ExportPayload | ConversationState | ConversationStateV1

  if ('schemaVersion' in parsed && (parsed.schemaVersion === 1 || parsed.schemaVersion === 2)) {
    if ('conversation' in parsed) {
      return validateConversation(parsed.conversation as ConversationState | ConversationStateV1)
    }
    if ('nodesById' in parsed) {
      return validateConversation(parsed as ConversationState | ConversationStateV1)
    }
  }

  throw new Error('Formato JSON no válido o schemaVersion no soportado')
}

function isValidMessageImage(img: unknown): img is MessageImage {
  if (!img || typeof img !== 'object') return false
  const candidate = img as MessageImage
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.name === 'string' &&
    typeof candidate.dataUrl === 'string'
  )
}

function validateConversation(
  state: ConversationState | ConversationStateV1,
): ConversationState {
  if (state.schemaVersion !== 1 && state.schemaVersion !== 2) {
    throw new Error(`schemaVersion ${(state as { schemaVersion: number }).schemaVersion} no soportado`)
  }
  if (!state.rootId || !state.nodesById || !state.activeNodeId) {
    throw new Error('Conversación incompleta')
  }
  if (!state.nodesById[state.rootId]) {
    throw new Error('Nodo raíz no encontrado')
  }

  for (const node of Object.values(state.nodesById)) {
    for (const msg of node.messages) {
      if (msg.images) {
        if (!Array.isArray(msg.images)) {
          throw new Error('images debe ser un array')
        }
        for (const img of msg.images) {
          if (!isValidMessageImage(img)) {
            throw new Error('Imagen de mensaje inválida')
          }
        }
      }
    }
  }

  return { ...state, schemaVersion: 2 }
}

export async function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsText(file)
  })
}
