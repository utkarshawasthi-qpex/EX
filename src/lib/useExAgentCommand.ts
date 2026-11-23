'use client'

import { useEffect } from 'react'
import {
  EX_AGENT_EVENT,
  consumeExAgentCommand,
  peekExAgentCommand,
  type ExAgentCommand,
} from '@/lib/exAgent'

export function useExAgentCommand(
  types: ExAgentCommand['type'] | ExAgentCommand['type'][],
  onCommand: (command: ExAgentCommand) => void,
) {
  useEffect(() => {
    const allowed = new Set(Array.isArray(types) ? types : [types])

    function matches(command: ExAgentCommand | null): command is ExAgentCommand {
      return Boolean(command && allowed.has(command.type))
    }

    function applyPending() {
      const pending = peekExAgentCommand()
      if (!matches(pending)) return
      onCommand(pending)
      window.setTimeout(() => {
        const current = peekExAgentCommand()
        if (current && current.type === pending.type) consumeExAgentCommand()
      }, 400)
    }

    applyPending()
    const retry = window.setTimeout(applyPending, 250)

    function onEvent(event: Event) {
      const command = (event as CustomEvent<ExAgentCommand>).detail
      if (matches(command)) onCommand(command)
    }

    window.addEventListener(EX_AGENT_EVENT, onEvent)
    return () => {
      window.clearTimeout(retry)
      window.removeEventListener(EX_AGENT_EVENT, onEvent)
    }
    // types is a stable literal at each call site
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onCommand])
}
