import { defineConfig, loadEnv, type Plugin } from 'vite';

type Portal = 'crazygames' | 'standalone';

const CRAZYGAMES_SDK_URL = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';

function resolvePortal(mode: string, env: Record<string, string>): Portal {
  const raw = (process.env.VITE_PORTAL || env.VITE_PORTAL || mode || '').toLowerCase();
  if (raw.startsWith('crazygames')) return 'crazygames';
  return 'standalone';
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
  const ads = (process.env.VITE_ADS || env.VITE_ADS || (mode === 'crazygames' ? 'on' : 'off')).toLowerCase();
  const qa = (process.env.VITE_QA || env.VITE_QA || (mode === 'development' || mode === 'qa' ? '1' : '0'));
  const banners = (process.env.VITE_BANNERS || env.VITE_BANNERS || 'off').toLowerCase();

  return {
    base: './',
    plugins: [portalSdkPlugin(portal)],
    define: {
      'import.meta.env.VITE_PORTAL': JSON.stringify(portal),
      'import.meta.env.VITE_ADS': JSON.stringify(ads),
      'import.meta.env.VITE_QA': JSON.stringify(qa),
      'import.meta.env.VITE_BANNERS': JSON.stringify(banners),
    },
    server: {
      port: 4173,
      allowedHosts: true,
    },
    preview: {
      port: 4174,
      allowedHosts: true,
    },
    build: {
      outDir: 'dist',
      assetsInlineLimit: 8192,
      minify: 'esbuild',
      sourcemap: false,
      target: 'es2020',
    },
  };
});
