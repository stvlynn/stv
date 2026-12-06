'use client'

import { ArrowUpRight, Pause, Play, X } from 'lucide-react'
import { AnimatePresence, motion, type PanInfo, useReducedMotion } from 'motion/react'
import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react'
import { createPortal } from 'react-dom'
import { formatMomentAge, type Moment } from '@/entities/moment'
import type { Avatar } from '@/entities/profile'
import { getCopy, LOCALE_META, type Locale } from '@/shared/i18n'
import { cn, EASE_DRAWER, EASE_OUT, useIsClient } from '@/shared/lib'
import { PresenceGate, useModalScope } from '@/shared/ui/motion'
import { storyContent, storyTextLength } from '../lib/story-content'

/** A story stays up for five seconds, plus time to read whatever it says. */
const BASE_MS = 5_000
const PER_CHARACTER_MS = 40
const LONGEST_MS = 15_000
/** A press held longer than this pauses the story instead of skipping it. */
const HOLD_MS = 200
/** A tap in the left part of the story goes back; anywhere else goes on. */
const BACK_ZONE = 0.3
/** Pulling the story down this far, or flicking it, closes the viewer. */
const DISMISS_OFFSET = 120
const DISMISS_VELOCITY = 600
const TAP_SLOP = 8

export interface StoryViewerProps {
  stories: readonly Moment[]
  /** The open story's index; null while the viewer is closed. */
  index: number | null
  /** Moves to another story, or closes the viewer with null. */
  onIndexChange: (index: number | null) => void
  onSeen: (id: number) => void
  /** Viewport point the viewer opens out of and closes back into: the avatar's centre. */
  origin: { x: number; y: number }
  avatar: Avatar
  name: string
  locale: Locale
}

/**
 * Full-screen stories on an always-dark stage. The viewer opens as a circle
 * growing out of the avatar and closes back into it. Each story runs for its
 * own time, shown by a segment at the top; tap right to go on, left to go
 * back, hold to pause, pull down to close. Arrow keys, Space and Escape do
 * the same from the keyboard.
 */
export function StoryViewer(props: StoryViewerProps) {
  const { index, stories, origin, locale, onIndexChange } = props
  const mounted = useIsClient()
  const reduce = useReducedMotion() ?? false
  const root = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const open = mounted && index !== null
  useModalScope(open, root, panel, () => onIndexChange(null))
  if (!mounted) return null

  const story = index === null ? undefined : stories[index]
  const reach = Math.hypot(
    Math.max(origin.x, window.innerWidth - origin.x),
    Math.max(origin.y, window.innerHeight - origin.y)
  )
  const at = `${origin.x}px ${origin.y}px`
  const reveal = reduce
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { clipPath: `circle(0px at ${at})` },
        animate: { clipPath: `circle(${reach}px at ${at})` },
        exit: { clipPath: `circle(0px at ${at})` }
      }

  return createPortal(
    <div ref={root}>
      <AnimatePresence>
        {story && index !== null && (
          <PresenceGate>
            {({ gate }) => (
              <motion.div
                {...reveal}
                transition={{ duration: reduce ? 0.15 : 0.5, ease: EASE_DRAWER }}
                className="fixed inset-0 z-[100]"
              >
                <div
                  {...gate}
                  aria-hidden="true"
                  onClick={() => onIndexChange(null)}
                  className="absolute inset-0 bg-scrim/85 backdrop-blur-xl"
                />
                <div className="pointer-events-none absolute inset-0 grid place-items-center sm:p-6">
                  <StoryPanel
                    {...props}
                    story={story}
                    index={index}
                    panelRef={panel}
                    gate={gate}
                    reduce={reduce}
                    intlLocale={LOCALE_META[locale].intl}
                  />
                </div>
              </motion.div>
            )}
          </PresenceGate>
        )}
      </AnimatePresence>
    </div>,
    document.body
  )
}

