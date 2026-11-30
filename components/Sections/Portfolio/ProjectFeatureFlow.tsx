import { useId, type CSSProperties, type ReactNode } from 'react'
import styles from './ProjectFeatureFlow.module.css'

/* Le gros œuvre en schéma — remplace, sous la fiche d'un chantier, la grille de
   paragraphes par une rangée de cartes qui se lit de gauche à droite.

   Server Component, sans une ligne de JavaScript livré au navigateur : la
   circulation dans les flèches est une animation CSS sur `stroke-dashoffset`,
   l'arrivée des cartes par la droite est pilotée par le défilement lui-même
   (`animation-timeline: view()`), la mise en page bascule par media queries.
   `--flow-index`, posé sur chaque <li>, décale l'arrivée d'une carte à la
   suivante. Tous les textes arrivent par les
   props — le composant ne connaît aucune langue.

   Plus sobre que le schéma de l'accroche, et volontairement : ni carte sombre
   ni trame de points. Les cartes se posent sur le fond beige de la page, à la
   largeur du bloc projet qui les précède. */

export type FlowIconName =
  'payment' | 'invoice' | 'calendar' | 'mail' | 'shield' | 'code' | 'globe' | 'database' | 'package'

export type ProjectFlowStep = {
  id: string
  /* Deux ou trois mots. */
  title: string
  /* Moins de dix mots, en langage métier : c'est le prospect qui lit. */
  detail: string
  icon: FlowIconName
}

type Props = {
  eyebrow?: string
  /* Pensé pour trois ou quatre étapes : au-delà, la rangée desktop serre trop
     les cartes pour que le détail tienne sur deux lignes. */
  steps: readonly ProjectFlowStep[]
  /* `true` : numéros et flèches, pour un chantier qui se lit comme un parcours.
     `false` : ni l'un ni l'autre, pour un chantier sans ordre imposé — un site
     vitrine n'a pas d'« étape 2 ». */
  directional?: boolean
  ariaLabel?: string
}

/* Pictogrammes au trait, sur une grille 16 × 16. Le trait, sa couleur et ses
   terminaisons sont posés une fois sur le <svg> parent : chaque entrée ne
   décrit que sa géométrie. */
const ICONS: Record<FlowIconName, ReactNode> = {
  payment: (
    <>
      <rect x="1.75" y="3.25" width="12.5" height="9.5" rx="1.5" />
      <path d="M1.75 6.25h12.5M4.25 10h2.5" />
    </>
  ),
  invoice: (
    <>
      <path d="M3.75 1.75h5.5l3 3v9.5h-8.5z" />
      <path d="M9.25 1.75v3h3M6 8.25h4M6 10.75h2.5" />
    </>
  ),
  calendar: (
    <>
      <rect x="2" y="3" width="12" height="11" rx="1.5" />
      <path d="M2 6.5h12M5.25 1.75v2.5M10.75 1.75v2.5" />
    </>
  ),
  mail: (
    <>
      <rect x="1.75" y="3.25" width="12.5" height="9.5" rx="1.5" />
      <path d="m2.25 4 5.75 4.5L13.75 4" />
    </>
  ),
  shield: (
    <>
      <path d="M8 1.75 13.25 3.75v4c0 3.1-2.2 5.4-5.25 6.5-3.05-1.1-5.25-3.4-5.25-6.5v-4z" />
      <path d="m5.75 8 1.5 1.5 3-3" />
    </>
  ),
  code: <path d="m5.25 4.5-3.5 3.5 3.5 3.5M10.75 4.5l3.5 3.5-3.5 3.5M9.25 2.75l-2.5 10.5" />,
  globe: (
    <>
      <circle cx="8" cy="8" r="6.25" />
      <path d="M1.75 8h12.5M8 1.75c1.75 1.8 2.6 3.9 2.6 6.25S9.75 12.45 8 14.25C6.25 12.45 5.4 10.35 5.4 8S6.25 3.55 8 1.75z" />
    </>
  ),
  database: (
    <>
      <ellipse cx="8" cy="3.75" rx="5.25" ry="2" />
      <path d="M2.75 3.75v8.5c0 1.1 2.35 2 5.25 2s5.25-.9 5.25-2v-8.5M2.75 8c0 1.1 2.35 2 5.25 2s5.25-.9 5.25-2" />
    </>
  ),
  /* Le colis : un carton vu de trois quarts, avec sa bande de scotch. */
  package: (
    <>
      <path d="M8 1.75 13.75 4.75v6.5L8 14.25l-5.75-3v-6.5z" />
      <path d="M2.25 4.75 8 7.75l5.75-3M8 7.75v6.5M5.125 3.25l5.75 3" />
    </>
  ),
}

