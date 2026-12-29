import type { ClaudeDoc, CgSdk } from '../env';
import { BOARDS_KEY, CG_SAVE_KEY } from './cg-save';

/*
 * On a claude.ai page an iPhone forgets the page's own storage when it is closed. Where the page may keep data
 * (it has to declare `db` and `user`), that store takes the place of a portal's. It answers late, so both texts
 * are read before the game may use it, and then each change is sent on its own.
 */
const GAP_MS = 1000;
type Line = { doc: ClaudeDoc; text: string | null; sent: string | null; busy: boolean };

/** Leaving the page ends the wait, so the last move still goes out. */
const pause = (): Promise<void> =>
  new Promise((resolve) => {
    const go = (): void => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', go);
      resolve();
    };
    const timer = window.setTimeout(go, GAP_MS);
    document.addEventListener('visibilitychange', go);
  });

/** One write at a time, and always the newest text. After a failed one the next change tries again. */
async function send(line: Line): Promise<void> {
  if (line.busy) return;
  line.busy = true;
  try {
    while (line.text !== null && line.sent !== line.text) {
      const text = line.text;
      await line.doc.set({ text });
      line.sent = text;
      await pause();
    }
  } catch {
    // The copy on this device stays.
  }
  line.busy = false;
}

/** Resolves once the store itself has answered. After that it follows what another device writes. */
const follow = (doc: ClaudeDoc): Promise<Line> =>
  new Promise((resolve, reject) => {
    const line: Line = { doc, text: null, sent: null, busy: false };
    doc.onSnapshot((snap) => {
      if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
      const found = snap.data()?.['text'];
      if (line.sent === line.text) line.text = line.sent = typeof found === 'string' ? found : null;
      resolve(line);
    }, reject);
  });

export function claudeStore(): CgSdk | undefined {
  const page = window.claude;
  if (!page) return undefined;
  const lines = new Map<string, Line>();
  const init = async (): Promise<void> => {
    const [db, user] = await Promise.all([page.use('db'), page.use('user')]);
    const id = await user?.id();
    if (!db || typeof id !== 'string') throw Error('This page keeps no data');
    const keys = [CG_SAVE_KEY, BOARDS_KEY];
    const found = await Promise.all(keys.map((k) => follow(db.doc(`data/users/${id}/${k}`))));
    found.forEach((line, i) => lines.set(keys[i] ?? '', line));
  };
  const setItem = (k: string, v: string): void => {
    const line = lines.get(k);
    if (!line) return;
    line.text = v;
    void send(line);
  };
  return { init, data: { getItem: (k) => lines.get(k)?.text ?? null, setItem }, keepsBoards: true };
}
