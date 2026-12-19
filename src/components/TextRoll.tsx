import { MotionConfig, motion } from 'motion/react'

/**
 * Skiper UI — "Text roll navigation" (skiper58), https://skiper-ui.com
 * Adapted to this Vite + plain-CSS app: `framer-motion` becomes `motion/react`,
 * Tailwind utilities become the `.text-roll*` rules in `src/styles.css`, and the
 * duplicated letters are hidden from assistive tech behind one readable label.
 */
const STAGGER = 0.035

type TextRollProps = {
  children: string
  className?: string
  center?: boolean
}

export function TextRoll({ children, className = '', center = false }: TextRollProps) {
  const chars = Array.from(children)
  const delay = (index: number) =>
    center ? STAGGER * Math.abs(index - (chars.length - 1) / 2) : STAGGER * index

  const line = (ghost: boolean) => (
    <span className={ghost ? 'text-roll-line text-roll-ghost' : 'text-roll-line'} aria-hidden="true">
      {chars.map((char, index) => (
        <motion.span
          key={index}
          className="text-roll-char"
          variants={{
            initial: { y: ghost ? '115%' : 0 },
            hovered: { y: ghost ? 0 : '-115%' },
          }}
          transition={{ ease: 'easeInOut', delay: delay(index) }}
        >
          {char}
        </motion.span>
      ))}
    </span>
  )

  return (
    <MotionConfig reducedMotion="user">
      <motion.span initial="initial" whileHover="hovered" className={`text-roll ${className}`.trim()}>
        {line(false)}
        {line(true)}
        <span className="sr-only">{children}</span>
      </motion.span>
    </MotionConfig>
  )
}
