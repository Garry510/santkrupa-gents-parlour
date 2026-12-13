/**
 * 3D Perspective Tilt, Metallic Gold Spotlight & Staggered Reveal Effects
 * Hardware-accelerated & mobile-friendly (respects prefers-reduced-motion).
 */
(function () {
  const reducedMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reducedMotion) return;

  function attachTilt(el, maxDeg) {
    if (!el || el.dataset.tiltBound) return;
    el.dataset.tiltBound = "1";
    el.classList.add("card-3d");

    function setTilt(clientX, clientY) {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const px = (clientX - rect.left) / rect.width;
      const py = (clientY - rect.top) / rect.height;
      const rotY = (px - 0.5) * (maxDeg * 2);
      const rotX = (0.5 - py) * (maxDeg * 2);
      el.style.setProperty("--rx", rotX.toFixed(2) + "deg");
      el.style.setProperty("--ry", rotY.toFixed(2) + "deg");
      el.style.setProperty("--mx", (px * 100).toFixed(1) + "%");
      el.style.setProperty("--my", (py * 100).toFixed(1) + "%");
    }

    function resetTilt() {
      el.style.setProperty("--rx", "0deg");
      el.style.setProperty("--ry", "0deg");
      el.style.setProperty("--mx", "50%");
      el.style.setProperty("--my", "50%");
    }

    el.addEventListener("pointermove", (e) => {
      if (e.pointerType === "mouse") {
        setTilt(e.clientX, e.clientY);
      }
    });
    el.addEventListener("pointerleave", resetTilt);
    el.addEventListener("touchstart", (e) => {
      if (e.touches[0]) setTilt(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    el.addEventListener("touchend", resetTilt, { passive: true });
  }

  function applyStagger(container, selector) {
    if (!container) return;
    const items = container.querySelectorAll(selector);
    items.forEach((item, idx) => {
      item.classList.add("reveal-3d");
      item.style.animationDelay = Math.min(idx * 55, 350) + "ms";
    });
  }

  function bindAll() {
    document.querySelectorAll(".hero-card, .my-token-card, .qr-poster-card, .login-card").forEach((el) => {
      attachTilt(el, 4.5);
    });
    document.querySelectorAll(".metric-box, .stat-card").forEach((el) => {
      attachTilt(el, 6);
    });
    document.querySelectorAll(".gallery-item, .shop-photo-item, .rate-item, .service-chip, .owner-card").forEach((el) => {
      attachTilt(el, 5);
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    bindAll();

    const observeTargets = [
      { id: "queueList", sel: ".queue-row" },
      { id: "galleryGrid", sel: ".gallery-item" },
      { id: "shopPhotosGrid", sel: ".shop-photo-item" },
      { id: "ratesGrid", sel: ".rate-item" },
      { id: "serviceOptionsGrid", sel: ".service-chip" },
      { id: "adminQueueList", sel: ".admin-queue-item" }
    ];

    observeTargets.forEach(({ id, sel }) => {
      const node = document.getElementById(id);
      if (!node) return;
      applyStagger(node, sel);
      const obs = new MutationObserver(() => {
        applyStagger(node, sel);
        bindAll();
      });
      obs.observe(node, { childList: true });
    });
  });
})();
