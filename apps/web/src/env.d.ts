interface ViteImportMetaEnv {
  readonly PORTLESS_URL_API?: string;
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env?: ViteImportMetaEnv;
}

declare module '*?url' {
  const url: string;
  export default url;
}
