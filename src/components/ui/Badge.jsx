const badgeStyles = {
  success: 'bg-accent-100 text-accent-900',
  warning: 'bg-white text-accent-800 ring-1 ring-inset ring-accent-500',
  danger: 'bg-brand-100 text-brand-800',
  info: 'bg-ink-100 text-ink-800',
  neutral: 'bg-ink-100 text-ink-600',
  brand: 'bg-brand-100 text-brand-800',
  gold: 'bg-accent-100 text-accent-800',
}

const statusMap = {
  Active: 'success', Approved: 'success', Verified: 'success', Published: 'success',
  Confirmed: 'success', Present: 'success', Delivered: 'success', Completed: 'success', Resolved: 'success',
  Pending: 'warning', 'Pending Review': 'warning', 'Pending Payment': 'warning', Processing: 'warning',
  'Awaiting Audition': 'warning', 'Under Review': 'warning', Draft: 'neutral', Late: 'warning',
  Suspended: 'danger', Rejected: 'danger', Cancelled: 'danger', Absent: 'danger', Failed: 'danger',
  Excused: 'info', Used: 'neutral', Valid: 'success', 'New': 'info', 'Awaiting Information': 'info',
  'Quotation Sent': 'info', 'Payment Pending': 'warning', Accepted: 'success', 'Payment Verified': 'success',
  'Ready for Pickup': 'info', Shipped: 'info', Refunded: 'neutral', Archived: 'neutral', Inactive: 'neutral',
}

export default function Badge({ status, children, variant }) {
  const tone = variant || statusMap[status] || 'neutral'
  return <span className={`badge ${badgeStyles[tone]}`}>{children || status}</span>
}
