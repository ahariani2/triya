import React from 'react';

export default function Footer() {
  return (
    <footer className="bg-triya-alabaster border-t border-triya-apricot/30 py-12">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        
        {/* Bottom copyright details */}
        <div className="flex flex-col sm:flex-row items-center justify-between text-center sm:text-left space-y-4 sm:space-y-0">
          <p className="font-sans text-xs text-triya-espresso/60">
            &copy; {new Date().getFullYear()} Triya Designs. All rights reserved.
          </p>
          <div className="flex space-x-6">
            <a 
              href="#/business" 
              onClick={(e) => e.preventDefault()}
              className="font-sans text-xs text-triya-espresso/60 hover:text-triya-coral transition-colors duration-250"
            >
              Privacy Policy
            </a>
            <a 
              href="#/business" 
              onClick={(e) => e.preventDefault()}
              className="font-sans text-xs text-triya-espresso/60 hover:text-triya-coral transition-colors duration-250"
            >
              Terms of Service
            </a>
          </div>
        </div>

      </div>
    </footer>
  );
}
