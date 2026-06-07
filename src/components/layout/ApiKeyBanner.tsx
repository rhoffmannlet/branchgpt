import { isApiKeyConfigured } from '@/lib/llm/config'

export function ApiKeyBanner() {
  const configured = isApiKeyConfigured()

  return (
    <div className={`api-key-banner ${configured ? 'configured' : 'missing'}`} role="status">
      {configured ? (
        <span>API key configurada</span>
      ) : (
        <span>
          API key no configurada — copia <code>.env.example</code> a <code>.env</code> y define{' '}
          <code>VITE_OPENAI_API_KEY</code>
        </span>
      )}
    </div>
  )
}
