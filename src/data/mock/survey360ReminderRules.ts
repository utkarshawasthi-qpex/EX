import {
  addDays,
  differenceInCalendarDays,
  format,
  getDate,
  getDay,
  lastDayOfMonth,
  parseISO,
} from 'date-fns'

export type ReminderWeekday = 0 | 1 | 2 | 3 | 4 | 5 | 6
export type ReminderMode = 'one_time' | 'recurring'
export type ReminderInterval = 'daily' | 'every_n_days' | 'weekly' | 'every_n_weeks' | 'monthly'
export type ReminderEndKind = 'on_date' | 'after_n' | 'until_due_date'
export type ReminderAudience = 'subject' | 'evaluator' | 'employee'

export type Survey360ReminderRule = {
  id: string
  deploymentId: string
  mode: ReminderMode
  time: string
  /** IANA timezone for the scheduled time (defaults to admin timezone). */
  timezone?: string
  date?: string
  interval?: ReminderInterval
  intervalCount?: number
  weekdays?: ReminderWeekday[]
  startDate?: string
  endKind?: ReminderEndKind
  endDate?: string
  occurrenceCount?: number
  audience: ReminderAudience
  kind?: 'invitation' | 'reminder'
  from: string
  templateId: string
  subject: string
  body: string
}

export function detectAdminTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Chicago'
  } catch {
    return 'America/Chicago'
  }
}

const BASE_TIMEZONE_OPTIONS: { value: string; label: string }[] = [
  { value: 'America/New_York', label: 'ET (New York)' },
  { value: 'America/Chicago', label: 'CT (Chicago)' },
  { value: 'America/Denver', label: 'MT (Denver)' },
  { value: 'America/Los_Angeles', label: 'PT (Los Angeles)' },
  { value: 'America/Phoenix', label: 'MST (Phoenix)' },
  { value: 'UTC', label: 'UTC' },
  { value: 'Europe/London', label: 'London' },
  { value: 'Europe/Berlin', label: 'Berlin' },
  { value: 'Asia/Kolkata', label: 'IST (India)' },
  { value: 'Asia/Singapore', label: 'Singapore' },
  { value: 'Australia/Sydney', label: 'Sydney' },
]

export function reminderTimezoneOptions(preferred = detectAdminTimezone()) {
  if (BASE_TIMEZONE_OPTIONS.some((item) => item.value === preferred)) {
    return BASE_TIMEZONE_OPTIONS
  }
  return [{ value: preferred, label: `${preferred} (admin default)` }, ...BASE_TIMEZONE_OPTIONS]
}

export function timezoneShortLabel(timezone: string) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      timeZoneName: 'short',
    }).formatToParts(new Date())
    return parts.find((part) => part.type === 'timeZoneName')?.value ?? timezone
  } catch {
    return timezone
  }
}

export const DEFAULT_REMINDER_SUBJECT = 'Reminder: complete your 360 feedback'
export const DEFAULT_REMINDER_BODY = `Dear {FIRST_NAME},

This is a reminder to finish your 360 feedback for [COMPANY_NAME]. It only takes a few minutes.

Thank you,
[COMPANY_NAME]`

export const DEFAULT_SURVEY_REMINDER_SUBJECT = 'Reminder: complete your survey'
export const DEFAULT_SURVEY_REMINDER_BODY = `Dear {FIRST_NAME},

This is a reminder to finish your survey for [COMPANY_NAME]. It only takes a few minutes.

Thank you,
[COMPANY_NAME]`

export const REMINDER_AUDIENCE_OPTIONS: { value: ReminderAudience; label: string }[] = [
  { value: 'subject', label: 'Subject Reminder' },
  { value: 'evaluator', label: 'Evaluator Reminder' },
]

export const LIFECYCLE_REMINDER_AUDIENCE_OPTIONS: { value: ReminderAudience; label: string }[] = [
  { value: 'employee', label: 'Survey Reminder' },
]

export const REMINDER_FROM_OPTIONS: { value: string; label: string }[] = [
  { value: 'survey@qp-mail.com', label: 'QuestionPro Survey (survey@qp-mail.com)' },
]

