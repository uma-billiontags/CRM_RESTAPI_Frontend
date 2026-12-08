import { BrowserRouter, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import { ProtectedRoute } from './auth/ProtectedRoute'
import { DashboardLayout } from './layouts/DashboardLayout'
import { LoginPage } from './features/login/LoginPage'
import { HomePage } from './features/dashboard/HomePage'
import { CompanyDetailsPage, CompanyWalletHistoryPage } from './features/companyDetails/CompanyDetailsPage'
import { ClientRequestsPage } from './features/clientRequests/ClientRequestsPage'
import { TicketsPage } from './features/clientRequests/TicketsPage'
import { CategoriesPage } from './features/categories/CategoriesPage'
import { InsertionOrderPage } from './features/insertionOrder/InsertionOrderPage'
import { InsertionOrderDetailPage } from './features/insertionOrder/InsertionOrderDetailPage'
import { ImportLineItemsPage } from './features/insertionOrder/ImportLineItemsPage'
import { InvoicesPage } from './features/invoices/InvoicesPage'
import { NotPaidInvoicesPage } from './features/invoices/NotPaidInvoicesPage'
import { InvoiceCreatePage } from './features/invoices/InvoiceCreatePage'
import { ReportsPage } from './features/reports/ReportsPage'
import { BulkReportUploadPage, DailyLineItemReportsPage, LineItemPerformancePage } from './features/deliveryReports/DeliveryReportsPages'
import { SubCampaignReportPage } from './features/insertionOrder/SubCampaignReportPage'
import { PasswordChangePage } from './features/passwordChange/PasswordChangePage'
import { LineItemReportsPage } from './features/insertionOrder/LineItemReportsPage'
import { LineItemPerformanceConfigPage, LineItemPerformanceConfigRoute } from './features/insertionOrder/LineItemPerformanceConfigPage'

function CampaignRoute() {
  const { tab = 'campaign' } = useParams()
  const tabs: Record<string, string> = {
    campaign: 'Campaign', 'sub-campaigns': 'Sub Campaigns', 'insertion-orders': 'Insertion Orders',
    reports: 'Reports', 'line-items': 'Line Items', 'bulk-upload-report': 'Bulk Upload Report',
    'performance-of-line-items': 'Performance of LineItems',
  }
  if (tab === 'reports') return <DailyLineItemReportsPage />
  if (tab === 'bulk-upload-report') return <BulkReportUploadPage />
  if (tab === 'performance-of-line-items') return <LineItemPerformancePage />
  if (tab === 'line-items') return <LineItemPerformanceConfigPage />
  return <InsertionOrderPage key={tab} activeTab={tabs[tab] ?? 'Campaign'} initialAddCampaign={tab === 'add'} />
}

function SubCampaignEditRoute() {
  const { pk = '' } = useParams()
  return <InsertionOrderPage key={`sub-campaign-edit-${pk}`} activeTab="Sub Campaigns" initialSubCampaignId={Number(pk)} />
}

function InsertionOrderAddRoute() {
  return <InsertionOrderDetailPage />
}

function InsertionOrderEditRoute() {
  const { pk = '' } = useParams()
  return <InsertionOrderDetailPage id={Number(pk)} />
}

function ImportLineItemsRoute() {
  const { pk = '' } = useParams()
  return <ImportLineItemsPage id={Number(pk)} />
}

function LineItemReportsRoute() {
  const { pk = '' } = useParams()
  return <LineItemReportsPage id={Number(pk)} />
}

function CategoriesRoute() {
  const { slug = '', mode } = useParams()
  const navigate = useNavigate()
  return <CategoriesPage key={`${slug}/${mode ?? ''}`} slug={slug} initialAdd={mode === 'add'} onNavigate={(nextSlug) => navigate(`/categories/${nextSlug}`)} />
}

function App() {
  return <BrowserRouter><AuthProvider><Routes>
    <Route path="/login" element={<LoginPage />} />
    <Route path="/campaign-request" element={<ClientRequestsPage publicOnly />} />
    <Route element={<ProtectedRoute />}>
      <Route element={<DashboardLayout />}>
        <Route index element={<HomePage />} />
        <Route path="home" element={<HomePage />} />
        <Route path="password-change" element={<PasswordChangePage />} />
        <Route path="companies" element={<CompanyDetailsPage />} />
        <Route path="companies/wallet-history" element={<CompanyWalletHistoryPage />} />
        <Route path="client-requests" element={<ClientRequestsPage />} />
        <Route path="tickets/:view?/:mode?" element={<TicketsPage />} />
        <Route path="campaigns/sub-campaigns/:pk/report" element={<SubCampaignReportPage />} />
        <Route path="campaigns/line-items/:pk/reports" element={<LineItemReportsRoute />} />
        <Route path="campaigns/line-items/add" element={<LineItemPerformanceConfigPage mode="form" />} />
        <Route path="campaigns/line-items/:pk/edit" element={<LineItemPerformanceConfigRoute />} />
        <Route path="campaigns/sub-campaigns/:pk/edit" element={<SubCampaignEditRoute />} />
        <Route path="campaigns/insertion-orders/add" element={<InsertionOrderAddRoute />} />
        <Route path="campaigns/insertion-orders/:pk/edit" element={<InsertionOrderEditRoute />} />
        <Route path="campaigns/insertion-orders/:pk/import-line-items" element={<ImportLineItemsRoute />} />
        <Route path="campaigns/sub-campaigns/add" element={<InsertionOrderPage key="sub-campaign-add" activeTab="Sub Campaigns" initialAddSubCampaign />} />
        <Route path="campaigns/:tab?" element={<CampaignRoute />} />
        <Route path="invoices/add" element={<InvoiceCreatePage />} />
        <Route path="invoices/:bucket?" element={<InvoicesPageRoute />} />
        <Route path="reports/:report?" element={<ReportsPage />} />
        <Route path="analytics/:report?" element={<ReportsPage />} />
        <Route path="invoice-reports/:report" element={<ReportsPage />} />
        <Route path="categories/:slug/:mode?" element={<CategoriesRoute />} />
      </Route>
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes></AuthProvider></BrowserRouter>
}

function InvoicesPageRoute() {
  const { bucket = 'all' } = useParams()
  if (bucket === 'not-paid') return <NotPaidInvoicesPage />
  if (bucket === 'overdue') return <NotPaidInvoicesPage bucket="overdue" />
  if (bucket === 'partial') return <NotPaidInvoicesPage bucket="partial" />
  if (bucket === 'partial-overdue') return <NotPaidInvoicesPage bucket="partial-overdue" />
  if (bucket === 'paid') return <NotPaidInvoicesPage bucket="paid" />
  if (bucket === 'all' || bucket === 'allinvoice') return <NotPaidInvoicesPage bucket="all" />
  return <InvoicesPage initialBucket={bucket} />
}

export default App
