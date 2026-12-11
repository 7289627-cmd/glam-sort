import { defineConfig, loadEnv, type Plugin } from 'vite';

type Portal = 'crazygames' | 'standalone' | 'mobile';

const CRAZYGAMES_SDK_URL = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';

function readVar(key: string, env: Readonly<Record<string, string>>, fallback: string): string {
  const fromProc = process.env[key];
  if (fromProc !== undefined && fromProc !== '') return fromProc;
  const fromEnv = env[key];
  if (fromEnv !== undefined && fromEnv !== '') return fromEnv;
  return fallback;
}

function resolvePortal(mode: string, env: Readonly<Record<string, string>>): Portal {
  const raw = readVar('VITE_PORTAL', env, mode).toLowerCase();
  if (raw === 'mobile') return 'mobile';
  return raw.startsWith('crazygames') ? 'crazygames' : 'standalone';
}

function portalSdkPlugin(portal: Portal): Plugin {
  return {
    name: 'busted-portal-sdk',
    transformIndexHtml: {
      order: 'pre',
      handler() {
        if (portal !== 'crazygames') return [];
        return [{ tag: 'script', attrs: { src: CRAZYGAMES_SDK_URL }, injectTo: 'head' }];
      },
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const portal = resolvePortal(mode, env);
  const ads = readVar('VITE_ADS', env, mode === 'crazygames' ? 'on' : 'off').toLowerCase();
  const qa = readVar('VITE_QA', env, mode === 'development' || mode === 'qa' ? '1' : '0');
  const banners = readVar('VITE_BANNERS', env, 'off').toLowerCase();

  return {
    base: './',
    plugins: [portalSdkPlugin(portal)],
    define: {
      'import.meta.env.VITE_PORTAL': JSON.stringify(portal),
      'import.meta.env.VITE_ADS': JSON.stringify(ads),
      'import.meta.env.VITE_QA': JSON.stringify(qa),
      'import.meta.env.VITE_BANNERS': JSON.stringify(banners),
    },
    server: { port: 4173, allowedHosts: true },
    preview: { port: 4174, allowedHosts: true },
    build: {
      outDir: 'dist',
      assetsInlineLimit: 8192,
      minify: 'esbuild',
      sourcemap: false,
      target: 'es2020',
    },
  };
});