export function reminderAudienceLabel(audience: ReminderAudience) {
  if (audience === 'evaluator') return 'Evaluator Reminder'
  if (audience === 'employee') return 'Survey Reminder'
  return 'Subject Reminder'
}

export function scheduledRuleTypeLabel(rule: Survey360ReminderRule) {
  const isInvite = rule.kind === 'invitation'
  if (rule.audience === 'evaluator') {
    return isInvite ? 'Evaluator Invitation' : 'Evaluator Reminder'
  }
  if (rule.audience === 'employee') {
    return isInvite ? 'Survey Invitation' : 'Survey Reminder'
  }
  return isInvite ? 'Subject Invitation' : 'Subject Reminder'
}

export function reminderTemplateId(audience: ReminderAudience) {
  if (audience === 'evaluator') return 'tpl_evaluator_reminder'
  if (audience === 'employee') return 'tpl_survey_reminder'
  return 'tpl_subject_reminder'
}

export function reminderToLabel(
  audience: ReminderAudience,
  counts: { subjectCount: number; evaluatorCount: number; employeeCount?: number },
) {
  if (audience === 'evaluator') return `All Evaluators (${counts.evaluatorCount})`
  if (audience === 'employee') return `All employees (${counts.employeeCount ?? counts.subjectCount})`
  return `All Subjects (${counts.subjectCount})`
}

export function composeFields(audience: ReminderAudience): Pick<
  Survey360ReminderRule,
  'audience' | 'from' | 'templateId' | 'subject' | 'body'
> {
  const survey = audience === 'employee'
  return {
    audience,
    from: REMINDER_FROM_OPTIONS[0].value,
    templateId: reminderTemplateId(audience),
    subject: survey ? DEFAULT_SURVEY_REMINDER_SUBJECT : DEFAULT_REMINDER_SUBJECT,
    body: survey ? DEFAULT_SURVEY_REMINDER_BODY : DEFAULT_REMINDER_BODY,
  }
}

export const WEEKDAY_BUTTONS: { value: ReminderWeekday; short: string; label: string }[] = [
  { value: 1, short: 'M', label: 'Monday' },
  { value: 2, short: 'T', label: 'Tuesday' },
  { value: 3, short: 'W', label: 'Wednesday' },
  { value: 4, short: 'T', label: 'Thursday' },
  { value: 5, short: 'F', label: 'Friday' },
  { value: 6, short: 'S', label: 'Saturday' },
  { value: 0, short: 'S', label: 'Sunday' },
]

export function todayStamp(date = new Date()) {
  return format(date, 'yyyy-MM-dd')
}

export function formatReminderTime(time: string, timezone?: string) {
  const [hours, minutes] = time.split(':').map((part) => Number(part))
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return time
  const formatted = format(new Date(2000, 0, 1, hours, minutes), 'h:mm a')
  if (!timezone) return formatted
  return `${formatted} ${timezoneShortLabel(timezone)}`
}

export function formatReminderDate(date: string) {
  return format(parseISO(`${date}T00:00:00`), 'MMM d, yyyy')
}

function addDaysStamp(date: string, amount: number) {
  return format(addDays(parseISO(`${date}T00:00:00`), amount), 'yyyy-MM-dd')
}

function monthOccurrence(startDate: string, monthsToAdd: number) {
  const start = parseISO(`${startDate}T00:00:00`)
  const day = getDate(start)
  const cursor = new Date(start.getFullYear(), start.getMonth() + monthsToAdd, 1)
  const last = getDate(lastDayOfMonth(cursor))
  cursor.setDate(Math.min(day, last))
  return format(cursor, 'yyyy-MM-dd')
}

function weekdayNames(days: ReminderWeekday[]) {
  const labels = WEEKDAY_BUTTONS.filter((day) => days.includes(day.value)).map((day) => day.label)
  if (labels.length === 0) return ''
  if (labels.length === 1) return labels[0]
  if (labels.length === 2) return `${labels[0]} and ${labels[1]}`
  return `${labels.slice(0, -1).join(', ')}, and ${labels[labels.length - 1]}`
}

