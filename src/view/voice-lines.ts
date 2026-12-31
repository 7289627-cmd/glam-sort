/** When a lady speaks: at three, five or seven matches in a row, with one match left, and at the end of a stage. */
export type Moment = 'three' | 'five' | 'seven' | 'clear' | 'hard' | 'final' | 'best' | 'bought';
export type VoiceClip = `vo-${string}`;
/** The recording and the same words for the screen. */
export type Line = Readonly<{ clip: VoiceClip; text: string }>;

export const SAYS: Readonly<Record<'bright' | 'warm', Readonly<Record<Moment, readonly Line[]>>>> = {
  bright: {
    three: [
      { clip: 'vo-bright-fabulous', text: 'FABULOUS!' },
      { clip: 'vo-bright-gorgeous', text: 'GORGEOUS!' },
      { clip: 'vo-bright-love-it', text: 'LOVE IT!' },
      { clip: 'vo-bright-so-cute', text: 'SO CUTE!' },
      { clip: 'vo-bright-stunning', text: 'STUNNING!' },
      { clip: 'vo-bright-yes-queen', text: 'YES, QUEEN!' },
      { clip: 'vo-bright-so-glam', text: 'SO GLAM!' },
      { clip: 'vo-bright-super', text: 'SUPER!' },
      { clip: 'vo-bright-great', text: 'GREAT!' },
    ],
    five: [
      { clip: 'vo-bright-ooh-la-la', text: 'OOH LA LA!' },
      { clip: 'vo-bright-on-fire', text: "YOU'RE ON FIRE!" },
      { clip: 'vo-bright-wow', text: 'OH MY GOSH, WOW!' },
      { clip: 'vo-bright-obsessed', text: "I'M OBSESSED!" },
      { clip: 'vo-bright-unstoppable', text: 'UNSTOPPABLE!' },
      { clip: 'vo-bright-amazing', text: 'AMAZING!' },
      { clip: 'vo-bright-awesome', text: 'AWESOME!' },
    ],
    seven: [
      { clip: 'vo-bright-glam-fever', text: 'GLAM FEVER!' },
      { clip: 'vo-bright-iconic', text: 'ICONIC!' },
      { clip: 'vo-bright-incredible', text: 'INCREDIBLE!' },
      { clip: 'vo-bright-legendary', text: 'LEGENDARY!' },
      { clip: 'vo-bright-magnifique', text: 'MAGNIFIQUE!' },
    ],
    clear: [
      { clip: 'vo-bright-you-did-it', text: 'YOU DID IT!' },
      { clip: 'vo-bright-nailed-it', text: 'NAILED IT!' },
      { clip: 'vo-bright-glamorous', text: 'GLAMOROUS!' },
      { clip: 'vo-bright-stage-clear', text: 'STAGE CLEAR!' },
      { clip: 'vo-bright-so-good', text: "YOU'RE SO GOOD!" },
      { clip: 'vo-bright-perfect', text: 'PERFECT!' },
    ],
    hard: [
      { clip: 'vo-bright-crushed-it', text: 'YOU CRUSHED IT!' },
      { clip: 'vo-bright-so-tricky', text: 'THAT WAS TRICKY! AMAZING!' },
    ],
    final: [{ clip: 'vo-bright-final-match', text: 'FINAL MATCH!' }],
    best: [{ clip: 'vo-bright-new-best', text: 'NEW BEST!' }],
    bought: [
      { clip: 'vo-bright-so-pretty', text: 'SO PRETTY!' },
      { clip: 'vo-bright-tres-chic', text: 'TRÈS CHIC!' },
      { clip: 'vo-bright-love-that', text: 'OOH, I LOVE THAT!' },
    ],
  },
  warm: {
    three: [
      { clip: 'vo-warm-divine', text: 'DIVINE!' },
      { clip: 'vo-warm-lovely', text: 'LOVELY!' },
      { clip: 'vo-warm-exquisite', text: 'EXQUISITE!' },
      { clip: 'vo-warm-gorgeous', text: 'GORGEOUS!' },
      { clip: 'vo-warm-darling-yes', text: 'DARLING, YES!' },
      { clip: 'vo-warm-beautiful', text: 'BEAUTIFUL!' },
      { clip: 'vo-warm-fabulous', text: 'FABULOUS!' },
    ],
    five: [
      { clip: 'vo-warm-simply-stunning', text: 'SIMPLY STUNNING!' },
      { clip: 'vo-warm-such-style', text: 'SUCH STYLE!' },
      { clip: 'vo-warm-i-adore-it', text: 'OH, I ADORE IT!' },
      { clip: 'vo-warm-breathtaking', text: 'BREATHTAKING!' },
      { clip: 'vo-warm-irresistible', text: 'IRRESISTIBLE!' },
      { clip: 'vo-warm-ooh-la-la', text: 'OOH LA LA!' },
    ],
    seven: [
      { clip: 'vo-warm-a-masterpiece', text: 'A MASTERPIECE!' },
      { clip: 'vo-warm-sensational', text: 'SENSATIONAL!' },
      { clip: 'vo-warm-legendary', text: 'LEGENDARY!' },
      { clip: 'vo-warm-pure-glamour', text: 'PURE GLAMOUR!' },
      { clip: 'vo-warm-magnifique', text: 'MAGNIFIQUE!' },
    ],
    clear: [
      { clip: 'vo-warm-bravo', text: 'BRAVO!' },
      { clip: 'vo-warm-flawless', text: 'FLAWLESS!' },
      { clip: 'vo-warm-brilliant-darling', text: 'BRILLIANT, DARLING!' },
      { clip: 'vo-warm-well-done', text: 'WELL DONE!' },
      { clip: 'vo-warm-perfection', text: 'PERFECTION!' },
      { clip: 'vo-warm-glamorous', text: 'GLAMOROUS!' },
    ],
    hard: [
      { clip: 'vo-warm-magnificent', text: 'MAGNIFICENT!' },
      { clip: 'vo-warm-conquered', text: 'HARD STAGE, CONQUERED!' },
    ],
    final: [{ clip: 'vo-warm-final-match', text: 'FINAL MATCH!' }],
    best: [{ clip: 'vo-warm-new-best', text: 'A NEW BEST!' }],
    bought: [
      { clip: 'vo-warm-how-elegant', text: 'HOW ELEGANT!' },
      { clip: 'vo-warm-so-chic', text: 'SO CHIC!' },
      { clip: 'vo-warm-marvelous', text: 'MARVELOUS!' },
      { clip: 'vo-warm-tres-chic', text: 'TRÈS CHIC!' },
    ],
  },
};
export const VOICES: readonly VoiceClip[] = Object.values(SAYS).flatMap((by) =>
  Object.values(by).flatMap((lines) => lines.map((l) => l.clip)),
);
