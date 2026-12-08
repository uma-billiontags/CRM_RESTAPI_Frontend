import { useState } from 'react'
import './invoice-menus.css'

export type InvoiceMenuItem = 'all' | 'not-paid' | 'overdue' | 'partial' | 'partial-overdue' | 'paid' | 'summary' | 'reconciliation' | 'not-generated' | 'over-delivered' | 'under-delivered'

type Props = { active?: InvoiceMenuItem; onSelect: (item: InvoiceMenuItem) => void; onPrimaryClick?: () => void }
const invoiceItems: { label: string; value: InvoiceMenuItem }[] = [
  { label: 'Invoice', value: 'all' },
  { label: 'Not Paid Invoices', value: 'not-paid' },
  { label: 'Not Paid and Overdue Invoices', value: 'overdue' },
  { label: 'Partially Paid Invoices', value: 'partial' },
  { label: 'Partially Paid and OverDue Invoices', value: 'partial-overdue' },
  { label: 'Fully Paid Invoices', value: 'paid' },
  { label: 'All Invoices', value: 'all' },
  { label: 'Invoice Summary', value: 'summary' },
  { label: 'Invoice Reconciliation', value: 'reconciliation' },
]
const reportItems: { label: string; value: InvoiceMenuItem }[] = [
  { label: 'Not Generated Invoice', value: 'not-generated' },
  { label: 'Over Delivered', value: 'over-delivered' },
  { label: 'Under Delivered', value: 'under-delivered' },
]

function Dropdown({ title, items, active, onSelect, onPrimaryClick }: Props & { title: string; items: typeof invoiceItems }) {
  const [open, setOpen] = useState(false)
  return <div className={`legacy-dropdown-nav${open ? ' is-open' : ''}`} onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
    <button type="button" aria-haspopup="true" aria-expanded={open} onClick={() => { onPrimaryClick?.(); setOpen(value => !value) }}>{title}</button>
    {open && <div className="legacy-dropdown-menu" role="menu">{items.map(item => <button role="menuitem" type="button" key={item.label} className={active === item.value ? 'selected' : ''} onClick={() => { onSelect(item.value); setOpen(false) }}>{item.label}</button>)}</div>}
  </div>
}

export function InvoicePaymentMenu(props: Props) { return <Dropdown {...props} title="Invoice & Payment" items={invoiceItems} /> }
export function InvoiceReportsMenu(props: Props) { return <Dropdown {...props} title="Invoice Reports" items={reportItems} /> }

