'use client'

import { PlayerState, YouTubeEmbed } from '@stv/music/youtube-embed'
import {
  ArrowUpRight,
  ChevronDown,
  ListMusic,
  Pause,
  Play,
  SkipBack,
  SkipForward
} from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  activeLine,
  clock,
  hasTranslation,
  showsTranslation,
  type Track
} from '@/entities/playlist'
import { getCopy, type Locale } from '@/shared/i18n'
import { EASE_OUT } from '@/shared/lib'
import { YouTubeMusicIcon } from '@/shared/ui/brand'
import { usePlaylist } from '../model/use-playlist'

/** How far ahead of the viewport to preload the YouTube iframe. */
const PRELOAD_MARGIN = '400px'
/** Where the sung line sits in the lyrics viewport, as a share of its height. */
const LYRICS_FOCUS = 0.38

const EXTERNAL_LINK = { target: '_blank', rel: 'noopener noreferrer' } as const

/**
 * The homepage playlist player, placed directly under the intro bio.
 * Renders nothing until at least one `music`-labelled GitHub issue resolves
 * via `/api/music/<id>`. Reuses one `YouTubeEmbed` across tracks so switching
 * and auto-advancing keep playback alive.
 */
export function HomeMusicPlayer({ locale }: { locale: Locale }) {
  const tracks = usePlaylist()
  if (tracks.length === 0) return null
  return <PlaylistCard tracks={tracks} locale={locale} />
}

