'use client'

import { Fragment, useEffect, useState, type ReactNode } from 'react'

function inline(text: string, keyPrefix: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
      <strong key={`${keyPrefix}-${index}`} className="font-semibold text-gray-900">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <Fragment key={`${keyPrefix}-${index}`}>{part}</Fragment>
    ),
  )
}

export function RichText({ text }: { text: string }) {
  const paragraphs = text.split(/\n{2,}/)
  return (
    <div className="flex flex-col gap-2">
      {paragraphs.map((paragraph, pIndex) => (
        <p key={pIndex} className="whitespace-pre-wrap">
          {paragraph.split('\n').map((line, lIndex, lines) => (
            <Fragment key={lIndex}>
              {inline(line, `${pIndex}-${lIndex}`)}
              {lIndex < lines.length - 1 ? <br /> : null}
            </Fragment>
          ))}
        </p>
      ))}
    </div>
  )
}

/** Approximate token cadence of a streamed model response. */
export function streamDurationMs(text: string) {
  return Math.min(1600, 220 + text.length * 9)
}

export function StreamingText({ text, onDone }: { text: string; onDone?: () => void }) {
  const [count, setCount] = useState(0)

  useEffect(() => {
    const duration = streamDurationMs(text)
    const step = Math.max(2, Math.ceil(text.length / (duration / 24)))
    const timer = window.setInterval(() => {
      setCount((current) => {
        const next = Math.min(text.length, current + step)
        if (next >= text.length) {
          window.clearInterval(timer)
          onDone?.()
        }
        return next
      })
    }, 24)
    return () => window.clearInterval(timer)
    // onDone is intentionally excluded so the stream does not restart on re-render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text])

  let visible = text.slice(0, count)
  if ((visible.match(/\*\*/g)?.length ?? 0) % 2 === 1) visible += '**'
  return (
    <div className="relative">
      <RichText text={visible} />
      {count < text.length ? <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-gray-400 align-middle" aria-hidden /> : null}
    </div>
  )
}
