# PRD: 360 rater due date and scheduled mail

Module: 360 Feedback — Deployment  
Source: [PRD: 360 Due Date And Reminders](https://docs.google.com/presentation/d/1QAMgICKA5nUYQTBVNnzoRQANEzByF8BfB6rdm4CZOcE/edit?usp=sharing)  
Status: Locked to the current prototype UX (Phase 1)

Phase 1 covers **rater due date** and **scheduled invitation / reminder email**. Nomination due date and nomination reminders are Phase 2.

This file is the product source of truth for the prototype. Prefer it over the slide deck wherever they conflict.

---

## Problem

360 admins chase raters by hand. Deployments launch without a system deadline, so Priya (and peers) track due dates in Slack, calendars, and personal reminders. Every nudge is a manual send. Over a multi-week cycle that means hours of clicking — and missed nudges that tank completion rates.

They already think in calendar terms (“remind every Monday at 9 until the deadline”). The product had no way to set that once and trust it.

---

## Solution

Two capabilities that work together:

1. **Optional rater due date** — a soft deadline on the deployment so everyone shares the same “done by” date.
2. **Schedule mail** — compose the invitation or reminder first, then pick **when** it should send (one-time or, for reminders, recurring), the same way you’d create a calendar event.

Admins still send immediately when they need to. Scheduling is the “set it once” path for the rhythm they would otherwise run manually.

---

## Who it’s for

**Priya Nair** — HR People Ops admin running quarterly / semi-annual 360 cycles (tens to hundreds of subjects). Owns completion rates, is time-pressured, and wants to schedule nudges once instead of sending dozens of reminder emails herself each cycle.

---

## What we shipped (product behavior)

### Rater due date

- Optional on **deployment create** and editable later only via **Deployments → Edit** (not inline on the Send workspace header).
- Soft close: raters can still submit after the date.
- When a due date is set, scheduled sends must fall **on or before** that date.
- Closing or deleting a deployment cancels remaining schedules.

### Compose first, then schedule

Mail lives on **Invitations** and **Reminders** as compose pages. Admins write the message (type, audience, from, template, subject, body), then:

- **Send** — confirm, then send now (lands in Sent history).
- **Schedule** (split control) — opens a single-step **Schedule mail** modal for date, time, and timezone only. Content is already decided; there is no second “email” step in the modal.

**Invitations** are one-time schedules only. **Reminders** may be one-time or recurring.

### Schedule mail modal

- Title: **Schedule mail**.
- One-time: date + time + timezone (timezone sits on the time row; defaults to the admin’s timezone, changeable).
- Recurring (reminders only): interval, weekdays when needed, start, time + timezone, required end condition.
- End conditions: on a specific date, after N occurrences, or **Until rater due date** (only when a due date exists).
- Live summary uses plain date/time wording (e.g. `Nov 28, 2026 9:00 AM IST`), not “date at time.” Until-dates in summaries do not add “(due date).”

### Scheduled page

Own nav item under the deployment Send workspace — not a tab inside Reminders, and not a tab in Sent history.

Toolbar: **+ New Schedule**, search, filter (All / New / Reminder invitations by kind).

Columns:

| Column | Behavior |
|---|---|
| Delivery Schedule | Clickable. One-time: `date time`. Recurring: `Next: {date time} · {cadence} · until {date}`. |
| Type | Subject Invitation, Evaluator Invitation, Subject Reminder, or Evaluator Reminder |
| Subject | Email subject |
| Actions | Send now, Delete |

Schedules are **read-only after create**. No Edit. Clicking Delivery Schedule opens a read-only detail (recipients, survey, from, schedule, email body).

**Send now**

- **One-time:** sends immediately, removes the row from Scheduled, logs to Sent history.
- **Recurring:** admin chooses **Send now & keep schedule** or **Send now & dismiss**. Keep leaves the rule on Scheduled and still logs the send; dismiss removes it and logs the send.

### Sent history

Tabs: Sent Mail, Member Mail Logs, Portal Mail Logs.  
No Scheduled Mail tab — upcoming work lives only on **Scheduled**.

### Same-day overlap

Warn, don’t block, when a manual send or new schedule would hit people who already have a reminder today (scheduled or sent). Copy names the people; sending remains allowed.

---

## Rules that still matter

| Rule | Intent |
|---|---|
| Soft close | Late responses stay accepted after the due date |
| Pending raters at fire time | Only people with incomplete evaluations get a reminder; completed raters are skipped |
| One consolidated email per rater per deployment | Multi-subject raters are not flooded with duplicate messages |
| No silent recalc on due-date change | Absolute schedules stay as saved; admin reviews if a change breaks a rule |
| Close / delete deployment | Cancels all remaining scheduled firings |
| Delete one schedule | Confirmed; does not affect other rules |
| No pause/disable in v1 | Delete or Send now / dismiss instead |

---

## Out of scope (Phase 1)

- Nomination due date and nomination reminders (Phase 2)
- Hard close / late flags on the participant table
- Due-date-passed admin notification email (prototype)
- Auto-recalculation of schedules when the due date changes
- Slack / Teams delivery
- Per-rater due date overrides
- Reminder analytics
- Editing a schedule after it is created

---

## Prototype vs production

| Topic | Prototype | Production direction |
|---|---|---|
| Job runner | UI only (next occurrence + Send now) | Real scheduled sends |
| Due-date-passed admin email | Not built | One email to the admin with pending raters |
| In-flight deployments | Mock data may already have due dates / rules | Feature applies to new deployments |
| Firing audience | Represented in UX | Pending raters only at fire time |

---

## Success for Priya

She can set a shared rater deadline once, write invitation and reminder mail the way she already does, schedule the cadence she wants without leaving compose, and manage upcoming sends from one Scheduled list — without a Scheduled Mail tab cluttering Sent history, and without editing schedules she has already committed.
