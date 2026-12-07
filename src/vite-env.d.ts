/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_PORTAL?: string;
  readonly VITE_ADS?: string;
  readonly VITE_QA?: string;
  readonly VITE_BANNERS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
