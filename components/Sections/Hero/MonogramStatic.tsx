import { MONOGRAM_GLYPHS, MONOGRAM_VIEWBOX } from './monogramPaths'
import styles from './Monogram3D.module.css'

/* Le monogramme à plat, en SVG. Trois rôles : il occupe la place pendant le
   chargement du module 3D, il reste sous le canvas jusqu'à la première image,
   et il sert de repli définitif si WebGL manque ou si le contexte est perdu.
   Aucune dépendance à Three : il peut vivre dans le bundle principal. */
export default function MonogramStatic({ className }: { className?: string }) {
  const { x, y, width, height } = MONOGRAM_VIEWBOX

  return (
    <svg
      className={`${styles.static} ${className ?? ''}`}
      viewBox={`${x} ${y} ${width} ${height}`}
      aria-hidden="true"
      focusable="false"
    >
      {MONOGRAM_GLYPHS.map((glyph) => (
        <path
          key={glyph.id}
          d={glyph.d}
          className={glyph.id === 'slash' ? styles.accent : styles.main}
        />
      ))}
    </svg>
  )
}
