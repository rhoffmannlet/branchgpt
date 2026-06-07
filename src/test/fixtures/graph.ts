import type { GraphNode, Message, MessageImage } from '@/types/graph'

export const MIN_PNG_DATA_URL = 'data:image/png;base64,iVBORw0KGgo='

export function makeMessageImage(
  id: string,
  name = 'test.png',
  dataUrl = MIN_PNG_DATA_URL,
): MessageImage {
  return { id, name, dataUrl }
}

export function makeMessage(
  id: string,
  role: Message['role'],
  content: string,
  images?: MessageImage[],
): Message {
  return {
    id,
    role,
    content,
    createdAt: 1,
    ...(images?.length ? { images } : {}),
  }
}

export function makeAssistantImageMessage(
  id: string,
  content = 'Imagen generada',
  imageId = 'gen-img-1',
): Message {
  return makeMessage(id, 'assistant', content, [
    makeMessageImage(imageId, 'generated.png'),
  ])
}

export function makeNode(
  id: string,
  parentId: string | null,
  messages: Message[] = [],
  extra: Partial<GraphNode> = {},
): GraphNode {
  return { id, parentId, messages, ...extra }
}

/** DAG de 3 niveles: root → mid → leaf */
export function makeThreeLevelGraph(): {
  nodesById: Record<string, GraphNode>
  rootId: string
  midId: string
  leafId: string
} {
  const rootId = 'root'
  const midId = 'mid'
  const leafId = 'leaf'

  const nodesById: Record<string, GraphNode> = {
    [rootId]: makeNode(rootId, null, [makeMessage('m1', 'user', 'root msg')], {
      title: 'Raíz',
    }),
    [midId]: makeNode(
      midId,
      rootId,
      [makeMessage('m2', 'assistant', 'mid msg')],
      {
        title: 'Mid',
        branchPoint: {
          messageId: 'm1',
          startOffset: 0,
          endOffset: 4,
          selectedText: 'root',
        },
      },
    ),
    [leafId]: makeNode(
      leafId,
      midId,
      [makeMessage('m3', 'user', 'leaf msg')],
      {
        title: 'Leaf',
        branchPoint: {
          messageId: 'm2',
          startOffset: 0,
          endOffset: 3,
          selectedText: 'mid',
        },
      },
    ),
  }

  return { nodesById, rootId, midId, leafId }
}
