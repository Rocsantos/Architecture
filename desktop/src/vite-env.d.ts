/// <reference types="vite/client" />

interface ImportMetaEnv {
    /** URL do backend NestJS. Padrão: http://localhost:3001 */
    readonly VITE_BACKEND_URL?: string;
}

interface ImportMeta {
    readonly env: ImportMetaEnv;
}
