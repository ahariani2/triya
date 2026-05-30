# Project Updates: Triya Designs B2B SPA & Firebase Integration
**Date:** May 29, 2026  
**Status:** Interactive Form Upgrades, Pricing highlights, & Boho-Chic UX Polish Complete

---

## 🚀 What We Accomplished Today

We successfully rebuilt the `business.triyadesigns.com` landing page from a basic Carrd site into a highly optimized, custom, and responsive **Vite + React + Tailwind CSS Single Page Application (SPA)**, and fully polished the branding system into a premium, organic Boho-Chic theme.

### 1. Interactive Pricing Overhaul (`Pricing.jsx`)
* **Stateful highlight Toggles:** Added click selection state to cards. Clicking any card dynamically shifts the premium highlight treatment (warm Sand backdrop, Fired Clay border, scale elevation) to that card.
* **Custom boho Top Badges:** Installed distinct top badges for each card:
  * **Boutique Batch:** `"STARTER FAVORITE"` (perfectly targeted to new brands).
  * **Growth Pack:** `"MOST POPULAR"`.
  * **Event Suite:** `"BEST DEAL"`.

### 2. Multi-Product B2B Questionnaire overhaul (`Contact.jsx`)
Reengineered the uploader quote form into a highly stateful, dynamic, and mobile-friendly wizard:
* **Pill-Based Multi-Product Selector:** Removed single-product dropdowns. Users now toggle product pills (`[ Confetti ]` `[ Decals ]` `[ Iron Ons ]`) on/off. They can select any single product or multiple products concurrently!
* **Conditional Follow-up logic:**
  * **If Confetti is active:** Automatically prompts style choice (`Printed Custom Confetti` / `Die-Cut Custom Shape` / `Recommendation`) and Confetti Quantity (`1-100` / `100-500` / `500-1000` / `1000+` / `Recommendation`). Includes dynamic descriptions clarifying **Printed** vs. **Die-Cut** confetti style differences on the spot.
  * **If Decals or Iron Ons are active:** Dynamically prompts material color selection (`Black` / `White` / `Silver` / `Old Gold` / `Other`) and quantity estimate ranges for decals/transfers (`1` / `2-50` / `50-100` / `100+` / `Recommendation`).
  * **If multiple are active:** Displays **both** follow-up panels concurrently, clearly labeled, ensuring complete clarity and double-quote accuracy.
* **Streamlined Core Fields:** Structured forms to collect `Your Name` (required), `Email Address` (required), `Company Name` (optional), and `Timeline` (optional).
* **Simplified More Info Field:** Replaced complex branding detail textareas with a welcoming, open-ended question field: `"ANYTHING ELSE WE SHOULD KNOW?"` to capture general event details, questions, or custom requests.
* **Robust Cloud Wiring:** Hooks up multi-product states, file uploads, and conditional selections directly to your live **Firebase Storage** buckets and NoSQL **Firestore** documents.

### 3. High-Contrast Process Indicators (`Process.jsx`)
* **Step Number Contrast:** Boosted the contrast on all step count markers (`01`, `02`, `03`, `04`) from a light transparent rose to solid **Boho Terracotta (`#B8725C`)** at 100% opacity, making them highly legible and visually striking.

### 4. Testimonial Scrolling Chevrons (`Testimonials.jsx`)
* **Desktop Slider Controls:** Added absolute floating arrow buttons on the left and right sides of the testimonials. Hovering over the reviews block fades them in cleanly, letting desktop users glide smoothly through client reviews with a responsive, snap-scrolling click behavior.
* **Mobile Swipe Integrity:** Kept arrows hidden on mobile viewports to preserve swipe-friendly real estate and prevent accidental taps.

### 5. Boho-Chic Theme & Aesthetic Polishes
* **Warm Organic Backdrops:** Replaced clinical digital white with a cozy **Warm Linen (`#FDFBF9`)** as the primary background and **Tuscan Sand (`#F4ECE1`)** for alternating blocks.
* **Artisan Terracotta Palette:** Swapped raw crimson pink elements for a gorgeous fired **Boho Terracotta Clay (`#B8725C`)** for interactive CTAs, headers, and navigation highlights.
* **Diffused Clay Glow Shadows:** Testimonial and pricing cards float with a two-tiered warm shadow system (`rgba(43, 32, 29, 0.07)` and `rgba(184, 114, 92, 0.06)`).
* **Craft Frame Showcase:** Pinned a tactile offset Tuscan Sand framing plate directly behind the main hero confetti showcase image, creating a clean, three-dimensional physical scrapbooking feel.

