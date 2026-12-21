import { useState } from 'react'
import { ShoppingBag, Plus, Edit, Trash2 } from 'lucide-react'
import { getDB, setDB, uid, logAudit } from '../../lib/db'
import { formatMoney } from '../../lib/utils'
import { useAuthStore, useNotificationStore, hasPermission } from '../../lib/authStore'
import { PageHeader, DataTable, StatCard } from '../../components/ui/Table'
import { Modal, ConfirmDialog } from '../../components/ui/Feedback'
import Badge from '../../components/ui/Badge'

export default function AdminMerchandise() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)
  const [dbState, setDbState] = useState(() => getDB())
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)

  const canCreate = hasPermission(user?.role, 'merchandise', 'create')
  const canEdit = hasPermission(user?.role, 'merchandise', 'edit')
  const canDelete = hasPermission(user?.role, 'merchandise', 'delete')

  const products = dbState.products || []

  const saveProduct = (e) => {
    e.preventDefault()
    const latestDB = getDB()
    const isNew = !editing.id
    const record = {
      ...editing,
      id: editing.id || uid('prd'),
      price: Number(editing.price),
      stock: Number(editing.stock),
      sizes: typeof editing.sizesText === 'string' ? editing.sizesText.split(',').map((s) => s.trim()).filter(Boolean) : editing.sizes || [],
      colours: typeof editing.coloursText === 'string' ? editing.coloursText.split(',').map((s) => s.trim()).filter(Boolean) : editing.colours || [],
    }
    delete record.sizesText
    delete record.coloursText
    if (isNew) latestDB.products = [record, ...(latestDB.products || [])]
    else latestDB.products = (latestDB.products || []).map((p) => (p.id === record.id ? record : p))
    setDB(latestDB)
    setDbState(latestDB)
    logAudit(user, isNew ? 'PRODUCT_CREATED' : 'PRODUCT_UPDATED', record.name, `Stock: ${record.stock}, Price: ${formatMoney(record.price)}`, 'Merchandise')
    setEditing(null)
    pushToast('Product saved.', 'success')
  }

  const removeProduct = () => {
    if (!deleting) return
    const latestDB = getDB()
    latestDB.products = (latestDB.products || []).filter((p) => p.id !== deleting.id)
    setDB(latestDB)
    setDbState(latestDB)
    setDeleting(null)
    pushToast('Product removed.', 'success')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Merchandise &amp; Inventory"
        subtitle="Manage choir uniforms, apparel, pricing, variants and stock levels"
        actions={
          canCreate && (
            <button
              onClick={() => setEditing({ name: '', category: 'Apparel', price: 60, stock: 50, status: 'Active', sizesText: 'S, M, L, XL', coloursText: 'Navy, Burgundy', description: '', imageKey: 'gallery2' })}
              className="btn-primary btn-sm"
            >
              <Plus size={15} /> Add Product
            </button>
          )
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard icon={ShoppingBag} label="Total Products" value={products.length} tone="brand" />
        <StatCard icon={ShoppingBag} label="Total Units in Stock" value={products.reduce((s, p) => s + Number(p.stock || 0), 0)} tone="green" />
        <StatCard icon={ShoppingBag} label="Out of Stock" value={products.filter((p) => Number(p.stock) === 0).length} tone="amber" />
      </div>

      <DataTable
        columns={[
          { key: 'name', label: 'Product', sortable: true, render: (p) => <div><p className="font-semibold text-ink-900">{p.name}</p><p className="text-xs text-ink-400">{p.category}</p></div> },
          { key: 'price', label: 'Price', sortable: true, render: (p) => formatMoney(p.price) },
          { key: 'stock', label: 'Inventory', sortable: true, render: (p) => <span className={p.stock <= 5 ? 'font-semibold text-red-600' : ''}>{p.stock} units</span> },
          { key: 'sizes', label: 'Variants', render: (p) => <span className="text-xs">{[...(p.sizes || []), ...(p.colours || [])].join(', ') || 'Standard'}</span> },
          { key: 'status', label: 'Status', render: (p) => <Badge status={p.status} /> },
        ]}
        data={products}
        actions={(p) => (
          <div className="inline-flex gap-1">
            {canEdit && (
              <button
                onClick={() => setEditing({ ...p, sizesText: (p.sizes || []).join(', '), coloursText: (p.colours || []).join(', ') })}
                className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100"
              >
                <Edit size={15} />
              </button>
            )}
            {canDelete && (
              <button onClick={() => setDeleting(p)} className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"><Trash2 size={15} /></button>
            )}
          </div>
        )}
      />

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.id ? 'Edit Product' : 'Add Merchandise Product'}>
        {editing && (
          <form onSubmit={saveProduct} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label">Product Name</label>
                <input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="input" required />
              </div>
              <div>
                <label className="label">Category</label>
                <select value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })} className="input">
                  <option value="Apparel">Apparel</option>
                  <option value="Uniforms">Uniforms</option>
                  <option value="Accessories">Accessories</option>
                  <option value="Music">Music</option>
                </select>
              </div>
              <div>
                <label className="label">Status</label>
                <select value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value })} className="input">
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
              <div>
                <label className="label">Price (GH&#8373;)</label>
                <input type="number" min={1} value={editing.price} onChange={(e) => setEditing({ ...editing, price: e.target.value })} className="input" required />
              </div>
              <div>
                <label className="label">Stock Quantity</label>
                <input type="number" min={0} value={editing.stock} onChange={(e) => setEditing({ ...editing, stock: e.target.value })} className="input" required />
              </div>
              <div>
                <label className="label">Sizes (comma separated)</label>
                <input value={editing.sizesText} onChange={(e) => setEditing({ ...editing, sizesText: e.target.value })} className="input" placeholder="S, M, L, XL" />
              </div>
              <div>
                <label className="label">Colours (comma separated)</label>
                <input value={editing.coloursText} onChange={(e) => setEditing({ ...editing, coloursText: e.target.value })} className="input" placeholder="Navy, Burgundy" />
              </div>
            </div>
            <div>
              <label className="label">Description</label>
              <textarea rows={2} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} className="input" />
            </div>
            <button type="submit" className="btn-primary w-full">Save Product</button>
          </form>
        )}
      </Modal>

      <ConfirmDialog open={Boolean(deleting)} onClose={() => setDeleting(null)} onConfirm={removeProduct} title="Delete Product" message={`Delete "${deleting?.name}"?`} confirmLabel="Delete" />
    </div>
  )
}