const WEEKDAY_ABBR: Record<ReminderWeekday, string> = {
  0: 'Sun',
  1: 'Mon',
  2: 'Tue',
  3: 'Wed',
  4: 'Thu',
  5: 'Fri',
  6: 'Sat',
}

function weekdayShortNames(days: ReminderWeekday[]) {
  const labels = [...days]
    .sort((a, b) => (a === 0 ? 7 : a) - (b === 0 ? 7 : b))
    .map((day) => WEEKDAY_ABBR[day])
  if (labels.length === 0) return ''
  if (labels.length === 1) return labels[0]
  if (labels.length === 2) return `${labels[0]} & ${labels[1]}`
  return labels.join(', ')
}

function endBound(rule: Survey360ReminderRule, dueDate: string | null) {
  const dates = [dueDate, rule.endKind === 'on_date' ? rule.endDate : null, rule.endKind === 'until_due_date' ? dueDate : null]
  return dates.filter((value): value is string => Boolean(value)).sort()[0] ?? null
}

export function generateOccurrences(
  rule: Survey360ReminderRule,
  dueDate: string | null,
  options?: { max?: number },
) {
  const max = options?.max ?? 200
  if (rule.mode === 'one_time') {
    return rule.date ? [rule.date] : []
  }

  const startDate = rule.startDate
  const timeOk = Boolean(startDate && rule.time)
  if (!timeOk || !startDate) return []

  const limit = endBound(rule, dueDate)
  const needed = rule.endKind === 'after_n' ? Math.max(1, rule.occurrenceCount ?? 1) : max
  const dates: string[] = []
  const horizon = addDaysStamp(startDate, 800)

  if (rule.interval === 'monthly') {
    for (let index = 0; index < 36 && dates.length < Math.min(max, needed); index += 1) {
      const next = monthOccurrence(startDate, index)
      if (limit && next > limit) break
      if (next > horizon) break
      dates.push(next)
    }
    return dates
  }

  if (rule.interval === 'weekly' || rule.interval === 'every_n_weeks') {
    const selected = rule.weekdays ?? []
    const every = rule.interval === 'every_n_weeks' ? Math.max(1, rule.intervalCount ?? 1) : 1
    let cursor = startDate
    while (dates.length < Math.min(max, needed) && cursor <= horizon) {
      if (limit && cursor > limit) break
      const weekday = getDay(parseISO(`${cursor}T00:00:00`)) as ReminderWeekday
      const weekIndex = Math.floor(
        differenceInCalendarDays(parseISO(`${cursor}T00:00:00`), parseISO(`${startDate}T00:00:00`)) / 7,
      )
      if (selected.includes(weekday) && weekIndex % every === 0) dates.push(cursor)
      cursor = addDaysStamp(cursor, 1)
    }
    return dates
  }

  const step = rule.interval === 'every_n_days' ? Math.max(1, rule.intervalCount ?? 1) : 1
  let cursor = startDate
  while (dates.length < Math.min(max, needed) && cursor <= horizon) {
    if (limit && cursor > limit) break
    dates.push(cursor)
    cursor = addDaysStamp(cursor, step)
  }
  return dates
}

export function nextFiring(rule: Survey360ReminderRule, dueDate: string | null, from = todayStamp()) {
  return generateOccurrences(rule, dueDate).find((date) => date >= from) ?? null
}

export function reminderScheduleStamp(rule: Survey360ReminderRule, dueDate: string | null) {
  const date = nextFiring(rule, dueDate) ?? rule.date ?? rule.startDate ?? todayStamp()
  const hhmm = rule.time || '09:00'
  const time = hhmm.length === 5 ? `${hhmm}:00` : hhmm
  return `${date} ${time}`
}

export function ruleFiresOnDate(rule: Survey360ReminderRule, date: string, dueDate: string | null) {
  return generateOccurrences(rule, dueDate).includes(date)
}

