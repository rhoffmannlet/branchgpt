import type { LlmContentPart, LlmMessage } from '@/types/llm'

export function formatLlmContentForDisplay(content: string | LlmContentPart[]): string {
  if (typeof content === 'string') return content

  return content
    .map((part) => {
      if (part.type === 'text') return part.text
      const url = part.image_url.url
      const preview = url.startsWith('data:') ? '[image: data URL]' : url.slice(0, 40)
      return `[image: ${preview}, detail: ${part.image_url.detail}]`
    })
    .join('\n')
}

export function sanitizeContextForJsonExport(messages: LlmMessage[]): LlmMessage[] {
  return messages.map((msg) => {
    if (typeof msg.content === 'string') return msg
    return {
      ...msg,
      content: msg.content.map((part) => {
        if (part.type === 'text') return part
        return {
          type: 'image_url' as const,
          image_url: {
            url: '[base64 omitted]',
            detail: part.image_url.detail,
          },
        }
      }),
    }
  })
}
