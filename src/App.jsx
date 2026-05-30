import React from 'react';
import { HashRouter as Router, Routes, Route } from 'react-router-dom';
import RetailHome from './pages/RetailHome';
import B2BHome from './pages/B2BHome';

function App() {
  return (
    <Router>
      <Routes>
        {/* Main Consumer Retail Hub */}
        <Route path="/" element={<RetailHome />} />

        {/* B2B Custom Confetti Portal */}
        <Route path="/business" element={<B2BHome />} />
      </Routes>
    </Router>
  );
}

export default App;

