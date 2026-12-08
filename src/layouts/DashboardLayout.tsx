import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { CategoriesMenu } from '../features/categories/CategoriesMenu'
import { InvoicePaymentMenu, InvoiceReportsMenu, type InvoiceMenuItem } from '../features/invoices/InvoiceMenus'
import '../App.css'

const campaignTabs = [
  ['Campaign', '/campaigns'], ['Sub Campaigns', '/campaigns/sub-campaigns'], ['Insertion Orders', '/campaigns/insertion-orders'],
  ['Reports', '/campaigns/reports'], ['Line Items', '/campaigns/line-items'], ['Bulk Upload Report', '/campaigns/bulk-upload-report'],
  ['Performance of LineItems', '/campaigns/performance-of-line-items'],
]
const invoiceBucketByPath: Record<string, InvoiceMenuItem> = {
  '/invoices': 'all', '/invoices/all': 'all', '/invoices/not-paid': 'not-paid', '/invoices/overdue': 'overdue',
  '/invoices/partial': 'partial', '/invoices/partial-overdue': 'partial-overdue', '/invoices/paid': 'paid',
  '/invoice-reports/summary': 'summary', '/invoice-reports/reconciliation': 'reconciliation',
}
const reportByPath: Record<string, InvoiceMenuItem> = {
  '/invoice-reports/not-generated': 'not-generated', '/invoice-reports/over-delivered': 'over-delivered', '/invoice-reports/under-delivered': 'under-delivered',
}
const invoicePaths: Record<InvoiceMenuItem, string> = {
  all: '/invoices/all', 'not-paid': '/invoices/not-paid', overdue: '/invoices/overdue', partial: '/invoices/partial',
  'partial-overdue': '/invoices/partial-overdue', paid: '/invoices/paid', summary: '/invoice-reports/summary',
  reconciliation: '/invoice-reports/reconciliation', 'not-generated': '/invoice-reports/not-generated',
  'over-delivered': '/invoice-reports/over-delivered', 'under-delivered': '/invoice-reports/under-delivered',
}

export function DashboardLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [logoutError, setLogoutError] = useState('')
  const path = location.pathname
  const campaignPath = path.startsWith('/campaigns')
  const companyPath = path.startsWith('/companies')
  const invoicePath = path.startsWith('/invoices')
  const invoiceActive = invoiceBucketByPath[path]
  const reportActive = reportByPath[path]

  async function handleLogout() {
    setLogoutError('')
    try { await logout(); navigate('/login', { replace: true }) }
    catch (error) { setLogoutError(error instanceof Error ? error.message : 'Could not log out.') }
  }

  return <div className={`dashboard-page${companyPath ? ' company-module-page' : ''}`}>
    <header className="top-header">
      <NavLink className="brand-link" to="/" aria-label="Billiontags home"><img src="/brand-logo.png" alt="Billiontags" /></NavLink>
      <div className="user-tools"><span>Welcome, <strong>{user?.first_name || user?.username}</strong>.</span><a href="#change-password" onClick={(event) => event.preventDefault()}>Change password</a><span>/</span><button type="button" onClick={() => void handleLogout()}>Log out</button></div>
    </header>
    <nav className="main-navigation" aria-label="Main navigation">
      <NavLink to="/" end>Home</NavLink>
      <NavLink to="/companies">Companies</NavLink>
      <NavLink to="/campaigns">Campaigns</NavLink>
      <InvoicePaymentMenu active={invoiceActive} onPrimaryClick={() => navigate('/invoices/all')} onSelect={(item) => navigate(invoicePaths[item])} />
      <CategoriesMenu active={path.startsWith('/categories/') ? path.split('/')[2] : null} onSelect={(slug) => navigate(`/categories/${slug}`)} />
      <InvoiceReportsMenu active={reportActive} onSelect={(item) => navigate(invoicePaths[item])} />
      <NavLink to="/">Tickets</NavLink><NavLink to="/reports/under-pacing">Reports</NavLink><NavLink to="/reports/monthly-spend-summary">Analytics</NavLink>
    </nav>
    {campaignPath && <nav className="legacy-subnavigation" aria-label="Campaign navigation">
      {campaignTabs.map(([label, to]) => <NavLink key={to} to={to} end={to === '/campaigns'} className={({ isActive }) => isActive ? 'active' : ''}>{label}</NavLink>)}
    </nav>}
    {logoutError && <p className="dashboard-error" role="alert">{logoutError}</p>}
    <main className={`dashboard-content${campaignPath || companyPath || invoicePath ? ' module-content' : ''}${invoicePath ? ' invoice-module-content' : ''}`}><Outlet /></main>
  </div>
}
