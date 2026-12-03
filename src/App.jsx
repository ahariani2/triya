import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import RetailHome from './pages/RetailHome';
import B2BHome from './pages/B2BHome';
import RishtaHome from './pages/RishtaHome';
import DigitalHome from './pages/DigitalHome';
import BrowseHome from './pages/BrowseHome';
import AdminOrdersPrototype from './pages/AdminOrdersPrototype';
import OrderLookupPrototype from './pages/OrderLookupPrototype';
import OrderSuccess from './pages/OrderSuccess';
import FaqPage from './pages/FaqPage';
import LegalPolicies from './pages/LegalPolicies';
import AnalyticsTracker from './components/AnalyticsTracker';
import LegacyHashRedirect from './components/LegacyHashRedirect';

function App() {
  const hostname = window.location.hostname;
  // Check if we are running locally or on a Firebase Hosting preview channel for design/demo testing
  const isLocalhost =
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname.startsWith('192.168.'); // Allow mobile preview IP testing
  const isFirebasePreviewChannel =
    hostname.endsWith('.web.app') && hostname.includes('--');

  if (!isLocalhost && !isFirebasePreviewChannel) {
    // Tight public lock: force all live domains (including triyadesigns.com and triya-designs.web.app) to ONLY show B2B portal
    return (
      <Router>
        <LegacyHashRedirect />
        <AnalyticsTracker />
        <Routes>
          <Route path="*" element={<B2BHome />} />
        </Routes>
      </Router>
    );
  }

  return (
    <Router>
      <LegacyHashRedirect />
      <AnalyticsTracker />
      <Routes>
        {/* Main Consumer Retail Hub */}
        <Route path="/" element={<RetailHome />} />

        {/* B2B Custom Confetti Portal */}
        <Route path="/business" element={<B2BHome />} />

        {/* Indian Wedding & Cultural Festivals */}
        <Route path="/rishta" element={<RishtaHome />} />

        {/* SVG Cricut Cut-files DIY Shop */}
        <Route path="/digital" element={<DigitalHome />} />

        {/* High-fidelity Direct Checkout E-Commerce */}
        <Route path="/browse" element={<BrowseHome />} />

        {/* Trisha's Order Fulfillment Dashboard (Localhost Prototype) */}
        <Route path="/admin/orders" element={<AdminOrdersPrototype />} />

        {/* Customer Order Lookup (Localhost Prototype) */}
        <Route path="/order/lookup" element={<OrderLookupPrototype />} />

        {/* Post-Checkout Sanitized Order Receipt */}
        <Route path="/order/success" element={<OrderSuccess />} />

        {/* Storefront FAQ & Draft Legal Policy Pages */}
        <Route path="/faq" element={<FaqPage />} />
        <Route path="/policies/terms" element={<LegalPolicies policyKey="terms" />} />
        <Route path="/policies/returns" element={<LegalPolicies policyKey="returns" />} />
        <Route path="/policies/privacy" element={<LegalPolicies policyKey="privacy" />} />
      </Routes>
    </Router>
  );
}


export default App;


