import { describe, it, expect } from 'vitest'
import {
  buildImageGenRequest,
  serializeDisplayTurn,
  truncatePrompt,
  MAX_IMAGE_GEN_REFS,
  MAX_IMAGE_GEN_PROMPT_CHARS,
} from './imageGenRequest'
import { buildDisplayMessages } from '@/lib/graph/context'
import {
  makeMessage,
  makeMessageImage,
  makeNode,
  makeAssistantImageMessage,
} from '@/test/fixtures/graph'

const FINAL_BLOCK =
  '---\nGenerate or edit the image according to the user\'s latest request above.'

describe('imageGenRequest (T1–T10)', () => {
  it('T1: serializa turnos user/assistant con prefijos y texto', () => {
    const rootId = 'root'
    const nodesById = {
      [rootId]: makeNode(rootId, null, [
        makeMessage('u1', 'user', 'un gato'),
        makeMessage('a1', 'assistant', 'Imagen generada'),
        makeMessage('u2', 'user', 'más oscuro'),
      ]),
    }

    const req = buildImageGenRequest(nodesById, rootId)
    expect(req.prompt).toContain('User: un gato')
    expect(req.prompt).toContain('Assistant: Imagen generada')
    expect(req.prompt).toContain('User: más oscuro')
    expect(req.prompt).toContain(FINAL_BLOCK)
  })

  it('T2: user con imágenes → anotaciones [reference image #N]', () => {
    const img = makeMessageImage('ref-1')
    const rootId = 'root'
    const nodesById = {
      [rootId]: makeNode(rootId, null, [
        makeMessage('u1', 'user', 'referencia', [img]),
      ]),
    }

    const req = buildImageGenRequest(nodesById, rootId)
    expect(req.prompt).toContain('[reference image #1]')
    expect(req.referenceImages).toHaveLength(1)
    expect(req.referenceImages[0].id).toBe('ref-1')
  })

  it('T3: assistant con imágenes → [generated image #N]', () => {
    const rootId = 'root'
    const nodesById = {
      [rootId]: makeNode(rootId, null, [
        makeAssistantImageMessage('a1', 'Imagen generada', 'gen-1'),
        makeMessage('u2', 'user', 'refinar'),
      ]),
    }

    const req = buildImageGenRequest(nodesById, rootId)
    expect(req.prompt).toContain('[generated image #')
    expect(req.endpoint).toBe('edits')
  })

  it('T4: tokens @img en user respetan orden de refs', () => {
    const img1 = makeMessageImage('11111111-1111-1111-1111-111111111111')
    const img2 = makeMessageImage('22222222-2222-2222-2222-222222222222')
    const rootId = 'root'
    const nodesById = {
      [rootId]: makeNode(rootId, null, [
        makeMessage(
          'u1',
          'user',
          `@img:${img1.id} y @img:${img2.id}`,
          [img1, img2],
        ),
      ]),
    }

    const req = buildImageGenRequest(nodesById, rootId)
    expect(req.referenceImages.map((i) => i.id)).toEqual([img1.id, img2.id])
    expect(req.prompt).toContain('[reference image #1]')
    expect(req.prompt).toContain('[reference image #2]')
  })

  it('T5: sin imágenes → generations y referenceImages vacío', () => {
    const rootId = 'root'
    const nodesById = {
      [rootId]: makeNode(rootId, null, [makeMessage('u1', 'user', 'un paisaje')]),
    }

    const req = buildImageGenRequest(nodesById, rootId)
    expect(req.endpoint).toBe('generations')
    expect(req.referenceImages).toHaveLength(0)
  })

  it('T6: adjunto user en turno actual → edits', () => {
    const img = makeMessageImage('draft-1')
    const rootId = 'root'
    const nodesById = {
      [rootId]: makeNode(rootId, null, [
        makeMessage('u1', 'user', 'edita esto', [img]),
      ]),
    }

    const req = buildImageGenRequest(nodesById, rootId)
    expect(req.endpoint).toBe('edits')
    expect(req.referenceImages[0].id).toBe('draft-1')
  })

  it('T7: sin adjunto actual pero última assistant con imagen → edits', () => {
    const rootId = 'root'
    const nodesById = {
      [rootId]: makeNode(rootId, null, [
        makeAssistantImageMessage('a1', 'Imagen generada', 'gen-prev'),
        makeMessage('u2', 'user', 'hazlo más oscuro'),
      ]),
    }

    const req = buildImageGenRequest(nodesById, rootId)
    expect(req.endpoint).toBe('edits')
    expect(req.referenceImages.some((i) => i.id === 'gen-prev')).toBe(true)
  })

  it('T8: más de 16 imágenes → cap 16 con prioridad turno actual', () => {
    const rootId = 'root'
    const currentImages = Array.from({ length: 3 }, (_, i) =>
      makeMessageImage(`current-${i}`),
    )
    const oldImages = Array.from({ length: 20 }, (_, i) =>
      makeMessageImage(`old-${i}`),
    )

    const messages = [
      ...oldImages.map((img, i) => makeMessage(`old-u-${i}`, 'user', `msg ${i}`, [img])),
      makeMessage('u-current', 'user', 'actual', currentImages),
    ]

    const nodesById = { [rootId]: makeNode(rootId, null, messages) }
    const req = buildImageGenRequest(nodesById, rootId)

    expect(req.referenceImages).toHaveLength(MAX_IMAGE_GEN_REFS)
    expect(req.referenceImages.slice(0, 3).every((i) => i.id.startsWith('current-'))).toBe(
      true,
    )
  })

  it('T9: prompt >32k trunca turnos antiguos', () => {
    const longText = 'x'.repeat(5000)
    const lines = Array.from({ length: 10 }, () => `User: ${longText}`)
    const { lines: truncated, truncated: wasTruncated } = truncatePrompt(
      lines,
      MAX_IMAGE_GEN_PROMPT_CHARS,
    )

    const prompt = [...truncated, FINAL_BLOCK].join('\n')
    expect(wasTruncated).toBe(true)
    expect(prompt.length).toBeLessThanOrEqual(MAX_IMAGE_GEN_PROMPT_CHARS)
    expect(prompt).toContain(FINAL_BLOCK)
  })

  it('T10: incluye bloque final de instrucción', () => {
    const rootId = 'root'
    const nodesById = {
      [rootId]: makeNode(rootId, null, [makeMessage('u1', 'user', 'test')]),
    }
    const req = buildImageGenRequest(nodesById, rootId)
    expect(req.prompt.endsWith(FINAL_BLOCK) || req.prompt.includes(FINAL_BLOCK)).toBe(true)
  })
})

describe('serializeDisplayTurn', () => {
  it('solo imágenes user sin texto', () => {
    const img = makeMessageImage('solo-img')
    const display = buildDisplayMessages(
      {
        root: makeNode('root', null, [makeMessage('u1', 'user', '', [img])]),
      },
      'root',
    )
    const refMap = new Map([[img.id, 1]])
    const line = serializeDisplayTurn(display[0], refMap)
    expect(line).toContain('User:')
    expect(line).toContain('[reference image #1]')
  })
})
