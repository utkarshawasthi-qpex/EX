# PRD: EX Portal Agent + Coach

Module: Employee Experience portal  
Surface: Floating chat on every authenticated EX screen  
Parts: **Part 1 — Agent** · **Part 2 — Coach**  
Source: Unified PRD (Google Slides) — 4-week build target · v1  
Prototype: **OpenAI is simulated** — no live API. Function calling, streaming, token counts, and thinking traces are faked against the tool-call registry and mock portal data.

---

## One-sentence summary

**Agent** lets admins create dashboards, widgets, filters, shares, and exports through natural language, with preview / confirm UX. **Coach** adds proactive nudges and conversational coaching that can hand plans off into initiatives and tasks via the same tool registry.

---

## Who it is for

| Persona | Role in v1 |
|---|---|
| **Priya Nair** — HR People Ops Manager | Primary user of Agent + Coach |
| **Anita Menon** — Engineering Manager | Who Coach is *designed* for (post-v1 target). Same surface in v1 if they have portal access |

Admin keeps control: preview + confirm for creates, mandatory confirm for destructive, step indicators for chains.

---

## Architecture (prototype)

Shared foundation — one tool-call registry, one simulated “OpenAI” layer, one system-prompt framework. Coach reuses Agent tools for action execution.

```
User message + page context
        ↓
Simulated GPT-4o (keyword / FSM router — stands in for Chat Completions + function calling)
        ↓
Tool-call registry (24 Agent tools + 3 action-planning tools)
        ↓
Mock portal APIs / mockDb / localStorage
        ↓
Streamed natural-language response + source chips + audit log
```

| Concern | Prototype approach |
|---|---|
| Model | Labelled **GPT-4o · simulated**. Agent temperature metaphor = deterministic routing. Coach = scripted FSM at “0.7” |
| Function calling | `EX_AGENT_TOOLS` registry; engine emits `ToolCallTrace` then `executeTool` |
| Streaming | Character streaming for text blocks; non-stream for tool execution |
| Context | `capturePageContext` + live dashboard publish (tab, widgets, filters) |
| Audit | Every tool call → `localStorage` → **Admin → Agent audit log** |
| Session memory | Within one chat (`sessionStorage`). New chat starts fresh. No cross-session memory |

---

## Placement

Floating launcher bottom-right on every authenticated screen except login and public share links. Panel titled **EX Agent** with tabs **Agent** and **Coach**.

---

## Part 1 — Agent

### Tool coverage (v1)

**Dashboards (6):** `create_dashboard`, `rename_dashboard`, `duplicate_dashboard`, `delete_dashboard`, `share_dashboard`, `set_dashboard_filters`  
**Widgets (6):** `add_widget`, `remove_widget`, `configure_widget`, `duplicate_widget`, `move_widget`, `get_widget_summary`  
**Filters + tabs (5):** `apply_filter`, `save_filter`, `clear_filters`, `add_tab`, `rename_tab`  
**Exports (3):** `export_pdf`, `export_pptx`, `export_csv`  
**Data read (4):** `get_response_rate`, `get_topic_summary`, `get_sentiment_breakdown`, `get_driver_scores`  

**Action planning (Coach handoff only):** `create_initiative`, `create_task`, `link_initiative_to_driver`

### Action taxonomy

| Category | UX |
|---|---|
| Read | Stream response, no confirm |
| Create | Preview card → user commits |
| Modify | Preview if complex; inline if simple |
| Destructive | Mandatory confirm card (Yes, delete / Cancel) |
| Chain | Step indicator; each step completes before next; destructive still confirms |

### Prompt suggestions

Static catalogue (~40 prompts) tagged by page type. On open, top 4 are filled with real survey / dashboard names. Hide while typing; reappear on empty input. Update on navigation.

### UX acceptance

- Preview before commit for Create (and complex Modify); inline edit or refine in chat
- Mandatory confirm for Destructive — even if the user said “just delete it”
- Chain step indicator; stop and report on failure
- Session memory within chat; page context auto-captured
- Data responses cite source chips with deep-links; never fabricate quotes / numbers
- Graceful fallback with manual path when intent is unknown
- Every tool call audited

### Out of scope for Agent v1

Survey creation / question editing / distribution · multi-language · cross-session memory · custom tools · voice · generated visuals · predictive scoring

---

## Part 2 — Coach

Three modes sharing the Coach system prompt:

| Mode | Trigger | Output |
|---|---|---|
| **A — Proactive nudges** | Data events | Portal badge + Coach inbox (+ mock email). Click → Mode B |
| **B — Conversational coaching** | Coach tab or nudge | Empathetic dialogue grounded in team data |
| **C — Plan-to-action** | End of Mode B | Preview initiative + tasks → Agent tools create them in Empower |

### Nudge triggers (5)

1. Survey just closed  
2. Score drop vs last cycle (>5 pts)  
3. New negative topic emerging (>20 mentions, >60% negative)  
4. Open initiative tasks overdue  
5. High response rate mid-cycle (≥80%)  

Rate limit: max 3 nudges / user / week · no duplicate within 14 days · priority: score drop > overdue > new topic > survey closed > high response rate.

Delivery: in-portal (badge + Coach inbox) and mock email from EX Coach. Dismiss / snooze (7 days). Preferences: portal / email / both / off.

### Coaching topics (8)

Giving feedback · Communicating difficult news · Preparing for a team meeting · Receiving + responding to feedback · Addressing a wellbeing concern · Improving team alignment · Preparing for a 360 review · Interpreting + acting on survey data

Flow: topic → 2–3 diagnostic questions → 2–3 approaches with trade-offs (grounded in data via Read tools) → refine → offer initiative/tasks.

### Guardrails

Confidentiality floor (≥5 responses) · no individual-level data · no hallucinated numbers · refuse legal / medical / HR-compliance · no destructive recommendations · mental-health boundary → EAP + end session · thumbs + flag on responses

---

## Prototype file map

| Area | Path |
|---|---|
| UI shell | `src/components/ex-agent/ExAgent.tsx` |
| Coach home / nudges | `src/components/ex-agent/CoachHome.tsx` |
| Message blocks / preview | `src/components/ex-agent/MessageBlocks.tsx`, `PreviewCard.tsx` |
| Agent engine | `src/lib/agent/agentEngine.ts` |
| Coach engine | `src/lib/agent/coachEngine.ts` |
| Tools | `src/lib/agent/tools.ts` |
| Nudges | `src/lib/agent/nudges.ts` |
| Audit | `src/lib/agent/audit.ts` + Admin tab `AgentAuditTab.tsx` |
| Registry + prompts | `src/data/mock/exAgent.ts`, `src/data/mock/exCoach.ts` |

---

## Acceptance check

- [ ] Agent tab: create dashboard with widgets → preview → Create → chain steps → deep-link
- [ ] Destructive delete requires Yes / Cancel
- [ ] Suggestions change on Dashboards vs Dashboard canvas vs Admin
- [ ] Read tools return grounded stats / quotes with source chips
- [ ] Coach tab shows nudge inbox; open nudge starts coaching
- [ ] Topic coaching asks before advising; can hand off to initiative + tasks
- [ ] Admin → **Agent audit log** lists tool calls with status and simulated tokens
- [ ] Footer shows **GPT-4o · simulated** — no live OpenAI calls
