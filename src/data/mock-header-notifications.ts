export type HeaderNotificationItem = {
  id: string
  icon: string
  title: string
  timestamp: string
  href?: string
  unread: boolean
}

export const SEEDED_HEADER_NOTIFICATIONS: HeaderNotificationItem[] = [
  {
    id: 'notif_0a',
    icon: 'wm-chat-bubble-outline',
    title: "Hannah Lee requested changes on 'Exit Survey' — review feedback",
    timestamp: '1h ago',
    href: '/lifecycle/surveys/surv_exit/edit',
    unread: true,
  },
  {
    id: 'notif_0b',
    icon: 'wm-schedule',
    title: "Your submission 'Workplace Culture' is awaiting approval",
    timestamp: '2h ago',
    href: '/lifecycle/surveys/surv_workplace_culture/edit',
    unread: true,
  },
  {
    id: 'notif_1',
    icon: 'wm-fact-check',
    title: "Priya Nair sent 'Workplace Culture' for approval",
    timestamp: '2h ago',
    href: '/lifecycle/projects/proj_engineering_pulse',
    unread: true,
  },
  {
    id: 'notif_2',
    icon: 'wm-trending-up',
    title: "Project 'Sales Pulse' reached 76% response rate",
    timestamp: '1d ago',
    href: '/lifecycle/projects/proj_sales_pulse',
    unread: true,
  },
  {
    id: 'notif_3',
    icon: 'wm-verified-user',
    title: 'Hannah Lee enabled survey approval workflow on Engineering Pulse',
    timestamp: '2d ago',
    href: '/lifecycle/projects/proj_engineering_pulse',
    unread: false,
  },
]
