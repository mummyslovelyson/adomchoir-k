# Animation & Transition Enhancements — Adom Choir Project

## Overview
The application already has a solid foundation for animations using **Framer Motion** with:
- `RevealSection` component (IntersectionObserver-based staggered animations)
- `fadeUp` utility for section entries
- `motion.div` / `motion.section` for controlled animations
- `useReducedMotion()` preference respect

This document adds enhancements while respecting the existing patterns.

---

## 1. Existing Animation Foundation (Already Implemented)

### `src/components/public/HomeHero.jsx` (check if exists)
Look for these patterns already in use:
- `motion.section` with `initial` + `whileInView` + `viewport: { once: true }`
- `useReducedMotion()` to detect user preferences
- Staggered `map()` animations with `transitionDelay`

### `src/pages/public/About.jsx`
- `fadeUp` constant applied to `motion.div` cards in "Choir in Pictures" grid
- Each photo gets `group-hover:scale-105` on the `<img>` element
- `motion.div` with key prop for stable animations

### `src/pages/public/Home.jsx`
- `RevealSection` wraps all major content sections
- Each section animates once into view (`viewport: { once: true }`)
- `useReducedMotion()` disables animations when user prefers

---

## 2. Recommended Animation Enhancements

### A. Consistent Page Transitions (Recommended)

Add a fade/slide transition when navigating between pages using React Router's `navigate` with motion.

**Enhance `src/main.jsx` or create a custom `Link` component:**

```jsx
// In src/components/animated-link/AnimatedLink.jsx
import { motion } from 'framer-motion'
import { useLocation } from 'react-router-dom'

export default function AnimatedLink({ to, children, ...props }) {
  const [transition, setTransition] = useState('in')
  
  useEffect(() => {
    setTransition('in')
  }, [to])
  
  return (
    <motion.a
      to={to}
      className="transition-colors"
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      exit={{ opacity: 0, y: 10 }}
      enter={{ opacity: 1, y: 0 }}
      onClick={(e) => {
        setTransition('out')
        // Brief delay to let exit complete before navigation
        const delay = setTimeout(() => {}, 150)
        // Navigate after exit
        setTimeout(() => window.location.href = to, 200)
      }}
    >
      {children}
    </motion.a>
  )
}
```

**Usage:** Replace `<Link to="/about">About</Link>` with `<AnimatedLink to="/about">About</Link>` throughout the site.

### B. Enhance `RevealSection` for Better Performance

The existing `RevealSection` is good, but we can add a mild delay between sections:

```jsx
// In src/lib/animations.jsx (create new file)
import { useEffect, useRef } from 'react'

/**
 * Tracks which sections have animated and adds mild stagger
 */
export function useSectionStagger(sectionsRef, delay = 100) {
  const rafRef = useRef()
  
  useEffect(() => {
    if (sectionsRef.current) {
      const elements = sectionsRef.current.querySelectorAll('[data-stagger]')
      elements.forEach((el, i) => {
        setTimeout(() => {
          el.style.transition = 'opacity 0.5s ease, transform 0.5s ease'
          el.style.opacity = '1'
        }, i * delay)
      })
    }
  }, [sectionsRef, delay])
  
  return (elems) => ({ current: sectionsRef })
}
```

### C. Staggered Grid Animations for Photo Galleries

The About page already has this for photos. Let me enhance it further:

**Enhance `src/pages/public/About.jsx` photo grid:**

```jsx
// The existing code already uses motion.div with fadeUp - this is great!
// Add these enhancements:

// 1. Add click/hover lift effect
<div 
  key={item.id} 
  {...fadeUp} 
  className="group overflow-hidden rounded-xl border border-ink-200 bg-white shadow-card transition-all duration-500 group-hover:translate-y-2 group-hover:shadow-lg"
>
// 2. Add subtle entrance delay based on position
<div 
  key={item.id} 
  style={{
    ...fadeUp,
    transitionDelay: `${idx * 50}ms`
  }}
  className="group..."
>
```

### D. Form Field Animations

Add focus/blur transitions to form inputs across the site:

```css
/* In src/input.css or Tailwind config */
.input:focus {
  @apply ring-2 ring-brand-500/20 outline-none transition-ring-200;
}

.input:focus-visible {
  @apply ring-4 ring-brand-600/50;
}

.input::placeholder {
  @apply opacity-50 transition-opacity;
  &:focus-visible:placeholder-shown {
    @apply opacity-100 transition-opacity;
  }
}
```

### E. Button Haptic Feedback (Subtle)

```jsx
// Enhance buttons with scale feedback
<button 
  className="transition-transform duration-150"
  onMouseDown={(e) => e.currentTarget.style.transform = 'scale(0.95)'}
  onMouseUp={(e) => e.currentTarget.style.transform = ''}
  onMouseLeave={(e) => e.currentTarget.style.transform = ''}
>
  {children}
</button>
```

