import type { CgTab } from './core/cg-types';
import type { BoosterId, ThemeId } from './core/types';

const themes: readonly ThemeId[] = ['velvet', 'rose', 'sapphire', 'emerald', 'champagne', 'berry'];

/** What a button carries in data-arg, or null when the game does not know it. */
export const asBooster = (v: string): BoosterId | null =>
  v === 'undo' || v === 'magnet' || v === 'shuffle' ? v : null;
export const asTab = (v: string): CgTab | null => (v === 'play' || v === 'map' || v === 'boutique' ? v : null);
export const asTheme = (v: string): ThemeId | null => themes.find((theme) => theme === v) ?? null;
