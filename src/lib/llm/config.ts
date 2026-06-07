import type { ProviderConfig } from '@/types/llm'

export function getProviderConfig(): ProviderConfig {
  return {
    apiKey: import.meta.env.VITE_OPENAI_API_KEY ?? '',
    model: import.meta.env.VITE_OPENAI_MODEL || 'gpt-5.5',
    titleModel: import.meta.env.VITE_OPENAI_TITLE_MODEL || 'gpt-5.4-nano',
    reasoningEffort: import.meta.env.VITE_OPENAI_REASONING_EFFORT || 'medium',
  }
}

export function isApiKeyConfigured(): boolean {
  const key = import.meta.env.VITE_OPENAI_API_KEY
  return Boolean(key && key.trim() && !key.includes('your-key-here'))
}

export interface ImageGenConfig {
  apiKey: string
  model: string
  size: string
  quality: 'low' | 'medium' | 'high'
}

export function getImageGenConfig(): ImageGenConfig {
  const quality = (import.meta.env.VITE_OPENAI_IMAGE_QUALITY || 'medium') as
    | 'low'
    | 'medium'
    | 'high'
  return {
    apiKey: import.meta.env.VITE_OPENAI_API_KEY ?? '',
    model: import.meta.env.VITE_OPENAI_IMAGE_MODEL || 'gpt-image-2',
    size: import.meta.env.VITE_OPENAI_IMAGE_SIZE || '1024x1024',
    quality: quality === 'low' || quality === 'high' ? quality : 'medium',
  }
}

export function isImageGenConfigured(): boolean {
  return isApiKeyConfigured()
}
