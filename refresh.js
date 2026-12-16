// Lightweight header auto-hide on scroll, stone-drop trigger, and interactive UI
const reduceMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)",
).matches;

// 1. Header hides cleanly when scrolling down, appears at top
const siteHeaderEl = document.getElementById("siteHeader");
if (siteHeaderEl && document.body.dataset.page === "landing") {
  let ticking = false;
  const syncHeader = () => {
    const y = window.scrollY;
    siteHeaderEl.classList.toggle("is-hidden", y > 68);
    ticking = false;
  };
  window.addEventListener(
    "scroll",
    () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(syncHeader);
      }
    },
    { passive: true },
  );
  syncHeader();
}

// 2. Heavy-stone K+ drop triggered when user scrolls down (or emblem enters lower hero)
const dropStage = document.getElementById("stoneDropStage");
if (dropStage) {
  if (reduceMotion) {
    dropStage.classList.add("is-dropped");
  } else {
    let hasDropped = false;
    const triggerDrop = () => {
      if (hasDropped) return;
      hasDropped = true;
      dropStage.classList.add("is-dropped");
    };
    const onScrollDrop = () => {
      if (window.scrollY > 36) {
        triggerDrop();
        window.removeEventListener("scroll", onScrollDrop);
      }
    };
    window.addEventListener("scroll", onScrollDrop, { passive: true });
    if ("IntersectionObserver" in window) {
      const obs = new IntersectionObserver(
        (entries) => {
          entries.forEach((e) => {
            if (e.isIntersecting && window.scrollY > 20) {
              triggerDrop();
              obs.disconnect();
            }
          });
        },
        { threshold: 0.25 },
      );
      obs.observe(dropStage);
    }
  }
}

// 3. Gamemode module chip switching
document.querySelectorAll("[data-combat-card]").forEach((card) => {
  const video = card.querySelector("[data-mode-video]");
  card.querySelectorAll("[data-module]").forEach((button) =>
    button.addEventListener("click", () => {
      card.querySelectorAll("[data-module]").forEach((other) => {
        const active = other === button;
        other.classList.toggle("is-active", active);
        other.setAttribute("aria-selected", String(active));
      });
      card.querySelector("[data-active-module]").textContent =
        button.dataset.module;
      card.querySelector("[data-mode-copy]").textContent = button.dataset.copy;

      if (video && button.dataset.clip) {
        const nextClip = button.dataset.clip;
        if (video.getAttribute("src") !== nextClip) {
          video.setAttribute("src", nextClip);
          video.load();
        }
        const playAttempt = video.play();
        if (playAttempt && typeof playAttempt.catch === "function") {
          playAttempt.catch(() => {});
        }
      }
    }),
  );
});

// 4. Sora dashboard "Click to reveal" buttons
document.querySelectorAll("[data-reveal-target]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const id = btn.getAttribute("data-reveal-target");
    const target = id ? document.getElementById(id) : null;
    if (!target) return;
    const blurred = target.classList.toggle("is-blurred");
    btn.textContent = blurred ? "Click to reveal" : "Hide";
  });
});

// 5. Hero ClickGUI style switcher (Round GUI <-> Classic GUI)
const heroGuiImg = document.getElementById("heroGuiImg");
const guiStyleBtns = document.querySelectorAll("[data-gui-style]");
if (heroGuiImg && guiStyleBtns.length > 0) {
  let switchTimer = 0;
  guiStyleBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextSrc = btn.dataset.src;
      if (!nextSrc || heroGuiImg.getAttribute("src") === nextSrc) return;
      guiStyleBtns.forEach((other) => {
        const active = other === btn;
        other.classList.toggle("is-active", active);
        other.setAttribute("aria-selected", String(active));
      });
      if (reduceMotion) {
        heroGuiImg.src = nextSrc;
        heroGuiImg.width = Number(btn.dataset.w || 889);
        heroGuiImg.height = Number(btn.dataset.h || 347);
        heroGuiImg.alt = btn.dataset.alt || heroGuiImg.alt;
        return;
      }
      window.clearTimeout(switchTimer);
      heroGuiImg.classList.add("is-switching");
      switchTimer = window.setTimeout(() => {
        heroGuiImg.onload = () => {
          heroGuiImg.classList.remove("is-switching");
        };
        heroGuiImg.src = nextSrc;
        heroGuiImg.width = Number(btn.dataset.w || 889);
        heroGuiImg.height = Number(btn.dataset.h || 347);
        heroGuiImg.alt = btn.dataset.alt || heroGuiImg.alt;
        if (heroGuiImg.complete) {
          heroGuiImg.classList.remove("is-switching");
        }
      }, 120);
    });
  });
}
