import type { LlmMessage, StreamCallbacks } from '@/types/llm'
import { getProviderConfig } from './config'
import { sanitizeGeneratedTitle } from './title'

const OPENAI_URL = 'https://api.openai.com/v1/chat/completions'

export function parseOpenAIStreamLine(line: string): string | null {
  const trimmed = line.trim()
  if (!trimmed || trimmed === 'data: [DONE]') return null
  if (!trimmed.startsWith('data: ')) return null
  try {
    const json = JSON.parse(trimmed.slice(6))
    const delta = json.choices?.[0]?.delta?.content
    return typeof delta === 'string' ? delta : null
  } catch {
    return null
  }
}

export function buildChatRequestBody(messages: LlmMessage[]): Record<string, unknown> {
  const config = getProviderConfig()
  const body: Record<string, unknown> = {
    model: config.model,
    messages,
    stream: true,
  }
  if (config.model.includes('gpt-5')) {
    body.reasoning_effort = config.reasoningEffort
  }
  return body
}

function formatApiError(status: number, errText: string): string {
  if (status === 400 || status === 422) {
    if (/vision|image|multimodal|content.*part/i.test(errText)) {
      return `El modelo configurado no admite imágenes (error ${status}). Usa un modelo con visión, p. ej. gpt-4o. Detalle: ${errText}`
    }
  }
  return `OpenAI API error ${status}: ${errText}`
}

export async function chatCompletionStream(
  messages: LlmMessage[],
  callbacks: StreamCallbacks,
  signal?: AbortSignal,
): Promise<void> {
  const config = getProviderConfig()
  if (!config.apiKey) {
    callbacks.onError(new Error('API key no configurada'))
    return
  }

  const body = buildChatRequestBody(messages)

  try {
    const response = await fetch(OPENAI_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify(body),
      signal,
    })

    if (!response.ok) {
      const errText = await response.text()
      callbacks.onError(new Error(formatApiError(response.status, errText)))
      return
    }

    const reader = response.body?.getReader()
    if (!reader) {
      callbacks.onError(new Error('No response body'))
      return
    }

    const decoder = new TextDecoder()
    let buffer = ''

    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''

      for (const line of lines) {
        const delta = parseOpenAIStreamLine(line)
        if (delta) callbacks.onDelta(delta)
      }
    }

    if (buffer.trim()) {
      const delta = parseOpenAIStreamLine(buffer)
      if (delta) callbacks.onDelta(delta)
    }

    callbacks.onDone()
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      callbacks.onDone()
      return
    }
    callbacks.onError(err instanceof Error ? err : new Error(String(err)))
  }
}

export async function generateTitleCompletion(
  messages: LlmMessage[],
): Promise<string> {
  const config = getProviderConfig()
  if (!config.apiKey) {
    throw new Error('API key no configurada')
  }

  const prompt: LlmMessage[] = [
    {
      role: 'system',
      content:
        'Genera un título corto (máximo 6 palabras) para esta conversación. Responde solo con el título en texto plano, sin comillas, markdown ni puntuación final.',
    },
    ...messages.filter((m) => m.role !== 'system').slice(-4),
  ]

  const response = await fetch(OPENAI_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.titleModel,
      messages: prompt,
      max_completion_tokens: 40,
    }),
  })

  if (!response.ok) {
    const errText = await response.text()
    throw new Error(`OpenAI title error ${response.status}: ${errText}`)
  }

  const data = await response.json()
  const title = sanitizeGeneratedTitle(data.choices?.[0]?.message?.content)
  if (!title) {
    throw new Error('Título vacío en respuesta de OpenAI')
  }

  return title
}
