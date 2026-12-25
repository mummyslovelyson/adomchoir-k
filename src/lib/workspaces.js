import {
  BarChart3, BookOpen, CalendarClock, CalendarDays, ClipboardCheck, Globe,
  Image as ImageIcon, Megaphone, MessageSquare, Mic2, Music,
  Receipt, ScrollText, Settings, Shield, Ticket, UserCog, UserPlus, Users,
} from 'lucide-react'

/**
 * Each executive role gets its own workspace identity: name, heading,
 * the metrics it cares about and the shortcuts it opens most often.
 * This keeps non-admin staff from landing on a generic "admin" dashboard.
 */
export const WORKSPACES = {
  superadmin: {
    label: 'System owner',
    title: 'Super Admin overview',
    description: 'Full control: accounts, roles, settings and every choir record.',
    badge: 'Super Admin',
    kpis: ['members', 'applications', 'attendance', 'collections'],
    focus: [
      { to: '/users', label: 'User accounts', hint: 'Create and manage sign-ins', icon: UserCog },
      { to: '/roles', label: 'Roles and permissions', hint: 'Who can see and edit each page', icon: Shield },
      { to: '/settings', label: 'Choir settings', hint: 'Registration and maintenance', icon: Settings },
      { to: '/audit-logs', label: 'Activity log', hint: 'Recent changes and sign-ins', icon: ScrollText },
    ],
    panels: ['members', 'finance', 'operations', 'announcements', 'activity', 'monitoring'],
  },
  admin: {
    label: 'Choir administration',
    title: 'Choir administration',
    description: 'Review member accounts, payments and recent changes.',
    badge: 'Admin',
    kpis: ['members', 'applications', 'attendance', 'collections'],
    focus: [
      { to: '/members', label: 'Members', hint: 'Keep the register current', icon: Users },
      { to: '/finance', label: 'Finance', hint: 'Payments and reconciliation', icon: Receipt },
      { to: '/events', label: 'Events', hint: 'Programmes and ticket sales', icon: CalendarDays },
      { to: '/reports', label: 'Reports', hint: 'Export choir data', icon: BarChart3 },
    ],
    panels: ['members', 'finance', 'operations', 'announcements', 'activity'],
  },
  president: {
    label: 'Office of the President',
    title: 'President’s overview',
    description: 'Check requests that need your approval.',
    badge: 'Choir President',
    kpis: ['members', 'attendance', 'applications', 'events'],
    focus: [
      { to: '/expenses', label: 'Expense Approvals', hint: 'Review pending requests', icon: Receipt },
      { to: '/bookings', label: 'Booking Approvals', hint: 'Confirm engagements', icon: BookOpen },
      { to: '/applications', label: 'Applications', hint: 'Track new applicants', icon: UserPlus },
      { to: '/reports', label: 'Choir reports', hint: 'Export choir data', icon: BarChart3 },
    ],
    panels: ['members', 'finance', 'operations', 'announcements'],
  },
  'vice-president': {
    label: 'Office of the Vice President',
    title: "Vice President’s overview",
    description: 'Check attendance and plans for the next rehearsal.',
    badge: 'Vice President',
    kpis: ['rehearsals', 'attendance', 'events', 'applications'],
    focus: [
      { to: '/rehearsals', label: 'Rehearsals', hint: 'Plan and adjust sessions', icon: CalendarClock },
      { to: '/attendance', label: 'Attendance', hint: 'Attendance by section', icon: ClipboardCheck },
      { to: '/events', label: 'Programmes & Events', hint: 'Upcoming events', icon: CalendarDays },
      { to: '/reports', label: 'Reports', hint: 'Export attendance data', icon: BarChart3 },
    ],
    panels: ['members', 'operations', 'announcements'],
  },
  secretary: {
    label: "Secretary's Office",
    title: "Secretary’s overview",
    description: 'Review applications, answer enquiries and send choir notices.',
    badge: 'General Secretary',
    kpis: ['applications', 'members', 'bookings', 'announcements'],
    focus: [
      { to: '/applications', label: 'Applications', hint: 'Review and approve', icon: UserPlus },
      { to: '/announcements', label: 'Announcements', hint: 'Publish official notices', icon: Megaphone },
      { to: '/bookings', label: 'Bookings', hint: 'Respond to invitations', icon: BookOpen },
      { to: '/members', label: 'Member Records', hint: 'Keep the register current', icon: Users },
    ],
    panels: ['members', 'operations', 'announcements'],
  },
  treasurer: {
    label: 'Treasury',
    title: 'Treasury Dashboard',
    description: 'Check dues, record expenses and review payments.',
    badge: 'Treasurer',
    kpis: ['collections', 'expenses', 'pendingPayments', 'donations'],
    panels: ['finance', 'operations', 'announcements'],
  },
  'music-director': {
    label: 'Music Department',
    title: "Music Director's desk",
    description: 'Plan rehearsals and share the music each section needs.',
    badge: 'Music Director',
    kpis: ['songs', 'rehearsals', 'attendance', 'announcements'],
    focus: [
      { to: '/music', label: 'Music Library', hint: 'Songs, scores and tracks', icon: Music },
      { to: '/rehearsals', label: 'Rehearsal Plan', hint: 'Schedule and repertoire', icon: CalendarClock },
      { to: '/attendance', label: 'Attendance', hint: 'Attendance by section', icon: ClipboardCheck },
      { to: '/messages', label: 'Section Messages', hint: 'Write to a section', icon: MessageSquare },
    ],
    panels: ['members', 'operations', 'announcements'],
  },
  'membership-officer': {
    label: 'Membership Office',
    title: 'Membership',
    description: 'Review applications and keep the member register up to date.',
    badge: 'Membership Officer',
    kpis: ['applications', 'members', 'attendance', 'announcements'],
    focus: [
      { to: '/applications', label: 'Applications', hint: 'Approve or reject candidates', icon: UserPlus },
      { to: '/members', label: 'Member Register', hint: 'Profiles and sections', icon: Users },
      { to: '/auditions', label: 'Auditions', hint: 'Review audition results', icon: Mic2 },
      { to: '/reports', label: 'Membership Reports', hint: 'Export registers', icon: BarChart3 },
    ],
    panels: ['members', 'operations', 'announcements'],
  },
  'event-manager': {
    label: 'Events & Ticketing',
    title: 'Choir events',
    description: 'Check upcoming bookings, programmes and ticket sales.',
    badge: 'Event Manager',
    kpis: ['events', 'tickets', 'bookings', 'announcements'],
    focus: [
      { to: '/events', label: 'Events', hint: 'Plan and publish programmes', icon: CalendarDays },
      { to: '/ticketing', label: 'Ticketing', hint: 'Sales and check-in', icon: Ticket },
      { to: '/bookings', label: 'Bookings', hint: 'Invitations to sing', icon: BookOpen },
      { to: '/announcements', label: 'Announcements', hint: 'Promote events', icon: Megaphone },
    ],
    panels: ['operations', 'announcements'],
  },
  'media-manager': {
    label: 'Media & Communications',
    title: 'Photos, videos and news',
    description: 'Share photos, recordings and news on the website.',
    badge: 'Media Manager',
    kpis: ['media', 'songs', 'announcements', 'cms'],
    focus: [
      { to: '/media', label: 'Media Library', hint: 'Photos and gallery', icon: ImageIcon },
      { to: '/music', label: 'Music Publishing', hint: 'Songs and releases', icon: Music },
      { to: '/announcements', label: 'Announcements', hint: 'Share choir news', icon: Megaphone },
      { to: '/cms', label: 'Website content', hint: 'Public site content', icon: Globe },
    ],
    panels: ['announcements'],
  },
  'audition-coordinator': {
    label: 'Auditions Office',
    title: 'Auditions',
    description: 'Arrange auditions and check which applicants are waiting for results.',
    badge: 'Audition Coordinator',
    kpis: ['applications', 'members', 'rehearsals', 'announcements'],
    focus: [
      { to: '/auditions', label: 'Auditions', hint: 'Programmes and candidates', icon: Mic2 },
      { to: '/applications', label: 'Applications', hint: 'New applications', icon: UserPlus },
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
    helper: 'Open Auditions to see who you’re assessing and add your scores and notes.',
  },
}

const FALLBACK = {
  label: 'Choir office',
  title: 'Choir overview',
  description: 'Choose a page to get started.',
  badge: 'Executive',
  kpis: ['members', 'applications', 'attendance', 'events'],
  focus: [],
  panels: ['operations', 'announcements'],
  helper: 'Choose a page from the menu.',
}

export const getWorkspace = (role) => WORKSPACES[role] || FALLBACK

/**
 * Every executive role gets its own URL namespace so the address bar reflects
 * who is signed in (e.g. /treasurer) instead of putting everyone under /admin.
 */
export const WORKSPACE_PATHS = {
  superadmin: '/superadmin',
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

