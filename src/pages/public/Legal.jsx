import { Link } from 'react-router-dom'
import { ShieldCheck, FileText, ArrowLeft } from 'lucide-react'
import { getDB } from '../../lib/db'

export default function Legal({ type = 'terms' }) {
  const cms = getDB().cms || {}
  const isPrivacy = type === 'privacy'
  const security = type === 'security'
  const title = security ? 'Security and payment policy' : isPrivacy ? 'Privacy Policy' : 'Terms & Conditions'
  const body = !security && (isPrivacy ? cms.privacy : cms.terms)?.trim()
  const sections = security ? [
    ['Our security commitment', 'We work to keep your information private, your records accurate and the choir website available. These are the three goals of our security policy.'],
    ['Confidentiality', 'We store password hashes and use encryption for sensitive member details such as phone numbers and emergency contacts. We restrict access to payment and administrative records by role. Never share your password or sign in code.'],
    ['Integrity', 'We log changes to system settings and check online payments against the provider reference, amount and currency. We verify signed payment notifications. Contact the secretariat if a receipt or membership record needs correction.'],
    ['Availability', 'We use encrypted backups, health checks and request limits to help keep the site available. When maintenance starts and ends, we queue email and SMS notices for active accounts with contact details. Delivery depends on the provider. Reopening times are estimates in Ghana time. During maintenance, new checkouts pause. Payment confirmations and policy pages remain available.'],
    ['Protecting your payments', 'Start online payments on the choir website and complete them at Paystack checkout. Card numbers, mobile money PINs, one time codes and passwords are handled by Paystack and are never stored by the choir. We keep payer details, reference, amount, currency, date and status needed to issue a receipt and reconcile accounts. Never send card numbers, PINs, passwords or one time codes by email, text or chat, and remember that a maintenance notice will never ask you to make a payment.'],
    ['Checking a payment', 'A bank or mobile money alert alone does not confirm a choir payment. We check the provider reference, amount and currency before recording an online payment as verified. Keep your receipt. If you are charged and the payment is still pending, contact the secretariat with the reference before paying again.'],
    ['Acceptable use', 'Use your own account, keep your password and sign in codes private and sign out on shared devices. Do not attempt to access records that are not yours, disrupt the service, upload harmful files or share private member data without permission. We may restrict or suspend access to protect members and investigate misuse. Contact the secretariat to ask for a review.'],
    ['Data retention', 'We keep records only as long as needed for membership, receipts and legal or accounting duties, then remove or archive them. Archived records and encrypted backups may hold past details for a limited period. Members can delete their account in Profile, which ends access and archives the account and linked membership. Contact the secretariat to request erasure or ask what we retain and why.'],
    ['If something goes wrong', 'If we detect a security incident that affects your information, we investigate, contain it and restore service from clean backups. Where a breach creates a real risk to you, we notify affected users and the Data Protection Commission of Ghana without undue delay and explain what happened and what to do next.'],
    ['Report a concern', 'If you suspect an unauthorised charge, contact your bank or mobile money provider promptly. Report unusual account activity or a suspected weakness to the choir secretariat. Include the time and a short description. Leave out passwords, PINs, codes and card details.'],
  ] : isPrivacy ? [
    ['Your choir records', 'Adom Choir Kumasi uses your name, contact details, application and voice part to review your application and organise rehearsals. We record attendance, dues and orders so you can check your history and raise questions.'],
    ['Messages and access', 'We use email and SMS for sign-in codes, application decisions, rehearsal notices and website maintenance alerts. Choir officers use records to carry out their duties. Hosting and messaging providers process information to run these services. We record sign-in and device details to investigate account problems.'],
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
            {isPrivacy || security ? <ShieldCheck size={24} /> : <FileText size={24} />}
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
            <nav aria-label="Related policies" className="flex flex-wrap gap-4 font-semibold text-brand-700">
              {!security && <Link to="/security">Security and payments</Link>}
              {!isPrivacy && <Link to="/privacy">Privacy policy</Link>}
              {type !== 'terms' && <Link to="/terms">Terms and conditions</Link>}
            </nav>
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
