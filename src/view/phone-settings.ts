const POLICY = 'https://7289627-cmd.github.io/glam-sort/privacy-policy.html';
const SUPPORT = 'https://7289627-cmd.github.io/glam-sort/support.html';
const link = (url: string, text: string): string =>
  `<a class="policy-link" href="${url}" target="_blank" rel="noopener noreferrer">${text}</a>`;

/**
 * Shown in the apps only. phone.css hides the button until AdMob says this player has choices to change.
 * Apple wants a way to report a bad ad inside every app with ads.
 */
export const phoneSettings = (): string => `<div class="phone-privacy">
  <button type="button" class="cta-btn ghost" data-act="privacyOptions">Privacy Options</button>
  <div class="phone-links">${link(POLICY, 'Privacy Policy')}${link(SUPPORT, 'Help or Report an Ad')}</div>
</div>`;
