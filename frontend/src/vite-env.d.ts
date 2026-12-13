/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Public base URL of the Symfony API, e.g. http://127.0.0.1:8000 (no trailing slash). */
  readonly VITE_API_URL: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
