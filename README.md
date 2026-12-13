# संतकृपा जेन्ट्स पार्लर (Santkrupa Gents Parlour)

मराठी भाषेतील मोबाईल-फ्रेंडली **QR कोड रांग व्यवस्थापन (Queue Management)** आणि **गॅलरी वेबसाईट** — HTML, CSS, JavaScript, **Supabase** (Auth, Realtime Database, Storage), **GitHub**, आणि **Vercel** साठी तयार.

---

## प्रमुख वैशिष्ट्ये (Features)

1. **QR कोडद्वारे ऑनलाईन नंबर लावा (`index.html`)**:
   - ग्राहक दुकानातील QR कोड स्कॅन करून नाव, मोबाईल (ऐच्छिक) आणि सेवा निवडून आपला टोकन नंबर (`#01`, `#02`...) मिळवू शकतात.
   - ग्राहकांना स्वतःचा टोकन नंबर, त्यांच्या आधी किती जण प्रतीक्षेत आहेत, आणि अंदाजे वेळ लगेच दिसतो.
2. **थेट रांग (Live Queue Sync)**:
   - मालकाने ग्राहकाची सेवा **"पूर्ण झाले (Done)"** केली की ते नाव ग्राहक डॅशबोर्डवरून आपोआप हटते (Supabase Realtime द्वारे).
3. **मालक अ‍ॅडमिन पॅनेल (`admin.html`)**:
   - **Supabase Auth** द्वारे सुरक्षित मालक लॉगिन.
   - ग्राहकाला **खुर्चीवर बोलवा**, **पूर्ण झाले (Done)** किंवा **रद्द करा** बटणे.
   - मोबाईल नसलेल्या ग्राहकांसाठी **Walk-in ग्राहक जोडा** सुविधा.
   - **Supabase Storage** मध्ये दुकानाचे व हेअर स्टाईल्सचे फोटो अपलोड/डिलीट करणे.
   - दुकानासाठी प्रिंट करण्यायोग्य **मराठी QR पोस्टर**.

---

## १. डेमो मोडमध्ये तात्काळ टेस्ट करा (Local Test)

`js/config.js` मध्ये जोपर्यंत `YOUR_SUPABASE_URL` आहे, तोपर्यंत वेबसाईट **Local Demo Mode** मध्ये चालते:
1. प्रोजेक्ट फोल्डरमध्ये सर्व्हर सुरू करा:
   ```bash
   npx serve .
   ```
2. एका टॅबमध्ये `index.html` (ग्राहक पेज) आणि दुसऱ्या टॅबमध्ये `admin.html` (मालक पॅनेल) उघडा.
3. दोन्ही टॅबमध्ये बदल तात्काळ Live दिसतात!

---

## २. Supabase सेटअप (Auth + Database + Photo Storage)

1. [Supabase](https://supabase.com) वर मोफत अकाउंट तयार करून नवीन प्रोजेक्ट (`santkrupa-parlour`) बनवा.
2. डाव्या मेनूमधून **SQL Editor** उघडा आणि [`supabase/schema.sql`](supabase/schema.sql) मधील संपूर्ण कोड पेस्ट करून **Run** करा.
   - याने `queue_entries`, `shop_settings`, `shop_photos` टेबल्स, `shop-photos` Storage bucket, RLS सुरक्षा नियम आणि Realtime आपोआप तयार होतील.
3. **मालक लॉगिन अकाउंट तयार करा**:
   - Supabase मध्ये **Authentication → Users → Add user → Create new user** वर क्लिक करा.
   - मालकाचा ईमेल आणि पासवर्ड टाका (याच ईमेल-पासवर्डने `admin.html` मध्ये लॉगिन होईल).
4. **API Keys जोडा**:
   - Supabase मध्ये **Project Settings → API** वर जा.
   - `Project URL` आणि `anon public` key कॉपी करून [`js/config.js`](js/config.js) मध्ये पेस्ट करा:
   ```js
   SUPABASE_URL: "https://your-project-id.supabase.co",
   SUPABASE_ANON_KEY: "eyJhbGciOi...",
   ```

---

## ३. GitHub व Vercel वर मोफत होस्टिंग (Deploy)

1. हा फोल्डर GitHub वर नवीन Repository मध्ये Push करा:
   ```bash
   git init
   git add .
   git commit -m "Initial Santkrupa Gents Parlour website"
   git branch -M main
   git remote add origin https://github.com/<your-username>/santkrupa-gents-parlour.git
   git push -u origin main
   ```
2. [Vercel](https://vercel.com) वर GitHub ने लॉगिन करा → **Add New Project** → तुमची Repository निवडा → **Deploy** वर क्लिक करा (कोणत्याही build command ची गरज नाही!).
3. Live URL मिळाल्यावर `admin.html` मध्ये लॉगिन करून **QR पोस्टर** टॅबमधून QR प्रिंट करा आणि दुकानात लावा!
