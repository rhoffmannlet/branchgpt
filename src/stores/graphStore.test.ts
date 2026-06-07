import { describe, it, expect, beforeEach } from 'vitest'
import { useGraphStore } from './graphStore'
import { makeMessageImage } from '@/test/fixtures/graph'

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

describe('graphStore chat flow (T11)', () => {
  beforeEach(() => {
    resetStore()
  })

  it('append user + assistant y toggles isStreaming', () => {
    const { rootId } = useGraphStore.getState()

    useGraphStore.getState().setStreaming(true)
    expect(useGraphStore.getState().isStreaming).toBe(true)

    const userId = useGraphStore.getState().appendMessage(rootId, 'user', 'Hola')
    const assistantId = useGraphStore.getState().appendMessage(rootId, 'assistant', '')

    useGraphStore.getState().updateStreamingMessage(rootId, assistantId, 'Respuesta')
    useGraphStore.getState().setStreaming(false)

    const node = useGraphStore.getState().nodesById[rootId]
    expect(node.messages).toHaveLength(2)
    expect(node.messages[0].id).toBe(userId)
    expect(node.messages[0].content).toBe('Hola')
    expect(node.messages[1].content).toBe('Respuesta')
    expect(useGraphStore.getState().isStreaming).toBe(false)
  })
})

describe('graphStore branching (T12)', () => {
  beforeEach(() => {
    resetStore()
  })

  it('bifurcar cambia activeNodeId y pre-rellena draftInput', () => {
    const { rootId } = useGraphStore.getState()
    const msgId = useGraphStore.getState().appendMessage(rootId, 'assistant', 'texto para ramificar')

    const branchPoint = {
      messageId: msgId,
      startOffset: 0,
      endOffset: 5,
      selectedText: 'texto',
    }

    const newNodeId = useGraphStore.getState().createBranch(rootId, branchPoint)

    expect(newNodeId).toBeTruthy()
    expect(useGraphStore.getState().activeNodeId).toBe(newNodeId)
    expect(useGraphStore.getState().draftInput).toBe('texto')

    const child = useGraphStore.getState().nodesById[newNodeId]
    expect(child.parentId).toBe(rootId)
    expect(child.branchPoint).toEqual(branchPoint)
    expect(child.title).toBe('texto')
  })

  it('shouldGenerateTitle tras primer intercambio en rama hija', () => {
    const { rootId } = useGraphStore.getState()
    const msgId = useGraphStore.getState().appendMessage(rootId, 'assistant', 'contenido')
    const childId = useGraphStore.getState().createBranch(rootId, {
      messageId: msgId,
      startOffset: 0,
      endOffset: 5,
      selectedText: 'conte',
    })

    expect(useGraphStore.getState().shouldGenerateTitle(childId)).toBe(false)

    useGraphStore.getState().appendMessage(childId, 'user', 'hola')
    useGraphStore.getState().appendMessage(childId, 'assistant', 'respuesta')

    expect(useGraphStore.getState().shouldGenerateTitle(childId)).toBe(true)
    expect(useGraphStore.getState().shouldGenerateTitle(rootId)).toBe(false)
  })
})

describe('graphStore draft images (T16–T18)', () => {
  beforeEach(() => {
    resetStore()
  })

  it('removeDraftImage limpia tokens en draftInput', () => {
    const img = makeMessageImage('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')
    useGraphStore.getState().addDraftImages([img])
    useGraphStore.getState().setDraftInput(`hola @img:${img.id} fin`)

    useGraphStore.getState().removeDraftImage(img.id)

    expect(useGraphStore.getState().draftImages).toHaveLength(0)
    expect(useGraphStore.getState().draftInput).not.toContain(`@img:${img.id}`)
  })

  it('setActiveNode vacía draftImages sin borrar historial', () => {
    const { rootId } = useGraphStore.getState()
    const msgId = useGraphStore.getState().appendMessage(rootId, 'user', 'persistido')
    const childId = useGraphStore.getState().createBranch(rootId, {
      messageId: msgId,
      startOffset: 0,
      endOffset: 4,
      selectedText: 'pers',
    })

    useGraphStore.getState().addDraftImages([makeMessageImage('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb')])
    useGraphStore.getState().setActiveNode(rootId)

    expect(useGraphStore.getState().draftImages).toHaveLength(0)
    expect(useGraphStore.getState().nodesById[childId].messages).toHaveLength(0)
    expect(useGraphStore.getState().nodesById[rootId].messages).toHaveLength(1)
  })

  it('appendMessage persiste images en mensaje user', () => {
    const { rootId } = useGraphStore.getState()
    const img = makeMessageImage('cccccccc-cccc-cccc-cccc-cccccccccccc')
    useGraphStore.getState().appendMessage(rootId, 'user', 'con imagen', [img])

    const node = useGraphStore.getState().nodesById[rootId]
    expect(node.messages[0].images).toHaveLength(1)
    expect(node.messages[0].images?.[0].id).toBe(img.id)
  })
})

describe('graphStore image mode (T16–T18)', () => {
  beforeEach(() => {
    resetStore()
  })

  it('T16: setChatMode persiste; hydrate resetea a chat', () => {
    useGraphStore.getState().setChatMode('image')
    expect(useGraphStore.getState().chatMode).toBe('image')

    const state = useGraphStore.getState().getConversationState()
    useGraphStore.getState().hydrate(state)
    expect(useGraphStore.getState().chatMode).toBe('chat')
  })

  it('T17: appendMessage assistant con images las guarda', () => {
    const { rootId } = useGraphStore.getState()
    const img = makeMessageImage('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee')
    useGraphStore.getState().appendMessage(rootId, 'assistant', 'Imagen generada', [img])

    const msg = useGraphStore.getState().nodesById[rootId].messages[0]
    expect(msg.images).toHaveLength(1)
    expect(msg.images?.[0].id).toBe(img.id)
  })

  it('T18: updateMessage actualiza content e images', () => {
    const { rootId } = useGraphStore.getState()
    const msgId = useGraphStore.getState().appendMessage(rootId, 'assistant', '')
    const img = makeMessageImage('ffffffff-ffff-ffff-ffff-ffffffffffff')

    useGraphStore.getState().updateMessage(rootId, msgId, {
      content: 'Imagen generada',
      images: [img],
    })

    const msg = useGraphStore.getState().nodesById[rootId].messages[0]
    expect(msg.content).toBe('Imagen generada')
    expect(msg.images?.[0].id).toBe(img.id)
  })
})
