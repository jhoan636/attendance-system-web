/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL base de la API, sin barra final (por ejemplo `https://api.ejemplo.com`). */
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
