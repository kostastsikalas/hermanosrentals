import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from './lib/supabase';
import { fetchSiteConfig, applyTextOverridesToI18n } from './lib/siteConfig';
import Navbar from './components/common/Navbar';
import Footer from './components/common/Footer';
import Home from './pages/Home';
import ScootersPage from './pages/ScootersPage';
import ApartmentsPage from './pages/ApartmentsPage';
import AdminDashboard from './pages/AdminScooters';
import TermsPage from './pages/TermsPage';
import BookingPage from './pages/BookingPage';
import NotFoundPage from './pages/NotFoundPage';
import PaymentSuccessPage from './pages/PaymentSuccessPage';
import PaymentFailurePage from './pages/PaymentFailurePage';

function App() {
  const { i18n } = useTranslation();

  useEffect(() => {
    fetchSiteConfig(supabase).then((config) => {
      if (config?.textOverrides) {
        applyTextOverridesToI18n(i18n, config.textOverrides);
      }
    });
  }, [i18n]);

  return (
    <BrowserRouter>
      <div className="flex flex-col min-h-screen bg-slate-50 font-sans">
        <Navbar />
        <main className="flex-grow">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/scooters" element={<ScootersPage />} />
            <Route path="/apartments" element={<ApartmentsPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/book" element={<BookingPage />} />
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/payment/success" element={<PaymentSuccessPage />} />
            <Route path="/payment/failure" element={<PaymentFailurePage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </BrowserRouter>
  );
}

export default App;
