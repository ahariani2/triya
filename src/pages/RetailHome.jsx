import React from 'react';
import RetailNavbar from '../components/retail/RetailNavbar';
import RetailHero from '../components/retail/RetailHero';
import B2BFavors from '../components/retail/B2BFavors';
import SubBrands from '../components/retail/SubBrands';
import ProductBrowser from '../components/retail/ProductBrowser';
import DiwaliShowcase from '../components/retail/DiwaliShowcase';
import StatsCounter from '../components/retail/StatsCounter';
import RetailReviews from '../components/retail/RetailReviews';
import RetailFooter from '../components/retail/RetailFooter';

function RetailHome() {
  return (
    <div className="flex flex-col min-h-screen bg-[#FDFBF9]">
      {/* Navigation HUD */}
      <RetailNavbar />

      <main className="flex-grow">
        {/* Editorial Hero Welcome Section */}
        <RetailHero />

        {/* Business Favors & Confetti Promo Section */}
        <B2BFavors />

        {/* Subbrands Showcases (Triya Designs, Digital, Essentials, Rishta) */}
        <SubBrands />

        {/* Live Product Spreadsheet Search Catalog Grid */}
        <ProductBrowser />

        {/* Festival of Lights Seasonal Showcase Section */}
        <DiwaliShowcase />

        {/* Metrics/Stats Counter Section */}
        <StatsCounter />

        {/* Testimonials Praise Section */}
        <RetailReviews />
      </main>

      {/* Get in touch / Socials Footer */}
      <RetailFooter />
    </div>
  );
}

export default RetailHome;
