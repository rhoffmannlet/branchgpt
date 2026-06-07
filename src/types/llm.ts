export type LlmContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string; detail: 'auto' } }

export interface LlmMessage {
  role: 'user' | 'assistant' | 'system'
  content: string | LlmContentPart[]
}

export interface StreamCallbacks {
  onDelta: (delta: string) => void
  onDone: () => void
  onError: (error: Error) => void
}

export interface ProviderConfig {
  apiKey: string
  model: string
  titleModel: string
  reasoningEffort: string
}
