import { getImageGenConfig } from '@/lib/llm/config'
import { generateId } from '@/lib/utils/id'
import { b64JsonToDataUrl, dataUrlToBlob, gifToPngBlob } from './dataUrl'
import type { ImageGenRequest } from './imageGenRequest'

const GENERATIONS_URL = 'https://api.openai.com/v1/images/generations'
const EDITS_URL = 'https://api.openai.com/v1/images/edits'

/** GPT image models always return b64_json and reject `response_format`. */
function isGptImageModel(model: string): boolean {
  return model.startsWith('gpt-image')
}

export interface ImageGenResult {
  dataUrl: string
  revisedPrompt?: string
}

export function formatImageApiError(status: number, body: string): string {
  if (status === 401) return 'API key inválida o sin permisos para imágenes.'
  if (status === 429) return 'Límite de tasa excedido. Intenta de nuevo más tarde.'
  return `OpenAI Images API error ${status}: ${body}`
}

async function parseImageResponse(response: Response): Promise<ImageGenResult> {
  const json = await response.json()
  const b64 = json.data?.[0]?.b64_json
  if (!b64) {
    throw new Error('Respuesta sin imagen (b64_json vacío)')
  }
  return {
    dataUrl: b64JsonToDataUrl(b64, 'image/png'),
    revisedPrompt: json.data?.[0]?.revised_prompt,
  }
}

async function refToBlob(img: { id: string; dataUrl: string }): Promise<Blob> {
  let blob = dataUrlToBlob(img.dataUrl)
  if (blob.type === 'image/gif') {
    blob = await gifToPngBlob(blob)
  }
  return blob
}

export async function imageGenerate(
  request: ImageGenRequest,
  signal?: AbortSignal,
): Promise<ImageGenResult> {
  const config = getImageGenConfig()
  if (!config.apiKey) {
    throw new Error('API key no configurada')
  }

  const response = await fetch(GENERATIONS_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      prompt: request.prompt,
      n: 1,
      size: config.size,
      quality: config.quality,
      ...(!isGptImageModel(config.model) && { response_format: 'b64_json' }),
    }),
    signal,
  })

  if (!response.ok) {
    const errText = await response.text()
    throw new Error(formatImageApiError(response.status, errText))
  }

  return parseImageResponse(response)
}

export async function imageEdit(
  request: ImageGenRequest,
  signal?: AbortSignal,
): Promise<ImageGenResult> {
  const config = getImageGenConfig()
  if (!config.apiKey) {
    throw new Error('API key no configurada')
  }

  const form = new FormData()
  form.append('model', config.model)
  form.append('prompt', request.prompt)
  form.append('n', '1')
  form.append('size', config.size)
  form.append('quality', config.quality)

  for (const img of request.referenceImages) {
    const blob = await refToBlob(img)
    form.append('image[]', blob, `${img.id}.png`)
  }

  const response = await fetch(EDITS_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: form,
    signal,
  })

  if (!response.ok) {
    const errText = await response.text()
    throw new Error(formatImageApiError(response.status, errText))
  }

  return parseImageResponse(response)
}

export function toMessageImage(result: ImageGenResult) {
  return {
    id: generateId(),
    name: 'generated.png',
    dataUrl: result.dataUrl,
  }
}
