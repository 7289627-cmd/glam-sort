import type { BoutiqueStation } from '../core/cg-boutique';
import { itemSrc } from './season';

const crystals = (count: number): string =>
  Array.from({ length: count }, (_, i) => {
    const x = 100 + (i - (count - 1) / 2) * 16;
    const y = 96 - Math.abs(x - 100) * 0.38;
    return `<path d="M${x} ${y - 13}v17" stroke="#b97738"/><path d="M${x} ${y}l6 12-6 10-6-10Z" fill="#e6fbff" stroke="#ffc156"/>`;
  }).join('');

function chandelier(level: number): string {
  const arms = [34, 64, 100, 136, 166]
    .map((x) => {
      const y = 55 - Math.abs(100 - x) * 0.22;
      return `<path d="M100 65Q${x} 110 ${x} ${y}" stroke="url(#metal)" stroke-width="6" fill="none"/>
 <g transform="translate(${x},${y})"><path d="M-11 0Q0 19 11 0Z" fill="url(#metal)"/><rect x="-4" y="-14" width="8" height="15" rx="2" fill="#fff3d1"/>
 <path d="M0-12Q-12-16 0-30Q12-16 0-12" fill="#fffbd2" stroke="#ffbf45" class="flame-light"/></g>`;
    })
    .join('');
  return `<path d="M100 0V97" stroke="url(#metal)" stroke-width="8"/><ellipse cx="100" cy="51" rx="12" ry="30" fill="url(#metal)"/>
 ${arms}<path d="M33 47Q100 133 167 47M64 52Q100 115 136 52" fill="none" stroke="#ffe287" stroke-width="3" stroke-dasharray="3 2"/>
 ${crystals([1, 3, 7, 9][level] ?? 1)}`;
}

const surrounds: Readonly<Record<string, string>> = {
  espresso:
    '<path d="M24 111V20H176V111" fill="#b45f63" stroke="#fcd487" stroke-width="6"/><path d="M20 12H180L194 42H6Z" fill="#fff6d9"/><path d="M26 12H174" stroke="#e44265" stroke-width="28" stroke-dasharray="16 14" transform="translate(0 15)"/><path d="M6 42H194" stroke="#ffc477" stroke-width="4"/>',
  vanity:
    '<ellipse cx="100" cy="58" rx="64" ry="55" fill="url(#mirror)" stroke="url(#brass-vanity)" stroke-width="9"/><ellipse cx="100" cy="58" rx="64" ry="55" fill="none" stroke="#fffad6" stroke-width="6" stroke-dasharray="5 12"/>',
  perfume: '<path d="M19 112V87H49V54H151V87H181V112" fill="#efb4b1" stroke="#ffe299" stroke-width="4"/>',
  handbag: '<path d="M22 111V70a78 65 0 0 1 156 0V111" fill="#9a375a" stroke="#ffdf96" stroke-width="6"/>',
  crown: '<ellipse cx="100" cy="100" rx="68" ry="19" fill="#b4204b" stroke="#ffc769" stroke-width="5"/>',
};
function counter(st: BoutiqueStation, level: number): string {
  const [left, right] = {
    espresso: ['macaron', 'cupcake'],
    vanity: ['perfume', 'sunglasses'],
    perfume: ['potion', 'ring'],
    handbag: ['heel', 'sunglasses'],
    crown: ['key', 'crown'],
    chandelier: ['ring', 'crown'],
  }[st.id];
  const gold = `url(#brass-${st.id})`;
  return `${surrounds[st.id] ?? ''}
 <path d="M21 111H179L166 142H34Z" fill="${gold}"/><path d="M33 118H167L160 137H40Z" fill="currentColor"/>
 <rect x="10" y="105" width="180" height="12" rx="6" fill="${gold}"/>
 <path d="M50 125Q100 144 150 125" fill="none" stroke="#ffdf98" stroke-width="2"/>
 <path d="M100 119l9 9-9 9-9-9Z" fill="#fff1ae"/>
 <image href="${itemSrc(st.item)}" x="47" y="12" width="106" height="100"/>
 ${level >= 2 ? `<image href="${itemSrc(left ?? st.item)}" x="15" y="56" width="54" height="54"/>` : ''}
 ${level === 3 ? `<image href="${itemSrc(right ?? st.item)}" x="128" y="51" width="58" height="58"/>` : ''}`;
}
/** Two drawings on one page must not share the names of their colors: `tag` keeps them apart. */
export function fixture(st: BoutiqueStation, level: number, tag = ''): string {
  const lamp = st.id === 'chandelier';
  const svg = `<svg viewBox="0 0 200 148" aria-hidden="true">
 <defs>
 <linearGradient id="${lamp ? 'metal' : 'brass-' + st.id}" x2="0%" y2="100%"><stop stop-color="#fff4b7"/><stop offset=".32" stop-color="#ee9c46"/><stop offset=".58" stop-color="#ffdf8b"/><stop offset="1" stop-color="#ab5021"/></linearGradient>
 ${st.id === 'vanity' ? '<linearGradient id="mirror" x2="100%" y2="70%"><stop stop-color="#69aec8"/><stop offset=".55" stop-color="#fff"/><stop offset=".57" stop-color="#addaee"/><stop offset="1" stop-color="#e0d3fc"/></linearGradient>' : ''}
 </defs>
 ${lamp ? chandelier(level) : counter(st, level)}
 </svg>`;
  return svg.replace(/id="|url\(#/g, (start) => start + tag);
}
