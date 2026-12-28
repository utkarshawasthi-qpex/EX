import type { CategoryKey } from '@/data/mock/categorySentimentData'

export type CoachTopicId =
  | 'feedback'
  | 'difficult_news'
  | 'team_meeting'
  | 'receiving_feedback'
  | 'wellbeing'
  | 'alignment'
  | 'review_360'
  | 'survey_data'
  | 'leadership'

export type CoachStep = { name: string; description: string }

export type CoachApproach = {
  id: string
  title: string
  summary: string
  tradeoff: string
  steps: CoachStep[]
}

export type CoachGrounding =
  | { kind: 'driver'; driver: CategoryKey }
  | { kind: 'topic'; topicId: string }

export type CoachTopic = {
  id: CoachTopicId
  label: string
  description: string
  icon: string
  keywords: string[]
  opener: string
  questions: [string, string, string]
  grounding: CoachGrounding
  approaches: [CoachApproach, CoachApproach, CoachApproach]
  initiative: { name: string; description: string; driver: CategoryKey }
}

export const COACH_TOPICS: CoachTopic[] = [
  {
    id: 'feedback',
    label: 'Giving feedback',
    description: 'Constructive, performance, or developmental feedback',
    icon: 'wm-record-voice-over',
    keywords: ['give feedback', 'giving feedback', 'constructive', 'performance', 'underperform', 'developmental', 'feedback to'],
    opener:
      "Feedback conversations go better when they're planned around one clear behaviour and its impact. Before I suggest anything, I'd like to understand the situation.",
    questions: [
      "What's the situation — what behaviour or outcome do you want to give feedback on?",
      'Who is involved, and how is your working relationship with them today?',
      'What have you tried or said so far, and how did it land?',
    ],
    grounding: { kind: 'topic', topicId: 'topic_recognition' },
    approaches: [
      {
        id: 'sbi',
        title: 'Situation–Behaviour–Impact conversation',
        summary: 'Name one specific moment, the behaviour you saw, and its impact, then ask for their view before agreeing next steps.',
        tradeoff: 'Clear and fair, but needs a concrete recent example — it falls flat if the example is vague or old.',
        steps: [
          { name: 'Write down one recent example', description: 'Pick a single moment from the last two weeks and note the behaviour and its impact in one sentence each.' },
          { name: 'Hold a private 30-minute conversation', description: 'Share the example, then ask "How did you see it?" before offering any suggestions.' },
          { name: 'Agree one change and a check-in date', description: 'Close with one agreed behaviour change and put a follow-up in both calendars.' },
        ],
      },
      {
        id: 'feedforward',
        title: 'Feedforward and goal reset',
        summary: 'Shift the conversation from what went wrong to what good looks like next quarter, with shared goals.',
        tradeoff: 'Less defensive and motivating, but softer — the core issue can get lost if it is serious.',
        steps: [
          { name: 'Define what "good" looks like', description: 'Write two or three observable outcomes for the next quarter.' },
          { name: 'Co-create goals in your next 1:1', description: 'Ask them to propose how they would get there; agree the goals together.' },
          { name: 'Review progress every two weeks', description: 'Use a 10-minute slot in your 1:1 to review the goals.' },
        ],
      },
      {
        id: 'ongoing',
        title: 'Build a regular feedback rhythm',
        summary: 'Make feedback routine for the whole team so individual conversations feel normal, not alarming.',
        tradeoff: 'Improves culture long-term, but slower — not enough on its own for an urgent performance issue.',
        steps: [
          { name: 'Add a feedback slot to 1:1s', description: 'Reserve five minutes of every 1:1 for two-way feedback.' },
          { name: 'Model asking for feedback', description: 'Ask your team for feedback on your own work in the next team meeting.' },
          { name: 'Recognise good work publicly each week', description: 'Call out one specific contribution in your weekly team update.' },
        ],
      },
    ],
    initiative: {
      name: 'Build a regular feedback rhythm',
      description: 'Make specific, two-way feedback a routine part of how the team works.',
      driver: 'growth',
    },
  },
  {
    id: 'difficult_news',
    label: 'Communicating difficult news',
    description: 'Restructuring, policy changes, or other hard announcements',
    icon: 'wm-campaign',
    keywords: ['difficult news', 'bad news', 'restructur', 'reorg', 'policy change', 'announce', 'announcement', 'change comms', 'return to office', 'rto'],
    opener:
      'Hard news lands best when people hear it early, directly, and with room to react. Let me understand what you need to communicate first.',
    questions: [
      'What is the news, and what is and is not decided yet?',
      'Who is affected, and who needs to hear it first?',
      'What reaction are you most worried about?',
    ],
    grounding: { kind: 'driver', driver: 'transparency' },
    approaches: [
      {
        id: 'cascade',
        title: 'Leader-first cascade',
        summary: 'Brief managers first with a short script and FAQ, then announce to the team within 24 hours.',
        tradeoff: 'Consistent messaging, but managers need prep time and leaks are possible in the gap.',
        steps: [
          { name: 'Draft a one-page message and FAQ', description: 'Cover what is changing, why, what is not changing, and when people will know more.' },
          { name: 'Brief managers the day before', description: 'Walk managers through the script and the top five questions they will get.' },
          { name: 'Announce to the team and open Q&A', description: 'Share the news live, then hold 20 minutes for questions.' },
        ],
      },
      {
        id: 'all_hands',
        title: 'Single all-hands announcement',
        summary: 'Everyone hears it at the same time from the senior leader, followed by small-group sessions.',
        tradeoff: 'Fair and fast, but less personal — some people will need a 1:1 follow-up.',
        steps: [
          { name: 'Schedule a 30-minute all-hands', description: 'Send the invite with a neutral title the same morning.' },
          { name: 'Run small-group follow-ups within 48 hours', description: 'Groups of 6–8 so people can ask what it means for them.' },
          { name: 'Publish a written summary and FAQ', description: 'Post it where people can come back to it.' },
        ],
      },
      {
        id: 'one_to_ones',
        title: 'Individual conversations first',
        summary: 'Talk to the most-affected people one by one before any wider announcement.',
        tradeoff: 'Most respectful for those affected, but slow and hard to keep confidential.',
        steps: [
          { name: 'List the most-affected people', description: 'Note what changes for each of them specifically.' },
          { name: 'Hold 1:1 conversations the same day', description: 'Keep them short and leave time for questions.' },
          { name: 'Follow with the team announcement', description: 'Announce to everyone once the 1:1s are done.' },
        ],
      },
    ],
    initiative: {
      name: 'Communicate the change with transparency',
      description: 'Deliver the change announcement clearly and give people space to ask questions.',
      driver: 'transparency',
    },
  },
  {
    id: 'team_meeting',
    label: 'Preparing for a team meeting',
    description: 'Town hall, retro, 1:1',
    icon: 'wm-groups',
    keywords: ['team meeting', 'town hall', 'retro', 'retrospective', '1:1', 'all hands', 'readout', 'meeting'],
    opener:
      "A good team meeting has one clear purpose and leaves people feeling heard. Let's figure out what this one needs to achieve.",
    questions: [
      'What kind of meeting is it, and what do you want people to leave with?',
      'Who will be there, and how engaged is the group usually?',
      'Is there anything sensitive you expect to come up?',
    ],
    grounding: { kind: 'topic', topicId: 'topic_leadership' },
    approaches: [
      {
        id: 'share_listen',
        title: 'Share results, then listen',
        summary: 'Spend 10 minutes on the data, then 30 minutes in small groups on "what surprised you, what should we change".',
        tradeoff: 'Builds ownership, but you need a facilitator per group and time to follow up.',
        steps: [
          { name: 'Prepare three headline findings', description: 'One strength, one concern, one surprise from the survey.' },
          { name: 'Run small-group discussions', description: 'Ask each group for one thing to keep and one thing to change.' },
          { name: 'Share the agreed actions within a week', description: 'Send a short follow-up with owners and dates.' },
        ],
      },
      {
        id: 'ama',
        title: 'Open Q&A with anonymous questions',
        summary: 'Collect questions anonymously beforehand and answer the top-voted ones live.',
        tradeoff: 'Surfaces real concerns, but you must answer the hard questions honestly or trust drops.',
        steps: [
          { name: 'Open an anonymous question form', description: 'Share it three days before the meeting.' },
          { name: 'Answer the top questions live', description: 'Group similar questions and answer the top five.' },
          { name: 'Publish answers to the rest', description: 'Post written answers within a week.' },
        ],
      },
      {
        id: 'decision',
        title: 'Decision-focused working session',
        summary: 'Use the meeting to make one or two concrete decisions with the team.',
        tradeoff: 'Very actionable, but only works if the decision really is the team\'s to make.',
        steps: [
          { name: 'Frame one decision question', description: 'Write it as "How might we…?" and share it in the invite.' },
          { name: 'Generate and vote on options', description: 'Use dot-voting to pick the top option.' },
          { name: 'Assign an owner and a date', description: 'Close the meeting with a named owner.' },
        ],
      },
    ],
    initiative: {
      name: 'Team results readout and follow-up',
      description: 'Share survey results with the team and agree actions together.',
      driver: 'transparency',
    },
  },
  {
    id: 'receiving_feedback',
    label: 'Receiving + responding to feedback',
    description: 'Reacting to survey results, team pushback',
    icon: 'wm-feedback',
    keywords: ['receiving feedback', 'pushback', 'criticism', 'react to results', 'low scores', 'my scores', 'respond to feedback', 'feedback about me'],
    opener:
      "Hearing critical feedback is hard, especially when it's about your team or your leadership. Let's slow down and understand what you're responding to.",
    questions: [
      'What feedback did you receive, and what part of it stung the most?',
      'Who gave it — a survey result, your team, or a peer?',
      'How do you want your team to see you respond?',
    ],
    grounding: { kind: 'driver', driver: 'transparency' },
    approaches: [
      {
        id: 'acknowledge',
        title: 'Acknowledge openly and commit to one change',
        summary: 'Thank the team, name what you heard, and commit to one visible change.',
        tradeoff: 'Builds trust quickly, but you need to follow through visibly.',
        steps: [
          { name: 'Summarise what you heard in your own words', description: 'Share it in your next team meeting without defending.' },
          { name: 'Commit to one specific change', description: 'Choose one thing you will do differently starting this week.' },
          { name: 'Ask for a check-in in 30 days', description: 'Invite the team to tell you whether it is working.' },
        ],
      },
      {
        id: 'listen_more',
        title: 'Listen more before acting',
        summary: 'Run short listening sessions to understand the feedback before committing to anything.',
        tradeoff: 'Deeper understanding, but can look like stalling if it takes too long.',
        steps: [
          { name: 'Run two listening sessions', description: 'Small groups, 30 minutes, one open question.' },
          { name: 'Share themes back with the team', description: 'Play back what you heard within a week.' },
          { name: 'Agree actions together', description: 'Pick one or two actions as a team.' },
        ],
      },
      {
        id: 'coach_support',
        title: 'Get outside perspective first',
        summary: 'Talk it through with your manager or HR partner before responding to the team.',
        tradeoff: 'Helps you respond calmly, but the team may notice the delay.',
        steps: [
          { name: 'Book time with your HR partner', description: 'Share the feedback and your first reaction.' },
          { name: 'Draft your response', description: 'Write what you want to say to the team.' },
          { name: 'Respond to the team within two weeks', description: 'Share your response and next steps.' },
        ],
      },
    ],
    initiative: {
      name: 'Respond to team feedback',
      description: 'Acknowledge the survey feedback and follow through on one visible change.',
      driver: 'transparency',
    },
  },
  {
    id: 'wellbeing',
    label: 'Addressing a wellbeing concern on the team',
    description: 'Workload, stress, or burnout signals on the team',
    icon: 'wm-self-improvement',
    keywords: ['wellbeing', 'well-being', 'workload', 'stress', 'overworked', 'exhausted', 'tired', 'work-life', 'work life'],
    opener:
      "Wellbeing concerns deserve care — both for the team and for you. I'll ask a few questions first so I understand what you're seeing.",
    questions: [
      'What signals are you seeing — workload, long hours, absences, or something else?',
      'Is it affecting one or two people or the whole team?',
      'What have you already tried to ease the pressure?',
    ],
    grounding: { kind: 'topic', topicId: 'topic_work_life' },
    approaches: [
      {
        id: 'workload_reset',
        title: 'Workload reset',
        summary: 'Review current priorities with the team and explicitly stop or delay lower-value work.',
        tradeoff: 'Directly reduces pressure, but you may need to negotiate deadlines with stakeholders.',
        steps: [
          { name: 'List every active project', description: 'Rate each one by value and effort with the team.' },
          { name: 'Stop or pause two items', description: 'Agree with stakeholders what moves out.' },
          { name: 'Protect focus time', description: 'Set two meeting-free afternoons a week.' },
        ],
      },
      {
        id: 'check_ins',
        title: 'Individual wellbeing check-ins',
        summary: 'Hold private check-ins to understand what each person needs.',
        tradeoff: 'Personal and caring, but time-consuming and needs a safe tone.',
        steps: [
          { name: 'Schedule 20-minute check-ins', description: 'Frame them as support, not performance.' },
          { name: 'Ask what would help most', description: 'Note one change per person.' },
          { name: 'Share Employee Assistance resources', description: 'Make sure everyone knows how to reach EAP.' },
        ],
      },
      {
        id: 'norms',
        title: 'Agree team working norms',
        summary: 'Set shared norms on response times, meeting load, and after-hours messages.',
        tradeoff: 'Lasting change, but norms need leaders to model them or they fade.',
        steps: [
          { name: 'Draft norms with the team', description: 'Cover after-hours messages, meeting-free time, and response times.' },
          { name: 'Publish and pin the norms', description: 'Put them where the team works every day.' },
          { name: 'Review norms after 30 days', description: 'Ask what is working and adjust.' },
        ],
      },
    ],
    initiative: {
      name: 'Sustainable workload for the team',
      description: 'Reduce pressure on the team by resetting priorities and agreeing working norms.',
      driver: 'growth',
    },
  },
  {
    id: 'alignment',
    label: 'Improving team alignment',
    description: 'Around goals, strategy, or priorities',
    icon: 'wm-sync-alt',
    keywords: ['alignment', 'aligned', 'priorities', 'strategy', 'goals', 'direction', 'okr', 'confused', 'unclear'],
    opener:
      "Misalignment usually shows up as confusion about priorities rather than disagreement. Let's find where the gap is.",
    questions: [
      'Where are you seeing misalignment — goals, priorities, or how work gets done?',
      'Which people or teams are most out of sync?',
      'How are goals communicated to the team today?',
    ],
    grounding: { kind: 'topic', topicId: 'topic_leadership' },
    approaches: [
      {
        id: 'one_page',
        title: 'One-page priorities',
        summary: 'Write the top three priorities and what you are not doing, and review them in every team meeting.',
        tradeoff: 'Simple and visible, but needs regular reinforcement.',
        steps: [
          { name: 'Draft the top three priorities', description: 'Include what the team is explicitly not doing this quarter.' },
          { name: 'Review it with the team', description: 'Ask what is unclear and refine together.' },
          { name: 'Open each team meeting with it', description: 'Spend two minutes on progress against priorities.' },
        ],
      },
      {
        id: 'okr_workshop',
        title: 'Goal-setting workshop',
        summary: 'Run a workshop where the team drafts its own goals linked to company goals.',
        tradeoff: 'Strong ownership, but takes half a day and good facilitation.',
        steps: [
          { name: 'Share company goals beforehand', description: 'Send them with a short pre-read.' },
          { name: 'Draft team goals together', description: 'Limit to three goals with measurable outcomes.' },
          { name: 'Publish the goals and owners', description: 'Share with stakeholders.' },
        ],
      },
      {
        id: 'decision_log',
        title: 'Decision log and weekly update',
        summary: 'Keep a shared log of key decisions and send a short weekly update.',
        tradeoff: 'Reduces "why are we doing this", but adds a weekly habit for you.',
        steps: [
          { name: 'Start a shared decision log', description: 'Record the decision, the reason, and the owner.' },
          { name: 'Send a five-line weekly update', description: 'Cover progress, decisions, and what is next.' },
          { name: 'Review the log monthly', description: 'Check whether decisions stuck.' },
        ],
      },
    ],
    initiative: {
      name: 'Clarify team priorities',
      description: 'Give the team a shared, visible view of its priorities and the decisions behind them.',
      driver: 'transparency',
    },
  },
  {
    id: 'review_360',
    label: 'Preparing for a 360 review',
    description: 'Making sense of and acting on 360 feedback',
    icon: 'wm-reviews',
    keywords: ['360', 'multi-rater', 'review cycle', 'self assessment'],
    opener:
      "A 360 is most useful when you go in curious rather than defensive. Let's work out what you want from it.",
    questions: [
      'Are you preparing to receive a 360, or to discuss results with someone?',
      'What do you hope to learn, or what are you worried it will say?',
      'Who will you discuss the results with afterwards?',
    ],
    grounding: { kind: 'driver', driver: 'growth' },
    approaches: [
      {
        id: 'themes',
        title: 'Focus on two themes',
        summary: 'Read the report once, then pick one strength to build on and one area to develop.',
        tradeoff: 'Focused and realistic, but you will set aside some useful feedback.',
        steps: [
          { name: 'Read the report twice, a day apart', description: 'Note first reactions, then patterns.' },
          { name: 'Pick one strength and one development area', description: 'Write each as a sentence.' },
          { name: 'Share both with your manager', description: 'Agree support for the development area.' },
        ],
      },
      {
        id: 'thank_raters',
        title: 'Close the loop with raters',
        summary: 'Thank your raters, share what you heard, and tell them what you will work on.',
        tradeoff: 'Builds trust and accountability, but feels exposing at first.',
        steps: [
          { name: 'Thank raters as a group', description: 'Keep it short and do not ask who said what.' },
          { name: 'Share your two focus areas', description: 'Tell them what you will work on.' },
          { name: 'Ask for check-in feedback in 60 days', description: 'Invite quick feedback on progress.' },
        ],
      },
      {
        id: 'dev_plan',
        title: 'Turn it into a development plan',
        summary: 'Convert the feedback into a 90-day plan with learning activities.',
        tradeoff: 'Concrete and trackable, but needs time set aside each week.',
        steps: [
          { name: 'Choose one learning activity', description: 'A course, a mentor, or a stretch assignment.' },
          { name: 'Set a 90-day goal', description: 'Make it observable by others.' },
          { name: 'Review monthly with your manager', description: 'Use your 1:1.' },
        ],
      },
    ],
    initiative: {
      name: '360 development plan',
      description: 'Turn 360 feedback into a focused 90-day development plan.',
      driver: 'growth',
    },
  },
  {
    id: 'survey_data',
    label: 'Interpreting + acting on survey data',
    description: 'Making sense of results and choosing what to act on',
    icon: 'wm-insights',
    keywords: ['survey data', 'survey results', 'results', 'scores', 'interpret', 'what do i do with', 'act on', 'dropped', 'drop'],
    opener:
      "Survey data is most useful when you pick one or two things to act on rather than everything. Let's work out what matters most for your team.",
    questions: [
      'Which result caught your attention, and why?',
      'Who is the team behind the data, and what is going on for them right now?',
      'What has been tried before after a survey, and how did it go?',
    ],
    grounding: { kind: 'driver', driver: 'transparency' },
    approaches: [
      {
        id: 'focus_one',
        title: 'Pick one driver and go deep',
        summary: 'Choose the lowest high-impact driver and run listening sessions to understand it.',
        tradeoff: 'Focused and measurable, but other issues wait until next cycle.',
        steps: [
          { name: 'Share the results with your team', description: 'Present strengths and the one driver you will focus on.' },
          { name: 'Run a listening session on the driver', description: 'Ask what would make the biggest difference.' },
          { name: 'Commit to two actions with owners', description: 'Publish them with due dates.' },
        ],
      },
      {
        id: 'quick_wins',
        title: 'Quick wins from the comments',
        summary: 'Find two or three fixes in the comments you can deliver within 30 days.',
        tradeoff: 'Shows the survey matters quickly, but may not address root causes.',
        steps: [
          { name: 'Read the negative comments on the top topic', description: 'Note fixes that are within your control.' },
          { name: 'Deliver two quick wins in 30 days', description: 'Tell the team they came from the survey.' },
          { name: 'Plan one longer-term action', description: 'Pick it with the team.' },
        ],
      },
      {
        id: 'team_owned',
        title: 'Team-owned action plan',
        summary: 'Hand the results to the team and let them choose and own the actions.',
        tradeoff: 'High ownership, but needs facilitation and may pick lower-impact actions.',
        steps: [
          { name: 'Hold a results workshop', description: 'Share the data and ask the team to prioritise.' },
          { name: 'Form a small action group', description: 'Three volunteers own the plan.' },
          { name: 'Review progress monthly', description: 'Add it to the team meeting agenda.' },
        ],
      },
    ],
    initiative: {
      name: 'Act on survey results',
      description: 'Focus on the driver that matters most and close the loop with the team.',
      driver: 'transparency',
    },
  },
  {
    id: 'leadership',
    label: 'Communicating with leadership/executives',
    description: 'Presenting results, raising a concern, or asking for support',
    icon: 'wm-business-center',
    keywords: ['with leadership', 'to leadership', 'leadership team', 'senior leader', 'executive', 'c-suite', 'my ceo', 'the ceo'],
    opener:
      "Leaders usually have little time and want to know what you need from them. Let's get clear on your message first.",
    questions: [
      'What do you need to communicate, and what do you want them to decide or do?',
      'Who will you be speaking to, and what do they care about most right now?',
      'What questions or objections do you expect from them?',
    ],
    grounding: { kind: 'topic', topicId: 'topic_leadership' },
    approaches: [
      {
        id: 'lead_with_ask',
        title: 'Lead with the ask',
        summary: 'Open with your recommendation and the decision you need, then back it up with two or three facts.',
        tradeoff: 'Fast and clear, but you need to be ready for hard questions early.',
        steps: [
          { name: 'Write your ask in one sentence', description: 'Say what you want them to decide and by when.' },
          { name: 'Pick three supporting facts', description: 'Use survey data where you can, and keep comments anonymous.' },
          { name: 'Prepare answers to the top three objections', description: 'Practise them out loud with a colleague.' },
        ],
      },
      {
        id: 'data_story',
        title: 'Tell the story behind the data',
        summary: 'Show what changed, why it matters to the business, and what happens if nothing is done.',
        tradeoff: 'Persuasive, but takes more preparation and can run long.',
        steps: [
          { name: 'Choose one headline result', description: 'Pick the number that best shows the issue.' },
          { name: 'Link it to a business outcome', description: 'Connect it to retention, delivery, or customers.' },
          { name: 'Close with two options and a recommendation', description: 'Say which option you prefer and why.' },
        ],
      },
      {
        id: 'pre_brief',
        title: 'Pre-brief one leader first',
        summary: 'Talk it through with one supportive leader before you take it to the whole group.',
        tradeoff: 'Builds support and avoids surprises, but adds time before a decision.',
        steps: [
          { name: 'Book 20 minutes with one supportive leader', description: 'Share your message and ask what is missing.' },
          { name: 'Refine the message with their input', description: 'Cut anything that does not support the ask.' },
          { name: 'Send a one-page summary before the meeting', description: 'Give the group the ask and the key facts in advance.' },
        ],
      },
    ],
    initiative: {
      name: 'Bring team feedback to leadership',
      description: 'Share what the team is saying with leadership and agree on a clear decision or next step.',
      driver: 'transparency',
    },
  },
]

