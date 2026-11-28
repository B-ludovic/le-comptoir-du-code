'use client'

import dynamic from 'next/dynamic'
import MonogramStatic from './MonogramStatic'
import heroStyles from './Hero.module.css'
import monogramStyles from './Monogram3D.module.css'

/* Three.js n'a rien à faire dans le HTML rendu côté serveur : le monogramme 3D
   est chargé à part, après le premier affichage. En attendant, le même
   monogramme en SVG occupe la place, au même cadrage, pour que rien ne saute.

   `ssr: false` n'est permis que dans un Client Component (Next 16), d'où ce
   fichier-relais entre le Hero, rendu côté serveur, et le monogramme. */
const Monogram3D = dynamic(() => import('./Monogram3D'), {
  ssr: false,
  loading: () => (
    <div className={`${monogramStyles.stage} ${heroStyles.monogram}`}>
      <MonogramStatic />
    </div>
  ),
})

export default function HeroStage() {
  return <Monogram3D className={heroStyles.monogram} />
}
