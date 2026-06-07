import { describe, it, expect } from 'vitest'
import { getPathToRoot, buildDisplayMessages, buildLlmContext } from './context'
import {
  makeMessage,
  makeMessageImage,
  makeNode,
  makeThreeLevelGraph,
} from '@/test/fixtures/graph'
import type { LlmMessage } from '@/types/llm'

function contentIncludes(msg: LlmMessage, text: string): boolean {
  return typeof msg.content === 'string' && msg.content.includes(text)
}

describe('getPathToRoot (T1)', () => {
  it('devuelve orden root→hoja en DAG de 3 niveles', () => {
    const { nodesById, rootId, midId, leafId } = makeThreeLevelGraph()
    const path = getPathToRoot(nodesById, leafId)
    expect(path.map((n) => n.id)).toEqual([rootId, midId, leafId])
  })
})

describe('buildDisplayMessages', () => {
  it('incluye mensajes ancestrales truncados en el punto de bifurcación', () => {
    const { nodesById, rootId, midId, leafId } = makeThreeLevelGraph()
    const display = buildDisplayMessages(nodesById, leafId)

    expect(display.map((m) => m.content)).toEqual(['root', 'mid', 'leaf msg'])
    expect(display.map((m) => m.nodeId)).toEqual([rootId, midId, leafId])
  })

  it('no incluye turnos del padre posteriores a la bifurcación', () => {
    const rootId = 'root'
    const childId = 'child'
    const anchorMsgId = 'anchor'

    const nodesById = {
      [rootId]: makeNode(rootId, null, [
        makeMessage('u1', 'user', 'antes'),
        makeMessage(anchorMsgId, 'assistant', 'punto de corte aquí'),
        makeMessage('u-after', 'user', 'turno nuevo en padre tras bifurcar'),
        makeMessage('a-after', 'assistant', 'respuesta nueva en padre'),
      ]),
      [childId]: makeNode(childId, rootId, [makeMessage('u2', 'user', 'hijo')], {
        branchPoint: {
          messageId: anchorMsgId,
          startOffset: 0,
          endOffset: 15,
          selectedText: 'punto de corte',
        },
      }),
    }

    const display = buildDisplayMessages(nodesById, childId)
    const contents = display.map((m) => m.content)

    expect(contents).toContain('antes')
    expect(contents.some((c) => c.startsWith('punto de corte'))).toBe(true)
    expect(contents).toContain('hijo')
    expect(contents).not.toContain('turno nuevo en padre tras bifurcar')
    expect(contents.some((c) => c.includes('respuesta nueva en padre'))).toBe(false)
  })
})

describe('buildLlmContext (T2)', () => {
  it('incluye mensajes de ancestros + nodo activo y trunca en branchPoint', () => {
    const rootId = 'root'
    const childId = 'child'
    const anchorMsgId = 'anchor'

    const nodesById = {
      [rootId]: makeNode(rootId, null, [
        makeMessage('u1', 'user', 'hola mundo'),
        makeMessage(anchorMsgId, 'assistant', 'respuesta larga del asistente'),
      ]),
      [childId]: makeNode(childId, rootId, [makeMessage('u2', 'user', 'rama nueva')], {
        branchPoint: {
          messageId: anchorMsgId,
          startOffset: 0,
          endOffset: 9,
          selectedText: 'respuesta',
        },
      }),
    }

    const context = buildLlmContext(nodesById, childId)
    const roles = context.map((m) => m.role)
    const contents = context.filter((m) => m.role !== 'system').map((m) => m.content)

    expect(roles[0]).toBe('system')
    expect(contents).toContain('hola mundo')
    expect(contents).toContain('respuesta')
    expect(contents).toContain('rama nueva')
    expect(context.some((m) => contentIncludes(m, 'larga del asistente'))).toBe(false)
  })
})

describe('buildLlmContext (T3)', () => {
  it('no incluye turnos del padre posteriores a la bifurcación', () => {
    const rootId = 'root'
    const childId = 'child'
    const anchorMsgId = 'anchor'

    const nodesById = {
      [rootId]: makeNode(rootId, null, [
        makeMessage('u1', 'user', 'antes'),
        makeMessage(anchorMsgId, 'assistant', 'punto de corte aquí'),
        makeMessage('u-after', 'user', 'turno nuevo en padre tras bifurcar'),
        makeMessage('a-after', 'assistant', 'respuesta nueva en padre'),
      ]),
      [childId]: makeNode(childId, rootId, [makeMessage('u2', 'user', 'hijo')], {
        branchPoint: {
          messageId: anchorMsgId,
          startOffset: 0,
          endOffset: 15,
          selectedText: 'punto de corte',
        },
      }),
    }

    const context = buildLlmContext(nodesById, childId)
    const userContents = context.filter((m) => m.role === 'user').map((m) => m.content)

    expect(userContents).toContain('antes')
    expect(userContents).toContain('hijo')
    expect(userContents).not.toContain('turno nuevo en padre tras bifurcar')
    expect(context.some((m) => contentIncludes(m, 'respuesta nueva en padre'))).toBe(false)
  })
})

