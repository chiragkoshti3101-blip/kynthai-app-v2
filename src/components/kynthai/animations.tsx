'use client'

import * as React from 'react'
import {
  motion,
  useInView,
  useMotionValue,
  useSpring,
  useReducedMotion,
  useAnimationControls,
  AnimatePresence,
  type Variants,
} from 'framer-motion'
import { cn } from '@/lib/utils'

/* ------------------------------------------------------------------ */
/* Shared animation constants — import these in components             */
/* ------------------------------------------------------------------ */
export const EASE_STANDARD = [0.16, 1, 0.3, 1] as const
export const EASE_OUT     = [0.22, 1, 0.36, 1] as const
export const DURATION_STANDARD = 0.75 as const


/* ------------------------------------------------------------------ */
/* useIsCoarsePointer — true on phones/tablets                          */
/* ------------------------------------------------------------------ */
/**
 * Touch-device policy: use this to reduce transform distance on phones and
 * tablets, while keeping the opacity reveal enabled. The previous policy
 * skipped all reveals on coarse pointers, which made iOS appear unanimated.
 */
export function useIsCoarsePointer(): boolean {
  const [coarse, setCoarse] = React.useState(false)
  React.useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(pointer: coarse)')
    setCoarse(mq.matches)
    const onChange = () => setCoarse(mq.matches)
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])
  return coarse
}

/**
 * Safari/WKWebView can keep a page alive while its compositor is suspended.
 * A pageshow/visibility resume gives motion components a fresh visible target
 * without requiring a full reload or depending on IntersectionObserver to
 * fire again after the page returns to the foreground.
 */
export function useAppResumeSignal(): boolean {
  const [resumed, setResumed] = React.useState(false)

  React.useEffect(() => {
    const onResume = () => setResumed(true)
    const onVisibility = () => {
      if (document.visibilityState === 'visible') onResume()
    }

    window.addEventListener('pageshow', onResume)
    window.addEventListener('focus', onResume)
    window.addEventListener('kynthai:app-resume', onResume)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('pageshow', onResume)
      window.removeEventListener('focus', onResume)
      window.removeEventListener('kynthai:app-resume', onResume)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  return resumed
}

/* ------------------------------------------------------------------ */
/* Reveal — fade + slide up when scrolled into view                    */
/* ------------------------------------------------------------------ */
export function Reveal({
  children,
  delay = 0,
  y = 24,
  className,
  once = true,
}: {
  children: React.ReactNode
  delay?: number
  y?: number
  className?: string
  once?: boolean
}) {
  const ref = React.useRef<HTMLDivElement>(null)
  // iOS blink fix: a negative root margin here was within a few px of Safari's
  // collapsing URL-bar height, so scrolling (which shrinks the viewport by that
  // amount) flipped sections sitting at the fold across the threshold. Sections
  // popped in on 'wrong' scrolls and the page read as blinking. Zero margin makes
  // the threshold the real viewport edge, which only moves for genuine scrolling.
  const inView = useInView(ref, { once, margin: '0px 0px 0px 0px' })
  const reduced = useReducedMotion()
  const coarse = useIsCoarsePointer()
  const resumed = useAppResumeSignal()

  // Touch devices still get motion, but avoid translate compositing on iOS.
  // This preserves a stable opacity reveal without the Safari blink/jank that
  // caused the old coarse-pointer short-circuit.
  const effectiveY = reduced || coarse ? 0 : y
  const skip = reduced

  // Reduced-motion users get content immediately; touch devices use a fade.
  if (skip) {
    return <div ref={ref as React.RefObject<HTMLDivElement>} className={className}>{children}</div>
  }

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: effectiveY }}
      animate={inView || resumed ? { opacity: 1, y: 0 } : { opacity: 0, y: effectiveY }}
      transition={{ duration: reduced ? 0.2 : 0.75, delay, ease: [0.16, 1, 0.3, 1] }}
      className={className}
      // ponytail: framer-motion writes a mid-flight inline transform on the
      // client while React is still hydrating the SSR'd style, which throws
      // minified React error #418 and (with the old fatal catcher) blanked
      // the page — exactly the login "can't sign in" regression. Suppressing
      // hydration warnings here is safe: the element's className/layout are
      // deterministic; only the transient animated transform differs.
      suppressHydrationWarning
    >
      {children}
    </motion.div>
  )
}

/* ------------------------------------------------------------------ */
/* StaggerGroup + StaggerItem                                          */
/* ------------------------------------------------------------------ */
const groupVariants: Variants = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.08, delayChildren: 0.05 },
  },
}

export function StaggerGroup({
  children,
  className,
  once = true,
}: {
  children: React.ReactNode
  className?: string
  once?: boolean
}) {
  const ref = React.useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once, margin: '0px 0px 0px 0px' })
  const reduced = useReducedMotion()
  const resumed = useAppResumeSignal()
  const skip = reduced
  if (skip) {
    return <div ref={ref as React.RefObject<HTMLDivElement>} className={className}>{children}</div>
  }

  return (
    <motion.div
      ref={ref}
      variants={reduced ? {} : groupVariants}
      initial="hidden"
      animate={inView || resumed ? 'show' : 'hidden'}
      className={className}
      style={reduced ? { opacity: inView ? 1 : 0 } : undefined}
      // ponytail: see Reveal — transient animated styles must not throw #418
      suppressHydrationWarning
    >
      {children}
    </motion.div>
  )
}

export function StaggerItem({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  const reduced = useReducedMotion()
  const coarse = useIsCoarsePointer()
  const item = React.useMemo<Variants>(
    () => ({
      hidden: { opacity: 0, y: reduced || coarse ? 0 : 20 },
      show: {
        opacity: 1,
        y: 0,
        transition: { duration: reduced ? 0.35 : 0.65, ease: [0.16, 1, 0.3, 1] },
      },
    }),
    [reduced, coarse],
  )
  return (
    <motion.div variants={item} className={className} suppressHydrationWarning>
      {children}
    </motion.div>
  )
}

/* ------------------------------------------------------------------ */
/* ScrollReveal — fade + rise for a single block when scrolled into view */
/* ------------------------------------------------------------------ */
export function ScrollReveal({
  children,
  delay = 0,
  y = 22,
  className,
}: {
  children: React.ReactNode
  delay?: number
  y?: number
  className?: string
}) {
  const ref = React.useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, margin: '0px 0px 0px 0px' })
  const reduced = useReducedMotion()
  const coarse = useIsCoarsePointer()
  const resumed = useAppResumeSignal()
  const skip = reduced
  const effectiveY = reduced || coarse ? 0 : y
  if (skip) {
    return <div ref={ref as React.RefObject<HTMLDivElement>} className={className}>{children}</div>
  }
  return (
    <motion.div
      ref={ref}
      initial={reduced ? { opacity: 0.001 } : { opacity: 0, y: effectiveY }}
      animate={inView || resumed ? { opacity: 1, y: 0 } : undefined}
      transition={{ duration: reduced ? 0.35 : 0.7, delay, ease: [0.16, 1, 0.3, 1] }}
      className={className}
      suppressHydrationWarning
    >
      {children}
    </motion.div>
  )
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
  const resumed = useAppResumeSignal()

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

  React.useEffect(() => {
    if (!resumed) return
    void controls.start({
      opacity: 1,
      y: 0,
      transition: { duration: reduced ? 0 : 0.18, ease: 'easeOut' },
    })
  }, [controls, reduced, resumed])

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
