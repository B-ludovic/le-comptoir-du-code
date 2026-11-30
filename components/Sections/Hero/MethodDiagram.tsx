import type { ReactNode } from 'react'
import styles from './MethodDiagram.module.css'

export type MethodIcon = 'document' | 'lock' | 'code'

export type MethodPillar = {
  title: string
  detail: string
  /** Icône en trait fin. Par défaut : document, cadenas, chevrons, dans l'ordre. */
  icon?: MethodIcon
}

export type MethodDiagramProps = {
  /** Surtitre discret du bloc central. `null` ou chaîne vide : pas de surtitre. */
  kicker?: string | null
  /** Titre du bloc central, en serif éditoriale. */
  title?: string
  /** Sous-mention du bloc central, une entrée par type d'application. */
  tags?: readonly string[]
  /** Exactement trois piliers : haut gauche, haut droite, bas centré. */
  pillars?: readonly [MethodPillar, MethodPillar, MethodPillar]
  /** Légende lue par les lecteurs d'écran seulement. */
  caption?: string
  /** Placement fourni par le parent (marges, alignement). */
  className?: string
}

const DEFAULT_PILLARS = [
  { title: 'Cadrage écrit', detail: 'Données et parcours' },
  { title: 'Accès et sécurité', detail: 'Droits et sauvegardes' },
  { title: 'Code livré', detail: 'Sources à vous' },
] as const satisfies readonly [MethodPillar, MethodPillar, MethodPillar]

const DEFAULT_ICONS: readonly MethodIcon[] = ['document', 'lock', 'code']

/* Icônes 16 × 16, trait de 1,5, couleur héritée (currentColor). */
const ICONS: Record<MethodIcon, ReactNode> = {
  document: (
    <>
      <path d="M9.25 1.75H4.5a1 1 0 0 0-1 1v10.5a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1V5z" />
      <path d="M9.25 1.75V5h3.25" />
      <path d="M5.75 8.5h4.5M5.75 11h3" />
    </>
  ),
  lock: (
    <>
      <rect x="3" y="7" width="10" height="7.25" rx="1.25" />
      <path d="M5.25 7V5a2.75 2.75 0 0 1 5.5 0v2" />
      <path d="M8 10v1.5" />
    </>
  ),
  code: (
    <>
      <path d="m5.25 4.5-3.5 3.5 3.5 3.5" />
      <path d="m10.75 4.5 3.5 3.5-3.5 3.5" />
      <path d="m9.25 3-2.5 10" />
    </>
  ),
}

/* Une liaison : un SVG étroit (8 px) posé dans l'intervalle entre deux cartes,
   étiré sur toute sa hauteur. Sa largeur réelle est égale à celle du viewBox,
   donc l'épaisseur du trait reste exacte en pixels ; seule la hauteur est
   étirée, et un trait vertical le supporte sans déformation visible.

   `down` : le flux descend (piliers du haut vers le centre). Sinon il monte
   (pilier du bas vers le centre). */
function Connector({ index, down }: { index: number; down: boolean }) {
  const d = down ? 'M4 0V100' : 'M4 100V0'

  return (
    <span className={styles.link} data-link={index} aria-hidden="true">
      <svg viewBox="0 0 8 100" preserveAspectRatio="none" focusable="false">
        <path className={styles.base} d={d} />
        <path className={styles.flow} d={d} />
      </svg>
    </span>
  )
}

/* Schéma de méthode, à droite de l'accroche.

   Server Component, sans JavaScript client : le mouvement est entièrement en
   CSS. Les SVG ne portent que les traits, sortis de l'arbre d'accessibilité ;
   tout le texte est du HTML, pour garder le rendu natif des polices et une
   lecture correcte par un lecteur d'écran.

   L'ordre du DOM est l'ordre de lecture : bloc central, puis la liste des trois
   piliers. Sur mobile, l'empilement suit cet ordre sans aucune réorganisation ;
   sur grand écran, la grille CSS place chaque élément dans sa rangée. */
export default function MethodDiagram({
  kicker = 'Sur mesure',
  title = 'Votre application',
  tags = ['Boutique', 'Métier', 'SaaS'],
  pillars = DEFAULT_PILLARS,
  caption = 'Schéma de la méthode : votre application au centre, reliée à trois piliers.',
  className,
}: MethodDiagramProps) {
  return (
    <figure className={className ? `${styles.root} ${className}` : styles.root}>
      <div className={styles.stage}>
        <div className={styles.core}>
          {kicker ? <p className={styles.coreKicker}>{kicker}</p> : null}
          <p className={styles.coreTitle}>{title}</p>
          {/* Espace insécable avant chaque point médian : si la ligne casse,
              le point reste en fin de ligne, collé au mot qui le précède. */}
          {tags.length > 0 ? (
            <p className={styles.coreTags}>
              {tags.map((tag, index) => (
                <span key={tag}>
                  {index > 0 ? (
                    <>
                      <span className={styles.sep} aria-hidden="true">·</span>{' '}
                    </>
                  ) : null}
                  {tag}
                  {index < tags.length - 1 ? ' ' : null}
                </span>
              ))}
            </p>
          ) : null}
        </div>

        <Connector index={1} down />
        <Connector index={2} down />
        <Connector index={3} down={false} />

        {/* role="list" : Safari retire la sémantique de liste à un <ul> dont
            les puces sont masquées par `list-style: none`. */}
        <ul className={styles.pillars} role="list">
          {pillars.map((pillar, index) => (
            <li key={pillar.title} className={styles.pillar} data-pillar={index + 1}>
              <span className={styles.icon} aria-hidden="true">
                <svg
                  viewBox="0 0 16 16"
                  width="16"
                  height="16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  focusable="false"
                >
                  {ICONS[pillar.icon ?? DEFAULT_ICONS[index]]}
                </svg>
              </span>
              <div className={styles.pillarText}>
                <p className={styles.pillarTitle}>{pillar.title}</p>
                <p className={styles.pillarDetail}>{pillar.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <figcaption className={styles.caption}>{caption}</figcaption>
    </figure>
  )
}
