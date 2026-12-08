import { useState } from 'react'
import './categories.css'

export const categoryMenuItems = [
  { slug: 'invoice-bank-details', label: 'Invoice bank details' },
  { slug: 'invoice-company-addresses', label: 'Invoice company addresses' },
  { slug: 'authorized-persons', label: 'Invoice authorized persons' },
  { slug: 'ad-formats', label: 'Ad Format' },
  { slug: 'countries', label: 'Countries' },
  { slug: 'metrics', label: 'Metrics' },
  { slug: 'media-type-super-categories', label: 'Media Type Super Categories' },
  { slug: 'media-type-categories', label: 'Media Type Categories' },
  { slug: 'modes-of-payment', label: 'Mode of Payment' },
  { slug: 'payment-terms', label: 'Payment Terms' },
  { slug: 'teams', label: 'Roles' },
  { slug: 'performance-categories', label: 'Performance categories' },
  { slug: 'currencies', label: 'Currency' },
  { slug: 'aed-exchange-rate-months', label: 'AED Exchange Rates' },
  { slug: 'inr-exchange-rates', label: 'INR Exchange Rates' },
]

type Props = { active: string | null; onSelect: (slug: string) => void }

export function CategoriesMenu({ active, onSelect }: Props) {
  const [open, setOpen] = useState(false)
  return (
    <div className={`categories-nav-item${open ? ' is-open' : ''}`} onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button type="button" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((value) => !value)}>Categories</button>
      {open && (
        <div className="categories-dropdown" role="menu">
          {categoryMenuItems.map((item) => (
            <button
              type="button"
              role="menuitem"
              className={active === item.slug ? 'selected' : ''}
              key={item.slug}
              onClick={() => { onSelect(item.slug); setOpen(false) }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
