import { Link } from 'react-router-dom'
import { Home, ArrowLeft } from 'lucide-react'

export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4 py-20">
      <div className="max-w-md text-center">
        <p className="font-display text-6xl font-bold text-brand-600">404</p>
        <h1 className="mt-3 text-2xl font-bold text-ink-900">Page Not Found</h1>
        <p className="mt-2 text-sm text-ink-500">
          We couldn’t find that page. Check the link or head back to the homepage.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button onClick={() => window.history.back()} className="btn-secondary">
            <ArrowLeft size={15} /> Go Back
          </button>
          <Link to="/" className="btn-primary">
            <Home size={15} /> Back to Home
          </Link>
        </div>
      </div>
    </div>
  )
}
