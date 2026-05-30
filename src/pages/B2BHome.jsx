import React from 'react';
import Navbar from '../components/Navbar';
import Hero from '../components/Hero';
import TrustBar from '../components/TrustBar';
import ProductTypes from '../components/ProductTypes';
import Services from '../components/Services';
import Process from '../components/Process';
import Pricing from '../components/Pricing';
import Testimonials from '../components/Testimonials';
import Contact from '../components/Contact';
import Footer from '../components/Footer';

function B2BHome() {
  return (
    <div className="flex flex-col min-h-screen">
      {/* Navigation HUD */}
      <Navbar />

      <main className="flex-grow">
        {/* Hero Section */}
        <Hero />

        {/* Brand Trust Slider Carousel */}
        <TrustBar />

        {/* Product Types Showcase (Confetti, Decals, Iron-Ons) */}
        <ProductTypes />

        {/* Process Pipelines */}
        <Process />

        {/* Scalable Pricing Tiers */}
        <Pricing />

        {/* Services Comparison */}
        <Services />

        {/* Customer Testimonials Snap Viewport */}
        <Testimonials />

        {/* Custom Inquiry Quote Block */}
        <Contact />
      </main>

      {/* Clean Copyright Footer */}
      <Footer />
    </div>
  );
}

export default B2BHome;
