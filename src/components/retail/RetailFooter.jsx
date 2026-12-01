import React, { useState } from 'react';
import { Mail, ArrowRight } from 'lucide-react';

// Inline brand SVGs to ensure clean builds across environments
const InstagramIcon = () => (
  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect>
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path>
    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line>
  </svg>
);

const FacebookIcon = () => (
  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"></path>
  </svg>
);

const TikTokIcon = () => (
  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5"></path>
  </svg>
);

const YoutubeIcon = () => (
  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z"></path>
    <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02"></polygon>
  </svg>
);

function RetailFooter() {
  const [formData, setFormData] = useState({ name: '', email: '', message: '' });
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (formData.email.trim() !== '' && formData.name.trim() !== '') {
      setSubmitted(true);
      setFormData({ name: '', email: '', message: '' });
    }
  };

  return (
    <footer id="contact" className="bg-[#FDFBF9] border-t border-[#E9DEC4] pt-20 pb-12 relative overflow-hidden">
      
      {/* Decorative backdrop shape */}
      <div className="absolute bottom-0 right-0 w-[25vw] h-[25vw] rounded-full bg-[#F4ECE1]/40 blur-2xl translate-y-1/2 translate-x-1/4 z-0"></div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start mb-16">
          
          {/* Left Column: Form component */}
          <div className="lg:col-span-7 bg-white p-8 sm:p-10 rounded-3xl border border-[#E9DEC4] shadow-sm w-full">
            <h3 className="font-serif text-2xl font-light text-[#B8725C] tracking-wide mb-6">
              Send us a message
            </h3>

            {submitted ? (
              <div className="p-6 bg-[#98A895]/15 border border-[#98A895]/30 rounded-2xl text-[#2b592b] text-sm font-medium text-center">
                ✨ Thank you for sharing your message! We'll get back to you soon.
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="form-name" className="text-[10px] uppercase tracking-wider text-[#AA6767] font-semibold">
                      Your Name
                    </label>
                    <input
                      id="form-name"
                      type="text"
                      required
                      placeholder="Enter name..."
                      value={formData.name}
                      onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                      className="w-full px-4 py-3 bg-[#FDFBF9] border border-[#E9DEC4] rounded-full text-sm text-[#2B201D] focus:outline-none focus:border-[#B8725C] transition-all placeholder-[#2B201D]/40"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="form-email" className="text-[10px] uppercase tracking-wider text-[#AA6767] font-semibold">
                      Your Email
                    </label>
                    <input
                      id="form-email"
                      type="email"
                      required
                      placeholder="Enter email..."
                      value={formData.email}
                      onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                      className="w-full px-4 py-3 bg-[#FDFBF9] border border-[#E9DEC4] rounded-full text-sm text-[#2B201D] focus:outline-none focus:border-[#B8725C] transition-all placeholder-[#2B201D]/40"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="form-message" className="text-[10px] uppercase tracking-wider text-[#AA6767] font-semibold">
                    Message
                  </label>
                  <textarea
                    id="form-message"
                    required
                    rows="4"
                    placeholder="Tell us about your custom inquiry, questions or details..."
                    value={formData.message}
                    onChange={(e) => setFormData(prev => ({ ...prev, message: e.target.value }))}
                    className="w-full px-4 py-3 bg-[#FDFBF9] border border-[#E9DEC4] rounded-2xl text-sm text-[#2B201D] focus:outline-none focus:border-[#B8725C] transition-all placeholder-[#2B201D]/40 resize-none"
                  ></textarea>
                </div>

                <button
                  type="submit"
                  className="mt-2 inline-flex justify-center items-center gap-2 px-8 py-3.5 bg-[#B8725C] hover:bg-[#AA6767] text-white font-medium text-xs uppercase tracking-widest rounded-full shadow transition-all duration-300 transform hover:-translate-y-0.5"
                >
                  Submit Inquiry
                </button>
              </form>
            )}
          </div>

          {/* Right Column: Contact Details & Social Links */}
          <div className="lg:col-span-5 flex flex-col gap-8">
            <div className="flex flex-col gap-4 text-center lg:text-left">
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#AA6767]">
                Get in touch
              </span>
              <h2 className="text-3xl sm:text-4xl font-serif font-light text-[#B8725C] tracking-wide leading-tight">
                We'd love to hear from you!
              </h2>
              <p className="text-sm sm:text-base text-[#5C5C5C] font-light leading-relaxed">
                Fill out the form to contact us.
              </p>
            </div>

            {/* Social Grid matching Carrd links */}
            <div className="flex flex-col gap-4">
              <span className="text-[10px] uppercase tracking-wider text-[#AA6767] font-semibold text-center lg:text-left">
                Follow our subbrands
              </span>
              <div className="flex flex-wrap justify-center lg:justify-start gap-3">
                <a
                  href="#"
                  className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-[#5C5C5C] hover:text-[#B8725C] border border-[#E9DEC4] hover:border-[#B8725C]/40 transition-all shadow-sm hover:scale-105"
                  title="Instagram"
                >
                  <InstagramIcon />
                </a>
                <a
                  href="#"
                  className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-[#5C5C5C] hover:text-[#B8725C] border border-[#E9DEC4] hover:border-[#B8725C]/40 transition-all shadow-sm hover:scale-105"
                  title="Facebook"
                >
                  <FacebookIcon />
                </a>
                <a
                  href="#"
                  className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-[#5C5C5C] hover:text-[#B8725C] border border-[#E9DEC4] hover:border-[#B8725C]/40 transition-all shadow-sm hover:scale-105"
                  title="TikTok"
                >
                  <TikTokIcon />
                </a>
                <a
                  href="#"
                  className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-[#5C5C5C] hover:text-[#B8725C] border border-[#E9DEC4] hover:border-[#B8725C]/40 transition-all shadow-sm hover:scale-105"
                  title="YouTube"
                >
                  <YoutubeIcon />
                </a>
                <a
                  href="mailto:trisha@triyadesigns.com"
                  className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-[#5C5C5C] hover:text-[#B8725C] border border-[#E9DEC4] hover:border-[#B8725C]/40 transition-all shadow-sm hover:scale-105"
                  title="Email"
                >
                  <Mail className="w-4 h-4" />
                </a>
                <a
                  href="https://www.etsy.com/shop/TriyaDesigns"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-[#5C5C5C] hover:text-[#B8725C] border border-[#E9DEC4] hover:border-[#B8725C]/40 transition-all shadow-sm hover:scale-105"
                  title="Etsy Shop"
                >
                  <span className="font-bold text-xs font-serif">Et</span>
                </a>
                <a
                  href="https://www.amazon.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-[#5C5C5C] hover:text-[#B8725C] border border-[#E9DEC4] hover:border-[#B8725C]/40 transition-all shadow-sm hover:scale-105"
                  title="Amazon Shop"
                >
                  <span className="font-bold text-xs font-serif">Az</span>
                </a>
              </div>
            </div>

            {/* Carrd secondary latin placeholder */}
            <div className="pt-6 border-t border-[#E9DEC4] flex flex-col gap-2">
              <p className="text-[11px] text-[#8C8C8C] font-light leading-relaxed text-center lg:text-left">
                Mi dui sociis elit tincidunt eleifend. Iaculis quisque vel vestibulum suspendisse imperdiet. Tortor enim metus mollis suspendisse rutrum tellus.
              </p>
              <div className="flex justify-center lg:justify-start">
                <a 
                  href="#" 
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B8725C] hover:text-[#AA6767] uppercase tracking-wider transition-colors"
                >
                  Continue <ArrowRight className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

          </div>

        </div>

        {/* Bottom Bar: Copyright & Subsites directory */}
        <div className="border-t border-[#E9DEC4] pt-8 flex flex-col md:flex-row items-center justify-between gap-4 w-full">
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 text-[10px] font-semibold text-[#AA6767] uppercase tracking-wider">
            <a href="#/" className="hover:text-[#B8725C] transition-colors">triyadesigns.com</a>
            <span className="text-[#E9DEC4]">&bull;</span>
            <a href="#/business" className="hover:text-[#B8725C] transition-colors">business.triyadesigns.com</a>
            <span className="text-[#E9DEC4]">&bull;</span>
            <a href="#/rishta" className="hover:text-[#B8725C] transition-colors text-[#B8725C] font-bold">rishta.triyadesigns.com</a>
            <span className="text-[#E9DEC4]">&bull;</span>
            <a href="#/digital" className="hover:text-[#B8725C] transition-colors text-[#B8725C] font-bold">digital.triyadesigns.com</a>
            <span className="text-[#E9DEC4]">&bull;</span>
            <a href="#/browse" className="hover:text-[#B8725C] transition-colors text-[#B8725C] font-bold">browse.triyadesigns.com</a>
          </div>

          <p className="text-[10px] text-[#2B201D] font-light text-center">
            &copy; {new Date().getFullYear()} Triya Designs. All rights reserved.
          </p>
        </div>

      </div>
    </footer>
  );
}

export default RetailFooter;