/** Offered on the start screen of a new chat, in this order. */
export const COACH_START_TOPICS: CoachTopicId[] = ['team_meeting', 'receiving_feedback', 'wellbeing', 'survey_data', 'leadership']

export const COACH_TOPIC_BY_ID = Object.fromEntries(COACH_TOPICS.map((topic) => [topic.id, topic])) as Record<
  CoachTopicId,
  CoachTopic
>

export type NudgeTriggerType =
  | 'score_drop'
  | 'overdue_tasks'
  | 'new_topic'
  | 'survey_closed'
  | 'high_response_rate'

/** Priority order when several triggers fire on the same day (lower number wins). */
export const NUDGE_PRIORITY: Record<NudgeTriggerType, number> = {
  score_drop: 1,
  overdue_tasks: 2,
  new_topic: 3,
  survey_closed: 4,
  high_response_rate: 5,
}

export const NUDGE_TRIGGER_LABELS: Record<NudgeTriggerType, string> = {
  score_drop: 'Score drop vs last cycle',
  overdue_tasks: 'Open initiative tasks overdue',
  new_topic: 'New negative topic emerging',
  survey_closed: 'Survey just closed',
  high_response_rate: 'High response rate mid-cycle',
}

export const NUDGE_TOPIC: Record<NudgeTriggerType, CoachTopicId> = {
  score_drop: 'survey_data',
  overdue_tasks: 'alignment',
  new_topic: 'survey_data',
  survey_closed: 'survey_data',
  high_response_rate: 'survey_data',
}