---

## 🔮 Future Roadmap: What's Next?

We have recorded these upcoming objectives in our active feature tracker for the next phase of development:

1. **Hero Visual Showcase Carousel:** Replace the single visual confetti showcase image in the Hero section with an interactive, automatic customer image gallery/carousel to showcase a wider array of real branding samples.
2. **Mobile Responsiveness Audit:** Perform a full mobile optimization pass, checking layouts across all common phone and tablet screen dimensions, ensuring button taps, scrolling tracks, and cards scale flawlessly.
3. **Copywriting & Text Audit:** Conduct a full text audit of every page module to review voice, tone, spacing, and final brand storytelling text.

---

## 🛠️ What Still Needs to Be Done (Next Steps to Go Live)

To move the website from your local dev environment to a live public server, follow these remaining steps:

### 1. Set Up Your Live Firebase Project
If you haven't already, set up a Firebase project (it is 100% free and easily handles thousands of monthly inquiries):
1. Go to the [Firebase Console](https://console.firebase.google.com/).
2. Click **Create a project** and name it (e.g. `triya-designs-b2b`).
3. Inside your project dashboard:
   * **Firestore Database:** Click "Firestore Database" in the sidebar -> click "Create database" -> start in **Production Mode** -> select your closest regional server location.
   * **Firebase Storage:** Click "Storage" in the sidebar -> click "Get started" -> start in **Production Mode**.
   * **Add Web App:** On your project overview dashboard, click the **Web icon (`</>`)** to register a new Web App (e.g. `triya-b2b-web`).
   * **Copy Configuration:** Firebase will show you a JavaScript configuration object containing keys like `apiKey`, `projectId`, and `storageBucket`.

### 2. Connect Your Live Credentials
Now, link your local React code to your new cloud:
1. In the project root directory, copy the template [.env.example](file:///c:/Users/ahari/Projects/triya-website/.env.example) file and rename the new copy to **`.env`**.
2. Paste your copied configuration values into the corresponding variables in the `.env` file:
   ```env
   VITE_FIREBASE_API_KEY=your_copied_api_key
   VITE_FIREBASE_AUTH_DOMAIN=your_project_id.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=your_project_id
   VITE_FIREBASE_STORAGE_BUCKET=your_project_id.appspot.com
   VITE_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
   VITE_FIREBASE_APP_ID=your_app_id
   ```
3. Save the `.env` file. The local dev server will hot-reload, automatically disable "Demo Mode", and begin writing real logo uploads and documents to your live cloud!

### 3. Deploy Firestore & Storage Security Rules
To secure your database so visitors can submit quotes but cannot view or delete other people's quotes, copy these rules into your Firebase Console:

#### A. Firestore Security Rules (Console -> Firestore Database -> Rules)
```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /quotes/{quoteId} {
      // Allow customers to create new quotes, but block public reading/updating
      allow create: if true;
      allow read, update, delete: if false; 
    }
  }
}
```

#### B. Storage Security Rules (Console -> Storage -> Rules)
```javascript
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /quotes/{allPaths=**} {
      // Allow uploads under 10MB that are PNG, SVG, or EPS files
      allow write: if request.resource.size < 10 * 1024 * 1024
                   && (request.resource.contentType.matches('image/png') 
                       || request.resource.contentType.matches('image/svg\\+xml') 
                       || request.resource.name.endsWith('.eps'));
      // Block public reading (Only accessible via secured/signed URLs or console admin)
      allow read: if false;
    }
  }
}
```

### 4. Trigger Automatic Email Notifications (Optional but Highly Recommended)
To automatically forward Firestore quote documents directly to Trisha's email address on submission:
1. Go to the **Extensions** tab in your Firebase Console.
2. Search for and install the **Trigger Email** extension.
3. Configure it with your email service parameters (e.g., SMTP details or integrated SendGrid/Mailgun accounts).
4. Point it to monitor your `quotes` collection. Whenever a new document is written, it will compile the text and logo links and email them directly to `trisha@triyadesigns.com`.

### 5. Build & Publish Live Hosting
To host the website publicly under `business.triyadesigns.com`:
1. Run the build command inside your workspace:
   ```bash
   npm run build
   ```
2. Upload the resulting `/dist` folder to your static hosting CDN. 
   * *Tip:* Firebase Hosting is free and integrates in seconds. Run `npx firebase-tools init` to hook up your site directly to Firebase Hosting, then run `npx firebase-tools deploy` to publish it!
