/* Source vectorielle du monogramme E/C.

   Le logo du site n'existe qu'en texte : « E/C » composé en JetBrains Mono Bold
   (marque du Header, favicon). Ces tracés sont les contours exacts de ces trois
   glyphes, extraits de public/fonts/jetbrains-mono-latin.woff2, posés sur leur
   chasse de 600 unités (le pas de la police monospace) et exprimés en repère SVG :
   y vers le bas, ligne de base à y = 730, hauteur de capitale 730. La barre
   oblique déborde de 100 unités au-dessus et au-dessous, comme dans la police.

   Aucun import ici : ce fichier nourrit à la fois la scène Three.js et le repli
   SVG statique, qui ne doit pas embarquer Three dans le bundle principal. */

export type GlyphId = 'E' | 'slash' | 'C'

export type Glyph = {
  id: GlyphId
  d: string
}

/** Boîte englobante exacte des trois tracés, en unités de la police. */
export const MONOGRAM_VIEWBOX = { x: 88, y: -100, width: 1648, height: 940 } as const

export const MONOGRAM_GLYPHS: readonly Glyph[] = [
  {
    id: 'E',
    d: 'M88 730V0H526V109H211V299H491V407H211V621H526V730Z',
  },
  {
    id: 'slash',
    d: 'M660 840L1010 -100H1140L790 840Z',
  },
  {
    id: 'C',
    d:
      'M1504 740Q1434 740 1381.5 713.5Q1329 687 1300.5 638.5Q1272 590 1272 524V206' +
      'Q1272 139 1300.5 91Q1329 43 1381.5 16.5Q1434 -10 1504 -10Q1575 -10 1626.5 16.5' +
      'Q1678 43 1707 91Q1736 139 1736 206H1610Q1610 154 1582.5 127Q1555 100 1504 100' +
      'Q1453 100 1425 127Q1397 154 1397 205V524Q1397 575 1425 602.5Q1453 630 1504 630' +
      'Q1555 630 1582.5 602.5Q1610 575 1610 524H1736Q1736 589 1707 638Q1678 687 1626.5 713.5' +
      'Q1575 740 1504 740Z',
  },
]

/** Le monogramme sous forme de document SVG complet, tel que SVGLoader l'attend. */
export function monogramSvgMarkup(): string {
  const { x, y, width, height } = MONOGRAM_VIEWBOX
  const paths = MONOGRAM_GLYPHS.map((glyph) => `<path id="${glyph.id}" d="${glyph.d}"/>`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${width} ${height}">${paths}</svg>`
}
