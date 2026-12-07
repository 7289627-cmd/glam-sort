import '@fontsource/bangers';
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/700.css';
import '@fontsource/special-elite';
import './styles.css';

import { PlatformSDK } from './platform/sdk';
import { SaveManager } from './game/save';
import { AudioEngine } from './audio/engine';
import { GameApp } from './game/gameApp';

async function bootstrap(): Promise<void> {
  const bar = document.getElementById('boot-bar') as HTMLDivElement | null;
  const status = document.getElementById('boot-status') as HTMLDivElement | null;
  const loader = document.getElementById('boot-loader') as HTMLDivElement | null;

  const setProgress = (pct: number, msg: string) => {
    if (bar) bar.style.width = `${pct}%`;
    if (status) status.textContent = msg;
  };

  setProgress(22, 'Connecting Detective HQ…');
  const sdk = new PlatformSDK();
  await sdk.init();

  setProgress(48, 'Dusting for Fingerprints…');
  const save = new SaveManager(sdk);
  const audio = new AudioEngine();
  audio.setVolumes(save.state.settings.musicVol, save.state.settings.sfxVol);
  audio.setUserMuted(save.state.settings.muted);
  audio.setPortalMuted(sdk.isPortalMuted());

  sdk.onPortalMute = (muted) => audio.setPortalMuted(muted);
  sdk.onAuthChange = () => save.syncOnAuth();

  const root = document.getElementById('app')!;
  const app = new GameApp(root, sdk, save, audio);

  setProgress(76, 'Setting up 2.5D Crime Scene…');
  await app.boot();

  setProgress(100, 'Case File Open!');
  sdk.loadingStop();

  if (loader) {
    loader.classList.add('hidden');
    setTimeout(() => loader.remove(), 340);
  }

  // CrazyGames compliance: background prefetch starts ONLY AFTER first gameplayStart!
  sdk.firstGameplayStart.then(() => {
    setTimeout(() => {
      app.prefetchSecondaryAssets();
    }, 1500);
  });

  // Visibility & unload lifecycle (mute/suspend audio + flush cloud save)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      audio.suspend();
      save.flush();
    } else {
      audio.resume();
    }
  });
  window.addEventListener('pagehide', () => save.flush());
}

bootstrap().catch((err) => {
  console.error('[BUSTED] Boot failed:', err);
});
