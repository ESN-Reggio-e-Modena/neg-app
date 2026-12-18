// Browser-side checks shared by scripts/a11y-check.mjs and scripts/smoke-emulators.mjs.
// clippedContent() is serialized by Playwright and runs inside the page: keep it self-contained
// (no references to module scope) and declare the browser globals for ESLint.
/* global document, window, getComputedStyle, NodeFilter */

export const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

/**
 * Visible content clipped outside the window (left or right) or outside an ancestor with
 * overflow hidden/clip. Scroll containers (overflow auto/scroll) are fine by design; images
 * with alt="" are decorative; images without alt are reported by axe and treated as content.
 * Checks both element border boxes and text ranges (nowrap text can overflow its block box).
 */
export function clippedContent() {
  const shows = (el) => {
    if (el.tagName === 'IMG') {
      const alt = el.getAttribute('alt');
      return alt === null || alt.trim() !== '';
    }
    if (el.getAttribute('role') === 'img') return true;
    return ['BUTTON', 'A', 'INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName)
      || [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  };
  // If any ancestor scrolls horizontally, the content is reachable by scrolling and is
  // not reported (even when an inner element clips it with overflow hidden). Otherwise
  // the innermost clipping ancestor bounds the visible area.
  const clipAncestor = (el) => {
    let clip = null;
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const o = getComputedStyle(p).overflowX;
      if (o === 'auto' || o === 'scroll') return 'scroll';
      if (o !== 'visible' && clip === null) clip = p;
    }
    return clip;
  };
  const limitRight = (el) => {
    const clip = clipAncestor(el);
    if (clip === 'scroll') return Infinity;
    return clip ? Math.min(window.innerWidth, clip.getBoundingClientRect().right) : window.innerWidth;
  };
  const limitLeft = (el) => {
    const clip = clipAncestor(el);
    if (clip === 'scroll') return -Infinity;
    return clip ? Math.max(0, clip.getBoundingClientRect().left) : 0;
  };
  const label = (el) => el.tagName.toLowerCase()
    + (typeof el.className === 'string' && el.className ? '.' + el.className.split(' ')[0] : '');
  const bad = [];
  const add = (name) => { if (bad.length < 3 && !bad.includes(name)) bad.push(name); };

  for (const el of document.querySelectorAll('body *')) {
    const box = el.getBoundingClientRect();
    if (box.width <= 0 || getComputedStyle(el).visibility === 'hidden' || !shows(el)) continue;
    if (box.left < window.innerWidth && box.right > limitRight(el) + 1) { add(label(el)); continue; }
    if (box.right > 0 && box.left < limitLeft(el) - 1) add(label(el));
  }

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node && bad.length < 3; node = walker.nextNode()) {
    if (!(node.textContent ?? '').trim()) continue;
    const el = node.parentElement;
    if (!el) continue;
    const style = getComputedStyle(el);
    if (style.visibility === 'hidden' || style.display === 'none' || style.textOverflow === 'ellipsis') continue;
    range.selectNodeContents(node);
    const rect = range.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) continue;
    if (rect.left < window.innerWidth && rect.right > limitRight(el) + 1) add('testo:' + label(el));
    else if (rect.right > 0 && rect.left < limitLeft(el) - 1) add('testo:' + label(el));
  }

  return bad;
}
