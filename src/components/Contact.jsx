import React, { useState, useRef } from 'react';
import { UploadCloud, File, X, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { db, storage, isFirebaseConfigured } from '../firebase';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { collection, addDoc } from 'firebase/firestore';

const ALLOWED_EXTENSIONS = ['png', 'svg', 'eps'];
const MAX_FILE_SIZE_MB = 10;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

export default function Contact() {
  // Form Core States
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [timeline, setTimeline] = useState('');
  const [selectedProducts, setSelectedProducts] = useState(['Confetti']); // default selected Confetti

  // Conditional Configuration States
  const [confettiType, setConfettiType] = useState('Printed Custom Confetti');
  const [materialColor, setMaterialColor] = useState('White');
  const [confettiQuantity, setConfettiQuantity] = useState('100-500');
  const [decalQuantity, setDecalQuantity] = useState('2-50');
  const [shapeDetails, setShapeDetails] = useState(''); // Stores generic moreInfo notes
  
  // File upload state
  const [files, setFiles] = useState([]);
  const [dragActive, setDragActive] = useState(false);
  
  // Status states
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const fileInputRef = useRef(null);

  // Format bytes to human readable format
  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  // Toggle multi-select products
  const toggleProduct = (product) => {
    if (selectedProducts.includes(product)) {
      setSelectedProducts(prev => prev.filter(p => p !== product));
    } else {
      setSelectedProducts(prev => [...prev, product]);
    }
    // Clear product validation error if present
    setErrors(prev => {
      const updated = { ...prev };
      delete updated.products;
      return updated;
    });
  };

  // Helper to validate and add files
  const processFiles = (newFiles) => {
    const validFiles = [];
    const newErrors = {};

    Array.from(newFiles).forEach((file) => {
      const fileExt = file.name.split('.').pop().toLowerCase();
      
      // Extension Check
      if (!ALLOWED_EXTENSIONS.includes(fileExt)) {
        newErrors.fileType = `Invalid file format: ${file.name}. Only .png, .svg, and .eps files are allowed.`;
        return;
      }

      // Size Check
      if (file.size > MAX_FILE_SIZE_BYTES) {
        newErrors.fileSize = `File too large: ${file.name}. File sizes must be under ${MAX_FILE_SIZE_MB}MB.`;
        return;
      }

      // Avoid duplicates by name
      if (!files.some(f => f.name === file.name)) {
        validFiles.push(file);
      }
    });

    if (Object.keys(newErrors).length > 0) {
      setErrors(prev => ({ ...prev, ...newErrors }));
      // Clear error after 6 seconds
      setTimeout(() => {
        setErrors(prev => {
          const updated = { ...prev };
          delete updated.fileType;
          delete updated.fileSize;
          return updated;
        });
      }, 6000);
    }

    if (validFiles.length > 0) {
      setFiles(prev => [...prev, ...validFiles]);
      setErrors(prev => {
        const updated = { ...prev };
        delete updated.noFiles;
        return updated;
      });
    }
  };

  // Drag Handlers
  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFiles(e.dataTransfer.files);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      processFiles(e.target.files);
    }
  };

  const handleRemoveFile = (fileName) => {
    setFiles(prev => prev.filter(f => f.name !== fileName));
  };

  // Handle Form Submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    const newErrors = {};

    if (!name.trim()) newErrors.name = 'Your name is required';
    if (!email.trim()) {
      newErrors.email = 'Email address is required';
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      newErrors.email = 'Invalid email address';
    }
    if (selectedProducts.length === 0) {
      newErrors.products = 'Please select at least one product type';
    }
    if (files.length === 0) {
      newErrors.noFiles = 'Please upload at least one logo image file';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    const isConfettiSelected = selectedProducts.includes('Confetti');
    const isDecalOrIronOnSelected = selectedProducts.includes('Decals') || selectedProducts.includes('Iron Ons');

    if (isFirebaseConfigured) {
      try {
        // 1. Upload files concurrently to Firebase Storage
        const uploadPromises = files.map(async (file) => {
          const fileRef = ref(storage, `quotes/${Date.now()}_${file.name}`);
          const snapshot = await uploadBytes(fileRef, file);
          const downloadURL = await getDownloadURL(snapshot.ref);
          return {
            name: file.name,
            size: file.size,
            type: file.type || file.name.split('.').pop(),
            url: downloadURL,
            storagePath: fileRef.fullPath
          };
        });
        
        const uploadedFiles = await Promise.all(uploadPromises);

        // 2. Write lead record to Firestore
        await addDoc(collection(db, 'quotes'), {
          name,
          email,
          companyName: companyName.trim() || null,
          products: selectedProducts,
          confettiDetails: isConfettiSelected ? {
            type: confettiType,
            quantity: confettiQuantity
          } : null,
          decalDetails: isDecalOrIronOnSelected ? {
            color: materialColor,
            quantity: decalQuantity
          } : null,
          timeline: timeline.trim() || null,
          moreInfo: shapeDetails.trim() || null,
          files: uploadedFiles,
          createdAt: new Date().toISOString(),
          status: 'pending'
        });

        setIsSubmitting(false);
        setIsSuccess(true);
      } catch (error) {
        console.error("Firebase submission error:", error);
        setErrors({ submit: "Failed to submit quote inquiry. Please try again or email us directly at trisha@triyadesigns.com" });
        setIsSubmitting(false);
      }
    } else {
      // Offline/Demo Mode: Simulate direct serverless upload delay for high-fidelity response
      console.log("Simulating Firestore + Storage submission for payload:", {
        name,
        email,
        companyName,
        products: selectedProducts,
        confettiDetails: isConfettiSelected ? { confettiType, confettiQuantity } : null,
        decalDetails: isDecalOrIronOnSelected ? { materialColor, decalQuantity } : null,
        timeline,
        moreInfo: shapeDetails,
        files: files.map(f => f.name)
      });
      setTimeout(() => {
        setIsSubmitting(false);
        setIsSuccess(true);
      }, 2000);
    }
  };

  const handleResetForm = () => {
    setName('');
    setEmail('');
    setCompanyName('');
    setTimeline('');
    setSelectedProducts(['Confetti']);
    setConfettiType('Printed Custom Confetti');
    setMaterialColor('White');
    setConfettiQuantity('100-500');
    setDecalQuantity('2-50');
    setShapeDetails('');
    setFiles([]);
    setErrors({});
    setIsSuccess(false);
  };

  const isConfettiSelected = selectedProducts.includes('Confetti');
  const isDecalOrIronOnSelected = selectedProducts.includes('Decals') || selectedProducts.includes('Iron Ons');

  return (
    <section id="contact" className="bg-triya-alabaster py-20 md:py-28 scroll-mt-20">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16 md:mb-20">
          <span className="font-lato text-xs md:text-sm font-extrabold tracking-[0.25em] text-triya-terracotta mb-4 block uppercase">
            CONTACT US
          </span>
          <h2 className="font-serif text-3xl md:text-4xl lg:text-5xl text-[#2B201D] leading-tight font-light mb-6">
            Upload Your Logo
          </h2>
          <p className="font-sans text-base md:text-lg text-[#2B201D]/85 leading-relaxed">
            Share your logo and we will get back to you within 48 hours with your custom proof!
          </p>
        </div>

        {/* Form Card Layout */}
        <div className="max-w-4xl mx-auto bg-white rounded-organic-3xl border border-triya-apricot/30 p-8 sm:p-10 md:p-12 shadow-md">
          
          {!isFirebaseConfigured && !isSuccess && (
            <div className="mb-6 bg-amber-50 border-l-4 border-amber-500 p-4 rounded-xl text-left">
              <p className="font-sans text-xs text-amber-800 leading-relaxed font-semibold">
                ✨ DEMO MODE: Firebase is not configured yet. Submissions will be simulated locally. To go live, copy <code className="bg-amber-100 px-1.5 py-0.5 rounded font-mono">.env.example</code> to a new file <code className="bg-amber-100 px-1.5 py-0.5 rounded font-mono">.env</code> and fill in your Firebase project credentials.
              </p>
            </div>
          )}

          {errors.submit && (
            <div className="mb-6 bg-red-50 border-l-4 border-red-500 p-4 rounded-xl text-left">
              <p className="font-sans text-xs text-red-800 leading-relaxed font-semibold flex items-center">
                <AlertCircle className="h-4 w-4 mr-2 text-red-500" /> {errors.submit}
              </p>
            </div>
          )}
          
          {isSuccess ? (
            /* Success confirmation screen */
            <div className="text-center py-12 flex flex-col items-center">
              <div className="text-triya-sage mb-6">
                <CheckCircle2 className="h-16 w-16 stroke-triya-sage fill-triya-sage/10" />
              </div>
              <h3 className="font-serif text-2xl lg:text-3xl text-[#2B201D] font-normal mb-4">
                Inquiry Received!
              </h3>
              <p className="font-sans text-base text-[#2B201D]/80 max-w-lg leading-relaxed mb-10">
                Thank you for sharing your logo, <strong>{name}</strong>! I will personally review your branding details and email your customized digital proof to <strong>{email}</strong> within 48 hours.
              </p>
              <button
                onClick={handleResetForm}
                className="bg-triya-coral hover:bg-triya-coral/90 text-white font-lato text-xs font-extrabold tracking-widest px-8 py-4 rounded-full transition-all duration-250 transform hover:scale-102"
              >
                REQUEST ANOTHER QUOTE
              </button>
            </div>
          ) : (
            /* Standard input form */
            <form onSubmit={handleSubmit} className="space-y-8">
              
              {/* Main Fields Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                
                {/* Left Fields Column: Customer Details */}
                <div className="space-y-6 text-left">
                  
                  {/* Name */}
                  <div className="flex flex-col">
                    <label htmlFor="name" className="font-lato text-xs font-extrabold tracking-widest text-[#2B201D]/70 uppercase mb-2">
                      YOUR NAME
                    </label>
                    <input
                      id="name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Jane Smith"
                      className={`font-sans text-sm p-4 rounded-xl border bg-[#F9F1E8]/30 text-[#2B201D] focus:outline-none focus:ring-2 focus:ring-triya-coral/50 transition-all ${
                        errors.name ? 'border-red-400 focus:ring-red-400/50' : 'border-triya-apricot/30'
                      }`}
                    />
                    {errors.name && (
                      <span className="text-red-500 font-sans text-xs mt-1 flex items-center">
                        <AlertCircle className="h-3 w-3 mr-1" /> {errors.name}
                      </span>
                    )}
                  </div>

                  {/* Contact Email */}
                  <div className="flex flex-col">
                    <label htmlFor="email" className="font-lato text-xs font-extrabold tracking-widest text-[#2B201D]/70 uppercase mb-2">
                      EMAIL ADDRESS
                    </label>
                    <input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="e.g. jane@acme.com"
                      className={`font-sans text-sm p-4 rounded-xl border bg-[#F9F1E8]/30 text-[#2B201D] focus:outline-none focus:ring-2 focus:ring-triya-coral/50 transition-all ${
                        errors.email ? 'border-red-400 focus:ring-red-400/50' : 'border-triya-apricot/30'
                      }`}
                    />
                    {errors.email && (
                      <span className="text-red-500 font-sans text-xs mt-1 flex items-center">
                        <AlertCircle className="h-3 w-3 mr-1" /> {errors.email}
                      </span>
                    )}
                  </div>

                  {/* Company Name (Optional) */}
                  <div className="flex flex-col">
                    <div className="flex justify-between items-center mb-2">
                      <label htmlFor="companyName" className="font-lato text-xs font-extrabold tracking-widest text-[#2B201D]/70 uppercase">
                        COMPANY NAME
                      </label>
                      <span className="font-sans text-[10px] text-triya-espresso/60 italic font-semibold">OPTIONAL</span>
                    </div>
                    <input
                      id="companyName"
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="e.g. Acme Corporation"
                      className="font-sans text-sm p-4 rounded-xl border border-triya-apricot/30 bg-[#F9F1E8]/30 text-[#2B201D] focus:outline-none focus:ring-2 focus:ring-triya-coral/50 transition-all"
                    />
                  </div>

                  {/* Timeline Target */}
                  <div className="flex flex-col">
                    <label htmlFor="timeline" className="font-lato text-xs font-extrabold tracking-widest text-[#2B201D]/70 uppercase mb-2">
                      TARGET TIMELINE / DATE
                    </label>
                    <input
                      id="timeline"
                      type="text"
                      value={timeline}
                      onChange={(e) => setTimeline(e.target.value)}
                      placeholder="e.g. Event on Oct 15th, or ASAP"
                      className="font-sans text-sm p-4 rounded-xl border border-triya-apricot/30 bg-[#F9F1E8]/30 text-[#2B201D] focus:outline-none focus:ring-2 focus:ring-triya-coral/50 transition-all"
                    />
                  </div>
                </div>

                {/* Right Form Column: Product Select & Conditional Logic */}
                <div className="space-y-6 text-left flex flex-col justify-start">
                  
                  {/* Product Type Multi-Select Pills */}
                  <div className="flex flex-col">
                    <label className="font-lato text-xs font-extrabold tracking-widest text-[#2B201D]/70 uppercase mb-3">
                      WHAT PRODUCTS DO YOU NEED? (SELECT ALL THAT APPLY)
                    </label>
                    <div className="flex flex-wrap gap-2.5">
                      {['Confetti', 'Decals', 'Iron Ons'].map((p) => {
                        const isSelected = selectedProducts.includes(p);
                        return (
                          <button
                            key={p}
                            type="button"
                            onClick={() => toggleProduct(p)}
                            className={`px-6 py-3 rounded-full text-xs font-extrabold tracking-widest transition-all duration-200 border uppercase shadow-sm ${
                              isSelected 
                                ? 'bg-triya-coral border-triya-coral text-white' 
                                : 'bg-[#F9F1E8]/30 border-triya-apricot/40 text-triya-espresso hover:border-triya-apricot'
                            }`}
                          >
                            {p}
                          </button>
                        );
                      })}
                    </div>
                    {errors.products && (
                      <span className="text-red-500 font-sans text-xs mt-1 flex items-center">
                        <AlertCircle className="h-3 w-3 mr-1" /> {errors.products}
                      </span>
                    )}
                  </div>

                  {/* Confetti Conditional Questions */}
                  {isConfettiSelected && (
                    <div className="bg-triya-peach/40 p-5 rounded-2xl border border-triya-apricot/20 space-y-5">
                      <div className="flex flex-col">
                        <label htmlFor="confettiType" className="font-lato text-[10px] font-black tracking-widest text-triya-terracotta uppercase mb-2">
                          CONFETTI STYLE
                        </label>
                        <div className="relative">
                          <select
                            id="confettiType"
                            value={confettiType}
                            onChange={(e) => setConfettiType(e.target.value)}
                            className="w-full font-sans text-sm p-3.5 pr-10 rounded-xl border border-triya-apricot/30 bg-white text-[#2B201D] focus:outline-none focus:ring-2 focus:ring-triya-coral/50 transition-all appearance-none cursor-pointer"
                          >
                            <option value="Printed Custom Confetti">Printed Custom Confetti</option>
                            <option value="Die-Cut Custom Shape">Die-Cut Custom Shape</option>
                            <option value="Not sure / I'd like a recommendation">Not sure / I'd like a recommendation</option>
                          </select>
                          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-[#2B201D]/70">
                            <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                              <path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/>
                            </svg>
                          </div>
                        </div>
                        
                        {/* Confetti Style helper indicators descriptions */}
                        <div className="mt-3 space-y-2 pl-2 border-l-2 border-triya-coral/40 text-[11px] text-[#2B201D]/75 font-sans leading-relaxed">
                          <p>✨ <strong>Printed:</strong> Your logo printed onto white circular paper discs (perfect for multi-colored or highly detailed logos).</p>
                          <p>📐 <strong>Die-Cut:</strong> Your logo shape precision cut out from custom colored or metallic cardstock.</p>
                          <p>💬 <strong>Not sure:</strong> Trisha will audit your uploaded logo and personally recommend the absolute best style for you!</p>
                        </div>
                      </div>

                      <div className="flex flex-col">
                        <label htmlFor="confettiQuantity" className="font-lato text-[10px] font-black tracking-widest text-triya-terracotta uppercase mb-2">
                          CONFETTI QUANTITY ESTIMATE
                        </label>
                        <div className="relative">
                          <select
                            id="confettiQuantity"
                            value={confettiQuantity}
                            onChange={(e) => setConfettiQuantity(e.target.value)}
                            className="w-full font-sans text-sm p-3.5 pr-10 rounded-xl border border-triya-apricot/30 bg-white text-[#2B201D] focus:outline-none focus:ring-2 focus:ring-triya-coral/50 transition-all appearance-none cursor-pointer"
                          >
                            <option value="1-100">1 - 100 pieces</option>
                            <option value="100-500">100 - 500 pieces</option>
                            <option value="500-1000">500 - 1000 pieces</option>
                            <option value="1000+">1000+ pieces</option>
                            <option value="Not sure / I'd like a recommendation">Not sure / I'd like a recommendation</option>
                          </select>
                          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-[#2B201D]/70">
                            <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                              <path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/>
                            </svg>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Decals & Iron-Ons Conditional Questions */}
                  {isDecalOrIronOnSelected && (
                    <div className="bg-triya-peach/40 p-5 rounded-2xl border border-triya-apricot/20 space-y-5">
                      <div className="flex flex-col">
                        <label htmlFor="materialColor" className="font-lato text-[10px] font-black tracking-widest text-triya-terracotta uppercase mb-2">
                          MATERIAL COLOR ({selectedProducts.includes('Decals') && selectedProducts.includes('Iron Ons') ? 'DECALS & IRON ONS' : selectedProducts.includes('Decals') ? 'DECALS' : 'IRON ONS'})
                        </label>
                        <div className="relative">
                          <select
                            id="materialColor"
                            value={materialColor}
                            onChange={(e) => setMaterialColor(e.target.value)}
                            className="w-full font-sans text-sm p-3.5 pr-10 rounded-xl border border-triya-apricot/30 bg-white text-[#2B201D] focus:outline-none focus:ring-2 focus:ring-triya-coral/50 transition-all appearance-none cursor-pointer"
                          >
                            <option value="Black">Black</option>
                            <option value="White">White</option>
                            <option value="Silver">Silver</option>
                            <option value="Old Gold">Old Gold</option>
                            <option value="Other">Other / Custom Request</option>
                          </select>
                          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-[#2B201D]/70">
                            <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                              <path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/>
                            </svg>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col">
                        <label htmlFor="decalQuantity" className="font-lato text-[10px] font-black tracking-widest text-triya-terracotta uppercase mb-2">
                          {selectedProducts.includes('Decals') && selectedProducts.includes('Iron Ons') ? 'DECALS & IRON ONS' : selectedProducts.includes('Decals') ? 'DECAL' : 'IRON ON'} QUANTITY ESTIMATE
                        </label>
                        <div className="relative">
                          <select
                            id="decalQuantity"
                            value={decalQuantity}
                            onChange={(e) => setDecalQuantity(e.target.value)}
                            className="w-full font-sans text-sm p-3.5 pr-10 rounded-xl border border-triya-apricot/30 bg-white text-[#2B201D] focus:outline-none focus:ring-2 focus:ring-triya-coral/50 transition-all appearance-none cursor-pointer"
                          >
                            <option value="1">1 piece</option>
                            <option value="2-50">2 - 50 pieces</option>
                            <option value="50-100">50 - 100 pieces</option>
                            <option value="100+">100+ pieces</option>
                            <option value="Not sure / I'd like a recommendation">Not sure / I'd like a recommendation</option>
                          </select>
                          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-[#2B201D]/70">
                            <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                              <path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/>
                            </svg>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                </div>
              </div>

              {/* General Project More Info Notes Field */}
              <div className="flex flex-col text-left">
                <label htmlFor="moreInfo" className="font-lato text-xs font-extrabold tracking-widest text-[#2B201D]/70 uppercase mb-2">
                  ANYTHING ELSE WE SHOULD KNOW?
                </label>
                <textarea
                  id="moreInfo"
                  value={shapeDetails}
                  onChange={(e) => setShapeDetails(e.target.value)}
                  placeholder="Tell us about your event, ask questions, or share any additional details..."
                  className="font-sans text-sm p-4 rounded-xl border border-triya-apricot/30 bg-[#F9F1E8]/30 text-[#2B201D] focus:outline-none focus:ring-2 focus:ring-triya-coral/50 transition-all min-h-[110px] resize-y"
                />
              </div>

              {/* Asset Drop-Zone Section */}
              <div className="space-y-4 text-left">
                <span className="font-lato text-xs font-extrabold tracking-widest text-[#2B201D]/70 uppercase block">
                  UPLOAD YOUR FILE (PNG, SVG, or EPS)
                </span>

                {/* Interactive Drag & Drop Box */}
                <div
                  onDragEnter={handleDrag}
                  onDragOver={handleDrag}
                  onDragLeave={handleDrag}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current.click()}
                  className={`border-2 border-dashed rounded-organic-2xl p-8 md:p-10 flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
                    dragActive 
                      ? 'border-triya-coral bg-triya-coral/5 scale-[0.99] shadow-inner' 
                      : 'border-triya-apricot/40 bg-[#F9F1E8]/20 hover:bg-[#F9F1E8]/40 hover:border-triya-apricot/70'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".png,.svg,.eps"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  
                  <div className="text-triya-coral mb-4">
                    <UploadCloud className="h-10 w-10" />
                  </div>
                  
                  <h4 className="font-serif text-lg text-[#2B201D] font-normal mb-2">
                    Drag and drop your logo file here
                  </h4>
                  
                  <p className="font-sans text-xs md:text-sm text-[#2B201D]/60 max-w-sm">
                    Supports high-resolution <strong className="text-triya-coral">.png</strong>, <strong className="text-triya-coral">.svg</strong>, and <strong className="text-triya-coral">.eps</strong> files (Max {MAX_FILE_SIZE_MB}MB)
                  </p>
                </div>

                {/* Error messages */}
                {(errors.fileType || errors.fileSize || errors.noFiles) && (
                  <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-xl space-y-1">
                    {errors.fileType && (
                      <span className="text-red-700 font-sans text-xs flex items-center">
                        <AlertCircle className="h-3.5 w-3.5 mr-1.5 flex-shrink-0" /> {errors.fileType}
                      </span>
                    )}
                    {errors.fileSize && (
                      <span className="text-red-700 font-sans text-xs flex items-center">
                        <AlertCircle className="h-3.5 w-3.5 mr-1.5 flex-shrink-0" /> {errors.fileSize}
                      </span>
                    )}
                    {errors.noFiles && (
                      <span className="text-red-700 font-sans text-xs flex items-center">
                        <AlertCircle className="h-3.5 w-3.5 mr-1.5 flex-shrink-0" /> {errors.noFiles}
                      </span>
                    )}
                  </div>
                )}

                {/* Selected Files List Chips */}
                {files.length > 0 && (
                  <div className="space-y-3">
                    <span className="font-lato text-[10px] font-black tracking-widest text-[#2B201D]/60 uppercase block">
                      SELECTED ASSETS ({files.length})
                    </span>
                    <div className="flex flex-wrap gap-3">
                      {files.map((file) => (
                        <div 
                          key={file.name} 
                          className="flex items-center bg-[#F9F1E8] border border-triya-apricot/30 py-2 px-4 rounded-full text-xs text-[#2B201D] font-sans shadow-sm"
                        >
                          <File className="h-3.5 w-3.5 mr-2 text-triya-coral" />
                          <span className="font-semibold max-w-[200px] truncate">{file.name}</span>
                          <span className="text-[#2B201D]/60 ml-1.5 mr-3 font-normal">({formatFileSize(file.size)})</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveFile(file.name);
                            }}
                            className="hover:text-triya-coral transition-colors focus:outline-none"
                            aria-label={`Remove file ${file.name}`}
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Submit Buttons */}
              <div className="pt-4 text-center">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full sm:w-auto inline-flex items-center justify-center bg-triya-coral hover:bg-triya-coral/95 disabled:bg-triya-coral/70 text-white font-lato text-xs font-extrabold tracking-widest px-12 py-5 rounded-full shadow-lg transition-all duration-300 transform hover:scale-102"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      SENDING LEAD PAYLOAD...
                    </>
                  ) : (
                    'GET MY CUSTOM PROOF'
                  )}
                </button>
              </div>

            </form>
          )}

        </div>

      </div>
    </section>
  );
}
