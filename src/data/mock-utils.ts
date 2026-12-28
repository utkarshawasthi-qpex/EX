import { format, formatDistanceToNow } from 'date-fns';

export function formatDate(date: string | Date): string {
  return format(new Date(date), 'MMM d, yyyy');
}

export function formatStudyDate(date: string | Date): string {
  return format(new Date(date), 'MMM dd yyyy');
}

export function formatRelativeDate(date: string | Date): string {
  return formatDistanceToNow(new Date(date), { addSuffix: true });
}

export function truncate(str: string, maxLength: number): string {
  if (str.length <= maxLength) return str
  const sliced = str.slice(0, maxLength)
  const lastSpace = sliced.lastIndexOf(' ')
  const base = lastSpace >= Math.floor(maxLength * 0.5) ? sliced.slice(0, lastSpace) : sliced
  return `${base.trimEnd()}…`
}
