import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ContextDebugModal } from './ContextDebugModal'
import { makeThreeLevelGraph } from '@/test/fixtures/graph'

describe('ContextDebugModal', () => {
  it('muestra la ruta y mensajes del contexto LLM', () => {
    const { nodesById, leafId } = makeThreeLevelGraph()

    render(
      <ContextDebugModal
        open
        nodesById={nodesById}
        activeNodeId={leafId}
        onClose={() => {}}
      />,
    )

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText(/Raíz → Mid → Leaf/)).toBeInTheDocument()
    expect(screen.getByText('leaf msg')).toBeInTheDocument()
    expect(screen.getByText('system')).toBeInTheDocument()
  })

  it('no renderiza cuando está cerrado', () => {
    const { nodesById, leafId } = makeThreeLevelGraph()

    render(
      <ContextDebugModal
        open={false}
        nodesById={nodesById}
        activeNodeId={leafId}
        onClose={() => {}}
      />,
    )

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
