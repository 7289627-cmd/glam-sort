import type { BoosterId, ItemKind, ThemeId } from './types';

export type StationId = 'chandelier' | 'espresso' | 'vanity' | 'perfume' | 'handbag' | 'crown';

export type BoutiqueStation = {
  readonly id: StationId;
  readonly name: string;
  readonly item: ItemKind;
  readonly xPct: number;
  readonly yPct: number;
  readonly theme: ThemeId;
  readonly tiers: readonly [string, string, string];
  readonly costs: readonly [number, number, number];
  readonly rewards: readonly [BoosterId, BoosterId, BoosterId];
};

export type BoutiqueLevels = Readonly<Record<StationId, number>>;

export const BOUTIQUE_STATIONS: readonly BoutiqueStation[] = [
  {
    id: 'chandelier',
    name: 'Crystal Chandelier',
    item: 'crown',
    xPct: 50,
    yPct: 19,
    theme: 'velvet',
    tiers: ['Warm Brass', 'Crystal Cascade', 'Royal Diamond'],
    costs: [1, 4, 8],
    rewards: ['magnet', 'shuffle', 'undo'],
  },
  {
    id: 'espresso',
    name: 'Espresso & Macaron Bar',
    item: 'latte',
    xPct: 18,
    yPct: 54,
    theme: 'rose',
    tiers: ['Café Counter', 'Parisian Patisserie', 'Chocolate Salon'],
    costs: [1, 4, 9],
    rewards: ['undo', 'magnet', 'shuffle'],
  },
  {
    id: 'perfume',
    name: 'Perfume Atelier',
    item: 'perfume',
    xPct: 35,
    yPct: 38,
    theme: 'sapphire',
    tiers: ['Glass Flacons', 'Floral Fountain', 'Imperial Elixir'],
    costs: [2, 5, 10],
    rewards: ['magnet', 'undo', 'shuffle'],
  },
  {
    id: 'handbag',
    name: 'Couture Showcase',
    item: 'handbag',
    xPct: 65,
    yPct: 38,
    theme: 'emerald',
    tiers: ['Velvet Pedestal', 'Runway Glass Case', 'VIP Gallery'],
    costs: [2, 6, 11],
    rewards: ['shuffle', 'magnet', 'undo'],
  },
  {
    id: 'vanity',
    name: 'Velvet Vanity',
    item: 'lipstick',
    xPct: 82,
    yPct: 54,
    theme: 'champagne',
    tiers: ['Rose Mirror', 'Hollywood Glow', 'Haute Couture'],
    costs: [3, 7, 12],
    rewards: ['undo', 'shuffle', 'magnet'],
  },
  {
    id: 'crown',
    name: 'Diamond Pedestal',
    item: 'ring',
    xPct: 50,
    yPct: 73,
    theme: 'berry',
    tiers: ['Cushion Display', 'Starlight Dome', 'Grand Palais'],
    costs: [3, 8, 14],
    rewards: ['magnet', 'shuffle', 'magnet'],
  },
];

export const defaultBoutiqueLevels = (): BoutiqueLevels => ({
  chandelier: 0,
  espresso: 0,
  perfume: 0,
  handbag: 0,
  vanity: 0,
  crown: 0,
});

export function nextUpgradeCost(st: BoutiqueStation, level: number): number | null {
  return level >= 0 && level < 3 ? (st.costs[level] ?? null) : null;
}

export function nextUpgradeReward(st: BoutiqueStation, level: number): BoosterId {
  return st.rewards[level] ?? 'magnet';
}

export function totalBoutiqueUpgrades(levels: BoutiqueLevels): number {
  return BOUTIQUE_STATIONS.reduce((sum, st) => sum + levels[st.id], 0);
}

export const MAX_BOUTIQUE_UPGRADES = BOUTIQUE_STATIONS.length * 3;

/** How many upgrades these stars buy together, the cheapest first. */
export function affordableUpgradeCount(stars: number, levels: BoutiqueLevels): number {
  const costs = BOUTIQUE_STATIONS.map((st) => nextUpgradeCost(st, levels[st.id]) ?? Infinity).sort((a, b) => a - b);
  let left = stars;
  return costs.filter((cost) => (left -= cost) >= 0).length;
}

export function cgThemeUnlocked(levels: BoutiqueLevels, theme: ThemeId): boolean {
  if (theme === 'velvet') return true;
  const st = BOUTIQUE_STATIONS.find((s) => s.theme === theme);
  return st !== undefined && levels[st.id] >= 1;
}

export const isStationId = (v: string): v is StationId =>
  v === 'chandelier' || v === 'espresso' || v === 'perfume' || v === 'handbag' || v === 'vanity' || v === 'crown';
