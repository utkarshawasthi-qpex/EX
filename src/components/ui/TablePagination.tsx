'use client'

import { cn } from '@/lib/utils'

export function TablePagination({
  page,
  pageSize,
  total,
  onPageChange,
  className,
}: {
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
  className?: string
}) {
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1
  const end = Math.min(page * pageSize, total)
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-between gap-3 text-sm text-gray-600',
        className,
      )}
    >
      <span className="whitespace-nowrap">
        Showing {start}–{end} of {total}
      </span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          className="flex size-7 items-center justify-center text-gray-600 hover:text-blue-700 disabled:text-gray-300"
          disabled={page <= 1}
          aria-label="Previous page"
          onClick={() => onPageChange(page - 1)}
        >
          <span className="wm-keyboard-arrow-left text-lg" aria-hidden />
        </button>
        <button
          type="button"
          className="flex size-7 items-center justify-center text-gray-600 hover:text-blue-700 disabled:text-gray-300"
          disabled={page >= totalPages}
          aria-label="Next page"
          onClick={() => onPageChange(page + 1)}
        >
          <span className="wm-keyboard-arrow-right text-lg" aria-hidden />
        </button>
      </div>
    </div>
  )
}
