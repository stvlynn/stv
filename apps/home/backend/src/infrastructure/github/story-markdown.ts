import type { FormattedText, TextSpan } from '../../domain/channel-post/channel-post.ts'
import type { StoryDraft } from '../../domain/channel-post/story-draft.ts'

const KEY_COMMENT = /<!--\s*stories-bot:([^>]*?)\s*-->/

/**
 * An issue body for a story: the photo, the text, and a comment holding the
 * keys of the post it came from. GitHub drops comments when it renders the
 * body, so the keys never reach the page.
 */
export function storyIssueBody(
  draft: StoryDraft,
  photoUrl: string | null,
  keys: readonly string[]
): string {
  const blocks = [
    photoUrl === null ? null : `![](${photoUrl})`,
    draft.body === null ? null : `<div>${formattedHtml(draft.body)}</div>`,
    `<!-- stories-bot:${keys.join(' ')} -->`
  ]
  return blocks.filter((block) => block !== null).join('\n\n')
}

/** The keys a story's body remembers; none for an issue the bot did not write. */
export function storyIssueKeys(body: string): string[] {
  const match = KEY_COMMENT.exec(body)
  return match?.[1] ? match[1].split(/\s+/).filter(Boolean) : []
}

/**
 * Formatted text as one line of HTML. Kept on a single line, the whole of it
 * is one Markdown HTML block, so GitHub takes it as written instead of
 * reading `*`, `#` or `_` in the text as Markdown: line breaks become `<br>`,
 * and inside code they become `&#10;`.
 */
export function formattedHtml({ text, spans }: FormattedText): string {
  const ordered = spans
    .filter((span) => span.length > 0)
    .sort((a, b) => a.offset - b.offset || b.length - a.length)
  return renderRange(text, ordered, 0, text.length, false)
}

function renderRange(
  text: string,
  spans: readonly TextSpan[],
  start: number,
  end: number,
  inCode: boolean
): string {
  const inside = spans.filter((span) => span.offset >= start && span.offset + span.length <= end)
  let html = ''
  let position = start
  for (const [index, span] of inside.entries()) {
    // Nested in a span already written.
    if (span.offset < position) continue
    const spanEnd = span.offset + span.length
    const code = inCode || span.kind === 'code' || span.kind === 'pre'
    html += escapeText(text.slice(position, span.offset), inCode)
    html += wrap(span, renderRange(text, inside.slice(index + 1), span.offset, spanEnd, code))
    position = spanEnd
  }
  return html + escapeText(text.slice(position, end), inCode)
}

const TAGS: Record<Exclude<TextSpan['kind'], 'link'>, string> = {
  bold: 'strong',
  italic: 'em',
  underline: 'ins',
  strikethrough: 'del',
  code: 'code',
  pre: 'pre',
  blockquote: 'blockquote'
}

function wrap(span: TextSpan, inner: string): string {
  if (span.kind === 'link') {
    return span.url ? `<a href="${escapeAttribute(span.url)}">${inner}</a>` : inner
  }
  const tag = TAGS[span.kind]
  return `<${tag}>${inner}</${tag}>`
}

function escapeText(text: string, inCode: boolean): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('\n', inCode ? '&#10;' : '<br>')
}

function escapeAttribute(value: string): string {
  return escapeText(value, true).replaceAll('"', '&quot;')
}
