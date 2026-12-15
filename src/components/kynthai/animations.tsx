'use client'

import * as React from 'react'
import {
  motion,
  useMotionValue,
  useSpring,
  useReducedMotion,
  useAnimationControls,
  AnimatePresence,
} from 'framer-motion'
import { cn } from '@/lib/utils'

/* ------------------------------------------------------------------ */
/* Shared animation constants — import these in components             */
/* ------------------------------------------------------------------ */
export const EASE_STANDARD = [0.16, 1, 0.3, 1] as const
export const EASE_OUT     = [0.22, 1, 0.36, 1] as const
export const DURATION_STANDARD = 0.75 as const

/* ------------------------------------------------------------------ */
/* Reveal wrappers                                                     */
/* ------------------------------------------------------------------ */
/**
 * Landing-page content must be visible on the first paint and without
 * JavaScript. Earlier versions rendered these wrappers at opacity:0 and
 * waited for an IntersectionObserver to reveal them, which left the whole
 * landing page blank on phones when hydration was slow or skipped.
 * These wrappers now always render their children at full opacity.
 * Props are kept so callers do not change.
 */
export function Reveal({
  children,
  className,
}: {
  children: React.ReactNode
  delay?: number
  y?: number
  className?: string
  once?: boolean
}) {
  return <div className={className}>{children}</div>
}

export function StaggerGroup({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
  once?: boolean
}) {
  return <div className={className}>{children}</div>
}

export function StaggerItem({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return <div className={className}>{children}</div>
}

export function ScrollReveal({
  children,
  className,
}: {
  children: React.ReactNode
  delay?: number
  y?: number
  className?: string
}) {
  return <div className={className}>{children}</div>
}

/* ------------------------------------------------------------------ */
/* Magnetic — button that subtly follows the cursor                    */
/* ------------------------------------------------------------------ */
export function Magnetic({
  children,
  strength = 0.35,
  className,
}: {
  children: React.ReactNode
  strength?: number
  className?: string
}) {
  const ref = React.useRef<HTMLDivElement>(null)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const sx = useSpring(x, { stiffness: 180, damping: 14 })
  const sy = useSpring(y, { stiffness: 180, damping: 14 })

  function onMove(e: React.MouseEvent<HTMLDivElement>) {
    const el = ref.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const relX = e.clientX - (rect.left + rect.width / 2)
    const relY = e.clientY - (rect.top + rect.height / 2)
    x.set(relX * strength)
    y.set(relY * strength)
  }
  function onLeave() {
    x.set(0)
    y.set(0)
  }

  return (
    <motion.div
      ref={ref}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      style={{ x: sx, y: sy }}
      className={cn('inline-block', className)}
    >
      {children}
    </motion.div>
  )
}

/* ------------------------------------------------------------------ */
/* FadeIn helper for tab/page transitions                              */
/* ------------------------------------------------------------------ */
export function FadeIn({
  children,
  className,
  delay = 0,
}: {
  children: React.ReactNode
  className?: string
  delay?: number
}) {
  const reduced = useReducedMotion()
  const controls = useAnimationControls()

  // Start the entrance animation only AFTER hydration: framer-motion kicks
  // off mount-driven animations in a layout effect, so the DOM style is
  // already mid-flight (e.g. translateY(9.7px)) when React diffs the
  // SSR'd inline style (translateY(12px)) → minified error #418 → the old
  // fatal catcher blanked the whole page (the login "can't sign in"
  // regression). useEffect + rAF runs strictly after the hydration diff.
  React.useEffect(() => {
    const raf = requestAnimationFrame(() => {
      controls.start({
        opacity: 1,
        y: 0,
        transition: { duration: reduced ? 0 : 0.18, delay: reduced ? 0 : delay * 0.5, ease: 'easeOut' },
      })
    })
    return () => cancelAnimationFrame(raf)
  }, [controls, reduced, delay])

  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 6 }}
      animate={controls}
      exit={reduced ? undefined : { opacity: 0, transition: { duration: 0.1 } }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export { AnimatePresence, motion }
