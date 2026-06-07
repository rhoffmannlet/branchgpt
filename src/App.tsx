import { useRef, useEffect } from 'react'
import { AppLayout } from '@/components/layout/AppLayout'
import { usePersistence } from '@/hooks/usePersistence'
import { useConversationSession } from '@/hooks/useConversationSession'
import { useGraphStore } from '@/stores/graphStore'

function App() {
  const flushSaveRef = useRef<(() => Promise<void>) | null>(null)
  const session = useConversationSession(flushSaveRef)
  const { flushSave } = usePersistence(session.activeId)

  useEffect(() => {
    flushSaveRef.current = flushSave
  }, [flushSave])

  const hydrated = useGraphStore((s) => s.hydrated)

  if (session.isBootstrapping || !hydrated) {
    return (
      <div className="app-loading" style={{ padding: '2rem', textAlign: 'center' }}>
        Cargando conversación…
      </div>
    )
  }

  return <AppLayout session={session} />
}

export default App
