import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { CategoriesMenu, categoryMenuItems } from '../features/categories/CategoriesMenu'
import { AnalyticsMenu, InvoicePaymentMenu, InvoiceReportsMenu, ReportsMenu, TicketsMenu, type InvoiceMenuItem } from '../features/invoices/InvoiceMenus'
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
const ticketByPath: Record<string, InvoiceMenuItem> = { '/tickets': 'tickets', '/tickets/campaign-request': 'campaign-request' }
const pacingReportByPath: Record<string, InvoiceMenuItem> = { '/reports/under-pacing': 'under-pacing', '/reports/over-pacing': 'over-pacing', '/reports/not-uploaded': 'not-uploaded' }
const analyticsPathToItem: Record<string, InvoiceMenuItem> = {
  '/analytics/spend': 'spend', '/analytics/monthly-spend': 'monthly-spend', '/analytics/financial-spend': 'financial-spend',
  '/analytics/company-forecasting': 'company-forecasting', '/analytics/campaign-forecasting': 'campaign-forecasting',
}
const invoicePaths: Record<InvoiceMenuItem, string> = {
  all: '/invoices/all', 'not-paid': '/invoices/not-paid', overdue: '/invoices/overdue', partial: '/invoices/partial',
  'partial-overdue': '/invoices/partial-overdue', paid: '/invoices/paid', summary: '/invoice-reports/summary',
  reconciliation: '/invoice-reports/reconciliation', 'not-generated': '/invoice-reports/not-generated',
  'over-delivered': '/invoice-reports/over-delivered', 'under-delivered': '/invoice-reports/under-delivered',
  tickets: '/tickets', 'campaign-request': '/tickets/campaign-request',
  'under-pacing': '/reports/under-pacing', 'over-pacing': '/reports/over-pacing', 'not-uploaded': '/reports/not-uploaded',
  spend: '/analytics/spend', 'monthly-spend': '/analytics/monthly-spend', 'financial-spend': '/analytics/financial-spend',
  'company-forecasting': '/analytics/company-forecasting', 'campaign-forecasting': '/analytics/campaign-forecasting',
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
  const categoryPath = path.startsWith('/categories/')
  const invoiceReportPath = path.startsWith('/invoice-reports/')
  const ticketPath = path.startsWith('/tickets')
  const pacingReportPath = path in pacingReportByPath
  const analyticsPath = path in analyticsPathToItem
  const invoiceActive = invoiceBucketByPath[path]
  const reportActive = reportByPath[path]
  const ticketActive = ticketByPath[path]
  const pacingReportActive = pacingReportByPath[path]
  const analyticsActive = analyticsPathToItem[path]

  async function handleLogout() {
    setLogoutError('')
    try { await logout(); navigate('/login', { replace: true }) }
    catch (error) { setLogoutError(error instanceof Error ? error.message : 'Could not log out.') }
  }

  return <div className={`dashboard-page${companyPath ? ' company-module-page' : ''}`}>
    <header className="top-header">
      <NavLink className="brand-link" to="/" aria-label="Billiontags home"><img src="/brand-logo.png" alt="Billiontags" /></NavLink>
      <div className="user-tools"><span>Welcome, <strong>{user?.first_name || user?.username}</strong>.</span><NavLink className="password-change-link" to="/password-change">Change password</NavLink><span>/</span><button type="button" onClick={() => void handleLogout()}>Log out</button></div>
    </header>
    <nav className="main-navigation" aria-label="Main navigation">
      <NavLink to="/" end>Home</NavLink>
      <NavLink to="/companies">Companies</NavLink>
      <NavLink to="/campaigns">Campaigns</NavLink>
      <InvoicePaymentMenu active={invoiceActive} onPrimaryClick={() => navigate('/invoices/all')} onSelect={(item) => navigate(invoicePaths[item])} />
      <CategoriesMenu active={categoryPath ? path.split('/')[2] : null} onSelect={(slug) => navigate(`/categories/${slug}`)} />
      <InvoiceReportsMenu active={reportActive} onSelect={(item) => navigate(invoicePaths[item])} />
      <TicketsMenu active={ticketActive} onSelect={(item) => navigate(invoicePaths[item])} /><ReportsMenu active={pacingReportActive} onSelect={(item) => navigate(invoicePaths[item])} /><AnalyticsMenu active={analyticsActive} onSelect={(item) => navigate(invoicePaths[item])} />
    </nav>
    {campaignPath && <nav className="legacy-subnavigation" aria-label="Campaign navigation">
      {campaignTabs.map(([label, to]) => <NavLink key={to} to={to} end={to === '/campaigns'} className={({ isActive }) => isActive ? 'active' : ''}>{label}</NavLink>)}
    </nav>}
    {categoryPath && <nav className="legacy-subnavigation category-subnavigation" aria-label="Category navigation">
      {categoryMenuItems.map((item) => <NavLink key={item.slug} to={`/categories/${item.slug}`} className={({ isActive }) => isActive ? 'active' : ''}>{item.label}</NavLink>)}
    </nav>}
    {invoiceReportPath && <nav className="legacy-subnavigation invoice-report-subnavigation" aria-label="Invoice reports navigation">
      <NavLink to="/invoice-reports/not-generated" className={({ isActive }) => isActive ? 'active' : ''}>Not Generated Invoice</NavLink>
      <NavLink to="/invoice-reports/over-delivered" className={({ isActive }) => isActive ? 'active' : ''}>Over Delivered</NavLink>
      <NavLink to="/invoice-reports/under-delivered" className={({ isActive }) => isActive ? 'active' : ''}>Under Delivered</NavLink>
    </nav>}
    {ticketPath && <nav className="legacy-subnavigation ticket-subnavigation" aria-label="Tickets navigation">
      <NavLink to="/tickets" end className={({ isActive }) => isActive ? 'active' : ''}>Tickets</NavLink>
      <NavLink to="/tickets/campaign-request" className={({ isActive }) => isActive ? 'active' : ''}>New Campaign Request</NavLink>
    </nav>}
    {pacingReportPath && <nav className="legacy-subnavigation pacing-report-subnavigation" aria-label="Reports navigation">
      <NavLink to="/reports/under-pacing" className={({ isActive }) => isActive ? 'active' : ''}>Under Pacing</NavLink>
      <NavLink to="/reports/over-pacing" className={({ isActive }) => isActive ? 'active' : ''}>Over Pacing</NavLink>
      <NavLink to="/reports/not-uploaded" className={({ isActive }) => isActive ? 'active' : ''}>Not Uploaded Report</NavLink>
    </nav>}
    {analyticsPath && <nav className="legacy-subnavigation analytics-subnavigation" aria-label="Analytics navigation">
      <NavLink to="/analytics/spend" className={({ isActive }) => isActive ? 'active' : ''}>Spend Summary</NavLink>
      <NavLink to="/analytics/monthly-spend" className={({ isActive }) => isActive ? 'active' : ''}>Monthly Spend Summary</NavLink>
      <NavLink to="/analytics/financial-spend" className={({ isActive }) => isActive ? 'active' : ''}>Financial Spend Summary</NavLink>
      <NavLink to="/analytics/company-forecasting" className={({ isActive }) => isActive ? 'active' : ''}>Company wise Forecasting</NavLink>
      <NavLink to="/analytics/campaign-forecasting" className={({ isActive }) => isActive ? 'active' : ''}>Campaign wise Forecasting</NavLink>
    </nav>}
    {logoutError && <p className="dashboard-error" role="alert">{logoutError}</p>}
    <main className={`dashboard-content${campaignPath || companyPath || invoicePath || categoryPath || invoiceReportPath || ticketPath || pacingReportPath || analyticsPath ? ' module-content' : ''}${invoicePath ? ' invoice-module-content' : ''}${categoryPath ? ' category-module-content' : ''}${invoiceReportPath ? ' invoice-report-module-content' : ''}${ticketPath ? ' ticket-module-content' : ''}${pacingReportPath ? ' pacing-report-module-content' : ''}${analyticsPath ? ' analytics-module-content' : ''}`}><Outlet /></main>
  </div>
}
