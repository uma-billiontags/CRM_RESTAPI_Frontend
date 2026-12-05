import { BrowserRouter, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import { ProtectedRoute } from './auth/ProtectedRoute'
import { DashboardLayout } from './layouts/DashboardLayout'
import { LoginPage } from './features/login/LoginPage'
import { HomePage } from './features/dashboard/HomePage'
import { CompanyDetailsPage } from './features/companyDetails/CompanyDetailsPage'
import { ClientRequestsPage } from './features/clientRequests/ClientRequestsPage'
import { CategoriesPage } from './features/categories/CategoriesPage'
import { InsertionOrderPage } from './features/insertionOrder/InsertionOrderPage'
import { InvoicesPage } from './features/invoices/InvoicesPage'
import { ReportsPage } from './features/reports/ReportsPage'
import { BulkReportUploadPage, DailyLineItemReportsPage, LineItemPerformancePage } from './features/deliveryReports/DeliveryReportsPages'
import { SubCampaignReportPage } from './features/insertionOrder/SubCampaignReportPage'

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
  return <InsertionOrderPage key={tab} activeTab={tabs[tab] ?? 'Campaign'} initialAddCampaign={tab === 'add'} />
}

function CategoriesRoute() {
  const { slug = '' } = useParams()
  const navigate = useNavigate()
  return <CategoriesPage slug={slug} onNavigate={(nextSlug) => navigate(`/categories/${nextSlug}`)} />
}

function App() {
  return <BrowserRouter><AuthProvider><Routes>
    <Route path="/login" element={<LoginPage />} />
    <Route path="/campaign-request" element={<ClientRequestsPage publicOnly />} />
    <Route element={<ProtectedRoute />}>
      <Route element={<DashboardLayout />}>
        <Route index element={<HomePage />} />
        <Route path="home" element={<HomePage />} />
        <Route path="companies" element={<CompanyDetailsPage />} />
        <Route path="client-requests" element={<ClientRequestsPage />} />
        <Route path="campaigns/sub-campaigns/:pk/report" element={<SubCampaignReportPage />} />
        <Route path="campaigns/sub-campaigns/add" element={<InsertionOrderPage key="sub-campaign-add" activeTab="Sub Campaigns" initialAddSubCampaign />} />
        <Route path="campaigns/:tab?" element={<CampaignRoute />} />
        <Route path="invoices/:bucket?" element={<InvoicesPageRoute />} />
        <Route path="reports/:report?" element={<ReportsPage />} />
        <Route path="invoice-reports/:report" element={<ReportsPage />} />
        <Route path="categories/:slug" element={<CategoriesRoute />} />
      </Route>
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes></AuthProvider></BrowserRouter>
}

function InvoicesPageRoute() {
  const { bucket = 'all' } = useParams()
  return <InvoicesPage initialBucket={bucket} />
}

export default App
