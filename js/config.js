/**
 * Santkrupa Gents Parlour - Configuration
 *
 * 1. Create a free project on https://supabase.com
 * 2. Run supabase/schema.sql in Supabase SQL Editor
 * 3. Replace SUPABASE_URL and SUPABASE_ANON_KEY below with your project keys
 *    (Found in Supabase Dashboard -> Project Settings -> API)
 *
 * Note: While placeholders remain, the app runs in Local Demo Mode
 * so you can test Customer & Admin dashboards offline in two browser tabs.
 */
window.PARLOUR_CONFIG = {
  SUPABASE_URL: "https://pqozxlfwnxqdisyjorua.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_e1iaUkkeDDfOq9nfuLysPA_5GHoMrax",
  // तुमची कायमस्वरूपी Vercel लिंक येथे टाका (उदा. "https://santkrupa-gents-parlour.vercel.app")
  // म्हणजे QR कोड कधीही बदलणार नाही:
  SITE_URL: "https://santkrupa-gents-parlour.vercel.app/",
  SHOP_NAME_MR: "संतकृपा जेन्ट्स पार्लर",
  SHOP_NAME_EN: "Santkrupa Gents Parlour",
  STORAGE_BUCKET: "shop-photos",
  SERVICES: [
    { id: "haircut", name: "हेअर कट (Haircut)", price: 100, minutes: 20, icon: "✂️" },
    { id: "shave", name: "दाढी / शेव्हिंग (Shave)", price: 60, minutes: 15, icon: "🪒" },
    { id: "combo", name: "हेअर कट + दाढी (Combo)", price: 150, minutes: 30, icon: "💈" },
    { id: "massage", name: "हेड मसाज / फेशियल", price: 200, minutes: 25, icon: "💆" },
    { id: "kids", name: "लहान मुलांचा हेअर कट", price: 80, minutes: 15, icon: "👦" },
    { id: "color", name: "हेअर कलर / डाय", price: 250, minutes: 35, icon: "🎨" }
  ]
};
