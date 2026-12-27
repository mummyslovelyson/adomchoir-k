import { useState } from 'react'
import { ChevronLeft, ChevronRight, ChevronUp, ChevronDown, Search } from 'lucide-react'

export function DataTable({ columns, data, sort, onSort, keyField = 'id', actions, emptyMessage = 'No records found.' }) {
  const [localSort,setLocalSort] = useState({key:null,dir:'asc'})
  const { key: sortKey, dir: sortDir } = sort || localSort

  const sorted = [...data]
  if (sortKey && !sort) {
    sorted.sort((a, b) => {
      const av = a[sortKey]
      const bv = b[sortKey]
      if (typeof av === 'number' && typeof bv === 'number') return sortDir === 'asc' ? av - bv : bv - av
      return sortDir === 'asc'
        ? String(av ?? '').localeCompare(String(bv ?? ''))
        : String(bv ?? '').localeCompare(String(av ?? ''))
    })
  }

  const toggleSort = (key, sortable) => {
    if (!sortable) return
    const change = onSort || setLocalSort
    change({ key, dir: sortKey === key && sortDir === 'asc' ? 'desc' : 'asc' })
  }

  return (
    <div className="records-table w-full min-w-0 overflow-x-auto rounded-xl border border-ink-200 bg-white shadow-card">
      <table className="table-base">
        <thead>
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                aria-sort={sortKey === col.key ? (sortDir === 'asc' ? 'ascending' : 'descending') : undefined}
                onClick={() => toggleSort(col.key, col.sortable)}
                className={col.sortable ? 'cursor-pointer select-none' : ''}
              >
                <span className="inline-flex items-center gap-1">
                  {col.sortable ? <button type="button">{col.label}</button> : col.label}
                  {col.sortable && sortKey === col.key && (sortDir === 'asc' ? <ChevronUp size={13} /> : <ChevronDown size={13} />)}
                </span>
              </th>
            ))}
            {actions && <th className="text-right">Actions</th>}
          </tr>
        </thead>
        <tbody>
          {sorted.length === 0 ? (
            <tr>
              <td colSpan={columns.length + (actions ? 1 : 0)} className="py-10 text-center text-sm text-ink-400">
                {emptyMessage}
              </td>
            </tr>
          ) : (
            sorted.map((row) => (
              <tr key={row[keyField]} className="transition-colors hover:bg-ink-50">
                {columns.map((col) => (
                  <td key={col.key} data-field={typeof col.label === 'string' ? col.label : col.key}>{col.render ? col.render(row) : row[col.key]}</td>
                ))}
                {actions && <td data-field="Actions" className="text-right">{actions(row)}</td>}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}

export function SearchInput({ value, onChange, placeholder = 'Search...' }) {
  return (
    <div className="relative">
      <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="input pl-9"
      />
    </div>
  )
}

export function SelectFilter({ value, onChange, options, placeholder = 'All' }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className="input">
      <option value="">{placeholder}</option>
      {options.map((opt) => (
        <option key={opt.value ?? opt} value={opt.value ?? opt}>{opt.label ?? opt}</option>
      ))}
    </select>
  )
}

export function Pagination({ page, totalPages, onPage }) {
  if (totalPages <= 1) return null
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1)
  return (
    <div className="mt-4 flex flex-wrap items-center justify-center gap-1">
      <button className="btn-ghost btn-sm" disabled={page === 1} onClick={() => onPage(page - 1)}>
        <ChevronLeft size={15} /> Prev
      </button>
      {pages.map((p) => (
        <button
          key={p}
          onClick={() => onPage(p)}
          className={`h-8 w-8 rounded-lg text-sm font-medium transition-colors ${
            p === page ? 'bg-brand-600 text-white' : 'text-ink-600 hover:bg-ink-100'
          }`}
        >
          {p}
        </button>
      ))}
      <button className="btn-ghost btn-sm" disabled={page === totalPages} onClick={() => onPage(page + 1)}>
        Next <ChevronRight size={15} />
      </button>
    </div>
  )
}

export function StatCard({ icon: Icon, label, value, sub }) {
  return (
    <div className="card dashboard-stat flex items-center gap-4 p-5 transition-shadow hover:shadow-card-hover">
      {Icon && (
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-ink-100 text-ink-700">
          <Icon size={21} />
        </div>
      )}
      <div className="min-w-0">
        <p className="truncate text-xs font-medium uppercase tracking-wide text-ink-500">{label}</p>
        <p className="truncate text-xl font-bold tabular-nums text-ink-900">{value}</p>
        {sub && <p className="truncate text-xs text-ink-400">{sub}</p>}
      </div>
    </div>
  )
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-ink-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function Tabs({ tabs, active, onChange }) {
  return (
    <div className="page-tabs mb-5 flex gap-1 overflow-x-auto border-b border-ink-200">
      {tabs.map((t) => (
        <button
          key={t.id}
          onClick={() => onChange(t.id)}
          className={`shrink-0 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
            active === t.id
              ? 'border-brand-600 text-brand-700'
              : 'border-transparent text-ink-500 hover:text-ink-800'
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}