export function validateReminderRule(rule: Survey360ReminderRule, dueDate: string | null) {
  if (!rule.time) return 'Pick a time.'

  if (rule.mode === 'one_time') {
    if (!rule.date) return 'Pick a date.'
    if (rule.date < todayStamp()) return 'Choose a date that is not in the past.'
    if (dueDate && rule.date > dueDate) return 'This schedule extends past the rater due date.'
    return null
  }

  if (!rule.startDate) return 'Pick a start date.'
  if ((rule.interval === 'weekly' || rule.interval === 'every_n_weeks') && (rule.weekdays?.length ?? 0) === 0) {
    return 'Select at least one day.'
  }
  if ((rule.interval === 'every_n_days' || rule.interval === 'every_n_weeks') && (rule.intervalCount ?? 0) < 1) {
    return 'Enter how often this reminder repeats.'
  }
  if (!rule.endKind) return 'Choose when this reminder ends.'
  if (rule.endKind === 'until_due_date' && !dueDate) {
    return 'Set a rater due date to end on the deadline.'
  }
  if (rule.endKind === 'on_date') {
    if (!rule.endDate) return 'Pick an end date.'
    if (rule.endDate < rule.startDate) return 'The end date must be on or after the start date.'
    if (dueDate && rule.endDate > dueDate) return 'This schedule extends past the rater due date.'
  }
  if (rule.endKind === 'after_n' && (rule.occurrenceCount ?? 0) < 1) {
    return 'Enter how many times this reminder should send.'
  }

  const occurrences = generateOccurrences(rule, dueDate)
  if (occurrences.length === 0) return 'This schedule does not produce any reminder dates.'
  if (dueDate && occurrences.some((date) => date > dueDate)) {
    return 'This schedule extends past the rater due date.'
  }
  if (rule.endKind === 'after_n' && occurrences.length < (rule.occurrenceCount ?? 1)) {
    return 'This schedule extends past the rater due date.'
  }
  return null
}

function reminderCadenceLabel(rule: Survey360ReminderRule, compact = false) {
  if (rule.interval === 'daily') return 'Daily'
  if (rule.interval === 'every_n_days') {
    const n = rule.intervalCount ?? 1
    return n === 1 ? 'Daily' : `Every ${n} days`
  }
  if (rule.interval === 'weekly' || rule.interval === 'every_n_weeks') {
    const days = compact ? weekdayShortNames(rule.weekdays ?? []) : weekdayNames(rule.weekdays ?? [])
    const n = rule.interval === 'every_n_weeks' ? Math.max(1, rule.intervalCount ?? 1) : 1
    if (n === 1) return compact ? `Weekly on ${days}` : `Every ${days}`
    return `Every ${n} weeks on ${days}`
  }
  if (rule.interval === 'monthly') return 'Monthly'
  return 'Repeats'
}

function reminderEndLabel(rule: Survey360ReminderRule, dueDate: string | null, compact = false) {
  if (rule.endKind === 'until_due_date' && dueDate) {
    return `until ${formatReminderDate(dueDate)}`
  }
  if (rule.endKind === 'on_date' && rule.endDate) {
    return `until ${formatReminderDate(rule.endDate)}`
  }
  if (rule.endKind === 'after_n') {
    const count = rule.occurrenceCount ?? 0
    if (compact) return `for ${count} send${count === 1 ? '' : 's'}`
    return `for ${count} occurrence${count === 1 ? '' : 's'}`
  }
  return ''
}

/** Compact table label: one-time date/time, or Next + cadence + end for recurring. */
export function formatDeliveryScheduleLabel(rule: Survey360ReminderRule, dueDate: string | null) {
  const time = formatReminderTime(rule.time, rule.timezone)
  if (rule.mode === 'one_time' && rule.date) {
    return `${formatReminderDate(rule.date)} ${time}`
  }

  const next = nextFiring(rule, dueDate)
  const nextPart = next ? `Next: ${formatReminderDate(next)} ${time}` : `Next: — ${time}`
  const cadence = reminderCadenceLabel(rule, true)
  const ending = reminderEndLabel(rule, dueDate, true)
  return ending ? `${nextPart} · ${cadence} · ${ending}` : `${nextPart} · ${cadence}`
}

