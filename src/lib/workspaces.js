import {
  BarChart3, BookOpen, CalendarClock, CalendarDays, ClipboardCheck, Globe,
  HeartHandshake, Image as ImageIcon, Megaphone, MessageSquare, Mic2, Music,
  Receipt, ScrollText, Settings, Shield, Ticket, UserCog, UserPlus, Users, Wallet,
} from 'lucide-react'

/**
 * Each executive role gets its own workspace identity: name, heading,
 * the metrics it cares about and the shortcuts it opens most often.
 * This keeps non-admin staff from landing on a generic "admin" dashboard.
 */
export const WORKSPACES = {
  admin: {
    label: 'System Administration',
    title: 'System Command Centre',
    description: 'Platform-wide control of people, finance, content and security.',
    badge: 'System Administrator',
    kpis: ['members', 'applications', 'attendance', 'collections'],
    focus: [
      { to: '/users', label: 'User Accounts', hint: 'Accounts, roles & access', icon: UserCog },
      { to: '/roles', label: 'Roles & Permissions', hint: 'Governance matrix', icon: Shield },
      { to: '/audit-logs', label: 'Audit & Logins', hint: 'Security trail', icon: ScrollText },
      { to: '/settings', label: 'System Settings', hint: 'Backups & integrations', icon: Settings },
    ],
    panels: ['members', 'finance', 'operations', 'announcements', 'activity'],
  },
  president: {
    label: 'Office of the President',
    title: 'Presidential Overview',
    description: 'Choir-wide health, approvals and executive decisions.',
    badge: 'Choir President',
    kpis: ['members', 'attendance', 'applications', 'events'],
    focus: [
      { to: '/expenses', label: 'Expense Approvals', hint: 'Review pending requests', icon: Receipt },
      { to: '/bookings', label: 'Booking Approvals', hint: 'Confirm engagements', icon: BookOpen },
      { to: '/applications', label: 'Membership Pipeline', hint: 'Track new applicants', icon: UserPlus },
      { to: '/reports', label: 'Executive Reports', hint: 'Export choir data', icon: BarChart3 },
    ],
    panels: ['members', 'finance', 'operations', 'announcements'],
  },
  'vice-president': {
    label: 'Office of the Vice President',
    title: "Vice President's Desk",
    description: 'Rehearsal readiness, attendance and programme delivery.',
    badge: 'Vice President',
    kpis: ['rehearsals', 'attendance', 'events', 'applications'],
    focus: [
      { to: '/rehearsals', label: 'Rehearsals', hint: 'Plan and adjust sessions', icon: CalendarClock },
      { to: '/attendance', label: 'Attendance', hint: 'Section readiness', icon: ClipboardCheck },
      { to: '/events', label: 'Programmes & Events', hint: 'Upcoming engagements', icon: CalendarDays },
      { to: '/reports', label: 'Reports', hint: 'Export attendance data', icon: BarChart3 },
    ],
    panels: ['members', 'operations', 'announcements'],
  },
  secretary: {
    label: "Secretary's Office",
    title: "Secretary's Desk",
    description: 'Records, applications, correspondence and official notices.',
    badge: 'General Secretary',
    kpis: ['applications', 'members', 'bookings', 'announcements'],
    focus: [
      { to: '/applications', label: 'Applications', hint: 'Review and approve', icon: UserPlus },
      { to: '/announcements', label: 'Announcements', hint: 'Publish official notices', icon: Megaphone },
      { to: '/bookings', label: 'Bookings', hint: 'Manage engagements', icon: BookOpen },
      { to: '/members', label: 'Member Records', hint: 'Keep the register current', icon: Users },
    ],
    panels: ['members', 'operations', 'announcements'],
  },
  treasurer: {
    label: 'Treasury',
    title: 'Treasury Dashboard',
    description: 'Collections, dues, expenses and financial approvals.',
    badge: 'Treasurer',
    kpis: ['collections', 'expenses', 'pendingPayments', 'donations'],
    focus: [
      { to: '/finance', label: 'Finance Ledger', hint: 'Income and balances', icon: Wallet },
      { to: '/payment-forms', label: 'Payment Forms', hint: 'Dues and collections', icon: Receipt },
      { to: '/expenses', label: 'Expenses', hint: 'Record and track spending', icon: ClipboardCheck },
      { to: '/donations', label: 'Donations', hint: 'Gifts and support', icon: HeartHandshake },
    ],
    panels: ['finance', 'operations', 'announcements'],
  },
  'music-director': {
    label: 'Music Department',
    title: "Music Director's Studio",
    description: 'Repertoire, rehearsals, section readiness and music resources.',
    badge: 'Music Director',
    kpis: ['songs', 'rehearsals', 'attendance', 'announcements'],
    focus: [
      { to: '/music', label: 'Music Library', hint: 'Songs, scores and tracks', icon: Music },
      { to: '/rehearsals', label: 'Rehearsal Plan', hint: 'Schedule and repertoire', icon: CalendarClock },
      { to: '/attendance', label: 'Attendance', hint: 'Section participation', icon: ClipboardCheck },
      { to: '/messages', label: 'Section Messages', hint: 'Coordinate with members', icon: MessageSquare },
    ],
    panels: ['members', 'operations', 'announcements'],
  },
  'membership-officer': {
    label: 'Membership Office',
    title: 'Membership Desk',
    description: 'Applications, member records, onboarding and transfers.',
    badge: 'Membership Officer',
    kpis: ['applications', 'members', 'attendance', 'announcements'],
    focus: [
      { to: '/applications', label: 'Applications', hint: 'Approve or reject candidates', icon: UserPlus },
      { to: '/members', label: 'Member Register', hint: 'Profiles and sections', icon: Users },
      { to: '/auditions', label: 'Auditions', hint: 'Transfer successful candidates', icon: Mic2 },
      { to: '/reports', label: 'Membership Reports', hint: 'Export registers', icon: BarChart3 },
    ],
    panels: ['members', 'operations', 'announcements'],
  },
  'event-manager': {
    label: 'Events & Ticketing',
    title: 'Events Command Centre',
    description: 'Programmes, ticket sales, bookings and event logistics.',
    badge: 'Event Manager',
    kpis: ['events', 'tickets', 'bookings', 'announcements'],
    focus: [
      { to: '/events', label: 'Events', hint: 'Plan and publish programmes', icon: CalendarDays },
      { to: '/ticketing', label: 'Ticketing', hint: 'Sales and check-in', icon: Ticket },
      { to: '/bookings', label: 'Bookings', hint: 'External engagements', icon: BookOpen },
      { to: '/announcements', label: 'Announcements', hint: 'Promote events', icon: Megaphone },
    ],
    panels: ['operations', 'announcements'],
  },
  'media-manager': {
    label: 'Media & Communications',
    title: 'Media Studio',
    description: 'Gallery, music publishing, announcements and the public website.',
    badge: 'Media Manager',
    kpis: ['media', 'songs', 'announcements', 'cms'],
    focus: [
      { to: '/media', label: 'Media Library', hint: 'Photos and gallery', icon: ImageIcon },
      { to: '/music', label: 'Music Publishing', hint: 'Songs and releases', icon: Music },
      { to: '/announcements', label: 'Announcements', hint: 'Public messaging', icon: Megaphone },
      { to: '/cms', label: 'Website CMS', hint: 'Public site content', icon: Globe },
    ],
    panels: ['announcements'],
  },
  'audition-coordinator': {
    label: 'Auditions Office',
    title: 'Auditions Command Centre',
    description: 'Programmes, candidate pipeline, scheduling and results.',
    badge: 'Audition Coordinator',
    kpis: ['applications', 'members', 'rehearsals', 'announcements'],
    focus: [
      { to: '/auditions', label: 'Auditions', hint: 'Programmes and candidates', icon: Mic2 },
      { to: '/applications', label: 'Applications', hint: 'Candidate intake', icon: UserPlus },
      { to: '/members', label: 'Member Register', hint: 'Existing members', icon: Users },
      { to: '/reports', label: 'Audition Reports', hint: 'Export results', icon: BarChart3 },
    ],
    panels: ['operations', 'announcements'],
  },
  'audition-assessor': {
    label: 'Audition Panel',
    title: "Assessor's Panel",
    description: 'Candidate assessments, scoring and panel notes.',
    badge: 'Audition Assessor',
    kpis: [],
    focus: [
      { to: '/auditions', label: 'My Assessments', hint: 'Review assigned candidates', icon: Mic2 },
    ],
    panels: [],
    helper: 'Open the Auditions workspace to review assigned candidates, record scores and submit panel notes.',
  },
}

