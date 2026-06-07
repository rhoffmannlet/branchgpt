/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_OPENAI_API_KEY: string
  readonly VITE_OPENAI_MODEL: string
  readonly VITE_OPENAI_TITLE_MODEL: string
  readonly VITE_OPENAI_REASONING_EFFORT: string
  readonly VITE_OPENAI_IMAGE_MODEL?: string
  readonly VITE_OPENAI_IMAGE_SIZE?: string
  readonly VITE_OPENAI_IMAGE_QUALITY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