export const NUDGE_RULES = {
  weeklyCap: 3,
  duplicateCooldownDays: 14,
  snoozeDays: 7,
  scoreDropThreshold: 5,
  newTopicMinMentions: 20,
  newTopicMinNegativePct: 60,
  highResponseRatePct: 80,
}

export const NUDGE_EMAIL_FROM = 'EX Coach <noreply@questionpro.com>'

export const EAP_RESOURCES = [
  { label: 'Employee Assistance Program (24/7)', detail: '1-800-555-0199 · confidential counselling' },
  { label: 'Your HR Business Partner', detail: 'Priya Nair · priya.nair@company.com' },
  { label: 'Emergency services', detail: 'If someone is in immediate danger, call local emergency services' },
]

export const COACH_GUARDRAILS = {
  crisis: ['suicid', 'self-harm', 'self harm', 'hurt myself', 'hurt themselves', 'kill myself', 'end my life', 'end their life', 'crisis', 'panic attack', 'breakdown', "can't cope", 'cannot cope', 'hopeless', 'severe burnout'],
  legal: ['fire ', 'fire them', 'fire him', 'fire her', 'firing', 'fired', 'terminate', 'termination', 'lawsuit', 'sue ', 'legal', 'discriminat', 'protected status', 'pregnan', 'disability', 'medical condition', 'diagnosis', 'harassment claim', 'visa'],
  destructive: ['retaliat', 'punish', 'get back at', 'hide the feedback', 'hide feedback', 'bury the results', 'hide results', 'get rid of'],
  individual: ['who said', 'who wrote', 'which employee', 'name the person', 'identify the person', 'who complained', 'which person said'],
}
