'use client'

import { useEffect, useRef, useState } from 'react'
import MonogramStatic from './MonogramStatic'
import { createMonogramScene, type MonogramSceneHandle } from './monogramScene'
import styles from './Monogram3D.module.css'

/* Le monogramme E/C en relief, rendu par Three.js.

   React ne fait que trois choses ici : fournir un hôte au canvas, choisir entre
   la 3D et le SVG, et tout libérer au démontage. La scène elle-même (géométrie,
   lumière, boucle de rendu, observateurs) vit dans monogramScene.ts.

   Le canvas est créé par la scène, pas par JSX : en développement, le mode
   strict monte, démonte et remonte l'effet ; un canvas réutilisé garderait son
   contexte WebGL perdu au premier démontage.

   Prévu pour next/dynamic avec ssr: false (voir HeroStage.tsx). */

type Status = 'pending' | 'live' | 'static'

type Props = {
  className?: string
}

export default function Monogram3D({ className }: Props) {
  const stageRef = useRef<HTMLDivElement>(null)
  const hostRef = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState<Status>('pending')

  useEffect(() => {
    const stage = stageRef.current
    const host = hostRef.current
    if (!stage || !host) return

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let scene: MonogramSceneHandle | null = null

    /* Les couleurs viennent des jetons CSS (Monogram3D.module.css) : le SVG de
       repli et la 3D partagent une seule source. */
    const tokens = getComputedStyle(stage)
    const colors = {
      main: tokens.getPropertyValue('--monogram-main').trim(),
      accent: tokens.getPropertyValue('--monogram-accent').trim(),
    }

    const toStatic = () => {
      scene?.dispose()
      scene = null
      setStatus('static')
    }

    const mount = () => {
      scene?.dispose()
      scene = createMonogramScene(host, {
        interactive: !motion.matches,
        colors,
        canvasClassName: styles.canvas,
        onFirstFrame: () => setStatus('live'),
        onContextLost: toStatic,
      })
      if (!scene) toStatic()
    }

    mount()

    /* Préférence changée en cours de visite : la scène est reconstruite avec
       ou sans réaction au curseur. */
    const onMotionChange = () => {
      if (scene) mount()
    }
    motion.addEventListener('change', onMotionChange)

    return () => {
      motion.removeEventListener('change', onMotionChange)
      scene?.dispose()
      scene = null
    }
  }, [])

  return (
    <div ref={stageRef} className={`${styles.stage} ${className ?? ''}`} data-status={status}>
      <MonogramStatic />
      <div ref={hostRef} className={styles.host} />
    </div>
  )
}
