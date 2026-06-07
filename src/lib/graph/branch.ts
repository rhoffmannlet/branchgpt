import type { BranchPoint, GraphNode } from '@/types/graph'
import { provisionalTitleFromText } from '@/lib/llm/title'
import { generateId } from '@/lib/utils/id'

export interface CreateBranchInput {
  parentId: string
  branchPoint: BranchPoint
  position?: { x: number; y: number }
}

export function createBranchNode(input: CreateBranchInput): GraphNode {
  return {
    id: generateId(),
    parentId: input.parentId,
    messages: [],
    branchPoint: input.branchPoint,
    title: provisionalTitleFromText(input.branchPoint.selectedText),
    position: input.position,
  }
}