export default function ProjectFeatureFlow({
  eyebrow,
  steps,
  directional = true,
  ariaLabel,
}: Props) {
  const eyebrowId = useId()

  if (steps.length === 0) return null

  /* Une liste ordonnée seulement quand l'ordre veut dire quelque chose : c'est
     elle qui annonce « 1 sur 4 » au lecteur d'écran, pas le numéro affiché. */
  const List = directional ? 'ol' : 'ul'

  /* Le nom de la région : le libellé explicite s'il est fourni, le surtitre
     sinon. Deux fiches sur la même page porteraient sinon deux régions
     homonymes « Le gros œuvre » — d'où l'intérêt de passer `ariaLabel` avec le
     nom du chantier. Sans nom du tout, pas de rôle : une région anonyme est
     une faute ARIA, pas une région. */
  const region = ariaLabel
    ? { role: 'region', 'aria-label': ariaLabel }
    : eyebrow
      ? { role: 'region', 'aria-labelledby': eyebrowId }
      : {}

  /* Une <div role="region"> et non une <section> : globals.css donne à toute
     <section> la carrure d'une section de page — 100dvh de haut, flex centré,
     padding de section. Posé dans une fiche, le schéma aurait occupé un écran
     entier. Pour un lecteur d'écran, les deux balisages disent la même chose. */
  return (
    <div className={styles.flow} {...region}>
      {eyebrow && (
        <p id={eyebrowId} className={styles.eyebrow}>
          {eyebrow}
        </p>
      )}

      <List className={`${styles.list} ${directional ? styles.directional : ''}`}>
        {steps.map((step, index) => (
          <li
            key={step.id}
            className={styles.item}
            style={{ '--flow-index': index } as CSSProperties}
          >
            <div className={styles.card}>
              <div className={styles.cardHead}>
                <span className={styles.icon} aria-hidden="true">
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    focusable="false"
                  >
                    {ICONS[step.icon]}
                  </svg>
                </span>
                {/* Doublon visuel de la numérotation de <ol> : masqué aux
                    lecteurs d'écran, qui entendraient sinon « 1, 01 ». */}
                {directional && (
                  <span className={styles.index} aria-hidden="true">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                )}
              </div>
              <p className={styles.title}>{step.title}</p>
              <p className={styles.detail}>{step.detail}</p>
            </div>

            {directional && index < steps.length - 1 && <Connector position={index} />}
          </li>
        ))}
      </List>
    </div>
  )
}

/* La liaison vers la carte suivante. Elle vit dans le <li> de la carte de
   gauche, en position absolue dans la gouttière : une flèche n'a pas le droit
   d'être un enfant direct de <ol>, et elle n'a rien à dire à un lecteur d'écran.

   Trois tracés superposés : le trait fixe, la pointe fixe, et le segment
   terracotta qui circule. `pathLength` normalise ce dernier à 100 unités, ce
   qui rend les valeurs de dasharray de la feuille de style indépendantes de la
   longueur réelle du trait. `--flow-step` décale le départ d'une liaison à la
   suivante : le segment semble traverser chaque carte avant de repartir. */
function Connector({ position }: { position: number }) {
  return (
    <svg
      className={styles.connector}
      style={{ '--flow-step': position } as CSSProperties}
      width="28"
      height="12"
      viewBox="0 0 28 12"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path className={styles.track} d="M3 6h21.5" />
      <path className={styles.head} d="M20.75 2.75 24.5 6l-3.75 3.25" />
      <path className={styles.pulse} d="M3 6h21.5" pathLength={100} />
    </svg>
  )
}
