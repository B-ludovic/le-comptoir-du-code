import styles from './MethodDiagram.module.css'

export type MethodPillar = {
  title: string
  detail: string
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

/* Tracés des liaisons, dans le repère 600 × 500 du viewBox (ratio 6:5, le même
   que le conteneur : 1 unité vaut 1/600 de la largeur, quelle qu'elle soit).

   Chaque tracé part du point d'ancrage, juste sous ou sur le bord de sa carte,
   et finit au centre exact du bloc central (300, 265). Le dernier tronçon passe
   donc sous ce bloc, opaque : le trait semble entrer dans la carte au lieu de
   buter sur un bord dont la position varierait avec la hauteur du texte.

   Les positions des cartes, en pourcentages, vivent dans le module CSS et
   reprennent ces coordonnées. Toucher l'un oblige à toucher l'autre. */
const LINKS = [
  { d: 'M114 150 V245 A20 20 0 0 0 134 265 H300', anchor: [114, 150] },
  { d: 'M486 150 V245 A20 20 0 0 1 466 265 H300', anchor: [486, 150] },
  { d: 'M300 380 V265', anchor: [300, 380] },
] as const

/* Schéma de méthode, à droite de l'accroche.

   Server Component, sans JavaScript client : le mouvement est entièrement en
   CSS. Le SVG ne porte que les traits, sorti de l'arbre d'accessibilité ; tout
   le texte est du HTML positionné par-dessus, pour garder le rendu natif des
   polices et une lecture correcte par un lecteur d'écran.

   L'ordre du DOM est l'ordre de lecture : bloc central, puis la liste des trois
   piliers. Sur mobile, l'empilement suit cet ordre sans aucune réorganisation. */
export default function MethodDiagram({
  kicker = 'Au centre',
  title = 'Votre application',
  tags = ['Boutique', 'Métier', 'SaaS'],
  pillars = DEFAULT_PILLARS,
  caption = 'Schéma de la méthode : votre application au centre, reliée à trois piliers.',
  className,
}: MethodDiagramProps) {
  return (
    <figure className={className ? `${styles.root} ${className}` : styles.root}>
      <div className={styles.stage}>
        <svg
          className={styles.links}
          viewBox="0 0 600 500"
          aria-hidden="true"
          focusable="false"
        >
          {LINKS.map((link, index) => (
            <g key={link.d} data-link={index + 1}>
              <path className={styles.base} d={link.d} />
              <path className={styles.flow} d={link.d} />
              <circle
                className={styles.dot}
                cx={link.anchor[0]}
                cy={link.anchor[1]}
                r="2.25"
              />
            </g>
          ))}
        </svg>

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
                  {index < tags.length - 1 ? '\u00A0' : null}
                </span>
              ))}
            </p>
          ) : null}
        </div>

        <ul className={styles.pillars}>
          {pillars.map((pillar, index) => (
            <li key={pillar.title} className={styles.pillar} data-pillar={index + 1}>
              <p className={styles.pillarTitle}>{pillar.title}</p>
              <p className={styles.pillarDetail}>{pillar.detail}</p>
            </li>
          ))}
        </ul>
      </div>

      <figcaption className={styles.caption}>{caption}</figcaption>
    </figure>
  )
}
