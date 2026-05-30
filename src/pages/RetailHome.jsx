import React from 'react';
import RetailNavbar from '../components/retail/RetailNavbar';
import RetailHero from '../components/retail/RetailHero';
import ProductBrowser from '../components/retail/ProductBrowser';
import ArtisanStory from '../components/retail/ArtisanStory';
import RetailReviews from '../components/retail/RetailReviews';
import RetailFooter from '../components/retail/RetailFooter';

function RetailHome() {
  return (
    <div className="flex flex-col min-h-screen">
      {/* Navigation HUD */}
      <RetailNavbar />

      <main className="flex-grow">
        {/* Editorial Hero Welcome */}
        <RetailHero />

        {/* Dynamic Product Spreadsheet Catalog Browser */}
        <ProductBrowser />

        {/* Our slow-craft brand heritage */}
        <ArtisanStory />

        {/* 5-star customer snapper */}
        <RetailReviews />
      </main>

      {/* Dynamic footer directory */}
      <RetailFooter />
    </div>
  );
}

export default RetailHome;
