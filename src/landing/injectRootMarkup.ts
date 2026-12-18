const EMPTY_ROOT = /<div id="root">\s*<\/div>/;

/**
 * Puts prerendered markup inside the empty `<div id="root"></div>` of the built HTML.
 * Throws when the root is missing or already filled, so a broken template or a second
 * run fails the build instead of shipping a page without (or with doubled) content.
 */
export const injectRootMarkup = (html: string, markup: string): string => {
  if (!EMPTY_ROOT.test(html)) {
    throw new Error('prerender: <div id="root"></div> not found (missing or not empty) in the built index.html');
  }
  // A replacer function keeps `$&`-style sequences in the markup literal.
  return html.replace(EMPTY_ROOT, () => `<div id="root">${markup}</div>`);
};
