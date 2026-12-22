// Display portal accounts without writing synthetic records back to the roster.
export function memberDirectory(members = [], accounts = []) {
  const ids = new Set(members.map(m => m.id))
  const linked = new Set(members.map(m => m.userId).filter(Boolean))
  const emails = new Set(members.map(m => m.email?.trim().toLowerCase()).filter(Boolean))
  const rows = [...members]
  for (const account of accounts) {
    const roles = account.roles ?? [account.role]
    if (account.status !== 'active' || !roles.includes('member')) continue
    const email = account.email?.trim().toLowerCase() || ''
    if (linked.has(account.id) || ids.has(account.memberId) || (email && emails.has(email))) continue
    linked.add(account.id)
    emails.add(email)
    rows.push({
      id: 'portal-' + account.id,
      userId: account.id,
      portalOnly: true,
      name: account.name || email,
      email,
      phone: account.phone || '',
      voice: account.voice || '',
      status: 'Active',
      lastLogin: account.lastLogin || '',
    })
  }
  return rows
}
