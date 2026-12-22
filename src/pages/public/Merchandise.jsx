import CheckoutButton from '../../components/ui/CheckoutButton'
import { useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import { ShoppingBag, ShoppingCart, Plus, Minus, Trash2, CheckCircle2, Package, Search } from 'lucide-react'
import { getDB, setDB } from '../../lib/db'
import { publicApi, getApiError } from '../../lib/api'
import { formatMoney, formatDate } from '../../lib/utils'
import { images, posterImages } from '../../lib/images'
import { useCartStore, useAuthStore, useNotificationStore } from '../../lib/authStore'
import { SearchInput, SelectFilter } from '../../components/ui/Table'
import { EmptyState, Modal } from '../../components/ui/Feedback'
import Badge from '../../components/ui/Badge'

export default function Merchandise() {
  const [dbState, setDbState] = useState(() => getDB())
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)
  const { items: cartItems, addItem, removeItem, updateQty, clear } = useCartStore()

  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [selections, setSelections] = useState({})
  const [cartOpen, setCartOpen] = useState(false)
  const [checkoutDone, setCheckoutDone] = useState(null)
  const [trackOpen, setTrackOpen] = useState(false)
  const [trackQuery, setTrackQuery] = useState('')

  const [customer, setCustomer] = useState(user?.name || '')
  const [email, setEmail] = useState(user?.email || '')
  const [phone, setPhone] = useState(user?.phone || '')
  const [delivery, setDelivery] = useState('Rehearsal Pickup')
  const [paymentMethod, setPaymentMethod] = useState('Paystack Mobile Money')

  const products = (dbState.products || []).filter((p) => p.status === 'Active')
  const categories = [...new Set(products.map((p) => p.category))]

  const filtered = useMemo(
    () =>
      products.filter((p) => {
        if (category && p.category !== category) return false
        if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false
        return true
      }),
    [products, search, category],
  )

  const cartCount = cartItems.reduce((sum, i) => sum + i.qty, 0)
  const cartTotal = cartItems.reduce((sum, i) => sum + i.price * i.qty, 0)

  const getOption = (product, key, list) => selections[product.id]?.[key] || list?.[0] || ''

  const setOption = (productId, key, val) => {
    setSelections((prev) => ({ ...prev, [productId]: { ...(prev[productId] || {}), [key]: val } }))
  }

  const handleAddToCart = (product) => {
    if (product.stock <= 0) {
      pushToast('This item is currently out of stock.', 'error')
      return
    }
    const size = getOption(product, 'size', product.sizes)
    const colour = getOption(product, 'colour', product.colours)
    const inCartQty = cartItems
      .filter((i) => i.productId === product.id)
      .reduce((sum, i) => sum + i.qty, 0)
    if (inCartQty + 1 > product.stock) {
      pushToast(`Only ${product.stock} left in stock for ${product.name}.`, 'error')
      return
    }
    addItem({
      productId: product.id,
      name: product.name,
      price: product.price,
      size,
      colour,
      qty: 1,
      maxStock: product.stock,
    })
    pushToast(`Added ${product.name} to cart.`, 'success')
  }

  const submitOrder = async (e) => {
    e.preventDefault()
    if (!customer.trim() || !email.trim() || !phone.trim()) {
      pushToast('Please complete your name, email and phone number.', 'error')
      return
    }
    try {
      const saved = await publicApi.placeOrder({
        customerName: customer.trim(),
        customerEmail: email.trim(),
        paymentMethod,
        customerPhone: phone.trim(),
        deliveryAddress: delivery,
        items: cartItems.map((item) => ({
          productId: item.productId,
          quantity: item.qty,
          size: item.size,
          colour: item.colour,
        })),
      })
      if (saved?.authorizationUrl) {
        try { sessionStorage.setItem('choir-order', saved.paymentReference) } catch { /* Storage is optional. */ }
        window.location.assign(saved.authorizationUrl)
        return
      }
      if (paymentMethod !== 'Cash on Pickup' && cartTotal > 0) throw new Error('Checkout unavailable')
      const latestDB = getDB()
      cartItems.forEach((item) => {
        const prod = latestDB.products.find((p) => p.id === item.productId)
        if (prod) prod.stock = Math.max(0, prod.stock - item.qty)
      })
      const summary = cartItems
        .map((i) => `${i.name}${i.size || i.colour ? ` (${[i.size, i.colour].filter(Boolean).join(', ')})` : ''} x${i.qty}`)
        .join(', ')
      const order = {
        id: saved?.id,
        ref: saved?.order_ref || saved?.ref,
        customer,
        email,
        phone,
        items: summary,
        total: Number(saved?.total_amount ?? cartTotal),
        date: new Date().toISOString().slice(0, 10),
        status: saved?.delivery_status || 'Processing',
        delivery,
        paymentMethod,
      }
      latestDB.orders = [order, ...(latestDB.orders || [])]
      setDB(latestDB)
      setDbState(latestDB)
      clear()
      setCartOpen(false)
      setCheckoutDone(order)
      pushToast(`We’ve received order ${order.ref}.`, 'success')
    } catch (err) {
      pushToast(getApiError(err, 'We could not confirm your order. Please try again later.'), 'error')
    }
  }

  return (
    <div>
      <section className="border-b border-ink-200 bg-white py-14">
        <div className="container-app flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="text-xs font-semibold uppercase tracking-[0.25em] text-brand-600">
              Choir Store
            </motion.p>
            <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} className="mt-2 text-4xl font-bold sm:text-5xl">
              Official Merchandise
            </motion.h1>
            <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16 }} className="mt-3 max-w-2xl text-ink-500">
              Shop for choir uniforms, albums and keepsakes. Each purchase supports our ministry.
            </motion.p>
          </div>
          <div className="flex flex-wrap gap-2 self-start sm:self-auto">
            <button onClick={() => setTrackOpen(true)} className="btn-secondary">
              <Search size={16} /> Track Orders
            </button>
            <button onClick={() => setCartOpen(true)} className="btn-primary">
              <ShoppingCart size={17} /> Cart ({cartCount}) &middot; {formatMoney(cartTotal)}
            </button>
          </div>
        </div>
      </section>

      <section className="py-12 lg:py-16">
        <div className="container-app">
          <div className="mb-8 flex flex-col gap-3 sm:flex-row">
            <div className="sm:max-w-xs sm:flex-1">
              <SearchInput value={search} onChange={setSearch} placeholder="Search products..." />
            </div>
            <div className="sm:w-52">
              <SelectFilter value={category} onChange={setCategory} options={categories} placeholder="All Categories" />
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState icon={ShoppingBag} title="No merchandise found" message="Try adjusting your search or category filter." />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((product) => {
                const imgSrc = posterImages[product.imageKey] || images[product.imageKey] || images.gallery2
                return (
                  <div key={product.id} className="card flex flex-col overflow-hidden transition-shadow hover:shadow-card-hover">
                    <div className="relative h-52 overflow-hidden bg-ink-100">
                      <img src={imgSrc} alt={product.name} className="h-full w-full object-cover" />
                      <span className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-ink-800">
                        {product.category}
                      </span>
                      <span className="absolute right-3 top-3 rounded-full bg-ink-950/75 px-2.5 py-1 text-xs font-medium text-white">
                        {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}
                      </span>
                    </div>
                    <div className="flex flex-1 flex-col p-5">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-semibold text-ink-900">{product.name}</h3>
                        <span className="font-bold text-brand-700">{formatMoney(product.price)}</span>
                      </div>
                      <p className="mt-1.5 text-sm text-ink-500">{product.description}</p>

                      {(product.sizes?.length > 0 || product.colours?.length > 0) && (
                        <div className="mt-4 grid grid-cols-2 gap-2">
                          {product.sizes?.length > 0 && (
                            <div>
                              <label className="mb-1 block text-xs font-medium text-ink-500">Size</label>
                              <select
                                value={getOption(product, 'size', product.sizes)}
                                onChange={(e) => setOption(product.id, 'size', e.target.value)}
                                className="input py-1.5 text-xs"
                              >
                                {product.sizes.map((s) => <option key={s} value={s}>{s}</option>)}
                              </select>
                            </div>
                          )}
                          {product.colours?.length > 0 && (
                            <div>
                              <label className="mb-1 block text-xs font-medium text-ink-500">Colour</label>
                              <select
                                value={getOption(product, 'colour', product.colours)}
                                onChange={(e) => setOption(product.id, 'colour', e.target.value)}
                                className="input py-1.5 text-xs"
                              >
                                {product.colours.map((c) => <option key={c} value={c}>{c}</option>)}
                              </select>
                            </div>
                          )}
                        </div>
                      )}

                      <button
                        onClick={() => handleAddToCart(product)}
                        disabled={product.stock <= 0}
                        className="btn-primary mt-5 w-full"
                      >
                        <ShoppingCart size={15} /> {product.stock > 0 ? 'Add to Cart' : 'Unavailable'}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </section>

      <Modal open={cartOpen} onClose={() => setCartOpen(false)} title={`Shopping Cart (${cartCount})`} size="lg">
        {cartItems.length === 0 ? (
          <EmptyState icon={ShoppingCart} title="Your cart is empty" message="Add choir apparel or albums from the store." />
        ) : (
          <div className="space-y-6">
            <div className="divide-y divide-ink-100">
              {cartItems.map((item, idx) => (
                <div key={`${item.productId}-${item.size}-${item.colour}`} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-semibold text-ink-900">{item.name}</p>
                    <p className="text-xs text-ink-500">
                      {[item.size, item.colour].filter(Boolean).join(' · ') || 'Standard'} &middot; {formatMoney(item.price)} each
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => updateQty(idx, item.qty - 1)} className="rounded-lg border border-ink-200 p-1.5 hover:bg-ink-100" aria-label="Decrease">
                      <Minus size={13} />
                    </button>
                    <span className="w-7 text-center text-sm font-semibold">{item.qty}</span>
                    <button onClick={() => updateQty(idx, Math.min(item.maxStock || 99, item.qty + 1))} className="rounded-lg border border-ink-200 p-1.5 hover:bg-ink-100" aria-label="Increase">
                      <Plus size={13} />
                    </button>
                    <button onClick={() => removeItem(idx)} className="rounded-lg p-1.5 text-brand-600 hover:bg-brand-50" aria-label="Remove">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={submitOrder} className="space-y-4 border-t border-ink-200 pt-4">
              <div className="flex items-center justify-between text-base font-bold">
                <span>Order Total</span>
                <span className="text-brand-700">{formatMoney(cartTotal)}</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label">Full Name</label>
                  <input value={customer} onChange={(e) => setCustomer(e.target.value)} className="input" required />
                </div>
                <div>
                  <label className="label">Email</label>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input" required />
                </div>
                <div>
                  <label className="label">Phone Number</label>
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} className="input" required />
                </div>
                <div>
                  <label className="label">Delivery or collection</label>
                  <select value={delivery} onChange={(e) => setDelivery(e.target.value)} className="input">
                    <option value="Rehearsal Pickup">Rehearsal Pickup (Kumasi)</option>
                    <option value="Kumasi Delivery">Kumasi / Nationwide Delivery</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="label">Payment Method</label>
                <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="input">
                  <option value="Paystack Mobile Money">Paystack Mobile Money</option>
                  <option value="Paystack Card">Paystack Card</option>
                  <option value="Cash on Pickup">Cash on Pickup</option>
                </select>
              </div>
              <CheckoutButton online={paymentMethod !== 'Cash on Pickup' && cartTotal > 0} onClick={submitOrder} className="btn-primary w-full">Place Order &middot; {formatMoney(cartTotal)}</CheckoutButton>
            </form>
          </div>
        )}
      </Modal>

      <Modal open={trackOpen} onClose={() => setTrackOpen(false)} title="Track Merchandise Orders" size="md">
        <div className="space-y-4">
          <input
            value={trackQuery}
            onChange={(e) => setTrackQuery(e.target.value)}
            className="input"
            placeholder="Search by Order Ref (e.g. ORD-1001), email, or name..."
          />
          <div className="space-y-2.5">
            {(dbState.orders || [])
              .filter((o) => {
                if (!trackQuery.trim()) return user && (o.email === user.email || o.customer === user.name)
                const q = trackQuery.trim().toLowerCase()
                return (o.ref || o.id).toLowerCase().includes(q) || (o.email || '').toLowerCase().includes(q) || o.customer.toLowerCase().includes(q)
              })
              .map((o) => (
                <div key={o.id} className="rounded-xl border border-ink-200 p-3.5 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-brand-700">{o.ref || o.id}</span>
                    <Badge status={o.status} />
                  </div>
                  <p className="mt-1 font-medium text-ink-900">{o.items}</p>
                  <p className="mt-1 text-xs text-ink-500">
                    {o.customer} &middot; {formatDate(o.date)} &middot; {formatMoney(o.total)} &middot; {o.delivery || 'Standard'}
                  </p>
                </div>
              ))}
          </div>
        </div>
      </Modal>

      <Modal open={Boolean(checkoutDone)} onClose={() => setCheckoutDone(null)} title="Order Confirmed" size="sm">
        {checkoutDone && (
          <div className="space-y-3 text-center">
            <CheckCircle2 size={44} className="mx-auto text-accent-700" />
            <h3 className="text-lg font-bold">Thank you, {checkoutDone.customer}!</h3>
            <p className="text-sm text-ink-600">
              Your order reference is <strong className="text-brand-700">{checkoutDone.ref}</strong>.
            </p>
            <div className="rounded-xl bg-ink-50 p-3 text-left text-xs text-ink-600">
              <p><Package size={13} className="mr-1 inline" /> <strong>Items:</strong> {checkoutDone.items}</p>
              <p className="mt-1"><strong>Total:</strong> {formatMoney(checkoutDone.total)} &middot; <strong>Delivery or collection:</strong> {checkoutDone.delivery}</p>
            </div>
            <button onClick={() => setCheckoutDone(null)} className="btn-primary w-full">Continue Shopping</button>
          </div>
        )}
      </Modal>
    </div>
  )
}
