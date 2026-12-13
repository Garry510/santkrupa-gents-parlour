/**
 * Owner Admin Dashboard Logic for Santkrupa Gents Parlour (Marathi)
 */
(function () {
  const cfg = window.PARLOUR_CONFIG;
  const Store = window.ParlourStore;

  const els = {
    demoBanner: document.getElementById("demoBanner"),
    demoLoginHint: document.getElementById("demoLoginHint"),
    logoutBtn: document.getElementById("logoutBtn"),
    loginSection: document.getElementById("loginSection"),
    adminDashboard: document.getElementById("adminDashboard"),
    adminLoginForm: document.getElementById("adminLoginForm"),
    adminEmail: document.getElementById("adminEmail"),
    adminPassword: document.getElementById("adminPassword"),
    loginError: document.getElementById("loginError"),
    loginSubmitBtn: document.getElementById("loginSubmitBtn"),
    adminNotifyBtn: document.getElementById("adminNotifyBtn"),
    installAdminAppBtn: document.getElementById("installAdminAppBtn"),
    iosInstallHint: document.getElementById("iosInstallHint"),
    statWaiting: document.getElementById("statWaiting"),
    statServing: document.getElementById("statServing"),
    statDone: document.getElementById("statDone"),
    adminRefreshBtn: document.getElementById("adminRefreshBtn"),
    adminShopStatusLabel: document.getElementById("adminShopStatusLabel"),
    toggleOpenBtn: document.getElementById("toggleOpenBtn"),
    callNextBtn: document.getElementById("callNextBtn"),
    adminQueueList: document.getElementById("adminQueueList"),
    completedList: document.getElementById("completedList"),
    walkinForm: document.getElementById("walkinForm"),
    walkinName: document.getElementById("walkinName"),
    walkinService: document.getElementById("walkinService"),
    photoUploadForm: document.getElementById("photoUploadForm"),
    photoTitle: document.getElementById("photoTitle"),
    photoFile: document.getElementById("photoFile"),
    uploadPhotoBtn: document.getElementById("uploadPhotoBtn"),
    adminPhotoGrid: document.getElementById("adminPhotoGrid"),
    ratesForm: document.getElementById("ratesForm"),
    adminRatesList: document.getElementById("adminRatesList"),
    addRateRowBtn: document.getElementById("addRateRowBtn"),
    saveRatesBtn: document.getElementById("saveRatesBtn"),
    adminQrBox: document.getElementById("adminQrBox"),
    adminQrUrl: document.getElementById("adminQrUrl"),
    permQrUrlInput: document.getElementById("permQrUrlInput"),
    savePermQrBtn: document.getElementById("savePermQrBtn"),
    downloadQrPngBtn: document.getElementById("downloadQrPngBtn"),
    printQrBtn: document.getElementById("printQrBtn"),
    settingsForm: document.getElementById("settingsForm"),
    setShopName: document.getElementById("setShopName"),
    setStatusMessage: document.getElementById("setStatusMessage"),
    setHours: document.getElementById("setHours"),
    setPhone: document.getElementById("setPhone"),
    setAddress: document.getElementById("setAddress"),
    toast: document.getElementById("toast")
  };

  let currentSettings = null;
  let currentServices = (cfg.SERVICES || []).map((s) => ({ ...s }));
  let currentActiveQueue = [];
  let unsubscribeRealtime = null;
  let adminPollTimer = null;
  let hasLoadedQueueOnce = false;
  let knownActiveIds = new Set();
  const selfAddedIds = new Set();

  function getTokenNum(item) {
    return item.display_token || item.token_number;
  }

  function formatToken(num) {
    return "#" + String(num).padStart(2, "0");
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.remove("hidden");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => {
      els.toast.classList.add("hidden");
    }, 3000);
  }

  function populateWalkinServices(servicesList) {
    const list = servicesList && servicesList.length ? servicesList : cfg.SERVICES;
    els.walkinService.innerHTML = list
      .map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)} (₹${Number(s.price) || 0})</option>`)
      .join("");
  }

  function renderRatesEditor(services) {
    currentServices = services.map((s) => ({ ...s }));
    els.adminRatesList.innerHTML = currentServices
      .map(
        (srv, idx) => `
        <div class="rate-edit-row" data-rate-idx="${idx}">
          <input class="rate-in-icon" type="text" value="${escapeHtml(srv.icon || "💈")}" maxlength="4" aria-label="आयकॉन" />
          <input class="rate-in-name" type="text" value="${escapeHtml(srv.name)}" placeholder="सेवेचे नाव" required />
          <input class="rate-in-price" type="number" min="0" value="${Number(srv.price) || 0}" placeholder="दर ₹" required />
          <input class="rate-in-mins" type="number" min="5" value="${Number(srv.minutes) || 15}" placeholder="मिनिटे" required />
          <button class="btn btn-danger-outline btn-sm" data-remove-rate="${idx}" type="button" title="हटवा">🗑️</button>
        </div>
      `
      )
      .join("");
  }

  function collectRatesFromEditor() {
    const rows = els.adminRatesList.querySelectorAll(".rate-edit-row");
    return Array.from(rows).map((row, idx) => ({
      id: (currentServices[idx] && currentServices[idx].id) || "srv-" + Date.now() + "-" + idx,
      icon: row.querySelector(".rate-in-icon").value.trim() || "💈",
      name: row.querySelector(".rate-in-name").value.trim(),
      price: Number(row.querySelector(".rate-in-price").value) || 0,
      minutes: Number(row.querySelector(".rate-in-mins").value) || 15
    }));
  }

  function setupTabs() {
    const buttons = document.querySelectorAll(".tab-btn, .admin-bottom-nav-btn");
    const panels = document.querySelectorAll(".tab-panel");
    buttons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetId = btn.dataset.tab;
        buttons.forEach((b) => b.classList.toggle("active", b.dataset.tab === targetId));
        panels.forEach((p) => {
          const isMatch = p.id === targetId;
          p.classList.toggle("active", isMatch);
          p.classList.toggle("hidden", !isMatch);
        });
        if (btn.classList.contains("admin-bottom-nav-btn")) {
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      });
    });
  }

  const PERM_QR_KEY = "santkrupa_perm_qr_url_v1";

  function getPermanentQrUrl() {
    const savedLocal = (localStorage.getItem(PERM_QR_KEY) || "").trim();
    const configured = (cfg.SITE_URL || "").trim();
    const rawBase = savedLocal || configured;
    if (rawBase) {
      const clean = rawBase.replace(/\/+$/, "");
      return clean.includes("?join=") ? clean : clean + "/?join=1";
    }
    const basePath = window.location.pathname.replace(/admin(\.html)?$/i, "");
    return window.location.origin + basePath + "?join=1";
  }

  function renderQrPoster() {
    const customerUrl = getPermanentQrUrl();
    if (els.permQrUrlInput) {
      const savedLocal = (localStorage.getItem(PERM_QR_KEY) || "").trim();
      const configured = (cfg.SITE_URL || "").trim();
      els.permQrUrlInput.value = savedLocal || configured || window.location.origin;
    }
    els.adminQrUrl.textContent = customerUrl;
    if (window.QRGen) {
      els.adminQrBox.innerHTML = window.QRGen.toSvg(customerUrl, 240);
    }
  }

  function renderSettings(settings) {
    currentSettings = settings;
    const isOpen = settings.is_open !== false;
    els.adminShopStatusLabel.textContent = isOpen ? "🟢 सुरू आहे" : "🔴 बंद आहे";
    els.toggleOpenBtn.textContent = isOpen ? "दुकान बंद करा" : "दुकान सुरू करा";

    els.setShopName.value = settings.shop_name || cfg.SHOP_NAME_MR;
    els.setStatusMessage.value = settings.status_message || "";
    els.setHours.value = settings.opening_hours || "";
    els.setPhone.value = settings.shop_phone || "";
    els.setAddress.value = settings.shop_address || "";
  }

  function renderQueue(allEntries) {
    const active = allEntries.filter((e) => e.status === "waiting" || e.status === "serving");
    currentActiveQueue = active;
    const serving = active.find((e) => e.status === "serving");
    const waiting = active.filter((e) => e.status === "waiting");
    const done = allEntries.filter((e) => e.status === "done");

    if (!hasLoadedQueueOnce) {
      hasLoadedQueueOnce = true;
      knownActiveIds = new Set(active.map((e) => e.id));
    } else {
      const newlyEnrolled = waiting.filter(
        (e) => !knownActiveIds.has(e.id) && !selfAddedIds.has(e.id)
      );
      newlyEnrolled.forEach((entry) => {
        const tok = formatToken(getTokenNum(entry));
        if (window.ParlourNotify) {
          window.ParlourNotify.send({
            title: "नवीन ग्राहक रांगेत आला! 💈",
            body: `${tok} — ${entry.customer_name}`,
            tag: "new-customer-" + entry.id,
            url: "/admin.html",
            soundType: "admin"
          });
        }
        showToast(`🔔 नवीन ग्राहक: ${tok} — ${entry.customer_name}`);
      });
      knownActiveIds = new Set(active.map((e) => e.id));
    }

    els.statWaiting.textContent = String(waiting.length);
    els.statServing.textContent = serving ? formatToken(getTokenNum(serving)) : "00";
    els.statDone.textContent = String(done.length);

    if (els.callNextBtn) {
      if (waiting[0]) {
        els.callNextBtn.textContent = `✂️ पुढचा ग्राहक खुर्चीवर बोलवा (${formatToken(getTokenNum(waiting[0]))} ${waiting[0].customer_name})`;
        els.callNextBtn.classList.remove("hidden");
      } else if (serving) {
        els.callNextBtn.textContent = `✂️ खुर्ची मोकळी करा (${formatToken(getTokenNum(serving))})`;
        els.callNextBtn.classList.remove("hidden");
      } else {
        els.callNextBtn.classList.add("hidden");
      }
    }

    if (active.length === 0) {
      els.adminQueueList.innerHTML = `
        <div class="empty-state">
          <div class="empty-ico">✨</div>
          <p>सध्या रांगेत कोणीही ग्राहक प्रतीक्षेत नाही.</p>
        </div>
      `;
    } else {
      els.adminQueueList.innerHTML = active
        .map((item) => {
          const isServing = item.status === "serving";
          return `
            <div class="admin-queue-item ${isServing ? "item-serving" : ""}">
              <div class="aq-top">
                <div class="aq-identity">
                  <span class="token-pill ${isServing ? "token-serving" : ""}">${formatToken(getTokenNum(item))}</span>
                  <div>
                    <strong class="aq-name">${escapeHtml(item.customer_name)}</strong>
                    <div class="aq-meta">
                      ${escapeHtml(item.service_name)}
                      ${item.phone ? ` • 📞 <a href="tel:${escapeHtml(item.phone)}">${escapeHtml(item.phone)}</a>` : ""}
                    </div>
                  </div>
                </div>
                <span class="badge ${isServing ? "badge-serving" : "badge-waiting"}">
                  ${isServing ? "✂️ खुर्चीवर सुरू" : "⏳ प्रतीक्षेत"}
                </span>
              </div>
              <div class="aq-actions">
                ${
                  !isServing
                    ? `<button class="btn btn-gold btn-sm" data-action="serving" data-id="${escapeHtml(item.id)}" type="button">✂️ खुर्चीवर बोलवा</button>`
                    : ""
                }
                <button class="btn btn-danger-outline btn-sm" data-action="cancelled" data-id="${escapeHtml(item.id)}" type="button">✕ रद्द करा</button>
              </div>
            </div>
          `;
        })
        .join("");
    }

    if (done.length === 0) {
      els.completedList.innerHTML = `<p class="muted-text">अजून एकही सेवा पूर्ण झालेली नाही.</p>`;
    } else {
      els.completedList.innerHTML = done
        .slice()
        .reverse()
        .map(
          (item) => `
          <div class="completed-row">
            <span><strong>${formatToken(getTokenNum(item))}</strong> — ${escapeHtml(item.customer_name)}</span>
            <span class="muted-text">${escapeHtml(item.service_name)}</span>
          </div>
        `
        )
        .join("");
    }
  }

  function renderPhotos(photos) {
    const shopPhotos = Store.getShopInteriorPhotos(photos);
    const hairstylePhotos = Store.getVisibleGalleryPhotos(photos);
    const visiblePhotos = [...shopPhotos, ...hairstylePhotos];
    if (visiblePhotos.length === 0) {
      els.adminPhotoGrid.innerHTML = `<p class="muted-text">सध्या गॅलरीमध्ये एकही फोटो नाही.</p>`;
      return;
    }

    els.adminPhotoGrid.innerHTML = visiblePhotos
      .map(
        (photo) => `
        <div class="admin-photo-card">
          <img src="${escapeHtml(photo.image_url)}" alt="${escapeHtml(photo.title)}" loading="lazy" />
          <div class="apc-body">
            <div>
              <strong>${escapeHtml(photo.title)}</strong>
              <span class="apc-cat">${photo.category === "आमचे दुकान" ? "🏪 आमचे दुकान" : "✂️ हेअर स्टाईल गॅलरी"}</span>
            </div>
            <button class="btn btn-danger-outline btn-sm" data-delete-photo="${escapeHtml(photo.id)}" type="button">🗑️ हटवा</button>
          </div>
        </div>
      `
      )
      .join("");

    els.adminPhotoGrid.querySelectorAll("[data-delete-photo]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.deletePhoto;
        const photo = visiblePhotos.find((p) => p.id === id);
        if (!photo) return;
        btn.disabled = true;
        try {
          await Store.deletePhoto(photo);
          showToast("फोटो हटवला गेला.");
          refreshDashboard();
        } catch (err) {
          showToast("त्रुटी: " + err.message);
          btn.disabled = false;
        }
      });
    });
  }

  async function refreshDashboard() {
    try {
      const [settings, queue, photos] = await Promise.all([
        Store.getSettings(),
        Store.getTodayQueue(true),
        Store.getPhotos()
      ]);
      const loadedServices = Store.getServices(photos);
      renderSettings(settings);
      renderQueue(queue);
      renderPhotos(photos);
      renderRatesEditor(loadedServices);
      populateWalkinServices(loadedServices);
    } catch (err) {
      console.error("Admin refresh failed:", err);
      showToast("डेटा लोड करताना त्रुटी आली.");
    }
  }

  function showDashboard() {
    els.loginSection.classList.add("hidden");
    els.adminDashboard.classList.remove("hidden");
    els.logoutBtn.classList.remove("hidden");
    renderQrPoster();
    refreshDashboard();

    if (unsubscribeRealtime) unsubscribeRealtime();
    unsubscribeRealtime = Store.subscribeRealtime(() => {
      refreshDashboard();
    });
    if (adminPollTimer) clearInterval(adminPollTimer);
    adminPollTimer = setInterval(refreshDashboard, 10000);
  }

  function showLogin() {
    if (unsubscribeRealtime) {
      unsubscribeRealtime();
      unsubscribeRealtime = null;
    }
    if (adminPollTimer) {
      clearInterval(adminPollTimer);
      adminPollTimer = null;
    }
    hasLoadedQueueOnce = false;
    knownActiveIds.clear();
    els.adminDashboard.classList.add("hidden");
    els.logoutBtn.classList.add("hidden");
    els.loginSection.classList.remove("hidden");
  }

  async function handleLogin(e) {
    e.preventDefault();
    els.loginError.classList.add("hidden");
    els.loginSubmitBtn.disabled = true;
    els.loginSubmitBtn.textContent = "लॉगिन होत आहे...";

    try {
      await Store.signInAdmin(els.adminEmail.value.trim(), els.adminPassword.value);
      showToast("स्वागत आहे! लॉगिन यशस्वी.");
      showDashboard();
    } catch (err) {
      els.loginError.textContent = "लॉगिन अयशस्वी: " + (err.message || "ईमेल किंवा पासवर्ड तपासा.");
      els.loginError.classList.remove("hidden");
    } finally {
      els.loginSubmitBtn.disabled = false;
      els.loginSubmitBtn.textContent = "लॉगिन करा (Login)";
    }
  }

  async function handleQueueAction(e) {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const id = btn.dataset.id;
    const action = btn.dataset.action;

    btn.disabled = true;
    try {
      if (action === "serving") {
        // Automatically complete whoever is currently on the chair before calling the next customer
        const currentServing = currentActiveQueue.filter((q) => q.status === "serving" && q.id !== id);
        for (const s of currentServing) {
          await Store.updateQueueStatus(s.id, "done");
        }
      }
      await Store.updateQueueStatus(id, action);
      const msgs = {
        serving: "ग्राहकाला खुर्चीवर बोलावले!",
        done: "सेवा पूर्ण झाली! ग्राहक यादीतून हटवला.",
        cancelled: "नंबर रद्द केला."
      };
      showToast(msgs[action] || "अपडेट झाले.");
      await refreshDashboard();
    } catch (err) {
      showToast("त्रुटी: " + err.message);
      btn.disabled = false;
    }
  }

  async function handleCallNextOneTap() {
    const servingList = currentActiveQueue.filter((e) => e.status === "serving");
    const nextWaiting = currentActiveQueue.find((e) => e.status === "waiting");
    if (servingList.length === 0 && !nextWaiting) return;

    els.callNextBtn.disabled = true;
    try {
      for (const s of servingList) {
        await Store.updateQueueStatus(s.id, "done");
      }
      if (nextWaiting) {
        await Store.updateQueueStatus(nextWaiting.id, "serving");
        showToast(
          servingList.length
            ? `पूर्ण झाले! पुढील ग्राहक ${formatToken(getTokenNum(nextWaiting))} ला खुर्चीवर बोलावले.`
            : `ग्राहक ${formatToken(getTokenNum(nextWaiting))} ला खुर्चीवर बोलावले!`
        );
      } else {
        showToast("खुर्चीवरील सेवा पूर्ण झाली!");
      }
      await refreshDashboard();
    } catch (err) {
      showToast("त्रुटी: " + err.message);
    } finally {
      els.callNextBtn.disabled = false;
    }
  }

  async function handleToggleShop() {
    if (!currentSettings) return;
    const nextOpen = currentSettings.is_open === false;
    try {
      await Store.updateSettings({
        is_open: nextOpen,
        status_message: nextOpen ? "दुकान सुरू आहे" : "दुकान सध्या बंद आहे"
      });
      showToast(nextOpen ? "दुकान सुरू केले!" : "दुकान बंद केले!");
      refreshDashboard();
    } catch (err) {
      showToast("त्रुटी: " + err.message);
    }
  }

  async function handleWalkinSubmit(e) {
    e.preventDefault();
    const name = els.walkinName.value.trim();
    if (name.length < 2) {
      showToast("कृपया किमान २ अक्षरी नाव टाका.");
      return;
    }
    const srv = currentServices.find((s) => s.id === els.walkinService.value) || currentServices[0] || cfg.SERVICES[0];
    try {
      const created = await Store.joinQueue({
        customerName: name,
        phone: "",
        serviceName: srv.name,
        estimatedMinutes: srv.minutes
      });
      if (created && created.id) selfAddedIds.add(created.id);
      els.walkinForm.reset();
      showToast(`टोकन ${formatToken(getTokenNum(created))} जोडले!`);
      refreshDashboard();
    } catch (err) {
      showToast("त्रुटी: " + err.message);
    }
  }

  function formatBytes(bytes) {
    if (!bytes) return "0 KB";
    if (bytes >= 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + " MB";
    return Math.max(1, Math.round(bytes / 1024)) + " KB";
  }

  async function handlePhotoUpload(e) {
    e.preventDefault();
    const file = els.photoFile.files[0];
    if (!file) {
      showToast("कृपया फोटो निवडा.");
      return;
    }

    const selectedRadio = document.querySelector('input[name="photoSection"]:checked');
    const targetSection = selectedRadio ? selectedRadio.value : "गॅलरी";

    els.uploadPhotoBtn.disabled = true;
    els.uploadPhotoBtn.textContent = "कॉम्प्रेस व अपलोड होत आहे...";
    try {
      const result = await Store.uploadPhoto(file, els.photoTitle.value, targetSection);
      els.photoUploadForm.reset();
      const s = result && result.stats;
      if (s && s.compressedBytes < s.originalBytes) {
        showToast(`फोटो अपलोड झाला! (${formatBytes(s.originalBytes)} → ${formatBytes(s.compressedBytes)})`);
      } else {
        showToast("फोटो यशस्वीरित्या अपलोड झाला!");
      }
      refreshDashboard();
    } catch (err) {
      showToast("अपलोड अयशस्वी: " + err.message);
    } finally {
      els.uploadPhotoBtn.disabled = false;
      els.uploadPhotoBtn.textContent = "📤 फोटो अपलोड करा";
    }
  }

  async function handleSaveRates(e) {
    e.preventDefault();
    const collected = collectRatesFromEditor().filter((s) => s.name.length > 0);
    if (collected.length === 0) {
      showToast("कृपया किमान एक सेवा भरा.");
      return;
    }
    els.saveRatesBtn.disabled = true;
    els.saveRatesBtn.textContent = "सेव्ह होत आहे...";
    try {
      const saved = await Store.saveServices(collected);
      renderRatesEditor(saved);
      populateWalkinServices(saved);
      showToast("सेवा व दरपत्रक सेव्ह झाले!");
    } catch (err) {
      showToast("सेव्ह करताना त्रुटी: " + err.message);
    } finally {
      els.saveRatesBtn.disabled = false;
      els.saveRatesBtn.textContent = "💾 सेवा व दरपत्रक सेव्ह करा";
    }
  }

  async function handleSettingsSave(e) {
    e.preventDefault();
    try {
      await Store.updateSettings({
        shop_name: els.setShopName.value.trim(),
        status_message: els.setStatusMessage.value.trim(),
        opening_hours: els.setHours.value.trim(),
        shop_phone: els.setPhone.value.trim(),
        shop_address: els.setAddress.value.trim()
      });
      showToast("दुकानाची माहिती सेव्ह झाली!");
      refreshDashboard();
    } catch (err) {
      showToast("सेव्ह करताना त्रुटी: " + err.message);
    }
  }

  async function init() {
    if (!Store.isLiveSupabase()) {
      els.demoBanner.classList.remove("hidden");
      els.demoLoginHint.classList.remove("hidden");
    }

    if (window.ParlourNotify) {
      window.ParlourNotify.init({
        installBtn: els.installAdminAppBtn,
        iosHint: els.iosInstallHint,
        notifyBtn: els.adminNotifyBtn,
        onNotifyEnabled: () => {
          window.ParlourNotify.playChime("admin");
          showToast("नवीन ग्राहक आल्यास तुम्हाला अलर्ट मिळेल!");
        },
        onInstallFallback: (isIos) => {
          showToast(
            isIos
              ? "iPhone वर Share (⬆️) → 'Add to Home Screen' दाबा!"
              : "Chrome मेनू (⋮) → 'Install App' किंवा 'Add to Home Screen' निवडा!"
          );
        }
      });
    }

    populateWalkinServices();
    setupTabs();

    els.adminLoginForm.addEventListener("submit", handleLogin);
    els.logoutBtn.addEventListener("click", async () => {
      await Store.signOutAdmin();
      showLogin();
      showToast("तुम्ही लॉगआउट झालात.");
    });
    els.adminRefreshBtn.addEventListener("click", refreshDashboard);
    if (els.callNextBtn) {
      els.callNextBtn.addEventListener("click", handleCallNextOneTap);
    }
    els.adminQueueList.addEventListener("click", handleQueueAction);
    els.toggleOpenBtn.addEventListener("click", handleToggleShop);
    els.walkinForm.addEventListener("submit", handleWalkinSubmit);
    els.photoUploadForm.addEventListener("submit", handlePhotoUpload);
    els.addRateRowBtn.addEventListener("click", () => {
      const latest = collectRatesFromEditor();
      latest.push({ id: "srv-" + Date.now(), icon: "✂️", name: "", price: 100, minutes: 20 });
      renderRatesEditor(latest);
      const inputs = els.adminRatesList.querySelectorAll(".rate-in-name");
      if (inputs.length) inputs[inputs.length - 1].focus();
    });
    els.adminRatesList.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-remove-rate]");
      if (!btn) return;
      const idx = Number(btn.dataset.removeRate);
      const latest = collectRatesFromEditor();
      if (latest.length <= 1) {
        showToast("किमान एक सेवा ठेवणे आवश्यक आहे.");
        return;
      }
      latest.splice(idx, 1);
      renderRatesEditor(latest);
    });
    els.ratesForm.addEventListener("submit", handleSaveRates);
    els.settingsForm.addEventListener("submit", handleSettingsSave);
    els.savePermQrBtn.addEventListener("click", () => {
      const val = (els.permQrUrlInput.value || "").trim().replace(/\/+$/, "");
      if (!val || !val.startsWith("http")) {
        showToast("कृपया वैध https:// लिंक टाका.");
        return;
      }
      localStorage.setItem(PERM_QR_KEY, val);
      renderQrPoster();
      showToast("कायमस्वरूपी QR लिंक पक्की केली!");
    });
    els.downloadQrPngBtn.addEventListener("click", () => {
      if (window.QRGen) {
        window.QRGen.downloadPng(getPermanentQrUrl(), "santkrupa-parlour-qr.png", 1000);
        showToast("कायमस्वरूपी QR इमेज डाउनलोड झाली!");
      }
    });
    els.printQrBtn.addEventListener("click", () => window.print());

    const session = await Store.getAdminSession();
    if (session) {
      showDashboard();
    } else {
      showLogin();
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
