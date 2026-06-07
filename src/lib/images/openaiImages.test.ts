import { describe, it, expect, vi, beforeEach } from 'vitest'
import { imageGenerate, imageEdit } from './openaiImages'
import type { ImageGenRequest } from './imageGenRequest'
import { MIN_PNG_DATA_URL, makeMessageImage } from '@/test/fixtures/graph'

const mockConfig = vi.hoisted(() => ({
  apiKey: 'test-key',
  model: 'gpt-image-2',
  size: '1024x1024',
  quality: 'medium' as const,
}))

vi.mock('@/lib/llm/config', () => ({
  getImageGenConfig: () => mockConfig,
}))

const B64 = 'iVBORw0KGgo='

function mockFetchOk(b64 = B64) {
  return vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ data: [{ b64_json: b64 }] }),
  })
}

describe('openaiImages (T11–T15)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    mockConfig.model = 'gpt-image-2'
  })

  it('T11: imageGenerate POST JSON con parámetros correctos', async () => {
    const fetchMock = mockFetchOk()
    vi.stubGlobal('fetch', fetchMock)

    const request: ImageGenRequest = {
      prompt: 'un gato',
      referenceImages: [],
      endpoint: 'generations',
      promptTruncated: false,
    }

    const result = await imageGenerate(request)
    expect(fetchMock).toHaveBeenCalledOnce()

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://api.openai.com/v1/images/generations')
    const body = JSON.parse(init?.body as string)
    expect(body.model).toBe('gpt-image-2')
    expect(body.size).toBe('1024x1024')
    expect(body.quality).toBe('medium')
    expect(body.response_format).toBeUndefined()
    expect(body.n).toBe(1)
    expect(result.dataUrl).toBe(`data:image/png;base64,${B64}`)
  })

  it('T11b: dall-e-3 sigue enviando response_format', async () => {
    mockConfig.model = 'dall-e-3'
    const fetchMock = mockFetchOk()
    vi.stubGlobal('fetch', fetchMock)

    await imageGenerate({
      prompt: 'un gato',
      referenceImages: [],
      endpoint: 'generations',
      promptTruncated: false,
    })

    const body = JSON.parse(fetchMock.mock.calls[0][1]?.body as string)
    expect(body.response_format).toBe('b64_json')
  })

  it('T12: imageEdit usa FormData multipart', async () => {
    const fetchMock = mockFetchOk()
    vi.stubGlobal('fetch', fetchMock)

    const img = makeMessageImage('ref-1', 'ref.png', MIN_PNG_DATA_URL)
    const request: ImageGenRequest = {
      prompt: 'editar',
      referenceImages: [img],
      endpoint: 'edits',
      promptTruncated: false,
    }

    await imageEdit(request)

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://api.openai.com/v1/images/edits')
    expect(init?.body).toBeInstanceOf(FormData)
    const form = init?.body as FormData
    expect(form.get('model')).toBe('gpt-image-2')
    expect(form.get('prompt')).toBe('editar')
    expect(form.get('n')).toBe('1')
  })

  it('T13: respuesta b64_json convertida a dataUrl válido', async () => {
    vi.stubGlobal('fetch', mockFetchOk('abc123'))
    const result = await imageGenerate({
      prompt: 'test',
      referenceImages: [],
      endpoint: 'generations',
      promptTruncated: false,
    })
    expect(result.dataUrl).toBe('data:image/png;base64,abc123')
  })

  it('T14: error API 4xx → mensaje legible', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        text: async () => 'bad request',
      }),
    )

    await expect(
      imageGenerate({
        prompt: 'x',
        referenceImages: [],
        endpoint: 'generations',
        promptTruncated: false,
      }),
    ).rejects.toThrow(/OpenAI Images API error 400/)
  })

  it('T15: GIF en ref se convierte a PNG antes de multipart', async () => {
    const gifDataUrl =
      'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'
    const img = makeMessageImage('gif-ref', 'anim.gif', gifDataUrl)

    const fetchMock = mockFetchOk()
    vi.stubGlobal('fetch', fetchMock)
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn(() => 'blob:mock'),
      revokeObjectURL: vi.fn(),
    })

    const drawImage = vi.fn()
    const toBlob = vi.fn((cb: (b: Blob | null) => void) =>
      cb(new Blob(['png'], { type: 'image/png' })),
    )
    const origCreateElement = document.createElement.bind(document)
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      if (tag === 'canvas') {
        return {
          width: 0,
          height: 0,
          getContext: () => ({ drawImage }),
          toBlob,
        } as unknown as HTMLCanvasElement
      }
      return origCreateElement(tag)
    })

    const origImage = globalThis.Image
    class MockImage {
      onload: (() => void) | null = null
      onerror: (() => void) | null = null
      naturalWidth = 1
      naturalHeight = 1
      set src(_v: string) {
        this.onload?.()
      }
    }
    vi.stubGlobal('Image', MockImage as unknown as typeof Image)

    try {
      await imageEdit({
        prompt: 'edit gif',
        referenceImages: [img],
        endpoint: 'edits',
        promptTruncated: false,
      })
      const form = fetchMock.mock.calls[0][1]?.body as FormData
      const blob = form.get('image[]') as Blob
      expect(blob.type).toBe('image/png')
    } finally {
      vi.stubGlobal('Image', origImage)
    }
  })
})