---

## 3. Page-Specific Animation Enhancements

### `Home.jsx` — Enhanced

Add these to the existing `RevealSection` usage:

```jsx
// Add tiny delay between sections for cascading effect
{events.length > 0 && (
  <RevealSection key="events" className="bg-ink-900 py-16 lg:py-20">
    {/* ...existing content... */}
  </RevealSection>
)}

{news.length > 0 && (
  <RevealSection key="news" className="border-t border-ink-200 bg-ink-50 py-16 lg:py-20">
    {/* ...existing content... */}
  </RevealSection>
)}

{photos.length > 0 && (
  <RevealSection key="gallery" className="py-16 lg:py-20">
    {/* ...existing content... */}
  </RevealSection>
)}
```

### `About.jsx` — Already Has Good Animations

The photo grid already uses `motion.div` with `fadeUp`. Consider:
- Adding `whileHover` for lift effect on photo cards
- Adding `whileTap` for pressed state
- Adding subtle border pulse on hover

### `Contact.jsx` — Add Subtle Form Animations

```jsx
// Add to Contact form inputs
<div className="relative">
  <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
  <input
    type="text"
    value={value}
    onChange={(e) => onChange(e.target.value)}
    placeholder={placeholder}
    className="input pl-9 focus:ring-2 focus:ring-brand-500 focus-visible:ring-4"
    aria-label="Search"
  />
</div>

// Submit button with ripple effect
<button 
  className="relative overflow-hidden btn-primary"
  onClick={(e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    
    const ripple = document.createElement('span')
    ripple.style.cssText = `
      position: absolute;
      background: rgba(255,255,255,0.3);
      border-radius: 50%;
      transform: scale(0);
      left: ${x}px;
      top: ${y}px;
      pointer-events: none;
      animation: ripple 0.6s ease-out forwards;
    `
    ripple.style.width = ripple.style.height = `${Math.max(rect.width, rect.height) * 1.5}px`
    e.currentTarget.style.overflow = 'hidden'
    e.currentTarget.appendChild(ripple)
    
    setTimeout(() => ripple.remove(), 600)
  }}
>
  {children}
</button>

@keyframes ripple {
  to {
    transform: scale(4);
    opacity: 0;
  }
}
```

---

## 4. Reduced Motion Respect (Already Partially Implemented)

The code already respects `prefers-reduced-motion` in several places:

```jsx
// In Home.jsx RevealSection
const reduce = useReducedMotion()
return (
  <motion.section
    initial={reduce || !window.IntersectionObserver ? false : { opacity: 0, y: 18 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, amount: 'some' }}
    transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
  >
    {children}
  </motion.section>
)

// In About.jsx fadeUp
const fadeUp = {
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-60px' },
  transition: { duration: 0.45, ease: 'easeOut' },
}
```

**Enhancement:** Add a global context/provider that stores the reduced-motion preference so all components can access it without re-checking `window.matchMedia`.

---

## 5. Implementation Priority

| Priority | Enhancement | Effort | Impact |
|----------|-------------|--------|--------|
| **High** | Consistent page transition links (AnimatedLink) | Low | Medium — smooth navigation feel |
| **High** | Enhance existing `RevealSection` stagger between sections | Medium | High — polished feel across Home/About |
| **Medium** | Photo gallery hover/lift effects in About | Low | Medium — interactive delight |
| **Medium** | Form focus/ring animations | Low | Medium — better UX feedback |
| **Low** | Global reduced-motion context | High | High — accessibility best practice |

---

## 6. Quick Start — Add One Animation Today

**Add staggered section animations to Home.jsx:**

Already has `RevealSection`, but you can enhance the existing ones:

```jsx
// In src/pages/public/Home.jsx, add a simple class-based stagger
<div className="grid gap-6 {sectionCount >= 3 ? 'md:grid-cols-2 xl:grid-cols-3 md:[&>*:last-child]:col-span-full xl:[&>*:last-child]:col-span-1' : sectionCount === 2 ? 'lg:grid-cols-2' : ''}">

{operationItems.length > 0 && (
  <div className="card p-5">
    {/* Add mild animation to each item */}
    {operationItems.map((item) => (
      <div 
        key={item.to} 
        className="flex items-center justify-between rounded-lg bg-ink-50 px-3 py-2.5 hover:bg-brand-50 transition-colors"
        style={{ transitionDelay: `${idx * 30}ms` }}
      >
        {/* ...existing content... */}
      </div>
    ))}
  </div>
)}
```

This adds a 30ms staggered delay to each operation item, creating a gentle cascade effect as the section scrolls into view.

---

**Want me to implement any of these enhancements?** Start with the simplest one—enhanced `RevealSection` staggering or photo grid hover effects—and I can add the code to your files.