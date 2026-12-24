import { useState } from 'react'
import { Package, RotateCcw } from 'lucide-react'
import { getDB, setDB, logAudit, useDatabaseStore } from '../../lib/db'
import { paymentsApi, getApiError } from '../../lib/api'
import { formatDate, formatMoney } from '../../lib/utils'
import { useAuthStore, useNotificationStore } from '../../lib/authStore'
import { PageHeader, DataTable, SelectFilter, StatCard } from '../../components/ui/Table'
import Badge from '../../components/ui/Badge'

const ORDER_STATUSES = ['Pending Payment', 'Processing', 'Ready for Pickup', 'Shipped', 'Delivered', 'Cancelled']

export default function AdminOrders() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)
  const dbState = useDatabaseStore(s => s.db)
  const [statusFilter, setStatusFilter] = useState('')

  const orders = (dbState.orders || []).filter((o) => !statusFilter || o.status === statusFilter)
  const totalSales = (dbState.orders || []).filter((o) => o.paymentStatus === 'Paid' && !['Cancelled', 'Refunded'].includes(o.status)).reduce((s, o) => s + Number(o.total || 0), 0)

  const updateOrderStatus = (order, nextStatus) => {
    const latestDB = getDB()
    latestDB.orders = (latestDB.orders || []).map((o) => (o.id === order.id ? { ...o, status: nextStatus } : o))
    setDB(latestDB)
    logAudit(user, 'ORDER_STATUS_UPDATED', `${order.ref || order.id} (${order.customer})`, `Status: ${nextStatus}`, 'Merchandise')
    pushToast(`Order updated to ${nextStatus}.`, 'success')
  }

  const refundOrder = async (order) => {
    try {
      // Send the order total back to the customer through Paystack.
      await paymentsApi.refundOrder(order.id, `Refund for order ${order.ref || order.id}`)
      const latestDB = getDB()
      latestDB.orders = (latestDB.orders || []).map((o) => (o.id === order.id ? { ...o, paymentStatus: 'Refunded' } : o))
      setDB(latestDB)
      logAudit(user, 'ORDER_REFUNDED', order.ref || order.id, `Refunded via Paystack (${order.customer})`, 'Merchandise')
      pushToast(`Refund sent via Paystack for order ${order.ref || order.id}.`, 'success')
    } catch (err) {
      pushToast(getApiError(err, 'Could not refund this order through Paystack.'), 'error')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Shop orders" subtitle="Check payments and arrange collection or delivery." />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard icon={Package} label="Total Orders" value={(dbState.orders || []).length} tone="brand" />
        <StatCard icon={Package} label="Shop sales" value={formatMoney(totalSales)} tone="green" />
        <StatCard icon={Package} label="Orders to prepare" value={(dbState.orders || []).filter((o) => !['Delivered', 'Cancelled'].includes(o.status) && o.paymentStatus !== 'Refunded').length} tone="amber" />
      </div>

      <div className="max-w-xs">
        <SelectFilter value={statusFilter} onChange={setStatusFilter} options={ORDER_STATUSES} placeholder="All orders" />
      </div>

      <DataTable
        columns={[
          { key: 'ref', label: 'Order', sortable: true, render: (o) => <span className="font-mono text-xs font-semibold">{o.ref || o.id}</span> },
          { key: 'customer', label: 'Customer', sortable: true, render: (o) => <div><p className="font-semibold text-ink-900">{o.customer}</p><p className="text-xs text-ink-400">{o.delivery || 'Standard'}</p></div> },
          { key: 'items', label: 'Items', render: (o) => <span className="text-xs">{o.items}</span> },
          { key: 'total', label: 'Total', sortable: true, render: (o) => formatMoney(o.total) },
          { key: 'date', label: 'Date', sortable: true, render: (o) => formatDate(o.date) },
          { key: 'paymentStatus', label: 'Payment', render: (o) => <Badge status={o.paymentStatus || 'Pending'} /> },
          { key: 'status', label: 'Delivery', render: (o) => <Badge status={o.status} /> },
        ]}
        data={orders}
        actions={(o) => (
          <div className="flex items-center gap-2">
            <select
              value={o.status}
              onChange={(e) => updateOrderStatus(o, e.target.value)}
              className="input w-36 py-1 text-xs"
              aria-label="Order status"
            >
              {ORDER_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
            </select>
            {o.paymentStatus === 'Paid' && (
              <button onClick={() => refundOrder(o)} className="btn-ghost btn-sm text-ink-500" title="Refund via Paystack">
                <RotateCcw size={14} />
              </button>
            )}
          </div>
        )}
      />
    </div>
  )
}
