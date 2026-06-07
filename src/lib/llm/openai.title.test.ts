import { describe, it, expect, vi, afterEach } from 'vitest'
import { generateTitleCompletion } from './openai'

describe('generateTitleCompletion', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('usa max_completion_tokens y devuelve título sanitizado', async () => {
    vi.stubEnv('VITE_OPENAI_API_KEY', 'sk-test')
    vi.stubEnv('VITE_OPENAI_TITLE_MODEL', 'gpt-5.4-nano')

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: '**Ramas en Git**' } }],
        }),
        { status: 200 },
      ),
    )

    const title = await generateTitleCompletion([
      { role: 'user', content: 'explica ramas' },
      { role: 'assistant', content: 'las ramas permiten...' },
    ])

    expect(title).toBe('Ramas en Git')

    const body = JSON.parse(String((fetchMock.mock.calls[0]?.[1] as RequestInit).body))
    expect(body.max_completion_tokens).toBe(40)
    expect(body.max_tokens).toBeUndefined()
  })

  it('lanza error si la API falla', async () => {
    vi.stubEnv('VITE_OPENAI_API_KEY', 'sk-test')

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('bad request', { status: 400 }),
    )

    await expect(
      generateTitleCompletion([{ role: 'user', content: 'hola' }]),
    ).rejects.toThrow(/OpenAI title error 400/)
  })
})