describe('buildDisplayMessages con imágenes (T12–T13)', () => {
  const img1 = makeMessageImage('img-1', 'one.png')
  const img2 = makeMessageImage('img-2', 'two.png')

  it('mensaje ancla: texto truncado + images completas en rama hija', () => {
    const rootId = 'root'
    const childId = 'child'
    const anchorId = 'anchor'

    const nodesById = {
      [rootId]: makeNode(rootId, null, [
        makeMessage('u1', 'user', 'antes'),
        makeMessage(anchorId, 'user', 'texto con imágenes adjuntas', [img1, img2]),
      ]),
      [childId]: makeNode(childId, rootId, [makeMessage('u2', 'user', 'hijo')], {
        branchPoint: {
          messageId: anchorId,
          startOffset: 0,
          endOffset: 5,
          selectedText: 'texto',
        },
      }),
    }

    const display = buildDisplayMessages(nodesById, childId)
    const anchor = display.find((m) => m.messageId === anchorId)
    expect(anchor?.content).toBe('texto')
    expect(anchor?.images).toHaveLength(2)
    expect(anchor?.images?.map((i) => i.id)).toEqual(['img-1', 'img-2'])
  })

  it('ancla solo-imágenes: mensaje presente con todas las imágenes', () => {
    const rootId = 'root'
    const childId = 'child'
    const anchorId = 'anchor'

    const nodesById = {
      [rootId]: makeNode(rootId, null, [
        makeMessage(anchorId, 'user', '', [img1, img2]),
      ]),
      [childId]: makeNode(childId, rootId, [makeMessage('u2', 'user', 'hijo')], {
        branchPoint: {
          messageId: anchorId,
          startOffset: 0,
          endOffset: 0,
          selectedText: '',
        },
      }),
    }

    const display = buildDisplayMessages(nodesById, childId)
    const anchor = display.find((m) => m.messageId === anchorId)
    expect(anchor).toBeDefined()
    expect(anchor?.images).toHaveLength(2)
  })
})

describe('buildLlmContext multimodal (T14–T15)', () => {
  it('emite content multipart para user con images', () => {
    const rootId = 'root'
    const img = makeMessageImage('img-1')
    const nodesById = {
      [rootId]: makeNode(rootId, null, [
        makeMessage('u1', 'user', 'mira esto', [img]),
      ]),
    }

    const context = buildLlmContext(nodesById, rootId)
    const userMsg = context.find((m) => m.role === 'user')
    expect(userMsg).toBeDefined()
    expect(Array.isArray(userMsg?.content)).toBe(true)
  })

  it('rama sin imágenes: comportamiento idéntico a tests legacy', () => {
    const { nodesById, leafId } = makeThreeLevelGraph()
    const context = buildLlmContext(nodesById, leafId)
    const nonSystem = context.filter((m) => m.role !== 'system')
    expect(nonSystem.every((m) => typeof m.content === 'string')).toBe(true)
    expect(nonSystem.map((m) => m.content)).toEqual(['root', 'mid', 'leaf msg'])
  })
})

describe('buildLlmContext assistant images (T19–T21)', () => {
  it('T19: multipart para assistant con images', () => {
    const rootId = 'root'
    const img1 = makeMessageImage('asst-1', 'gen1.png')
    const img2 = makeMessageImage('asst-2', 'gen2.png')
    const nodesById = {
      [rootId]: makeNode(rootId, null, [
        makeMessage('a1', 'assistant', 'dos imágenes', [img1, img2]),
      ]),
    }

    const context = buildLlmContext(nodesById, rootId)
    const asst = context.find((m) => m.role === 'assistant')
    expect(Array.isArray(asst?.content)).toBe(true)
    const parts = asst?.content as { type: string }[]
    const imageParts = parts.filter((p) => p.type === 'image_url')
    expect(imageParts).toHaveLength(2)
  })

  it('T20: orden imágenes assistant = orden en images[]', () => {
    const rootId = 'root'
    const img1 = makeMessageImage('order-1', 'one.png', 'data:image/png;base64,order-1')
    const img2 = makeMessageImage('order-2', 'two.png', 'data:image/png;base64,order-2')
    const nodesById = {
      [rootId]: makeNode(rootId, null, [
        makeMessage('a1', 'assistant', 'orden', [img1, img2]),
      ]),
    }

    const context = buildLlmContext(nodesById, rootId)
    const asst = context.find((m) => m.role === 'assistant')
    const parts = asst?.content as { type: string; image_url?: { url: string } }[]
    const urls = parts.filter((p) => p.type === 'image_url').map((p) => p.image_url?.url)
    expect(urls[0]).toContain('order-1')
    expect(urls[1]).toContain('order-2')
  })

  it('T21: rama con ancla assistant con imágenes incluye images completas', () => {
    const rootId = 'root'
    const childId = 'child'
    const anchorId = 'anchor'
    const img = makeMessageImage('branch-asst')

    const nodesById = {
      [rootId]: makeNode(rootId, null, [
        makeMessage(anchorId, 'assistant', 'imagen en ancla', [img]),
      ]),
      [childId]: makeNode(childId, rootId, [makeMessage('u2', 'user', 'hijo')], {
        branchPoint: {
          messageId: anchorId,
          startOffset: 0,
          endOffset: 6,
          selectedText: 'imagen',
        },
      }),
    }

    const display = buildDisplayMessages(nodesById, childId)
    const anchor = display.find((m) => m.messageId === anchorId)
    expect(anchor?.images).toHaveLength(1)
    expect(anchor?.images?.[0].id).toBe('branch-asst')
  })
})
