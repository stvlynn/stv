import Markdown from 'react-markdown';
import { cn } from '@astrafoundry/design';

interface Props {
  /** The slide's notes, as Markdown. Raw HTML in them is shown as text, never rendered. */
  notes: string;
  /** Shown when the slide has no notes. */
  empty: string;
  className?: string;
}

/**
 * The speaker's notes for the current slide. Long notes scroll inside the
 * panel, so the slide and the controls stay on screen; each slide starts at
 * its top (the caller keys this by slide).
 */
export function SpeakerNotes({ notes, empty, className }: Props) {
  return (
    <div
      className={cn(
        'min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-2 pb-5 leading-relaxed text-pretty break-words text-foreground',
        '[&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-3 [&_blockquote]:text-muted-foreground',
        '[&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:font-mono [&_code]:text-[0.9em]',
        '[&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-semibold [&_strong]:font-semibold',
        '[&_li]:mt-1 [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6',
        '[&_a]:text-primary [&_a]:underline [&_hr]:my-4 [&_hr]:border-border',
        '[&>*+*]:mt-3',
        className,
      )}
    >
      {notes ? <Markdown>{notes}</Markdown> : <p className="text-muted-foreground">{empty}</p>}
    </div>
  );
}
