import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, Newspaper, Share2 } from 'lucide-react'
import { getDB } from '../../lib/db'
import { formatDate } from '../../lib/utils'
import { newsImages } from '../../lib/images'
import { EmptyState } from '../../components/ui/Feedback'

export default function NewsArticle() {
  const { id } = useParams()
  const db = getDB()
  const article = db.news.find((n) => n.id === id)

  if (!article) {
    return (
      <div className="py-24">
        <div className="container-app">
          <EmptyState
            icon={Newspaper}
            title="Article not found"
            message="The article you are looking for may have been removed or archived."
            action={<Link to="/news" className="btn-primary">Back to News</Link>}
          />
        </div>
      </div>
    )
  }

  const related = db.news.filter((n) => n.id !== id && n.status === 'Published').slice(0, 3)
  const body = article.body || article.excerpt || ''

  return (
    <div>
      <div className="relative h-[45vh] min-h-[320px]">
        <img src={newsImages[db.news.indexOf(article) % newsImages.length]} alt={article.title} className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950/90 via-ink-950/50 to-ink-950/30" />
        <div className="container-app absolute inset-x-0 bottom-0 pb-8">
          <span className="badge bg-brand-600 text-white">{article.category}</span>
          <h1 className="mt-3 max-w-3xl font-display text-3xl font-bold text-white sm:text-4xl">{article.title}</h1>
          <p className="mt-2 flex items-center gap-2 text-sm text-ink-300">
            <Newspaper size={14} /> {formatDate(article.date)} &middot; Adom Choir Newsroom
          </p>
        </div>
      </div>

      <article className="py-12 lg:py-16">
        <div className="container-app max-w-3xl">
          <div className="space-y-5 text-base leading-[1.8] text-ink-700">
            {body.split('\n').map((para, i) => (
              <p key={i}>{para}</p>
            ))}
            <p>
              For media enquiries, interviews or collaboration requests, reach us through the
              contact page. Follow Adom Choir on social media for real-time updates.
            </p>
          </div>

          <div className="mt-10 flex items-center justify-between border-t border-ink-200 pt-6">
            <Link to="/news" className="btn-secondary btn-sm"><ArrowLeft size={15} /> All News</Link>
            <button className="btn-ghost btn-sm"><Share2 size={15} /> Share</button>
          </div>

          {related.length > 0 && (
            <div className="mt-12">
              <h2 className="text-xl font-bold">More Stories</h2>
              <div className="mt-5 grid gap-5 sm:grid-cols-3">
                {related.map((r, i) => (
                  <Link key={r.id} to={`/news/${r.id}`} className="group">
                    <div className="overflow-hidden rounded-lg">
                      <img src={newsImages[(i + 1) % newsImages.length]} alt={r.title} className="aspect-video w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                    </div>
                    <h3 className="mt-2 line-clamp-2 text-sm font-semibold group-hover:text-brand-700">{r.title}</h3>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </article>
    </div>
  )
}
