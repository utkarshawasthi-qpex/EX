const SKIP_DESTRUCTIVE_KEY = 'ex_agent_skip_destructive_confirm'

export function getSkipDestructiveConfirm() {
  if (typeof window === 'undefined') return false
  return window.localStorage.getItem(SKIP_DESTRUCTIVE_KEY) === '1'
}

export function setSkipDestructiveConfirm(value: boolean) {
  if (typeof window === 'undefined') return
  if (value) window.localStorage.setItem(SKIP_DESTRUCTIVE_KEY, '1')
  else window.localStorage.removeItem(SKIP_DESTRUCTIVE_KEY)
}
