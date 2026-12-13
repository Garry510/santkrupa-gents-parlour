/**
 * Customer Dashboard Logic for Santkrupa Gents Parlour (Marathi)
 */
(function () {
  const cfg = window.PARLOUR_CONFIG;
  const Store = window.ParlourStore;
  const MY_TOKEN_STORAGE_KEY = "santkrupa_my_token_v1";

  const els = {
    demoBanner: document.getElementById("demoBanner"),
    shopTitle: document.getElementById("shopTitle"),
    shopStatusBadge: document.getElementById("shopStatusBadge"),
    shopStatusText: document.getElementById("shopStatusText"),
    shopHoursText: document.getElementById("shopHoursText"),
    waitingCount: document.getElementById("waitingCount"),
    nowServingToken: document.getElementById("nowServingToken"),
    nowServingName: document.getElementById("nowServingName"),
    estWaitTime: document.getElementById("estWaitTime"),
    myTokenCard: document.getElementById("myTokenCard"),
    myTokenNumber: document.getElementById("myTokenNumber"),
    myTokenName: document.getElementById("myTokenName"),
    myTokenService: document.getElementById("myTokenService"),
    myTokenBadge: document.getElementById("myTokenBadge"),
    myTokenAheadBox: document.getElementById("myTokenAheadBox"),
    myTokenActions: document.getElementById("myTokenActions"),
    customerNotifyBtn: document.getElementById("customerNotifyBtn"),
    withdrawMyTokenBtn: document.getElementById("withdrawMyTokenBtn"),
    myAheadCount: document.getElementById("myAheadCount"),
    myWaitMins: document.getElementById("myWaitMins"),
    shopClosedNotice: document.getElementById("shopClosedNotice"),
    joinQueueForm: document.getElementById("joinQueueForm"),
    customerName: document.getElementById("customerName"),
    customerPhone: document.getElementById("customerPhone"),
    formError: document.getElementById("formError"),
    submitJoinBtn: document.getElementById("submitJoinBtn"),
    queueList: document.getElementById("queueList"),
    refreshQueueBtn: document.getElementById("refreshQueueBtn"),
    galleryGrid: document.getElementById("galleryGrid"),
    shopPhotosGrid: document.getElementById("shopPhotosGrid"),
    boothAutoBtn: document.getElementById("boothAutoBtn"),
    photoLightbox: document.getElementById("photoLightbox"),
    lightboxBackdrop: document.getElementById("lightboxBackdrop"),
    lightboxCloseBtn: document.getElementById("lightboxCloseBtn"),
    lightboxPrevBtn: document.getElementById("lightboxPrevBtn"),
    lightboxNextBtn: document.getElementById("lightboxNextBtn"),
    lightboxImg: document.getElementById("lightboxImg"),
    lightboxCaption: document.getElementById("lightboxCaption"),
    lightboxCounter: document.getElementById("lightboxCounter"),
    ratesGrid: document.getElementById("ratesGrid"),
    ownerVitthalPhoto: document.getElementById("ownerVitthalPhoto"),
    ownerIshwarPhoto: document.getElementById("ownerIshwarPhoto"),
    menuToggleBtn: document.getElementById("menuToggleBtn"),
    mobileMenuDrawer: document.getElementById("mobileMenuDrawer"),
    contactShopName: document.getElementById("contactShopName"),
    shopAddressText: document.getElementById("shopAddressText"),
    footerHoursText: document.getElementById("footerHoursText"),
    callShopLink: document.getElementById("callShopLink"),
    openQrBtn: document.getElementById("openQrBtn"),
    installCustomerAppBtn: document.getElementById("installCustomerAppBtn"),
    qrModal: document.getElementById("qrModal"),
    qrModalBackdrop: document.getElementById("qrModalBackdrop"),
    closeQrBtn: document.getElementById("closeQrBtn"),
    customerQrBox: document.getElementById("customerQrBox"),
    qrUrlText: document.getElementById("qrUrlText"),
    downloadCustomerQrBtn: document.getElementById("downloadCustomerQrBtn"),
    copyLinkBtn: document.getElementById("copyLinkBtn"),
    toast: document.getElementById("toast")
  };

  let currentSettings = null;
  let activeQueue = [];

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
    }, 3200);
  }

  function getSavedMyToken() {
    try {
      const raw = localStorage.getItem(MY_TOKEN_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed.queue_date !== Store.getTodayIST()) {
        localStorage.removeItem(MY_TOKEN_STORAGE_KEY);
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  function saveMyToken(entry) {
    localStorage.setItem(
      MY_TOKEN_STORAGE_KEY,
      JSON.stringify({
        id: entry.id,
        token_number: entry.token_number,
        queue_date: entry.queue_date,
        customer_name: entry.customer_name,
        service_name: entry.service_name,
        cancel_secret: entry.cancel_secret || ""
      })
    );
  }

  function renderRates(servicesList) {
    const services = servicesList && servicesList.length ? servicesList : cfg.SERVICES;
    els.ratesGrid.innerHTML = services
      .map(
        (srv) => `
      <div class="rate-item">
        <div class="rate-left">
          <span class="rate-icon">${escapeHtml(srv.icon || "💈")}</span>
          <div>
            <h4>${escapeHtml(srv.name)}</h4>
            <span class="rate-time">अंदाजे वेळ: ${Number(srv.minutes) || 20} मिनिटे</span>
          </div>
        </div>
        <span class="rate-price">₹${Number(srv.price) || 0}</span>
      </div>
    `
      )
      .join("");
  }

  function renderSettings(settings) {
    currentSettings = settings;
    const isOpen = settings.is_open !== false;
    els.shopTitle.textContent = settings.shop_name || cfg.SHOP_NAME_MR;
    els.contactShopName.textContent = settings.shop_name || cfg.SHOP_NAME_MR;
    els.shopHoursText.textContent = settings.opening_hours || "सकाळी ८:०० ते रात्री ९:००";
    els.footerHoursText.textContent = settings.opening_hours || "सकाळी ८:०० ते रात्री ९:००";
    els.shopAddressText.textContent = settings.shop_address || "";

    if (settings.shop_phone) {
      els.callShopLink.href = "tel:" + settings.shop_phone.replace(/\s+/g, "");
    }

    els.shopStatusBadge.className = "status-pill " + (isOpen ? "status-open" : "status-closed");
    els.shopStatusText.textContent = isOpen
      ? settings.status_message || "दुकान सुरू आहे"
      : settings.status_message || "दुकान बंद आहे";

    els.shopClosedNotice.classList.toggle("hidden", isOpen);
    els.submitJoinBtn.disabled = !isOpen;
  }

  function renderQueue(entries) {
    activeQueue = entries;
    const serving = entries.find((e) => e.status === "serving");
    const waitingList = entries.filter((e) => e.status === "waiting");

    els.waitingCount.textContent = String(waitingList.length);

    if (serving) {
      els.nowServingToken.textContent = formatToken(getTokenNum(serving));
      els.nowServingName.textContent = serving.customer_name;
    } else {
      els.nowServingToken.textContent = "00";
      els.nowServingName.textContent = waitingList[0]
        ? "खुर्ची मोकळी (पुढील " + formatToken(getTokenNum(waitingList[0])) + ")"
        : "खुर्ची मोकळी आहे";
    }

    const totalWaitMins = entries.reduce((sum, item) => sum + (item.estimated_minutes || 20), 0);
    els.estWaitTime.textContent = totalWaitMins + " मि.";

    // Update customer's own active token card
    const saved = getSavedMyToken();
    if (saved) {
      const mine = entries.find((e) => e.id === saved.id);
      if (mine) {
        els.myTokenCard.classList.remove("hidden");
        els.myTokenNumber.textContent = formatToken(getTokenNum(mine));
        els.myTokenName.textContent = mine.customer_name;
        els.myTokenService.textContent = mine.service_name;

        if (mine.status === "serving") {
          els.myTokenBadge.textContent = "तुमचा नंबर आला आहे! ✂️";
          els.myTokenBadge.className = "badge badge-serving";
          els.myTokenAheadBox.innerHTML =
            "🎉 <strong>कृपया खुर्चीवर या!</strong> तुमची सेवा सुरू होत आहे.";
          if (els.withdrawMyTokenBtn) els.withdrawMyTokenBtn.classList.add("hidden");

          const notifiedKey = "santkrupa_notified_turn_v1";
          if (localStorage.getItem(notifiedKey) !== mine.id) {
            localStorage.setItem(notifiedKey, mine.id);
            if (window.ParlourNotify) {
              window.ParlourNotify.send({
                title: "तुमचा नंबर आला आहे! ✂️",
                body: `टोकन ${formatToken(getTokenNum(mine))} (${mine.customer_name}) — कृपया खुर्चीवर या!`,
                tag: "turn-" + mine.id,
                url: "/index.html",
                soundType: "customer"
              });
            }
            showToast(`🎉 टोकन ${formatToken(getTokenNum(mine))} — तुमचा नंबर आला आहे! कृपया खुर्चीवर या.`);
          }
        } else {
          const myIdx = entries.findIndex((e) => e.id === mine.id);
          const aheadEntries = myIdx > 0 ? entries.slice(0, myIdx) : [];
          const aheadMins = aheadEntries.reduce((s, e) => s + (e.estimated_minutes || 20), 0);
          els.myTokenBadge.textContent = "प्रतीक्षेत";
          els.myTokenBadge.className = "badge badge-waiting";
          els.myTokenAheadBox.innerHTML = `तुमच्या आधी <strong>${aheadEntries.length}</strong> ग्राहक आहेत (अंदाजे <strong>${aheadMins}</strong> मिनिटे).`;
          if (els.withdrawMyTokenBtn) {
            els.withdrawMyTokenBtn.classList.toggle("hidden", !saved.cancel_secret);
          }
          if (els.myTokenActions) {
            els.myTokenActions.classList.remove("hidden");
          }
        }
      } else {
        // Owner marked it done or cancelled -> automatically removed from customer dashboard!
        localStorage.removeItem(MY_TOKEN_STORAGE_KEY);
        els.myTokenCard.classList.add("hidden");
      }
    } else {
      els.myTokenCard.classList.add("hidden");
    }

    // Render queue rows
    if (entries.length === 0) {
      els.queueList.innerHTML = `
        <div class="empty-state">
          <div class="empty-ico">💈</div>
          <p>सध्या रांगेत कोणीही नाही. तुम्ही लगेच नंबर लावू शकता!</p>
        </div>
      `;
      return;
    }

    const mySavedId = saved ? saved.id : null;
    els.queueList.innerHTML = entries
      .map((item) => {
        const isServing = item.status === "serving";
        const isMine = mySavedId && item.id === mySavedId;
        return `
          <div class="queue-row ${isServing ? "row-serving" : ""} ${isMine ? "row-mine" : ""}">
            <div class="queue-left">
              <span class="token-pill ${isServing ? "token-serving" : ""}">${formatToken(getTokenNum(item))}</span>
              <div>
                <div class="q-name">
                  ${escapeHtml(item.customer_name)}
                  ${isMine ? '<span class="mine-tag">तुम्ही</span>' : ""}
                </div>
                <div class="q-service">${escapeHtml(item.service_name)} • ~${item.estimated_minutes || 20} मि.</div>
              </div>
            </div>
            <span class="badge ${isServing ? "badge-serving" : "badge-waiting"}">
              ${isServing ? "✂️ खुर्चीवर" : "⏳ प्रतीक्षेत"}
            </span>
          </div>
        `;
      })
      .join("");
  }

  function renderOwnerPhotos(photos) {
    const list = photos || [];
    const vitthal = list.find((p) => p.category === "मालक - विठ्ठल वासनकर");
    const ishwar = list.find((p) => p.category === "मालक - ईश्वर वासनकर");

    if (vitthal && els.ownerVitthalPhoto) {
      els.ownerVitthalPhoto.innerHTML = `<img src="${escapeHtml(vitthal.image_url)}" alt="विठ्ठल वासनकर" class="owner-photo-img" loading="lazy" />`;
    }
    if (ishwar && els.ownerIshwarPhoto) {
      els.ownerIshwarPhoto.innerHTML = `<img src="${escapeHtml(ishwar.image_url)}" alt="ईश्वर वासनकर" class="owner-photo-img" loading="lazy" />`;
    }
  }

  let boothPhotos = [];
  let boothIndex = 0;
  let boothAutoPlay = true;
  let boothTimer = null;
  let lastBoothSig = "";

  function updateBoothSlide(nextIdx) {
    if (boothPhotos.length === 0) return;
    boothIndex = ((nextIdx % boothPhotos.length) + boothPhotos.length) % boothPhotos.length;

    const track = els.shopPhotosGrid.querySelector(".booth-track");
    const counter = els.shopPhotosGrid.querySelector(".booth-badge");
    if (track) {
      track.style.transform = `translateX(-${boothIndex * 100}%)`;
    }
    if (counter) {
      counter.textContent = `${boothIndex + 1} / ${boothPhotos.length}`;
    }

    els.shopPhotosGrid.querySelectorAll(".booth-thumb").forEach((btn, idx) => {
      btn.classList.toggle("active", idx === boothIndex);
      if (idx === boothIndex) {
        btn.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
      }
    });

    if (els.photoLightbox && !els.photoLightbox.classList.contains("hidden")) {
      syncLightbox();
    }
  }

  function startBoothAutoPlay() {
    if (boothTimer) clearInterval(boothTimer);
    if (!boothAutoPlay || boothPhotos.length <= 1) return;
    boothTimer = setInterval(() => {
      updateBoothSlide(boothIndex + 1);
    }, 4500);
  }

  function syncLightbox() {
    const p = boothPhotos[boothIndex];
    if (!p || !els.photoLightbox) return;
    els.lightboxImg.src = p.image_url;
    els.lightboxImg.alt = p.title || "आमचे दुकान";
    els.lightboxCaption.textContent = p.title || "संतकृपा जेन्ट्स पार्लर";
    els.lightboxCounter.textContent = `${boothIndex + 1} / ${boothPhotos.length}`;
    const multi = boothPhotos.length > 1;
    els.lightboxPrevBtn.classList.toggle("hidden", !multi);
    els.lightboxNextBtn.classList.toggle("hidden", !multi);
  }

  function openLightbox(idx) {
    if (boothPhotos.length === 0 || !els.photoLightbox) return;
    updateBoothSlide(idx);
    syncLightbox();
    els.photoLightbox.classList.remove("hidden");
  }

  function closeLightbox() {
    if (els.photoLightbox) els.photoLightbox.classList.add("hidden");
  }

  function renderShopPhotos(photos) {
    if (!els.shopPhotosGrid) return;
    const shopPhotos = Store.getShopInteriorPhotos(photos);
    const sig = shopPhotos.map((p) => p.id + "|" + p.image_url + "|" + p.title).join("||");
    if (sig === lastBoothSig && els.shopPhotosGrid.children.length > 0) {
      return;
    }
    lastBoothSig = sig;
    boothPhotos = shopPhotos;
    boothIndex = 0;

    if (shopPhotos.length === 0) {
      if (boothTimer) clearInterval(boothTimer);
      if (els.boothAutoBtn) els.boothAutoBtn.classList.add("hidden");
      els.shopPhotosGrid.innerHTML = `
        <div class="gallery-placeholder">
          <div class="gp-card">
            <div class="gp-art gp-art-1">🏪</div>
            <div class="gp-cap"><strong>संतकृपा जेन्ट्स पार्लर</strong><span>स्वच्छ, आधुनिक व आरामदायी पार्लर</span></div>
          </div>
          <div class="gallery-note">
            📸 मालक अ‍ॅडमिन पॅनेलमधून दुकानाचे (लँडस्केप किंवा पोर्ट्रेट) फोटो अपलोड करू शकतात.
          </div>
        </div>
      `;
      return;
    }

    const multi = shopPhotos.length > 1;
    if (els.boothAutoBtn) {
      els.boothAutoBtn.classList.toggle("hidden", !multi);
      els.boothAutoBtn.textContent = boothAutoPlay ? "⏸ पॉझ" : "▶ ऑटो";
    }

    els.shopPhotosGrid.innerHTML = `
      <div class="photo-booth" tabindex="0" aria-roledescription="carousel" aria-label="दुकानाचे फोटो बूथ">
        <div class="booth-stage">
          <span class="booth-badge">1 / ${shopPhotos.length}</span>
          <button class="booth-zoom-btn" type="button" aria-label="फोटो मोठा पहा">🔍 मोठा पहा</button>
          <div class="booth-track">
            ${shopPhotos
              .map(
                (photo, idx) => `
              <figure class="booth-slide" data-slide-idx="${idx}">
                <img src="${escapeHtml(photo.image_url)}" alt="${escapeHtml(photo.title)}" loading="lazy" />
                <figcaption class="booth-caption">
                  <strong>${escapeHtml(photo.title)}</strong>
                </figcaption>
              </figure>
            `
              )
              .join("")}
          </div>
          ${
            multi
              ? `
            <button class="booth-arrow booth-prev" type="button" aria-label="मागील फोटो">◀</button>
            <button class="booth-arrow booth-next" type="button" aria-label="पुढील फोटो">▶</button>
          `
              : ""
          }
        </div>
        ${
          multi
            ? `
          <div class="booth-thumbs" role="tablist" aria-label="फोटो थंबनेल">
            ${shopPhotos
              .map(
                (photo, idx) => `
              <button class="booth-thumb ${idx === 0 ? "active" : ""}" data-thumb-idx="${idx}" type="button" aria-label="${escapeHtml(photo.title)}">
                <img src="${escapeHtml(photo.image_url)}" alt="" loading="lazy" />
              </button>
            `
              )
              .join("")}
          </div>
        `
            : ""
        }
      </div>
    `;

    const boothEl = els.shopPhotosGrid.querySelector(".photo-booth");
    const stageEl = els.shopPhotosGrid.querySelector(".booth-stage");

    els.shopPhotosGrid.querySelector(".booth-prev")?.addEventListener("click", () => {
      updateBoothSlide(boothIndex - 1);
      startBoothAutoPlay();
    });
    els.shopPhotosGrid.querySelector(".booth-next")?.addEventListener("click", () => {
      updateBoothSlide(boothIndex + 1);
      startBoothAutoPlay();
    });
    els.shopPhotosGrid.querySelector(".booth-zoom-btn")?.addEventListener("click", () => {
      openLightbox(boothIndex);
    });
    els.shopPhotosGrid.querySelectorAll(".booth-slide img").forEach((img, idx) => {
      img.addEventListener("click", () => openLightbox(idx));
    });
    els.shopPhotosGrid.querySelectorAll(".booth-thumb").forEach((thumb) => {
      thumb.addEventListener("click", () => {
        updateBoothSlide(Number(thumb.dataset.thumbIdx));
        startBoothAutoPlay();
      });
    });

    // Touch swipe support on mobile
    let touchStartX = 0;
    stageEl.addEventListener(
      "touchstart",
      (e) => {
        if (e.touches[0]) touchStartX = e.touches[0].clientX;
        if (boothTimer) clearInterval(boothTimer);
      },
      { passive: true }
    );
    stageEl.addEventListener(
      "touchend",
      (e) => {
        if (!e.changedTouches[0]) return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        if (Math.abs(dx) > 40) {
          updateBoothSlide(dx < 0 ? boothIndex + 1 : boothIndex - 1);
        }
        startBoothAutoPlay();
      },
      { passive: true }
    );

    boothEl.addEventListener("mouseenter", () => {
      if (boothTimer) clearInterval(boothTimer);
    });
    boothEl.addEventListener("mouseleave", startBoothAutoPlay);
    boothEl.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") updateBoothSlide(boothIndex - 1);
      if (e.key === "ArrowRight") updateBoothSlide(boothIndex + 1);
    });

    startBoothAutoPlay();
  }

  function renderGallery(photos) {
    renderOwnerPhotos(photos);
    renderShopPhotos(photos);
    const galleryItems = Store.getVisibleGalleryPhotos(photos);

    els.galleryGrid.innerHTML = galleryItems
      .map(
        (photo) => `
        <figure class="gallery-item">
          <img src="${escapeHtml(photo.image_url)}" alt="${escapeHtml(photo.title)}" loading="lazy" />
          <figcaption>
            <strong>${escapeHtml(photo.title)}</strong>
          </figcaption>
        </figure>
      `
      )
      .join("");
  }

  async function refreshAll() {
    try {
      const [settings, queue, photos] = await Promise.all([
        Store.getSettings(),
        Store.getTodayQueue(false),
        Store.getPhotos()
      ]);
      renderSettings(settings);
      renderQueue(queue);
      renderGallery(photos);
      renderRates(Store.getServices(photos));
    } catch (err) {
      console.error("Failed to refresh data:", err);
    }
  }

  async function handleJoinSubmit(e) {
    e.preventDefault();
    els.formError.classList.add("hidden");

    if (currentSettings && currentSettings.is_open === false) {
      els.formError.textContent = "दुकान सध्या बंद आहे.";
      els.formError.classList.remove("hidden");
      return;
    }

    const name = els.customerName.value.trim();
    const phone = els.customerPhone.value.trim().replace(/\D/g, "");

    if (name.length < 2) {
      els.formError.textContent = "कृपया तुमचे किमान २ अक्षरी नाव टाका.";
      els.formError.classList.remove("hidden");
      els.customerName.focus();
      return;
    }

    if (phone && phone.length !== 10) {
      els.formError.textContent = "कृपया १० अंकी वैध मोबाईल नंबर टाका किंवा रिकामा ठेवा.";
      els.formError.classList.remove("hidden");
      els.customerPhone.focus();
      return;
    }

    els.submitJoinBtn.disabled = true;
    const origText = els.submitJoinBtn.innerHTML;
    els.submitJoinBtn.innerHTML = "<span>नोंदणी होत आहे...</span>";

    try {
      if (window.ParlourNotify && window.ParlourNotify.getPermission() === "default") {
        window.ParlourNotify.requestPermission();
      }
      const avgMins = (currentSettings && currentSettings.avg_minutes_per_customer) || 20;
      const created = await Store.joinQueue({
        customerName: name,
        phone,
        serviceName: "सलून सेवा",
        estimatedMinutes: avgMins
      });
      saveMyToken(created);
      els.joinQueueForm.reset();

      await refreshAll();
      showToast(`तुमचा टोकन नंबर ${formatToken(getTokenNum(created))} यशस्वीरित्या नोंदवला गेला!`);
      els.myTokenCard.scrollIntoView({ behavior: "smooth", block: "center" });
    } catch (err) {
      els.formError.textContent = "नोंदणी करताना अडचण आली: " + (err.message || "पुन्हा प्रयत्न करा.");
      els.formError.classList.remove("hidden");
    } finally {
      els.submitJoinBtn.disabled = currentSettings && currentSettings.is_open === false;
      els.submitJoinBtn.innerHTML = origText;
    }
  }

  async function handleWithdrawMyToken() {
    const saved = getSavedMyToken();
    if (!saved || !saved.id || !saved.cancel_secret) {
      showToast("केवळ तुमचा स्वतःचा टोकन रद्द करता येतो.");
      return;
    }
    if (!window.confirm("तुम्हाला तुमचा टोकन नंबर रांगेतून रद्द करायचा आहे का?")) {
      return;
    }

    els.withdrawMyTokenBtn.disabled = true;
    const origText = els.withdrawMyTokenBtn.textContent;
    els.withdrawMyTokenBtn.textContent = "रद्द होत आहे...";

    try {
      await Store.withdrawMyToken(saved.id, saved.cancel_secret);
      localStorage.removeItem(MY_TOKEN_STORAGE_KEY);
      await refreshAll();
      showToast("तुमचा टोकन नंबर रद्द केला गेला.");
    } catch (err) {
      showToast("रद्द करताना त्रुटी: " + (err.message || "पुन्हा प्रयत्न करा."));
    } finally {
      els.withdrawMyTokenBtn.disabled = false;
      els.withdrawMyTokenBtn.textContent = origText;
    }
  }

  function getPermanentJoinUrl() {
    const configured = (cfg.SITE_URL || "").trim().replace(/\/+$/, "");
    if (configured) {
      return configured + "/?join=1";
    }
    const cleanPath = window.location.pathname.replace(/index\.html$/i, "");
    return window.location.origin + cleanPath + "?join=1";
  }

  function openQrModal() {
    const joinUrl = getPermanentJoinUrl();
    els.qrUrlText.textContent = joinUrl;
    if (window.QRGen) {
      els.customerQrBox.innerHTML = window.QRGen.toSvg(joinUrl, 220);
    }
    els.qrModal.classList.remove("hidden");
  }

  function closeQrModal() {
    els.qrModal.classList.add("hidden");
  }

  function init() {
    if (!Store.isLiveSupabase()) {
      els.demoBanner.classList.remove("hidden");
    }

    if (window.ParlourNotify) {
      window.ParlourNotify.init({
        installBtn: els.installCustomerAppBtn,
        notifyBtn: els.customerNotifyBtn,
        onNotifyEnabled: () => showToast("नंबर आल्यास तुम्हाला अलर्ट मिळेल!"),
        onInstallFallback: (isIos) => {
          showToast(
            isIos
              ? "iPhone वर Share (⬆️) → 'Add to Home Screen' दाबा!"
              : "ब्राउझर मेनू (⋮) → 'Install App' किंवा 'Add to Home Screen' निवडा!"
          );
        }
      });
    }

    renderRates();
    refreshAll();

    // Auto-focus form if scanned via QR (?join=1)
    const params = new URLSearchParams(window.location.search);
    if (params.get("join") === "1") {
      setTimeout(() => {
        document.getElementById("joinSection")?.scrollIntoView({ behavior: "smooth" });
        els.customerName?.focus();
      }, 300);
    }

    els.joinQueueForm.addEventListener("submit", handleJoinSubmit);
    if (els.withdrawMyTokenBtn) {
      els.withdrawMyTokenBtn.addEventListener("click", handleWithdrawMyToken);
    }
    els.refreshQueueBtn.addEventListener("click", () => {
      refreshAll();
      showToast("रांगेची माहिती ताजी केली!");
    });

    els.openQrBtn.addEventListener("click", openQrModal);
    els.closeQrBtn.addEventListener("click", closeQrModal);
    els.qrModalBackdrop.addEventListener("click", closeQrModal);
    if (els.boothAutoBtn) {
      els.boothAutoBtn.addEventListener("click", () => {
        boothAutoPlay = !boothAutoPlay;
        els.boothAutoBtn.textContent = boothAutoPlay ? "⏸ पॉझ" : "▶ ऑटो";
        if (boothAutoPlay) {
          startBoothAutoPlay();
        } else if (boothTimer) {
          clearInterval(boothTimer);
        }
      });
    }
    if (els.photoLightbox) {
      els.lightboxCloseBtn.addEventListener("click", closeLightbox);
      els.lightboxBackdrop.addEventListener("click", closeLightbox);
      els.lightboxPrevBtn.addEventListener("click", () => updateBoothSlide(boothIndex - 1));
      els.lightboxNextBtn.addEventListener("click", () => updateBoothSlide(boothIndex + 1));
      document.addEventListener("keydown", (e) => {
        if (els.photoLightbox.classList.contains("hidden")) return;
        if (e.key === "Escape") closeLightbox();
        if (e.key === "ArrowLeft") updateBoothSlide(boothIndex - 1);
        if (e.key === "ArrowRight") updateBoothSlide(boothIndex + 1);
      });
    }
    if (els.menuToggleBtn && els.mobileMenuDrawer) {
      els.menuToggleBtn.addEventListener("click", () => {
        const isOpen = !els.mobileMenuDrawer.classList.contains("hidden");
        els.mobileMenuDrawer.classList.toggle("hidden", isOpen);
        els.menuToggleBtn.setAttribute("aria-expanded", String(!isOpen));
        els.menuToggleBtn.textContent = isOpen ? "☰" : "✕";
      });
      els.mobileMenuDrawer.querySelectorAll("a").forEach((link) => {
        link.addEventListener("click", () => {
          els.mobileMenuDrawer.classList.add("hidden");
          els.menuToggleBtn.setAttribute("aria-expanded", "false");
          els.menuToggleBtn.textContent = "☰";
        });
      });
    }
    els.downloadCustomerQrBtn.addEventListener("click", () => {
      if (window.QRGen) {
        window.QRGen.downloadPng(getPermanentJoinUrl(), "santkrupa-parlour-qr.png", 1000);
        showToast("कायमस्वरूपी QR इमेज डाउनलोड झाली!");
      }
    });
    els.copyLinkBtn.addEventListener("click", async () => {
      const url = els.qrUrlText.textContent;
      try {
        await navigator.clipboard.writeText(url);
        showToast("लिंक कॉपी झाली!");
      } catch {
        showToast("लिंक सिलेक्ट करून कॉपी करा.");
      }
    });

    // Live realtime updates + 15s safety poll
    Store.subscribeRealtime(() => {
      refreshAll();
    });
    setInterval(refreshAll, 15000);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
