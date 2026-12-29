const WINTER: Readonly<Record<string, string>> = {
  'PARISIAN PAVILION': 'WINTER PAVILION',
  'BUTTERFLY WINGS': 'SNOW ANGEL WINGS',
  'ROYAL TIARA': 'FROST TIARA',
  'DIAMOND CHANDELIER': 'ICICLE CHANDELIER',
  'GRAND PALAIS': 'PALAIS ON ICE',
  'EIFFEL TERRACE': 'FIRST SNOW TERRACE',
  'RIVIERA SUNBURST': 'ALPINE SUNBURST',
  'EMERALD BRIDGE': 'SNOWY BRIDGE',
  'GOLDEN FOUNTAIN': 'FROZEN FOUNTAIN',
  'IMPERIAL FINALE': 'WINTER BALL FINALE',
  'JARDIN TOPIARY': 'SNOWY FIR TREE',
  'RIBBON GIFT': 'WINTER GIFT',
  'CRYSTAL STAR': 'SNOWFLAKE',
  'SILVER SKATE': 'ICE SKATE',
  'CHÂTEAU ROYAL': 'SNOW CHÂTEAU',
  'CRYSTAL BALL': 'SNOW GLOBE',
  'CAFÉ CRÈME': 'HOT CHOCOLATE',
  'DAILY ROYAL PRISM': 'DAILY FROST PRISM',
  'Royal Prism': 'Frost Prism',
  'Espresso & Macaron Bar': 'Cocoa & Macaron Bar',
  'La Boutique': 'La Boutique d’Hiver',
};

// Item kinds with a winter picture, and the spoken name of what it shows.
const WINTER_ITEMS: Readonly<Record<string, string>> = {
  latte: 'hot chocolate',
  headphones: 'ear muffs',
  heel: 'ice skate',
  potion: 'snow globe',
  bear: 'bear with a scarf',
  loupe: 'gift box',
};

export const isWinter = (): boolean => document.documentElement.dataset['season'] === 'winter';

// Display only: core/ names, ids and saves never change with the season.
export const seasonText = (text: string): string => (isWinter() ? (WINTER[text] ?? text) : text);
export const itemName = (kind: string): string => (isWinter() ? (WINTER_ITEMS[kind] ?? kind) : kind);
export const itemSrc = (kind: string): string =>
  `./items/${kind}${isWinter() && kind in WINTER_ITEMS ? '-winter' : ''}.webp`;

// The store apps can't be updated in a hurry, so they drop the winter look themselves after January 31, 2027.
export function endSeason(): boolean {
  const root = document.documentElement;
  if (root.dataset['season'] !== 'winter' || new Date() < new Date(2027, 1, 1)) return false;
  delete root.dataset['season'];
  return true;
}