export function summarizeReminderRule(rule: Survey360ReminderRule, dueDate: string | null) {
  const time = formatReminderTime(rule.time, rule.timezone)
  if (rule.mode === 'one_time' && rule.date) {
    return `${formatReminderDate(rule.date)} ${time}`
  }

  const count = generateOccurrences(rule, dueDate).length
  const start = rule.startDate ? formatReminderDate(rule.startDate) : 'the start date'
  const cadence = reminderCadenceLabel(rule)
  const ending = reminderEndLabel(rule, dueDate)

  return `${cadence} ${time}, starting ${start}${ending ? `, ${ending}` : ''}. ${count} occurrence${count === 1 ? '' : 's'}.`
}

const today = todayStamp()

export const mockSurvey360ReminderRules: Survey360ReminderRule[] = [
  {
    id: 'rem_thankyou_today',
    deploymentId: 'dep_thank_you',
    mode: 'one_time',
    date: today <= '2026-12-15' ? today : '2026-12-15',
    time: '09:00',
    kind: 'invitation',
    ...composeFields('evaluator'),
  },
  {
    id: 'rem_thankyou_weekly',
    deploymentId: 'dep_thank_you',
    mode: 'recurring',
    interval: 'weekly',
    weekdays: [1],
    startDate: '2026-11-24',
    time: '09:00',
    endKind: 'until_due_date',
    kind: 'reminder',
    ...composeFields('subject'),
  },
  {
    id: 'rem_thankyou_every_3',
    deploymentId: 'dep_thank_you',
    mode: 'recurring',
    interval: 'every_n_days',
    intervalCount: 3,
    startDate: '2026-11-26',
    time: '10:00',
    endKind: 'on_date',
    endDate: '2026-12-15',
    kind: 'reminder',
    ...composeFields('evaluator'),
  },
  {
    id: 'rem_thankyou_final',
    deploymentId: 'dep_thank_you',
    mode: 'one_time',
    date: '2026-12-10',
    time: '16:00',
    kind: 'invitation',
    ...composeFields('subject'),
  },
  {
    id: 'rem_thankyou_mw',
    deploymentId: 'dep_thank_you',
    mode: 'recurring',
    interval: 'weekly',
    weekdays: [1, 3],
    startDate: '2026-11-24',
    time: '08:30',
    endKind: 'after_n',
    occurrenceCount: 4,
    kind: 'reminder',
    ...composeFields('evaluator'),
  },
  {
    id: 'rem_q1_weekly',
    deploymentId: 'dep_q1_leadership',
    mode: 'recurring',
    interval: 'weekly',
    weekdays: [2],
    startDate: '2026-03-03',
    time: '09:00',
    endKind: 'on_date',
    endDate: '2026-03-31',
    ...composeFields('subject'),
  },
  {
    id: 'rem_q1_once',
    deploymentId: 'dep_q1_leadership',
    mode: 'one_time',
    date: '2026-03-28',
    time: '11:00',
    ...composeFields('evaluator'),
  },
  {
    id: 'rem_mgr_n',
    deploymentId: 'dep_manager_2025',
    mode: 'recurring',
    interval: 'every_n_weeks',
    intervalCount: 2,
    weekdays: [4],
    startDate: '2025-10-02',
    time: '09:00',
    endKind: 'after_n',
    occurrenceCount: 6,
    ...composeFields('subject'),
  },
  {
    id: 'rem_mgr_monthly',
    deploymentId: 'dep_manager_2025',
    mode: 'recurring',
    interval: 'monthly',
    startDate: '2025-10-15',
    time: '08:00',
    endKind: 'on_date',
    endDate: '2025-12-01',
    ...composeFields('evaluator'),
  },
  {
    id: 'rem_mgr_once',
    deploymentId: 'dep_manager_2025',
    mode: 'one_time',
    date: '2025-11-20',
    time: '14:00',
    ...composeFields('subject'),
  },
]