function StoryPanel({
  stories,
  story,
  index,
  onIndexChange,
  onSeen,
  avatar,
  name,
  locale,
  intlLocale,
  panelRef,
  gate,
  reduce
}: StoryViewerProps & {
  story: Moment
  index: number
  intlLocale: string
  panelRef: RefObject<HTMLDivElement | null>
  gate: { inert: boolean; style: { pointerEvents: 'auto' | 'none' } }
  reduce: boolean
}) {
  const copy = getCopy(locale).stories
  const content = useMemo(() => storyContent(story.html), [story.html])
  const duration = Math.min(
    LONGEST_MS,
    BASE_MS + storyTextLength(story.text, story.html) * PER_CHARACTER_MS
  )
  const [paused, setPaused] = useState(false)
  const [held, setHeld] = useState(false)
  const [hidden, setHidden] = useState(false)
  /** Bumped to play the current story again from the start. */
  const [replay, setReplay] = useState(0)
  const press = useRef<{ x: number; y: number; timer: number } | null>(null)
  /** The picture that finished loading; a story's time starts once its picture is in. */
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null)
  const imageSrc = content.image?.src ?? null
  const ready = imageSrc === null || loadedSrc === imageSrc
  const running = ready && !paused && !held && !hidden
  const nextImageSrc = useMemo(() => {
    const next = stories[index + 1]
    return next ? storyContent(next.html).image?.src : undefined
  }, [stories, index])

  useEffect(() => onSeen(story.id), [onSeen, story.id])
  // Fetch the next story's picture while this one plays, so it is in when its turn comes.
  useEffect(() => {
    if (nextImageSrc) new Image().src = nextImageSrc
  }, [nextImageSrc])
  useEffect(() => {
    const sync = () => setHidden(document.visibilityState === 'hidden')
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [])

  const go = (step: -1 | 1) => {
    const next = index + step
    if (next < 0) setReplay((count) => count + 1)
    else onIndexChange(next < stories.length ? next : null)
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if ((event.target as Element).closest('a, button')) return
    const timer = window.setTimeout(() => setHeld(true), HOLD_MS)
    press.current = { x: event.clientX, y: event.clientY, timer }
  }
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const start = press.current
    press.current = null
    if (!start) return
    window.clearTimeout(start.timer)
    if (held) {
      setHeld(false)
      return
    }
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > TAP_SLOP) return
    const { left, width } = event.currentTarget.getBoundingClientRect()
    go(event.clientX - left < width * BACK_ZONE ? -1 : 1)
  }
  const onPointerCancel = () => {
    if (press.current) window.clearTimeout(press.current.timer)
    press.current = null
    setHeld(false)
  }
  const onDragEnd = (_: unknown, { offset, velocity }: PanInfo) => {
    if (offset.y > DISMISS_OFFSET || velocity.y > DISMISS_VELOCITY) onIndexChange(null)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      go(event.key === 'ArrowLeft' ? -1 : 1)
    } else if (event.key === ' ' && !(event.target as Element).closest('a, button')) {
      event.preventDefault()
      setPaused((value) => !value)
    }
  }

  return (
    <motion.div
      {...gate}
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-label={copy.dialog}
      tabIndex={-1}
      drag={reduce ? false : 'y'}
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={{ top: 0, bottom: 0.6 }}
      onDragEnd={onDragEnd}
      onKeyDown={onKeyDown}
      className="pointer-events-auto relative flex h-full w-full touch-none flex-col overflow-hidden bg-substrate text-substrate-ink outline-none select-none sm:aspect-[9/16] sm:h-[min(88svh,860px)] sm:w-auto sm:rounded-continuous-panel sm:shadow-[var(--shadow-5)]"
    >
      <header className="relative z-10 px-3 pt-3 pb-2">
        <div className="flex gap-1" aria-hidden="true">
          {stories.map((item, position) => (
            <span
              key={item.id}
              className="h-[3px] flex-1 overflow-hidden rounded-full bg-substrate-tint"
            >
              <span
                key={position === index ? `${item.id}-${replay}` : item.id}
                className="block h-full origin-left rounded-full bg-substrate-hi"
                style={
                  position === index
                    ? {
                        animation: `story-progress ${duration}ms linear forwards`,
                        animationPlayState: running ? 'running' : 'paused'
                      }
                    : { scale: position < index ? '1 1' : '0 1' }
                }
                onAnimationEnd={position === index ? () => go(1) : undefined}
              />
            </span>
          ))}
        </div>
        <div className="mt-2.5 flex items-center gap-2.5">
          <img
            src={avatar.src}
            srcSet={avatar.srcSet}
            alt=""
            width={32}
            height={32}
            className="size-8 rounded-full"
          />
          <span className="text-sm font-medium text-substrate-hi">{name}</span>
          <time dateTime={story.createdAt} className="text-sm text-substrate-muted">
            {formatMomentAge(story.createdAt, new Date(), intlLocale)}
          </time>
          <span className="flex-1" />
          <StageButton
            label={paused ? copy.play : copy.pause}
            onClick={() => setPaused((value) => !value)}
          >
            {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
          </StageButton>
          <StageButton label={copy.close} onClick={() => onIndexChange(null)}>
            <X className="size-[18px]" />
          </StageButton>
        </div>
        <p aria-live="polite" className="visually-hidden">
          {copy.position(index + 1, stories.length)}
        </p>
      </header>

      <div
        className="relative flex-1"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onPointerLeave={onPointerCancel}
      >
        <AnimatePresence initial={false} mode="popLayout">
          <motion.article
            key={`${story.id}-${replay}`}
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 1.02, filter: 'blur(8px)' }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1, filter: 'blur(0px)' }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, filter: 'blur(8px)' }}
            transition={{ duration: 0.3, ease: EASE_OUT }}
            className="absolute inset-0"
          >
            {content.image ? (
              <>
                <img
                  aria-hidden="true"
                  src={content.image.src}
                  alt=""
                  className={cn(
                    'absolute inset-0 size-full scale-125 object-cover blur-2xl transition-opacity duration-300',
                    ready ? 'opacity-50' : 'opacity-0'
                  )}
                />
                <img
                  // A picture already in the cache may finish before React listens for `load`.
                  ref={(img) => {
                    if (img?.complete) setLoadedSrc(img.src)
                  }}
                  src={content.image.src}
                  alt={content.image.alt}
                  draggable={false}
                  aria-busy={!ready}
                  // A picture that fails to load must not hold the story forever.
                  onLoad={(event) => setLoadedSrc(event.currentTarget.src)}
                  onError={(event) => setLoadedSrc(event.currentTarget.src)}
                  className={cn(
                    'absolute inset-0 size-full object-contain transition-opacity duration-300',
                    ready ? 'opacity-100' : 'opacity-0'
                  )}
                />
                <div className="absolute inset-x-0 bottom-0 bg-substrate/70 px-5 py-4 backdrop-blur-md">
                  <p className="font-medium text-pretty text-substrate-hi">{story.text}</p>
                  {content.html && <StoryBody html={content.html} className="mt-1.5 text-sm" />}
                </div>
              </>
            ) : (
              <div className="flex h-full flex-col justify-center gap-5 overflow-y-auto px-7 py-10">
                <p className="display-face text-[2.5rem] text-balance text-substrate-hi">
                  {story.text}
                </p>
                {content.html && <StoryBody html={content.html} className="text-[15px]" />}
              </div>
            )}
          </motion.article>
        </AnimatePresence>
      </div>

      <footer className="relative z-10 flex justify-center px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <a
          href={story.url}
          target="_blank"
          rel="noopener"
          className="inline-flex h-10 pressable items-center gap-1 rounded-full border border-substrate-edge px-4 text-sm text-substrate-ink hover:bg-substrate-line hover:text-substrate-hi"
        >
          {copy.reply}
          <ArrowUpRight aria-hidden="true" className="size-3.5" />
        </a>
      </footer>
    </motion.div>
  )
}

/** A control on the dark stage: a round, quiet button. */
function StageButton({
  label,
  onClick,
  children
}: {
  label: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-9 pressable place-items-center rounded-full text-substrate-ink hover:bg-substrate-line hover:text-substrate-hi"
    >
      {children}
    </button>
  )
}

/** A story's text body: GitHub's sanitized rendering of the issue, set small on the stage. */
function StoryBody({ html, className }: { html: string; className?: string }) {
  return (
    <div
      className={cn(
        'leading-relaxed text-pretty text-substrate-ink [&_a]:text-substrate-hi [&_a]:underline [&_a]:underline-offset-2 [&_code]:font-mono [&_code]:text-[0.9em] [&_img]:mt-3 [&_img]:rounded-xl [&_li]:mt-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_p+p]:mt-3 [&_ul]:list-disc [&_ul]:pl-5',
        className
      )}
      // GitHub renders and sanitizes issue bodies; only the owner's issues get here.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
