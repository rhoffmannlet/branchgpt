import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useImageGen } from './useImageGen'
import { useGraphStore } from '@/stores/graphStore'
import { MIN_PNG_DATA_URL } from '@/test/fixtures/graph'

const { isImageGenConfiguredMock } = vi.hoisted(() => ({
  isImageGenConfiguredMock: vi.fn(() => true),
}))

vi.mock('@/lib/llm/config', () => ({
  isImageGenConfigured: () => isImageGenConfiguredMock(),
}))

const imageGenerate = vi.fn()
const imageEdit = vi.fn()

vi.mock('@/lib/images/openaiImages', () => ({
  imageGenerate: (...args: unknown[]) => imageGenerate(...args),
  imageEdit: (...args: unknown[]) => imageEdit(...args),
  toMessageImage: (result: { dataUrl: string }) => ({
    id: 'generated-id',
    name: 'generated.png',
    dataUrl: result.dataUrl,
  }),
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

describe('useImageGen (T22–T24)', () => {
  beforeEach(() => {
    resetStore()
    isImageGenConfiguredMock.mockReturnValue(true)
    imageGenerate.mockReset()
    imageEdit.mockReset()
    imageGenerate.mockResolvedValue({ dataUrl: MIN_PNG_DATA_URL })
    imageEdit.mockResolvedValue({ dataUrl: MIN_PNG_DATA_URL })
  })

  it('T22: append user+assistant, setStreaming, updateMessage con imagen', async () => {
    const { rootId } = useGraphStore.getState()
    const { result } = renderHook(() => useImageGen())

    await act(async () => {
      await result.current.sendImageRequest('un gato')
    })

    const node = useGraphStore.getState().nodesById[rootId]
    expect(node.messages).toHaveLength(2)
    expect(node.messages[0].role).toBe('user')
    expect(node.messages[1].role).toBe('assistant')
    expect(node.messages[1].images).toHaveLength(1)
    expect(node.messages[1].content).toBe('un gato')
    expect(useGraphStore.getState().isStreaming).toBe(false)
    expect(imageGenerate).toHaveBeenCalled()
  })

  it('T23: error API → burbuja ⚠️ Error y setStreaming(false)', async () => {
    imageGenerate.mockRejectedValue(new Error('fallo de red'))
    const { rootId } = useGraphStore.getState()
    const { result } = renderHook(() => useImageGen())

    await act(async () => {
      await result.current.sendImageRequest('test')
    })

    const assistant = useGraphStore.getState().nodesById[rootId].messages[1]
    expect(assistant.content).toContain('⚠️ Error')
    expect(useGraphStore.getState().isStreaming).toBe(false)
  })

  it('T24: no envía si isStreaming', async () => {
    useGraphStore.getState().setStreaming(true)
    const { rootId } = useGraphStore.getState()
    const { result } = renderHook(() => useImageGen())

    await act(async () => {
      await result.current.sendImageRequest('test')
    })

    expect(useGraphStore.getState().nodesById[rootId].messages).toHaveLength(0)
    expect(imageGenerate).not.toHaveBeenCalled()
  })

  it('T24: no envía si sin API key', async () => {
    isImageGenConfiguredMock.mockReturnValue(false)
    const { rootId } = useGraphStore.getState()
    const { result } = renderHook(() => useImageGen())

    await act(async () => {
      await result.current.sendImageRequest('test')
    })

    expect(useGraphStore.getState().nodesById[rootId].messages).toHaveLength(0)
    expect(imageGenerate).not.toHaveBeenCalled()
  })
})
