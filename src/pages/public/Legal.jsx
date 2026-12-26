import { Link } from 'react-router-dom'
import { ShieldCheck, FileText, ArrowLeft } from 'lucide-react'
import { getDB } from '../../lib/db'

export default function Legal({ type = 'terms' }) {
  const cms = getDB().cms || {}
  const isPrivacy = type === 'privacy'
  const title = isPrivacy ? 'Privacy Policy' : 'Terms & Conditions'
  const body = (isPrivacy ? cms.privacy : cms.terms)?.trim()
  const sections = isPrivacy ? [
    ['Your choir records', 'Adom Choir Kumasi uses your name, contact details, application and voice part to review your application and organise rehearsals. We record attendance, dues and orders so you can check your history and raise questions.'],
    ['Messages and access', 'We use email and SMS for sign-in codes, application decisions and rehearsal notices. Choir officers use records to carry out their duties. Hosting and messaging providers process information to run these services. We record sign-in and device details to investigate account problems.'],
    ['Payments', 'Paystack processes online payments. We keep payment references, amounts, dates and status to issue receipts, reconcile accounts and handle refunds. Never send your PIN or sign-in code to a choir officer.'],
    ['Photos and recordings', 'Anyone can see the public gallery. If a photo or recording features you or a child in your care, send us the page link to request a review or removal.'],
    ['Access, correction and deletion', 'You can edit your profile or ask the secretariat for a copy or correction of your records. Members can delete their account in Profile. This ends access and archives the account and linked membership. Personal details may remain in archived records, receipts, activity logs and backups. Contact us to request erasure or ask what we retain and why.'],
    ['Concerns', 'If you have a privacy concern, you can contact the secretariat or raise a complaint with the Data Protection Commission of Ghana.'],
  ] : [
    ['Joining the choir', 'An application is a request to join. Wait for confirmation before attending as a member. Keep your details current and tell your section leader if you cannot attend a rehearsal or performance.'],
    ['Your account', 'Use your own account and keep passwords and sign-in codes private. Report unexpected activity promptly. We may restrict access to protect members or investigate misuse. Contact the secretariat to ask for a review.'],
    ['Rehearsals and recordings', 'Treat fellow singers with respect. Ask permission before sharing contact lists, private recordings, scores or photos. Only upload material you have permission to share.'],
    ['Payments, tickets and refunds', 'Check the amount, purpose and event or order details before you pay. Keep your receipt. If a payment appears twice or remains pending, contact us with the reference before paying again. For cancellations, changes or refund requests, provide the order or event details. We will review the applicable purchase terms and explain the next steps.'],
    ['Leaving the choir', 'You can close your member account from Profile. Closing an account does not cancel an order or start a refund. Please contact the secretariat separately about outstanding payments or orders.'],
  ]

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
            {body ? <p>{body}</p> : sections.map(([heading, text]) => (
              <section key={heading}>
                <h2 className="mb-1 text-lg font-semibold text-ink-900">{heading}</h2>
                <p>{text}</p>
              </section>
            ))}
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