function PlaylistCard({ tracks, locale }: { tracks: readonly Track[]; locale: Locale }) {
  const copy = getCopy(locale).music
  const reduceMotion = useReducedMotion()
  const titleId = useId()
  const playlistId = useId()

  const [index, setIndex] = useState(0)
  const [started, setStarted] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [error, setError] = useState(false)
  const [activeLyric, setActiveLyric] = useState(-1)
  const [playlistOpen, setPlaylistOpen] = useState(false)
  const [cardVisible, setCardVisible] = useState(true)

  const track = tracks[index] ?? tracks[0]!
  const hasMultiple = tracks.length > 1
  const lyrics = track.lyrics
  const lyricLang = lyrics && lyrics.lang !== 'und' ? lyrics.lang : undefined
  const translated = lyrics ? hasTranslation(lyrics) : false
  const showTranslation =
    translated && lyrics?.translationLang
      ? showsTranslation(lyrics.lang, lyrics.translationLang, navigator.languages)
      : false

  const cardRef = useRef<HTMLElement>(null)
  const screenRef = useRef<HTMLDivElement>(null)
  const sliderRef = useRef<HTMLInputElement>(null)
  const elapsedRef = useRef<HTMLSpanElement>(null)
  const lyricsViewportRef = useRef<HTMLDivElement>(null)
  const lineRefs = useRef<(HTMLButtonElement | null)[]>([])
  const dockLyricRef = useRef<HTMLSpanElement>(null)

  const embedRef = useRef<YouTubeEmbed | null>(null)
  const frameRef = useRef(0)
  const draggingRef = useRef(false)
  const wantsPlayRef = useRef(false)
  const indexRef = useRef(index)
  const tracksRef = useRef(tracks)
  const activeLyricRef = useRef(activeLyric)

  useEffect(() => {
    indexRef.current = index
  }, [index])

  useEffect(() => {
    tracksRef.current = tracks
  }, [tracks])

  useEffect(() => {
    activeLyricRef.current = activeLyric
  }, [activeLyric])

  const updateProgressDom = useCallback((time: number, duration: number) => {
    if (draggingRef.current) return
    const slider = sliderRef.current
    if (slider) {
      slider.value = String(time)
      slider.style.setProperty('--value', String(duration ? Math.min(time / duration, 1) : 0))
    }
    if (elapsedRef.current) {
      elapsedRef.current.textContent = clock(time)
    }
  }, [])

  const placeLyrics = useCallback((lineIndex: number) => {
    const viewport = lyricsViewportRef.current
    if (!viewport) return
    const line = lineRefs.current[Math.max(lineIndex, 0)]
    if (!line) return
    const offset = viewport.clientHeight * LYRICS_FOCUS - (line.offsetTop + line.offsetHeight / 2)
    viewport.style.setProperty(
      '--offset',
      `${Math.min(offset, viewport.clientHeight * LYRICS_FOCUS)}px`
    )
  }, [])

  const renderFrame = useCallback(
    (time: number) => {
      const current = tracksRef.current[indexRef.current]
      if (!current) return
      updateProgressDom(time, current.duration)
      const lines = current.lyrics?.lines
      if (lines && lines.length > 0) {
        const nextLine = activeLine(lines, time)
        if (nextLine !== activeLyricRef.current) {
          activeLyricRef.current = nextLine
          setActiveLyric(nextLine)
        }
      }
    },
    [updateProgressDom]
  )

  const scheduleTick = useCallback(() => {
    const tick = () => {
      const embed = embedRef.current
      if (!embed) return
      renderFrame(embed.currentTime)
      frameRef.current = embed.playing ? requestAnimationFrame(tick) : 0
    }
    cancelAnimationFrame(frameRef.current)
    tick()
  }, [renderFrame])

  const ensureEmbed = useCallback(
    (initialTrack?: Track): YouTubeEmbed | null => {
      if (embedRef.current) return embedRef.current
      const screen = screenRef.current
      const target = initialTrack ?? tracksRef.current[indexRef.current]
      if (!screen || !target) return null

      const embed = new YouTubeEmbed(target.id, `${target.title} · ${target.artist}`, {
        onState: (state) => {
          if (state === PlayerState.Playing) {
            setStarted(true)
            setError(false)
          }
          if (state === PlayerState.Ended) {
            const nextIndex = indexRef.current + 1
            const nextTrack = tracksRef.current[nextIndex]
            if (nextTrack) {
              indexRef.current = nextIndex
              activeLyricRef.current = -1
              wantsPlayRef.current = true
              setIndex(nextIndex)
              setActiveLyric(-1)
              setError(false)
              setPlaying(true)
              updateProgressDom(0, nextTrack.duration)
              embed.load(nextTrack.id, true)
              scheduleTick()
              return
            }
          }
          if (
            state === PlayerState.Playing ||
            state === PlayerState.Paused ||
            state === PlayerState.Ended
          ) {
            wantsPlayRef.current = false
          }
          setPlaying(wantsPlayRef.current || embed.playing)
          scheduleTick()
        },
        onError: () => {
          wantsPlayRef.current = false
          setPlaying(false)
          setError(true)
        }
      })

      embedRef.current = embed
      screen.append(embed.frame)
      return embed
    },
    [scheduleTick, updateProgressDom]
  )

  // Preload iframe when card nears viewport, and track visibility for the floating dock.
  useEffect(() => {
    const card = cardRef.current
    if (!card) return

    const preload = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          ensureEmbed()
          preload.disconnect()
        }
      },
      { rootMargin: PRELOAD_MARGIN }
    )
    const visibility = new IntersectionObserver(([entry]) => {
      if (entry) setCardVisible(entry.isIntersecting)
    })

    preload.observe(card)
    visibility.observe(card)

    return () => {
      preload.disconnect()
      visibility.disconnect()
    }
  }, [ensureEmbed])

  // Clean up embed and rAF on unmount.
  useEffect(() => {
    return () => {
      cancelAnimationFrame(frameRef.current)
      embedRef.current?.destroy()
      embedRef.current = null
    }
  }, [])

  // Keep the active lyric line positioned as it changes or as the viewport resizes.
  useEffect(() => {
    placeLyrics(activeLyric)
  }, [activeLyric, index, placeLyrics])

  useEffect(() => {
    const viewport = lyricsViewportRef.current
    if (!viewport) return
    const observer = new ResizeObserver(() => placeLyrics(activeLyricRef.current))
    observer.observe(viewport)
    return () => observer.disconnect()
  }, [index, placeLyrics])

  // Reset slider visual to 0 when track changes.
  useEffect(() => {
    updateProgressDom(0, track.duration)
    lineRefs.current = []
  }, [index, track.duration, updateProgressDom])

  const dockShown = started && !cardVisible
  const activeLineData = activeLyric >= 0 ? lyrics?.lines[activeLyric] : undefined
  const dockHasLyric = Boolean(activeLineData?.text)

  // Subtle fade-up when the lyric line in the floating dock changes.
  useEffect(() => {
    if (reduceMotion || !dockShown || !dockHasLyric) return
    dockLyricRef.current?.animate(
      [
        { opacity: 0, translate: '0 4px' },
        { opacity: 1, translate: '0 0' }
      ],
      { duration: 280, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    )
  }, [activeLyric, dockHasLyric, dockShown, reduceMotion])

  const selectTrack = useCallback(
    (nextIndex: number, autoPlay: boolean) => {
      const wrapped =
        ((nextIndex % tracksRef.current.length) + tracksRef.current.length) %
        tracksRef.current.length
      const nextTrack = tracksRef.current[wrapped]
      if (!nextTrack) return

      indexRef.current = wrapped
      activeLyricRef.current = -1
      setIndex(wrapped)
      setActiveLyric(-1)
      setError(false)
      updateProgressDom(0, nextTrack.duration)

      const existing = embedRef.current
      if (existing) {
        wantsPlayRef.current = autoPlay
        setPlaying(autoPlay)
        if (autoPlay) setStarted(true)
        existing.load(nextTrack.id, autoPlay)
        scheduleTick()
        return
      }
      if (autoPlay) {
        const created = ensureEmbed(nextTrack)
        if (created) {
          wantsPlayRef.current = true
          setPlaying(true)
          setStarted(true)
          created.play()
        }
      }
    },
    [ensureEmbed, scheduleTick, updateProgressDom]
  )

  const togglePlay = useCallback(() => {
    const embed = ensureEmbed()
    if (!embed) return
    if (playing) {
      wantsPlayRef.current = false
      embed.pause()
      setPlaying(false)
      return
    }
    wantsPlayRef.current = true
    setPlaying(true)
    embed.play()
  }, [ensureEmbed, playing])

  const seek = useCallback(
    (seconds: number) => {
      const embed = ensureEmbed()
      if (!embed) return
      embed.seek(seconds)
      renderFrame(seconds)
      if (!playing) {
        wantsPlayRef.current = true
        setPlaying(true)
        embed.play()
      }
    },
    [ensureEmbed, playing, renderFrame]
  )

  const handleReturn = useCallback(() => {
    cardRef.current?.scrollIntoView({
      behavior: reduceMotion ? 'instant' : 'smooth',
      block: 'center'
    })
    cardRef.current?.querySelector<HTMLButtonElement>('[data-home-music-play]')?.focus({
      preventScroll: true
    })
  }, [reduceMotion])

  return (
    <>
      <motion.section
        ref={cardRef}
        className="home-player mt-8 material-panel"
        data-material="raised"
        data-started={started ? '' : undefined}
        data-playing={playing ? '' : undefined}
        data-error={error ? '' : undefined}
        data-show-translation={showTranslation ? '' : undefined}
        aria-labelledby={titleId}
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0.15 : 0.45, ease: EASE_OUT }}
      >
        <div className="home-player-head">
          <div className="home-player-art">
            {track.artwork && (
              <img
                src={track.artwork.src}
                width={track.artwork.width}
                height={track.artwork.height}
                alt=""
                decoding="async"
              />
            )}
            <div className="home-player-screen" ref={screenRef} />
          </div>

          <div className="home-player-info">
            <a id={titleId} className="home-player-title" href={track.url} {...EXTERNAL_LINK}>
              <span className="home-player-title-text">{track.title}</span>
              <YouTubeMusicIcon className="home-player-brand" />
            </a>
            <p className="home-player-artist">{track.artist}</p>
          </div>

          <div className="home-player-controls">
            {hasMultiple && (
              <button
                type="button"
                className="home-player-skip"
                aria-label={copy.previous}
                onClick={() => selectTrack(index - 1, playing || started)}
              >
                <SkipBack className="size-4 fill-current" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              className="home-player-play"
              data-home-music-play
              aria-label={playing ? copy.pause : copy.play}
              onClick={togglePlay}
            >
              <Play className="icon-play size-[18px] fill-current" aria-hidden="true" />
              <Pause className="icon-pause size-[18px] fill-current" aria-hidden="true" />
            </button>

            {hasMultiple && (
              <button
                type="button"
                className="home-player-skip"
                aria-label={copy.next}
                onClick={() => selectTrack(index + 1, playing || started)}
              >
                <SkipForward className="size-4 fill-current" aria-hidden="true" />
              </button>
            )}

            <a className="home-player-listen pressable" href={track.url} {...EXTERNAL_LINK}>
              {copy.listen}
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="home-player-progress">
          <span className="home-player-time tabular-nums" ref={elapsedRef}>
            {clock(0)}
          </span>
          <input
            ref={sliderRef}
            className="home-player-slider"
            type="range"
            min={0}
            max={track.duration}
            step={0.1}
            defaultValue={0}
            aria-label={copy.seek}
            onInput={(event) => {
              draggingRef.current = true
              const value = Number(event.currentTarget.value)
              event.currentTarget.style.setProperty(
                '--value',
                String(track.duration ? value / track.duration : 0)
              )
              if (elapsedRef.current) elapsedRef.current.textContent = clock(value)
            }}
            onChange={(event) => {
              draggingRef.current = false
              seek(Number(event.currentTarget.value))
            }}
          />
          <span className="home-player-time tabular-nums">{clock(track.duration)}</span>
        </div>

        <p className="home-player-unavailable">{copy.unavailable}</p>

        {lyrics && (
          <div className="home-player-lyrics-fold">
            <div className="home-player-fold-inner">
              <div
                ref={lyricsViewportRef}
                className="home-player-lyrics"
                role="region"
                aria-label={copy.lyrics}
              >
                <ol className="home-player-lines">
                  {lyrics.lines.map((line, lineIndex) => (
                    <li key={`${track.id}-${lineIndex}-${line.time}`}>
                      <button
                        ref={(element) => {
                          lineRefs.current[lineIndex] = element
                        }}
                        type="button"
                        className={line.text ? 'home-player-line' : 'home-player-line gap'}
                        tabIndex={-1}
                        aria-current={activeLyric === lineIndex ? 'true' : undefined}
                        onClick={() => seek(line.time)}
                      >
                        {line.text ? (
                          <>
                            <span className="home-player-line-text" lang={lyricLang}>
                              {line.text}
                            </span>
                            {translated && line.translation && (
                              <span
                                className="home-player-line-translation"
                                lang={lyrics.translationLang}
                              >
                                {line.translation}
                              </span>
                            )}
                          </>
                        ) : (
                          <span aria-hidden="true">···</span>
                        )}
                      </button>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        )}

        {hasMultiple && (
          <div className="home-player-playlist" data-open={playlistOpen ? '' : undefined}>
            <button
              type="button"
              className="home-player-playlist-toggle"
              aria-expanded={playlistOpen}
              aria-controls={playlistId}
              aria-label={playlistOpen ? copy.hidePlaylist : copy.showPlaylist}
              onClick={() => setPlaylistOpen((open) => !open)}
            >
              <span className="flex items-center gap-2">
                <ListMusic className="size-3.5 text-muted-foreground" aria-hidden="true" />
                <span className="text-xs font-medium text-muted-foreground">{copy.playlist}</span>
              </span>
              <span className="flex items-center gap-1.5 text-xs text-faint tabular-nums">
                <span>
                  {index + 1} / {tracks.length}
                </span>
                <ChevronDown className="home-player-playlist-chevron size-3.5" aria-hidden="true" />
              </span>
            </button>

            <div id={playlistId} className="home-player-playlist-fold">
              <div className="home-player-fold-inner">
                <ol className="home-player-playlist-list">
                  {tracks.map((item, itemIndex) => {
                    const isCurrent = itemIndex === index
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          className="home-player-playlist-item list-row"
                          aria-current={isCurrent ? 'true' : undefined}
                          onClick={() => {
                            if (isCurrent) togglePlay()
                            else selectTrack(itemIndex, true)
                          }}
                        >
                          <span className="home-player-playlist-index tabular-nums">
                            {itemIndex + 1}
                          </span>
                          <span className="home-player-playlist-thumb">
                            {item.artwork && (
                              <img
                                src={item.artwork.src}
                                width={32}
                                height={32}
                                alt=""
                                decoding="async"
                              />
                            )}
                          </span>
                          <span className="min-w-0 flex-1 text-start">
                            <span className="home-player-playlist-title">{item.title}</span>
                            <span className="home-player-playlist-artist">{item.artist}</span>
                          </span>
                          <span className="shrink-0 text-xs text-faint tabular-nums">
                            {clock(item.duration)}
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ol>
              </div>
            </div>
          </div>
        )}
      </motion.section>

      {createPortal(
        <div
          className="home-player-dock material-panel"
          data-material="raised"
          data-shown={dockShown ? '' : undefined}
          data-playing={playing ? '' : undefined}
          data-line={dockHasLyric ? '' : undefined}
          data-show-translation={showTranslation ? '' : undefined}
          inert={!dockShown}
        >
          {track.artwork && (
            <img
              className="home-player-dock-art"
              src={track.artwork.src}
              alt=""
              width={36}
              height={36}
              decoding="async"
            />
          )}
          <button
            type="button"
            className="home-player-dock-line"
            aria-label={copy.backToPlayer}
            onClick={handleReturn}
          >
            <span className="home-player-dock-now">
              <span className="home-player-dock-primary">{track.title}</span>
              <span className="home-player-dock-secondary">{track.artist}</span>
            </span>
            <span ref={dockLyricRef} className="home-player-dock-lyric">
              <span className="home-player-dock-primary" lang={lyricLang}>
                {activeLineData?.text ?? ''}
              </span>
              {translated && (
                <span
                  className="home-player-dock-secondary home-player-dock-translation"
                  lang={lyrics?.translationLang}
                >
                  {activeLineData?.translation ?? ''}
                </span>
              )}
            </span>
          </button>
          {hasMultiple && (
            <button
              type="button"
              className="home-player-dock-skip"
              aria-label={copy.next}
              onClick={() => selectTrack(index + 1, true)}
            >
              <SkipForward className="size-3.5 fill-current" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            className="home-player-play home-player-dock-play"
            aria-label={playing ? copy.pause : copy.play}
            onClick={togglePlay}
          >
            <Play className="icon-play size-[15px] fill-current" aria-hidden="true" />
            <Pause className="icon-pause size-[15px] fill-current" aria-hidden="true" />
          </button>
        </div>,
        document.body
      )}
    </>
  )
}
