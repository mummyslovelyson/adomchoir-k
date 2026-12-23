import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Newspaper } from 'lucide-react'
import { getDB } from '../../lib/db'
import { formatDate } from '../../lib/utils'
import { newsImages } from '../../lib/images'
import { SearchInput, SelectFilter } from '../../components/ui/Table'
import { EmptyState } from '../../components/ui/Feedback'

export default function News() {
  const db = getDB()
  const navigate = useNavigate()
  const published = db.news.filter((n) => n.status === 'Published')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')

  const categories = [...new Set(published.map((n) => n.category))]
  const filtered = useMemo(
    () =>
      published.filter((n) => {
        if (category && n.category !== category) return false
        if (search && !n.title.toLowerCase().includes(search.toLowerCase())) return false
        return true
      }),
    [published, search, category],
  )

  return (
    <div>
      <section className="border-b border-ink-200 bg-white py-14">
        <div className="container-app">
          <motion.p initial={{opacity:0,y:16}} animate={{opacity:1,y:0}} className="text-xs font-semibold uppercase tracking-[0.25em] text-brand-600">Newsroom</motion.p>
          <motion.h1 initial={{opacity:0,y:16}} animate={{opacity:1,y:0}} transition={{delay:0.08}} className="mt-2 text-4xl font-bold sm:text-5xl">News & Announcements</motion.h1>
          <motion.p initial={{opacity:0,y:16}} animate={{opacity:1,y:0}} transition={{delay:0.16}} className="mt-3 max-w-2xl text-ink-500">
            Concert dates, choir notices and news from Kumasi.
          </motion.p>
        </div>
      </section>

      <section className="py-12 lg:py-16">
        <div className="container-app">
          <div className="mb-8 flex flex-col gap-3 sm:flex-row">
            <div className="sm:max-w-xs sm:flex-1">
              <SearchInput value={search} onChange={setSearch} placeholder="Search news..." />
            </div>
            <div className="sm:w-52">
              <SelectFilter value={category} onChange={setCategory} options={categories} placeholder="All Categories" />
            </div>
          </div>
          {filtered.length === 0 ? (
            <EmptyState icon={Newspaper} title="No articles found" message="Check back soon for updates." />
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filtered.map((article, i) => (
                <motion.button
                  key={article.id}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: (i % 3) * 0.08 }}
                  onClick={() => navigate(`/news/${article.id}`)}
                  className="group overflow-hidden rounded-xl border border-ink-200 bg-white text-left shadow-card transition-shadow hover:shadow-card-hover"
                >
                  <div className="h-44 overflow-hidden">
                    <img src={newsImages[i % newsImages.length]} alt={article.title} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                  </div>
                  <div className="p-5">
                    <div className="flex items-center gap-2 text-xs text-ink-400">
                      <span className="badge bg-brand-50 text-brand-700">{article.category}</span>
                      {formatDate(article.date)}
                    </div>
                    <h3 className="mt-2.5 font-semibold text-ink-900 group-hover:text-brand-700">{article.title}</h3>
                    <p className="mt-2 line-clamp-2 text-sm text-ink-500">{article.excerpt}</p>
                    <span className="mt-3 inline-block text-sm font-semibold text-brand-700">Read more &rarr;</span>
                  </div>
                </motion.button>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
