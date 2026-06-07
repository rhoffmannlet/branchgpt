import { describe, it, expect } from 'vitest'
import { parseOpenAIStreamLine, buildChatRequestBody } from './openai'
import type { LlmMessage } from '@/types/llm'

describe('parseOpenAIStreamLine (T9)', () => {
  const fixtures = [
    { line: 'data: {"choices":[{"delta":{"content":"Hola"}}]}', expected: 'Hola' },
    { line: 'data: {"choices":[{"delta":{"content":" mundo"}}]}', expected: ' mundo' },
    { line: 'data: [DONE]', expected: null },
    { line: '', expected: null },
    { line: 'not-sse', expected: null },
  ]

  it('extrae deltas de líneas SSE válidas', () => {
    for (const { line, expected } of fixtures) {
      expect(parseOpenAIStreamLine(line)).toBe(expected)
    }
  })

  it('concatena deltas de un stream simulado', () => {
    const lines = [
      'data: {"choices":[{"delta":{"content":"Branch"}}]}',
      'data: {"choices":[{"delta":{"content":"GPT"}}]}',
      'data: [DONE]',
    ]

    let result = ''
    for (const line of lines) {
      const delta = parseOpenAIStreamLine(line)
      if (delta) result += delta
    }

    expect(result).toBe('BranchGPT')
  })
})

describe('buildChatRequestBody multimodal (T22)', () => {
  it('incluye array content con image_url cuando mensaje es multimodal', () => {
    const messages: LlmMessage[] = [
      {
        role: 'user',
        content: [
          { type: 'text', text: 'mira' },
          {
            type: 'image_url',
            image_url: { url: 'data:image/png;base64,abc', detail: 'auto' },
          },
        ],
      },
    ]

    const body = buildChatRequestBody(messages)
    const serialized = JSON.stringify(body)
    expect(serialized).toContain('image_url')
    expect(serialized).toContain('"detail":"auto"')
  })
})
