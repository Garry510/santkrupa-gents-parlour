/**
 * Unified Data Store for Santkrupa Gents Parlour
 * Supports Supabase (Auth, Postgres Realtime, Storage) and automatic Local Demo Mode.
 */
(function (global) {
  const cfg = global.PARLOUR_CONFIG || {};
  const DEMO_KEY = "santkrupa_demo_db_v1";
  const CHANNEL_NAME = "santkrupa_live_sync";

  function isSupabaseConfigured() {
    return (
      typeof cfg.SUPABASE_URL === "string" &&
      cfg.SUPABASE_URL.startsWith("https://") &&
      !cfg.SUPABASE_URL.includes("YOUR_SUPABASE_URL") &&
      typeof cfg.SUPABASE_ANON_KEY === "string" &&
      cfg.SUPABASE_ANON_KEY.length > 20 &&
      !cfg.SUPABASE_ANON_KEY.includes("YOUR_SUPABASE_ANON_KEY") &&
      typeof global.supabase !== "undefined"
    );
  }

  function getTodayIST() {
    const now = new Date();
    const utc = now.getTime() + now.getTimezoneOffset() * 60000;
    const ist = new Date(utc + 5.5 * 3600000);
    return ist.toISOString().slice(0, 10);
  }

  function createDefaultDemoState() {
    const today = getTodayIST();
    return {
      settings: {
        id: 1,
        shop_name: cfg.SHOP_NAME_MR || "संतकृपा जेन्ट्स पार्लर",
        is_open: true,
        status_message: "दुकान सुरू आहे",
        avg_minutes_per_customer: 20,
        shop_phone: "+91 98765 43210",
        shop_address: "मेन रोड, बाजारपेठ जवळ, महाराष्ट्र",
        opening_hours: "सकाळी ८:०० ते रात्री ९:००"
      },
      queue: [
        {
          id: "demo-1",
          token_number: 1,
          queue_date: today,
          customer_name: "रोहन पाटील",
          phone: "9876500001",
          service_name: "हेअर कट + दाढी (Combo)",
          estimated_minutes: 30,
          status: "serving",
          created_at: new Date(Date.now() - 25 * 60000).toISOString()
        },
        {
          id: "demo-2",
          token_number: 2,
          queue_date: today,
          customer_name: "अमित देशमुख",
          phone: "9876500002",
          service_name: "हेअर कट (Haircut)",
          estimated_minutes: 20,
          status: "waiting",
          created_at: new Date(Date.now() - 12 * 60000).toISOString()
        },
        {
          id: "demo-3",
          token_number: 3,
          queue_date: today,
          customer_name: "संदिप जाधव",
          phone: "9876500003",
          service_name: "दाढी / शेव्हिंग (Shave)",
          estimated_minutes: 15,
          status: "waiting",
          created_at: new Date(Date.now() - 5 * 60000).toISOString()
        }
      ],
      photos: [],
      demoSession: false
    };
  }

  function loadDemoState() {
    try {
      const raw = localStorage.getItem(DEMO_KEY);
      if (!raw) {
        const init = createDefaultDemoState();
        localStorage.setItem(DEMO_KEY, JSON.stringify(init));
        return init;
      }
      const parsed = JSON.parse(raw);
      const today = getTodayIST();
      if (!Array.isArray(parsed.queue)) parsed.queue = [];
      if (!Array.isArray(parsed.photos)) parsed.photos = [];
      if (!parsed.settings) parsed.settings = createDefaultDemoState().settings;
      // Keep demo queue fresh if date rolled over
      const hasToday = parsed.queue.some((q) => q.queue_date === today);
      if (!hasToday && parsed.queue.length === 0) {
        parsed.queue = createDefaultDemoState().queue;
      }
      return parsed;
    } catch {
      return createDefaultDemoState();
    }
  }

  let bc = null;
  try {
    if ("BroadcastChannel" in global) {
      bc = new BroadcastChannel(CHANNEL_NAME);
    }
  } catch {
    bc = null;
  }

  function saveDemoState(state) {
    localStorage.setItem(DEMO_KEY, JSON.stringify(state));
    if (bc) {
      try {
        bc.postMessage({ type: "demo_update", ts: Date.now() });
      } catch {}
    }
  }

  let sbClient = null;
  function getSupabase() {
    if (!isSupabaseConfigured()) return null;
    if (!sbClient) {
      sbClient = global.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
    }
    return sbClient;
  }

  const Store = {
    isLiveSupabase: isSupabaseConfigured,
    getTodayIST,

    async getSettings() {
      const sb = getSupabase();
      if (!sb) {
        return loadDemoState().settings;
      }
      const { data, error } = await sb
        .from("shop_settings")
        .select("*")
        .eq("id", 1)
        .single();
      if (error) throw error;
      return data;
    },

    async updateSettings(patch) {
      const sb = getSupabase();
      if (!sb) {
        const state = loadDemoState();
        state.settings = { ...state.settings, ...patch, updated_at: new Date().toISOString() };
        saveDemoState(state);
        return state.settings;
      }
      const { data, error } = await sb
        .from("shop_settings")
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq("id", 1)
        .select()
        .single();
      if (error) throw error;
      return data;
    },

    async getTodayQueue(includeCompleted = false) {
      const today = getTodayIST();
      const sb = getSupabase();
      if (!sb) {
        const state = loadDemoState();
        const todayAll = state.queue.filter((item) => item.queue_date === today);
        const withDisplay = assignBatchDisplayTokens(todayAll);
        return withDisplay
          .filter((item) => includeCompleted || item.status === "waiting" || item.status === "serving")
          .sort((a, b) => new Date(a.created_at) - new Date(b.created_at) || a.token_number - b.token_number);
      }

      const columns = includeCompleted
        ? "*"
        : "id, token_number, queue_date, customer_name, service_name, estimated_minutes, status, created_at, updated_at";

      const { data, error } = await sb
        .from("queue_entries")
        .select(columns)
        .eq("queue_date", today)
        .order("created_at", { ascending: true })
        .order("token_number", { ascending: true });
      if (error) throw error;

      const withDisplay = assignBatchDisplayTokens(data || []);
      return withDisplay.filter(
        (item) => includeCompleted || item.status === "waiting" || item.status === "serving"
      );
    },

    async joinQueue({ customerName, phone, serviceName, estimatedMinutes }) {
      const today = getTodayIST();
      const cancelSecret =
        global.crypto && typeof global.crypto.randomUUID === "function"
          ? global.crypto.randomUUID()
          : "sec-" + Date.now() + "-" + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
      const sb = getSupabase();
      if (!sb) {
        const state = loadDemoState();
        const activeToday = state.queue.filter(
          (q) => q.queue_date === today && (q.status === "waiting" || q.status === "serving")
        );
        const nextToken = activeToday.reduce((m, q) => Math.max(m, q.token_number), 0) + 1;
        const nowIso = new Date().toISOString();
        const entry = {
          id: "demo-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
          token_number: nextToken,
          display_token: nextToken,
          queue_date: today,
          customer_name: customerName.trim(),
          phone: (phone || "").trim(),
          service_name: serviceName,
          estimated_minutes: estimatedMinutes || 20,
          status: "waiting",
          cancel_secret: cancelSecret,
          created_at: nowIso,
          updated_at: nowIso
        };
        state.queue.push(entry);
        saveDemoState(state);
        return entry;
      }

      const { data, error } = await sb
        .from("queue_entries")
        .insert({
          customer_name: customerName.trim(),
          phone: (phone || "").trim(),
          service_name: serviceName,
          estimated_minutes: estimatedMinutes || 20,
          status: "waiting"
        })
        .select("id, token_number, queue_date, customer_name, service_name, estimated_minutes, status, created_at, updated_at")
        .single();
      if (error) throw error;

      // Register private per-token withdrawal secret (unreadable by public SELECT)
      await sb.from("queue_secrets").insert({ entry_id: data.id, secret: cancelSecret });

      const activeList = await this.getTodayQueue(false);
      const matched = activeList.find((x) => x.id === data.id);
      return { ...(matched || { ...data, display_token: activeList.length || 1 }), cancel_secret: cancelSecret };
    },

    async withdrawMyToken(id, secret) {
      if (!id || !secret) {
        throw new Error("केवळ तुम्ही लावलेला टोकनच रद्द करता येतो.");
      }
      const sb = getSupabase();
      if (!sb) {
        const state = loadDemoState();
        const idx = state.queue.findIndex(
          (q) => q.id === id && q.cancel_secret === secret && q.status === "waiting"
        );
        if (idx === -1) {
          throw new Error("हा टोकन रद्द करता येत नाही.");
        }
        state.queue[idx].status = "cancelled";
        state.queue[idx].updated_at = new Date().toISOString();
        saveDemoState(state);
        return true;
      }

      const { data, error } = await sb.rpc("withdraw_my_token", {
        p_entry_id: id,
        p_secret: secret
      });
      if (error) throw error;
      if (!data) {
        throw new Error("हा टोकन आधीच पूर्ण/रद्द झाला आहे किंवा तुम्ही लावलेला नाही.");
      }
      return true;
    },

    async updateQueueStatus(id, status) {
      const sb = getSupabase();
      if (!sb) {
        const state = loadDemoState();
        const idx = state.queue.findIndex((q) => q.id === id);
        if (idx === -1) throw new Error("ग्राहक सापडला नाही");
        state.queue[idx].status = status;
        state.queue[idx].updated_at = new Date().toISOString();
        saveDemoState(state);
        return state.queue[idx];
      }

      const { data, error } = await sb
        .from("queue_entries")
        .update({ status })
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },

    async getPhotos() {
      const sb = getSupabase();
      if (!sb) {
        return loadDemoState().photos.slice().reverse();
      }
      const { data, error } = await sb
        .from("shop_photos")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },

    async uploadPhoto(file, title, category) {
      const optimized = await compressImage(file, { maxDim: 1200, quality: 0.86 });
      const sb = getSupabase();
      if (!sb) {
        const dataUrl = await blobToDataUrl(optimized.blob);
        const state = loadDemoState();
        const photo = {
          id: "photo-" + Date.now(),
          title: title.trim() || "आमचे दुकान",
          category: category || "गॅलरी",
          image_url: dataUrl,
          storage_path: "demo/" + file.name,
          created_at: new Date().toISOString()
        };
        state.photos.push(photo);
        saveDemoState(state);
        return { photo, stats: optimized };
      }

      const filePath = `gallery/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${optimized.ext}`;
      const bucket = cfg.STORAGE_BUCKET || "shop-photos";

      const { error: uploadErr } = await sb.storage
        .from(bucket)
        .upload(filePath, optimized.blob, {
          contentType: optimized.mime,
          cacheControl: "31536000",
          upsert: false
        });
      if (uploadErr) throw uploadErr;

      const { data: urlData } = sb.storage.from(bucket).getPublicUrl(filePath);
      const publicUrl = urlData.publicUrl;

      const { data, error: dbErr } = await sb
        .from("shop_photos")
        .insert({
          title: title.trim() || "आमचे दुकान",
          category: category || "गॅलरी",
          image_url: publicUrl,
          storage_path: filePath
        })
        .select()
        .single();
      if (dbErr) throw dbErr;
      return { photo: data, stats: optimized };
    },

    async deletePhoto(photo) {
      const sb = getSupabase();
      if (photo.isSample) {
        if (!sb) {
          const state = loadDemoState();
          state.photos.push({
            id: "hide-" + Date.now(),
            title: photo.id,
            category: "__hidden_sample__",
            image_url: photo.image_url,
            storage_path: photo.id,
            created_at: new Date().toISOString()
          });
          saveDemoState(state);
          return;
        }
        const { error } = await sb.from("shop_photos").insert({
          title: photo.id,
          category: "__hidden_sample__",
          image_url: photo.image_url,
          storage_path: photo.id
        });
        if (error) throw error;
        return;
      }

      if (!sb) {
        const state = loadDemoState();
        state.photos = state.photos.filter((p) => p.id !== photo.id);
        saveDemoState(state);
        return;
      }
      const bucket = cfg.STORAGE_BUCKET || "shop-photos";
      if (photo.storage_path) {
        await sb.storage.from(bucket).remove([photo.storage_path]);
      }
      const { error } = await sb.from("shop_photos").delete().eq("id", photo.id);
      if (error) throw error;
    },

    getVisibleGalleryPhotos(rawPhotos) {
      const list = rawPhotos || [];
      const hiddenIds = new Set(
        list.filter((p) => p.category === "__hidden_sample__").map((p) => p.storage_path || p.title)
      );
      const uploaded = list.filter(
        (p) =>
          p.category !== "__hidden_sample__" &&
          p.category !== "__rate_card__" &&
          p.category !== "आमचे दुकान" &&
          p.category !== "मालक - विठ्ठल वासनकर" &&
          p.category !== "मालक - ईश्वर वासनकर"
      );
      const samples = (cfg.DEFAULT_GALLERY_PHOTOS || []).filter((s) => !hiddenIds.has(s.id));
      return [...uploaded, ...samples];
    },

    getShopInteriorPhotos(rawPhotos) {
      return (rawPhotos || []).filter((p) => p.category === "आमचे दुकान");
    },

    getServices(rawPhotos) {
      const list = rawPhotos || [];
      const rateRow = list.find((p) => p.category === "__rate_card__");
      if (rateRow && rateRow.image_url) {
        try {
          const parsed = JSON.parse(rateRow.image_url);
          if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed;
          }
        } catch {}
      }
      return (cfg.SERVICES || []).map((s) => ({ ...s }));
    },

    async saveServices(services) {
      const clean = (services || [])
        .map((s, idx) => ({
          id: s.id || "srv-" + (idx + 1),
          name: String(s.name || "").trim(),
          price: Math.max(0, Number(s.price) || 0),
          minutes: Math.max(5, Number(s.minutes) || 15),
          icon: String(s.icon || "💈").trim() || "💈"
        }))
        .filter((s) => s.name.length > 0);

      if (clean.length === 0) {
        throw new Error("किमान एक सेवा आवश्यक आहे.");
      }

      const sb = getSupabase();
      if (!sb) {
        const state = loadDemoState();
        state.photos = state.photos.filter((p) => p.category !== "__rate_card__");
        state.photos.push({
          id: "rate-" + Date.now(),
          title: "rate_card_v1",
          category: "__rate_card__",
          image_url: JSON.stringify(clean),
          storage_path: "rate_card",
          created_at: new Date().toISOString()
        });
        saveDemoState(state);
        return clean;
      }

      const { error: delErr } = await sb
        .from("shop_photos")
        .delete()
        .eq("category", "__rate_card__");
      if (delErr) throw delErr;

      const { error: insErr } = await sb.from("shop_photos").insert({
        title: "rate_card_v1",
        category: "__rate_card__",
        image_url: JSON.stringify(clean),
        storage_path: "rate_card"
      });
      if (insErr) throw insErr;
      return clean;
    },

    async signInAdmin(email, password) {
      const sb = getSupabase();
      if (!sb) {
        if (!email || !password) {
          throw new Error("कृपया ईमेल आणि पासवर्ड टाका.");
        }
        const state = loadDemoState();
        state.demoSession = true;
        saveDemoState(state);
        return { user: { email } };
      }
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
      return data;
    },

    async signOutAdmin() {
      const sb = getSupabase();
      if (!sb) {
        const state = loadDemoState();
        state.demoSession = false;
        saveDemoState(state);
        return;
      }
      const { error } = await sb.auth.signOut();
      if (error) throw error;
    },

    async getAdminSession() {
      const sb = getSupabase();
      if (!sb) {
        const state = loadDemoState();
        return state.demoSession ? { user: { email: "demo-owner@santkrupa.in" } } : null;
      }
      const { data, error } = await sb.auth.getSession();
      if (error) return null;
      return data.session;
    },

    subscribeRealtime(onChange) {
      const sb = getSupabase();
      if (!sb) {
        const storageHandler = (e) => {
          if (e.key === DEMO_KEY) onChange("storage");
        };
        global.addEventListener("storage", storageHandler);

        let bcHandler = null;
        if (bc) {
          bcHandler = () => onChange("broadcast");
          bc.addEventListener("message", bcHandler);
        }
        return () => {
          global.removeEventListener("storage", storageHandler);
          if (bc && bcHandler) bc.removeEventListener("message", bcHandler);
        };
      }

      const channel = sb
        .channel("santkrupa-realtime")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "queue_entries" },
          () => onChange("queue")
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "shop_settings" },
          () => onChange("settings")
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "shop_photos" },
          () => onChange("photos")
        )
        .subscribe();

      return () => {
        sb.removeChannel(channel);
      };
    }
  };

  function assignBatchDisplayTokens(todayRows) {
    const sorted = (todayRows || []).slice().sort((a, b) => {
      const ta = new Date(a.created_at).getTime();
      const tb = new Date(b.created_at).getTime();
      if (ta !== tb) return ta - tb;
      return (a.token_number || 0) - (b.token_number || 0);
    });

    let batchCounter = 0;
    return sorted.map((row, idx) => {
      const rowCreated = new Date(row.created_at).getTime();
      let hadActiveAhead = false;
      for (let j = 0; j < idx; j++) {
        const prev = sorted[j];
        const prevActiveNow = prev.status === "waiting" || prev.status === "serving";
        const prevEndedAt = new Date(prev.updated_at || prev.created_at).getTime();
        if (prevActiveNow || prevEndedAt > rowCreated) {
          hadActiveAhead = true;
          break;
        }
      }
      batchCounter = hadActiveAhead ? batchCounter + 1 : 1;
      return { ...row, display_token: batchCounter };
    });
  }

  function canvasToBlob(canvas, mime, quality) {
    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), mime, quality);
    });
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  /**
   * Smart photo compression: preserves sharpness (up to 1200px, high-quality smoothing)
   * using WebP (or JPEG fallback) at quality 0.86, never enlarging already small files.
   */
  async function compressImage(file, { maxDim = 1200, quality = 0.86 } = {}) {
    const origExt = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    const imgUrl = URL.createObjectURL(file);

    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = imgUrl;
      });

      const largest = Math.max(img.width, img.height);
      const scale = largest > maxDim ? maxDim / largest : 1;
      const targetW = Math.max(1, Math.round(img.width * scale));
      const targetH = Math.max(1, Math.round(img.height * scale));

      // Keep already-optimized small images untouched
      if (scale === 1 && file.size <= 220 * 1024) {
        return {
          blob: file,
          mime: file.type || "image/jpeg",
          ext: origExt,
          originalBytes: file.size,
          compressedBytes: file.size
        };
      }

      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, targetW, targetH);

      // Prefer WebP for best quality-to-size ratio; fall back to JPEG if unsupported
      let blob = await canvasToBlob(canvas, "image/webp", quality);
      let mime = "image/webp";
      let ext = "webp";

      if (!blob || blob.type !== "image/webp") {
        blob = await canvasToBlob(canvas, "image/jpeg", quality);
        mime = "image/jpeg";
        ext = "jpg";
      }

      // Never upload a larger compressed blob than the original file
      if (!blob || (scale === 1 && blob.size >= file.size)) {
        return {
          blob: file,
          mime: file.type || "image/jpeg",
          ext: origExt,
          originalBytes: file.size,
          compressedBytes: file.size
        };
      }

      return {
        blob,
        mime,
        ext,
        originalBytes: file.size,
        compressedBytes: blob.size
      };
    } finally {
      URL.revokeObjectURL(imgUrl);
    }
  }

  global.ParlourStore = Store;
})(window);
