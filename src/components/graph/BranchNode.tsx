import { memo } from 'react'
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react'

export interface BranchNodeData extends Record<string, unknown> {
  title: string
  isActive: boolean
  messageCount: number
}

type BranchFlowNode = Node<BranchNodeData, 'branch'>

function BranchNodeComponent({ data }: NodeProps<BranchFlowNode>) {
  const nodeData = data
  return (
    <div className={`branch-node ${nodeData.isActive ? 'active' : ''}`}>
      <Handle type="target" position={Position.Top} />
      <div className="branch-node-title" title={nodeData.title}>
        {nodeData.title}
      </div>
      <div className="branch-node-meta">{nodeData.messageCount} mensajes</div>
      <Handle type="source" position={Position.Bottom} />
    </div>
  )
}

export const BranchNode = memo(BranchNodeComponent)
