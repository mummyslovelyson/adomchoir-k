import { Link } from 'react-router-dom'
import { ShieldCheck, FileText, ArrowLeft } from 'lucide-react'
import { getDB } from '../../lib/db'

export default function Legal({ type = 'terms' }) {
  const cms = getDB().cms || {}
  const isPrivacy = type === 'privacy'
  const title = isPrivacy ? 'Privacy Policy' : 'Terms & Conditions'
  const body = isPrivacy
    ? cms.privacy || 'Adom Choir protects member personal and financial data and never shares personal contact details without consent.'
    : cms.terms || 'Members commit to regular rehearsal attendance, upholding Adom Choir values, and respecting ensemble guidelines.'

  return (
    <div className="py-14 lg:py-20">
      <div className="container-app max-w-3xl">
        <Link to="/" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline">
          <ArrowLeft size={14} /> Back to Home
        </Link>
        <div className="card p-8">
          <div className="flex items-center gap-2.5 text-brand-600">
            {isPrivacy ? <ShieldCheck size={24} /> : <FileText size={24} />}
            <span className="text-xs font-semibold uppercase tracking-[0.2em]">Official Policy</span>
          </div>
          <h1 className="mt-2 text-3xl font-bold text-ink-900">{title}</h1>
          <p className="mt-2 text-xs text-ink-400">Adom Choir Kumasi &middot; Ashanti Region, Ghana</p>
          <div className="mt-6 space-y-4 whitespace-pre-wrap text-sm leading-relaxed text-ink-700">
            <p>{body}</p>
            <p>
              For enquiries regarding membership terms, event ticket refunds, merchandise orders or data protection,
              please contact our secretariat at {cms.contactEmail || 'info@adomchoir.org'}.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