const FALLBACK = {
  label: 'Executive Workspace',
  title: 'Executive Overview',
  description: 'Your choir workspace.',
  badge: 'Executive',
  kpis: ['members', 'applications', 'attendance', 'events'],
  focus: [],
  panels: ['operations', 'announcements'],
  helper: 'Use the navigation to open the areas you have access to.',
}

export const getWorkspace = (role) => WORKSPACES[role] || FALLBACK

/**
 * Every executive role gets its own URL namespace so the address bar reflects
 * who is signed in (e.g. /treasurer) instead of putting everyone under /admin.
 */
export const WORKSPACE_PATHS = {
  admin: '/admin',
  president: '/president',
  'vice-president': '/vice-president',
  secretary: '/secretary',
  treasurer: '/treasurer',
  'music-director': '/music-director',
  'membership-officer': '/membership-officer',
  'event-manager': '/event-manager',
  'media-manager': '/media-manager',
  'audition-coordinator': '/audition-coordinator',
  'audition-assessor': '/audition-assessor',
}

export const FALLBACK_WORKSPACE_PATH = '/workspace'

export const getWorkspaceBase = (role) => WORKSPACE_PATHS[role] || FALLBACK_WORKSPACE_PATH

export const getWorkspacePathByKey = (key) => WORKSPACE_PATHS[key] || FALLBACK_WORKSPACE_PATH

export const WORKSPACE_ROUTE_KEYS = [...Object.keys(WORKSPACES), 'workspace']

