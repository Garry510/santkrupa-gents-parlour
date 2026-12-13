/**
 * PWA Install Helper + Web Notifications + Audio Chime for Santkrupa Gents Parlour
 */
(function (global) {
  let deferredPrompt = global.__bipEvent || null;
  let audioCtx = null;

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }

  global.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    global.__bipEvent = e;
    global.dispatchEvent(new CustomEvent("parlour-install-ready"));
  });

  function unlockAudio() {
    try {
      const Ctx = global.AudioContext || global.webkitAudioContext;
      if (!Ctx) return null;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    } catch {
      return null;
    }
  }

  function playChime(type = "admin") {
    const ctx = unlockAudio();
    if (!ctx) return;

    const notes = type === "customer" ? [587.33, 783.99, 1046.5] : [659.25, 880];
    const now = ctx.currentTime;
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.22, now + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.38);
    });
  }

  async function requestPermission() {
    unlockAudio();
    if (!("Notification" in global)) return "unsupported";
    if (Notification.permission === "granted") return "granted";
    if (Notification.permission === "denied") return "denied";
    try {
      return await Notification.requestPermission();
    } catch {
      return Notification.permission;
    }
  }

  async function send({ title, body, tag, url = "/", soundType = "admin" }) {
    playChime(soundType);
    if (navigator.vibrate) {
      try {
        navigator.vibrate([220, 100, 220]);
      } catch {}
    }

    if (!("Notification" in global) || Notification.permission !== "granted") {
      return false;
    }

    const options = {
      body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: tag || "santkrupa-alert",
      renotify: true,
      vibrate: [220, 100, 220],
      data: { url }
    };

    try {
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.ready;
        if (reg && reg.showNotification) {
          await reg.showNotification(title, options);
          return true;
        }
      }
      new Notification(title, options);
      return true;
    } catch {
      try {
        new Notification(title, options);
        return true;
      } catch {
        return false;
      }
    }
  }

  function isStandalone() {
    return (
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true
    );
  }

  function init({ installBtn, iosHint, notifyBtn, onNotifyEnabled, onInstallFallback }) {
    // Unlock audio cleanly on first tap anywhere
    document.addEventListener("pointerdown", unlockAudio, { once: true, passive: true });

    const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
    if (global.__bipEvent && !deferredPrompt) {
      deferredPrompt = global.__bipEvent;
    }

    // Android / Desktop PWA Install Prompt + Fallback Guide
    if (installBtn) {
      if (isStandalone()) {
        installBtn.classList.add("hidden");
      } else {
        installBtn.classList.remove("hidden");
      }

      global.addEventListener("parlour-install-ready", () => {
        if (!isStandalone()) {
          installBtn.classList.remove("hidden");
        }
      });

      installBtn.addEventListener("click", async () => {
        const promptEvt = deferredPrompt || global.__bipEvent;
        if (promptEvt) {
          try {
            await promptEvt.prompt();
            const choice = await promptEvt.userChoice;
            if (choice && choice.outcome === "accepted") {
              installBtn.classList.add("hidden");
            }
          } finally {
            deferredPrompt = null;
            global.__bipEvent = null;
          }
        } else if (onInstallFallback) {
          onInstallFallback(isIos);
        }
      });

      window.addEventListener("appinstalled", () => {
        installBtn.classList.add("hidden");
        deferredPrompt = null;
        global.__bipEvent = null;
      });
    }

    // iOS Safari Add-to-Home-Screen instruction
    if (iosHint && !isStandalone()) {
      if (isIos) {
        iosHint.classList.remove("hidden");
      }
    }

    // Notification Permission Button
    if (notifyBtn) {
      const syncBtn = () => {
        if (!("Notification" in global)) {
          notifyBtn.classList.add("hidden");
          return;
        }
        if (Notification.permission === "granted") {
          notifyBtn.textContent = "🔔 अलर्ट सुरू आहेत";
          notifyBtn.classList.add("btn-notify-on");
        } else if (Notification.permission === "denied") {
          notifyBtn.textContent = "🔕 ब्राउझरमधून अलर्ट ब्लॉक आहेत";
        } else {
          notifyBtn.textContent = "🔔 अलर्ट सुरू करा";
        }
      };

      syncBtn();
      notifyBtn.addEventListener("click", async () => {
        const perm = await requestPermission();
        syncBtn();
        if (perm === "granted" && onNotifyEnabled) {
          onNotifyEnabled();
        }
      });
    }
  }

  global.ParlourNotify = {
    init,
    requestPermission,
    playChime,
    send,
    getPermission: () => ("Notification" in global ? Notification.permission : "unsupported")
  };
})(window);
