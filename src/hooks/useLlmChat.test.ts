import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useLlmChat } from './useLlmChat'
import { useGraphStore } from '@/stores/graphStore'
import { makeMessageImage } from '@/test/fixtures/graph'

vi.mock('@/lib/llm/config', () => ({
  isApiKeyConfigured: () => true,
}))

vi.mock('@/lib/llm', () => ({
  chatCompletionStream: vi.fn((_ctx, callbacks) => {
    callbacks.onDone()
    return Promise.resolve()
  }),
  generateTitleCompletion: vi.fn(),
}))

const imageGenerate = vi.fn()
const imageEdit = vi.fn()

vi.mock('@/lib/images/openaiImages', () => ({
  imageGenerate: (...args: unknown[]) => imageGenerate(...args),
  imageEdit: (...args: unknown[]) => imageEdit(...args),
}))

function resetStore() {
  useGraphStore.setState({
    nodesById: {},
    rootId: '',
    activeNodeId: '',
    draftInput: '',
    draftImages: [],
    chatMode: 'chat',
    isStreaming: false,
    titleGeneratedFor: new Set(),
    hydrated: false,
  })
  useGraphStore.getState().initConversation()
}

describe('useLlmChat con imágenes (T26, T32)', () => {
  beforeEach(() => {
    resetStore()
    imageGenerate.mockReset()
    imageEdit.mockReset()
  })

  it('envío con imágenes llama appendMessage con images y limpia draft', async () => {
    const img = makeMessageImage('33333333-3333-3333-3333-333333333333')
    const { rootId } = useGraphStore.getState()
    useGraphStore.getState().addDraftImages([img])
    useGraphStore.getState().setDraftInput(`@img:${img.id}`)

    const { result } = renderHook(() => useLlmChat())

    await act(async () => {
      await result.current.sendMessage('', [img])
    })

    const node = useGraphStore.getState().nodesById[rootId]
    expect(node.messages[0].images).toHaveLength(1)
    expect(node.messages[0].images?.[0].id).toBe(img.id)
    expect(useGraphStore.getState().draftImages).toHaveLength(0)
    expect(useGraphStore.getState().draftInput).toBe('')
  })

  it('T32: modo chat no invoca openaiImages', async () => {
    const { result } = renderHook(() => useLlmChat())

    await act(async () => {
      await result.current.sendMessage('hola')
    })

    expect(imageGenerate).not.toHaveBeenCalled()
    expect(imageEdit).not.toHaveBeenCalled()
  })
})
