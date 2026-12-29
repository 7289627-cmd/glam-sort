import { readFileSync } from 'node:fs';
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
    name: 'glam-portal-sdk',
    transformIndexHtml: {
      order: 'pre',
      handler() {
        if (portal === 'mobile') return [];
        if (portal === 'standalone')
          return [{ tag: 'link', attrs: { rel: 'icon', href: './items/crown.webp' }, injectTo: 'head' }];
        return [{ tag: 'script', attrs: { src: CRAZYGAMES_SDK_URL }, injectTo: 'body-prepend' }];
      },
    },
  };
}

function seasonPlugin(winter: boolean): Plugin {
  return {
    name: 'glam-season',
    // The first picture drawn, before the game loads, has to match the season too.
    transformIndexHtml: (html) =>
      winter
        ? html
            .replace('<html lang="en">', '<html lang="en" data-season="winter">')
            .replaceAll('./ui/bg-', './ui/winter-')
            // The winter styles pick the backdrop by this rule. The same one here, or both pictures get loaded.
            .replace('(min-aspect-ratio: 6/5)', '(min-width: 761px) and (min-aspect-ratio: 111/100)')
        : html,
  };
}

/** Names the game's own code and styles in the page, so a phone asks for them at once and not one after the other. */
function earlyCodePlugin(online: boolean): Plugin {
  return {
    name: 'glam-early-code',
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        if (!online) return [];
        const files = Object.keys(ctx.bundle ?? {});
        const code = files.filter((f) => /cg-app-.*\.js$/.test(f));
        const styles = files.filter((f) => /styles-cg-.*\.css$/.test(f));
        return [
          ...styles.map((f) => ({ rel: 'stylesheet', href: `./${f}` })),
          ...code.map((f) => ({ rel: 'modulepreload', href: `./${f}` })),
        ].map((link) => ({ tag: 'link', attrs: { ...link, crossorigin: true }, injectTo: 'head' as const }));
      },
    },
  };
}

/** Browsers draw nothing while a style file or a script in the head is on its way. In the body only what follows waits. */
function firstColorPlugin(online: boolean): Plugin {
  return {
    name: 'glam-first-color',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        // Elsewhere the second style file is added to the head later, and would lose to a first one in the body.
        if (!online) return html;
        const styles = html.match(/<link rel="stylesheet"[^>]*>/g) ?? [];
        const rest = styles.reduce((page, link) => page.replace(link, ''), html);
        return rest.replace('<body>', ['<body>', ...styles].join('\n    '));
      },
    },
  };
}

/** Work by others inside the iPhone and Android apps. Their licences ask for their text to travel along. */
const INSIDE_THE_APPS = [
  '@capacitor/core',
  '@capacitor/ios',
  '@capacitor/android',
  '@capacitor-community/admob',
  '@webview-native-ui/engine',
  '@fontsource/playfair-display',
];
const licences = (): string =>
  INSIDE_THE_APPS.map((name) => `${name}\n\n${readFileSync(`node_modules/${name}/LICENSE`, 'utf8').trim()}\n`).join(
    `\n${'-'.repeat(72)}\n\n`,
  );

function phonePlugin(portal: Portal): Plugin {
  return {
    name: 'glam-phone',
    enforce: 'pre',
    // In an app the notch and the home bar take their part of the height, so the styles for a short phone start sooner.
    transform: (code, id) =>
      portal === 'mobile' && id.endsWith('/styles-cg.css')
        ? code.replace('(max-height: 800px)', '(max-height: 880px)')
        : null,
    // The apps would flash the salon picture between the launch screen and the board, so they start plain.
    transformIndexHtml: (html) =>
      portal === 'mobile' ? html.replace(/<div class="bg-layer"[^]*?<\/div>\s*/, '') : html,
    generateBundle() {
      if (portal !== 'mobile') return;
      this.emitFile({ type: 'asset', fileName: 'licenses.txt', source: licences() });
      // capacitor.config.json opens this one instead of the game on a phone with a browser part older than Chrome 108.
      this.emitFile({ type: 'asset', fileName: 'old-phone.html', source: readFileSync('src/old-phone.html', 'utf8') });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const portal = resolvePortal(mode, env);
  const ads = readVar('VITE_ADS', env, mode === 'crazygames' ? 'on' : 'off').toLowerCase();
  const qa = readVar('VITE_QA', env, mode === 'development' || mode === 'qa' ? '1' : '0');
  const banners = readVar('VITE_BANNERS', env, 'off').toLowerCase();
  const winter = readVar('VITE_SEASON', env, 'winter') === 'winter';
  // CrazyGames and itch.io come over a line that may be slow. The apps have everything on the phone, and tests differ.
  const online = portal !== 'mobile' && mode !== 'qa';

  return {
    base: './',
    plugins: [
      portalSdkPlugin(portal),
      seasonPlugin(winter),
      phonePlugin(portal),
      earlyCodePlugin(online),
      firstColorPlugin(online),
    ],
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
