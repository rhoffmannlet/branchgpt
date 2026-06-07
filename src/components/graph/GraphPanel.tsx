import { useCallback, useEffect, useMemo } from 'react'
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type NodeTypes,
  type NodeMouseHandler,
  type OnNodeDrag,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useGraphStore } from '@/stores/graphStore'
import { useUiStore } from '@/stores/uiStore'
import { toReactFlowEdges, toReactFlowNodes } from '@/stores/selectors'
import { BranchNode } from './BranchNode'
import { GraphControls } from './GraphControls'

const nodeTypes: NodeTypes = { branch: BranchNode }

function FitViewOnMount() {
  const { fitView } = useReactFlow()

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      fitView({ padding: 0.12, duration: 0 })
    })
    return () => cancelAnimationFrame(id)
  }, [fitView])

  return null
}

export function GraphPanel() {
  const nodesById = useGraphStore((s) => s.nodesById)
  const activeNodeId = useGraphStore((s) => s.activeNodeId)
  const setActiveNode = useGraphStore((s) => s.setActiveNode)
  const updateNodePosition = useGraphStore((s) => s.updateNodePosition)
  const deleteNode = useGraphStore((s) => s.deleteNode)
  const rootId = useGraphStore((s) => s.rootId)
  const panelLayout = useUiStore((s) => s.panelLayout)
  const setPanelLayout = useUiStore((s) => s.setPanelLayout)

  const derivedNodes = useMemo(
    () => toReactFlowNodes(nodesById, activeNodeId),
    [nodesById, activeNodeId],
  )
  const derivedEdges = useMemo(() => toReactFlowEdges(nodesById), [nodesById])

  const [nodes, setNodes, onNodesChange] = useNodesState(derivedNodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(derivedEdges)

  useEffect(() => {
    setNodes((current) => {
      const currentById = new Map(current.map((node) => [node.id, node]))
      return derivedNodes.map((node) => {
        const existing = currentById.get(node.id)
        if (existing?.dragging) {
          return { ...node, position: existing.position, dragging: true }
        }
        return node
      })
    })
  }, [derivedNodes, setNodes])

  useEffect(() => {
    setEdges(derivedEdges)
  }, [derivedEdges, setEdges])

  const onNodeClick: NodeMouseHandler = useCallback(
    (_event, node) => setActiveNode(node.id),
    [setActiveNode],
  )

  const onNodeDragStop: OnNodeDrag = useCallback(
    (_event, node) => {
      updateNodePosition(node.id, node.position)
    },
    [updateNodePosition],
  )

  const handleDeleteActive = () => {
    if (activeNodeId && activeNodeId !== rootId) {
      deleteNode(activeNodeId)
    }
  }

  return (
    <div className="graph-panel">
      <div className="graph-controls">
        <GraphControls />
        {panelLayout === 'graph-only' && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setPanelLayout('split')}
            aria-label="Ver chat y restaurar vista dividida"
          >
            Ver chat
          </button>
        )}
      </div>
      {activeNodeId !== rootId && (
        <button type="button" className="btn btn-danger btn-sm" onClick={handleDeleteActive}>
          Borrar rama activa
        </button>
      )}
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={onNodeClick}
        onNodeDragStop={onNodeDragStop}
        nodesDraggable
        fitView
        minZoom={0.3}
        maxZoom={2}
        proOptions={{ hideAttribution: true }}
      >
        <FitViewOnMount />
        <Background />
        <Controls />
        <MiniMap />
      </ReactFlow>
    </div>
  )
}
