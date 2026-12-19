const KAITY_CONFIG = {
  discordInviteUrl: "https://discord.gg/kaityclient",
  apiBaseUrl: document.querySelector('meta[name="kaity-api-base"]')?.content ||
    "https://oqkprwdgsoyifckjapcr.supabase.co/functions/v1/kaity-api",
};

const SESSION_STORAGE_KEY = "kaity_web_session_v1";
const PROFILE_CACHE_KEY = "kaity_web_profile_cache_v1";

function loadSession() {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.accessToken && parsed?.refreshToken ? parsed : null;
  } catch {
    return null;
  }
}

function saveSession(session) {
  try {
    if (session)
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    else {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
      window.localStorage.removeItem(PROFILE_CACHE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

function loadCachedProfile() {
  try {
    const sess = loadSession();
    const raw = window.localStorage.getItem(PROFILE_CACHE_KEY);
    if (!sess || !raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.data || parsed.rtHead !== sess.refreshToken.slice(0, 16)) {
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

function saveCachedProfile(data) {
  try {
    const sess = loadSession();
    if (!sess || !data) return;
    window.localStorage.setItem(
      PROFILE_CACHE_KEY,
      JSON.stringify({ rtHead: sess.refreshToken.slice(0, 16), data }),
    );
  } catch {
    // Ignore storage errors
  }
}

function parseSupabaseRedirectHash() {
  const hash = window.location.hash || "";
  if (!hash.includes("access_token=")) return null;
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const accessToken = params.get("access_token");
  const refreshToken = params.get("refresh_token");
  const type = params.get("type") || "";
  const expiresIn = Number(params.get("expires_in") || 3600);
  if (!accessToken) return null;
  window.history.replaceState(
    null,
    "",
    window.location.pathname + window.location.search,
  );
  return {
    type,
    session: refreshToken
      ? {
          accessToken,
          refreshToken,
          expiresIn,
          expiresAt: Math.floor(Date.now() / 1000) + expiresIn,
        }
      : null,
    accessToken,
  };
}

async function apiRequest(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (options.token) {
    headers.set("Authorization", `Bearer ${options.token}`);
  }
  const resp = await fetch(`${KAITY_CONFIG.apiBaseUrl}${path}`, {
    ...options,
    headers,
  });
  const data = await resp.json().catch(() => ({}));
  return { ok: resp.ok, status: resp.status, data };
}

async function ensureAccessToken() {
  const sess = loadSession();
  if (!sess) return null;
  const now = Math.floor(Date.now() / 1000);
  if (sess.expiresAt && sess.expiresAt - now > 60) {
    return sess.accessToken;
  }
  const res = await apiRequest("/api/v1/web/auth/refresh", {
    method: "POST",
    body: JSON.stringify({ refreshToken: sess.refreshToken }),
  });
  if (!res.ok || !res.data?.session?.accessToken) {
    saveSession(null);
    return null;
  }
  saveSession(res.data.session);
  return res.data.session.accessToken;
}

function showBanner(el, message, tone = "") {
  if (!el) return;
  if (!message) {
    el.setAttribute("hidden", "");
    el.textContent = "";
    el.className = "status-banner";
    return;
  }
  el.textContent = message;
  el.className = "status-banner" + (tone ? ` is-${tone}` : "");
  el.removeAttribute("hidden");
}

function bindDiscordLinks() {
  document.querySelectorAll("[data-discord-link]").forEach((el) => {
    el.setAttribute("href", KAITY_CONFIG.discordInviteUrl);
    el.setAttribute("target", "_blank");
    el.setAttribute("rel", "noopener noreferrer");
  });
}

/* =========================================================
   LANDING PAGE CONTROLLER
   ========================================================= */
function initLandingPage() {
  bindDiscordLinks();

  const session = loadSession();
  const headerAuthLink = document.getElementById("headerAuthLink");
  const headerPrimaryBtn = document.getElementById("headerPrimaryBtn");
  const heroAuthBtn = document.getElementById("heroAuthBtn");
  const mobileAuthLink = document.getElementById("mobileAuthLink");
  const mobileDashLink = document.getElementById("mobileDashLink");

  if (session) {
    if (headerAuthLink) {
      headerAuthLink.textContent = "Dashboard";
      headerAuthLink.setAttribute("href", "./dashboard.html");
    }
    if (headerPrimaryBtn) {
      headerPrimaryBtn.textContent = "Download";
      headerPrimaryBtn.setAttribute("href", "./dashboard.html");
    }
    if (heroAuthBtn) {
      heroAuthBtn.textContent = "Open dashboard";
      heroAuthBtn.setAttribute("href", "./dashboard.html");
    }
    if (mobileAuthLink) mobileAuthLink.setAttribute("hidden", "");
    if (mobileDashLink) mobileDashLink.removeAttribute("hidden");
  }

  // Mobile menu
  const menuBtn = document.getElementById("mobileMenuBtn");
  const drawer = document.getElementById("mobileDrawer");
  if (menuBtn && drawer) {
    menuBtn.addEventListener("click", () => {
      const open = drawer.hasAttribute("hidden");
      if (open) drawer.removeAttribute("hidden");
      else drawer.setAttribute("hidden", "");
      menuBtn.setAttribute("aria-expanded", String(open));
    });
    drawer.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        drawer.setAttribute("hidden", "");
        menuBtn.setAttribute("aria-expanded", "false");
      });
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !drawer.hasAttribute("hidden")) {
        drawer.setAttribute("hidden", "");
        menuBtn.setAttribute("aria-expanded", "false");
      }
    });
  }

  // Trailer mute toggle
  const video = document.getElementById("heroTrailer");
  const muteBtn = document.getElementById("videoMuteBtn");
  const muteText = document.getElementById("videoMuteText");
  const muteIcon = document.getElementById("videoMuteIcon");
  if (video && muteBtn && muteText && muteIcon) {
    muteBtn.addEventListener("click", () => {
      video.muted = !video.muted;
      muteText.textContent = video.muted ? "Unmute" : "Mute";
      muteBtn.setAttribute(
        "aria-label",
        video.muted ? "Unmute preview" : "Mute preview",
      );
      muteIcon.innerHTML = video.muted
        ? '<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M22 9l-6 6M16 9l6 6"/>'
        : '<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/>';
    });
  }

  // Sticky header border & floating pill nav state
  const siteHeader = document.getElementById("siteHeader");
  const pillLinks = Array.from(document.querySelectorAll("[data-pill-nav]"));
  const pillTargets = pillLinks
    .map((link) => ({
      link,
      target: document.getElementById(link.getAttribute("data-pill-nav") || ""),
    }))
    .filter((item) => item.target)
    .sort((a, b) => a.target.offsetTop - b.target.offsetTop);

  function updateHeaderAndPill() {
    if (siteHeader)
      siteHeader.classList.toggle("is-scrolled", window.scrollY > 12);
    if (pillTargets.length) {
      let current = pillTargets[0].link;
      const offset = window.scrollY + 180;
      pillTargets.forEach(({ link, target }) => {
        if (target.offsetTop <= offset) current = link;
      });
      pillLinks.forEach((l) => l.classList.toggle("is-active", l === current));
    }
  }
  window.addEventListener("scroll", updateHeaderAndPill, { passive: true });
  pillLinks.forEach((link) => {
    link.addEventListener("click", () => {
      pillLinks.forEach((l) => l.classList.toggle("is-active", l === link));
    });
  });
  updateHeaderAndPill();

  // FAQ accordion
  document.querySelectorAll(".faq-item").forEach((item) => {
    const trigger = item.querySelector(".faq-trigger");
    const answer = item.querySelector(".faq-answer");
    if (!trigger || !answer) return;
    trigger.addEventListener("click", () => {
      const open = item.classList.toggle("is-open");
      trigger.setAttribute("aria-expanded", String(open));
      if (open) answer.removeAttribute("hidden");
      else answer.setAttribute("hidden", "");
    });
  });

  // Purchase modal
  const modal = document.getElementById("purchaseModal");
  const closeBtn = document.getElementById("purchaseCloseBtn");
  const title = document.getElementById("purchaseTitle");
  const discordBtn = document.getElementById("purchaseDiscordBtn");
  if (discordBtn)
    discordBtn.setAttribute("href", KAITY_CONFIG.discordInviteUrl);

  if (modal && closeBtn) {
    document.querySelectorAll(".purchase-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const plan = btn.getAttribute("data-plan") || "Lifetime";
        const price = btn.getAttribute("data-price") || "$15";
        if (title) title.textContent = `${plan} \u2014 ${price}`;
        if (modal instanceof HTMLDialogElement) modal.showModal();
        else modal.removeAttribute("hidden");
      });
    });
    const closePurchase = () => {
      if (modal instanceof HTMLDialogElement) modal.close();
      else modal.setAttribute("hidden", "");
    };
    closeBtn.addEventListener("click", closePurchase);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closePurchase();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closePurchase();
    });
  }
}

/* =========================================================
   LOGIN & REGISTRATION PAGE CONTROLLER
   ========================================================= */
function initLoginPage() {
  const hashRedirect = parseSupabaseRedirectHash();
  let recoveryToken = null;
  if (hashRedirect) {
    if (hashRedirect.type === "recovery") {
      recoveryToken = hashRedirect.accessToken;
    } else if (hashRedirect.session) {
      saveSession(hashRedirect.session);
      window.location.replace("./dashboard.html");
      return;
    }
  }

  if (!recoveryToken && loadSession()) {
    window.location.replace("./dashboard.html");
    return;
  }

  const heading = document.getElementById("authHeading");
  const subtitle = document.getElementById("authSubtitle");
  const statusEl = document.getElementById("authStatus");
  const footer = document.getElementById("authFooter");
  const footerPrompt = document.getElementById("authFooterPrompt");
  const switchBtn = document.getElementById("authSwitchModeBtn");

  const loginForm = document.getElementById("loginForm");
  const signupForm = document.getElementById("signupForm");
  const verifyForm = document.getElementById("verifyForm");
  const forgotForm = document.getElementById("forgotForm");
  const resetPasswordForm = document.getElementById("resetPasswordForm");

  let activeMode = "login";
  let pendingEmail = "";

  function setView(mode, extraEmail = "") {
    activeMode = mode;
    [loginForm, signupForm, verifyForm, forgotForm, resetPasswordForm].forEach(
      (f) => {
        if (f) f.setAttribute("hidden", "");
      },
    );
    showBanner(statusEl, "");

    if (mode === "login") {
      if (heading) heading.textContent = "Welcome to Kaity Client";
      if (subtitle) subtitle.textContent = "Login to manage your licenses";
      if (loginForm) loginForm.removeAttribute("hidden");
      if (footer) footer.removeAttribute("hidden");
      if (footerPrompt) footerPrompt.textContent = "Don't have an account?";
      if (switchBtn) switchBtn.textContent = "Create one";
    } else if (mode === "signup") {
      if (heading) heading.textContent = "Create your account";
      if (subtitle) subtitle.textContent = "A few details. Then you’re in.";
      if (signupForm) signupForm.removeAttribute("hidden");
      if (footer) footer.removeAttribute("hidden");
      if (footerPrompt) footerPrompt.textContent = "Already have an account?";
      if (switchBtn) switchBtn.textContent = "Sign in";
    } else if (mode === "verify") {
      pendingEmail = extraEmail || pendingEmail;
      if (heading) heading.textContent = "Verify your email";
      if (subtitle)
        subtitle.textContent = `Enter the code sent to ${pendingEmail}.`;
      if (verifyForm) verifyForm.removeAttribute("hidden");
      if (footer) footer.setAttribute("hidden", "");
      document.getElementById("verifyCodeInput")?.focus();
    } else if (mode === "forgot") {
      if (heading) heading.textContent = "Reset password";
      if (subtitle)
        subtitle.textContent =
          "Enter your email and we will send recovery instructions.";
      if (forgotForm) forgotForm.removeAttribute("hidden");
      if (footer) footer.removeAttribute("hidden");
      if (footerPrompt) footerPrompt.textContent = "Remembered your password?";
      if (switchBtn) switchBtn.textContent = "Back to sign in";
    } else if (mode === "reset") {
      if (heading) heading.textContent = "Set new password";
      if (subtitle)
        subtitle.textContent =
          "Choose a strong password for your Kaity Client account.";
      if (resetPasswordForm) resetPasswordForm.removeAttribute("hidden");
      if (footer) footer.setAttribute("hidden", "");
    }
  }

  // Password visibility toggles
  document.querySelectorAll("[data-toggle-pw]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-toggle-pw");
      const input = targetId ? document.getElementById(targetId) : null;
      if (!input) return;
      const reveal = input.type === "password";
      input.type = reveal ? "text" : "password";
      btn.setAttribute(
        "aria-label",
        reveal ? "Hide password" : "Show password",
      );
      btn.setAttribute("aria-pressed", String(reveal));
      btn.innerHTML = reveal
        ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.9 10.9 0 0 1 12 19c-6.5 0-10-7-10-7a18.5 18.5 0 0 1 5.06-5.94"/><path d="M9.9 4.24A10.4 10.4 0 0 1 12 4c6.5 0 10 7 10 7a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>'
        : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>';
    });
  });

  if (switchBtn) {
    switchBtn.addEventListener("click", () => {
      setView(activeMode === "login" ? "signup" : "login");
    });
  }
  document
    .getElementById("openForgotBtn")
    ?.addEventListener("click", () => setView("forgot"));
  document
    .getElementById("verifyBackBtn")
    ?.addEventListener("click", () => setView("signup"));

  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const identifier =
        document.getElementById("loginIdentifier")?.value.trim() || "";
      const password = document.getElementById("loginPassword")?.value || "";
      if (!identifier || !password) {
        showBanner(
          statusEl,
          "Enter your email or username and password.",
          "error",
        );
        return;
      }
      const btn = document.getElementById("loginSubmitBtn");
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Signing in...";
      }
      try {
        const res = await apiRequest("/api/v1/web/auth/login", {
          method: "POST",
          body: JSON.stringify({ identifier, password }),
        });
        if (!res.ok) {
          if (res.data?.code === "EMAIL_NOT_CONFIRMED" && res.data?.email) {
            setView("verify", res.data.email);
            showBanner(
              statusEl,
              res.data.message ||
                "Enter the verification code sent to your email.",
            );
            return;
          }
          showBanner(
            statusEl,
            res.data?.message || "Unable to sign in.",
            "error",
          );
          return;
        }
        saveSession(res.data.session);
        window.location.replace("./dashboard.html");
      } catch {
        showBanner(statusEl, "Network error. Please try again.", "error");
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.textContent = "Sign in";
        }
      }
    });
  }

  if (signupForm) {
    signupForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const username =
        document.getElementById("signupUsername")?.value.trim() || "";
      const email = document.getElementById("signupEmail")?.value.trim() || "";
      const password = document.getElementById("signupPassword")?.value || "";
      if (!username || !email || password.length < 8) {
        showBanner(
          statusEl,
          "Provide a valid username, email, and an 8+ character password.",
          "error",
        );
        return;
      }
      const btn = document.getElementById("signupSubmitBtn");
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Sending code...";
      }
      try {
        const res = await apiRequest("/api/v1/web/auth/signup", {
          method: "POST",
          body: JSON.stringify({ username, email, password }),
        });
        if (!res.ok) {
          showBanner(
            statusEl,
            res.data?.message || "Unable to create account.",
            "error",
          );
          return;
        }
        if (res.data?.requiresVerification) {
          setView("verify", res.data.email || email);
          showBanner(
            statusEl,
            `Verification email sent to ${res.data.email || email}.`,
            "ok",
          );
          return;
        }
        if (res.data?.session) {
          saveSession(res.data.session);
          window.location.replace("./dashboard.html");
        }
      } catch {
        showBanner(statusEl, "Network error. Please try again.", "error");
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.textContent = "Send verification code";
        }
      }
    });
  }

  if (verifyForm) {
    verifyForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const token =
        document.getElementById("verifyCodeInput")?.value.trim() || "";
      if (!pendingEmail || !token) {
        showBanner(statusEl, "Enter the code sent to your email.", "error");
        return;
      }
      const btn = document.getElementById("verifySubmitBtn");
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Verifying...";
      }
      try {
        const res = await apiRequest("/api/v1/web/auth/verify", {
          method: "POST",
          body: JSON.stringify({ email: pendingEmail, token }),
        });
        if (!res.ok || !res.data?.session) {
          showBanner(
            statusEl,
            res.data?.message || "Invalid or expired code.",
            "error",
          );
          return;
        }
        saveSession(res.data.session);
        window.location.replace("./dashboard.html");
      } catch {
        showBanner(statusEl, "Network error. Please try again.", "error");
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.textContent = "Verify email";
        }
      }
    });
  }

  document
    .getElementById("resendCodeBtn")
    ?.addEventListener("click", async (e) => {
      if (!pendingEmail) return;
      const btn = e.currentTarget;
      btn.disabled = true;
      try {
        const res = await apiRequest("/api/v1/web/auth/resend", {
          method: "POST",
          body: JSON.stringify({ email: pendingEmail }),
        });
        showBanner(
          statusEl,
          res.data?.message || "Verification email resent.",
          res.ok ? "ok" : "error",
        );
      } catch {
        showBanner(statusEl, "Network error. Please try again.", "error");
      } finally {
        setTimeout(() => {
          btn.disabled = false;
        }, 3000);
      }
    });

  if (forgotForm) {
    forgotForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("forgotEmail")?.value.trim() || "";
      if (!email) {
        showBanner(statusEl, "Enter your account email.", "error");
        return;
      }
      const btn = document.getElementById("forgotSubmitBtn");
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Sending...";
      }
      try {
        const redirectTo = `${window.location.origin}${window.location.pathname}`;
        const res = await apiRequest("/api/v1/web/auth/forgot", {
          method: "POST",
          body: JSON.stringify({ email, redirectTo }),
        });
        showBanner(
          statusEl,
          res.data?.message || "Recovery instructions sent.",
          res.ok ? "ok" : "error",
        );
      } catch {
        showBanner(statusEl, "Network error. Please try again.", "error");
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.textContent = "Send reset link";
        }
      }
    });
  }

  if (resetPasswordForm) {
    resetPasswordForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const password = document.getElementById("newPasswordInput")?.value || "";
      if (password.length < 8 || !recoveryToken) {
        showBanner(
          statusEl,
          "Enter a password of at least 8 characters.",
          "error",
        );
        return;
      }
      const btn = document.getElementById("resetPasswordBtn");
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Updating...";
      }
      try {
        const res = await apiRequest("/api/v1/web/auth/reset-password", {
          method: "POST",
          token: recoveryToken,
          body: JSON.stringify({ password }),
        });
        if (!res.ok) {
          showBanner(
            statusEl,
            res.data?.message || "Unable to reset password.",
            "error",
          );
          return;
        }
        recoveryToken = null;
        setView("login");
        showBanner(
          statusEl,
          "Password updated. Sign in with your new password.",
          "ok",
        );
      } catch {
        showBanner(statusEl, "Network error. Please try again.", "error");
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.textContent = "Update password";
        }
      }
    });
  }

  const urlMode = new URLSearchParams(window.location.search).get("mode");
  if (recoveryToken) setView("reset");
  else if (urlMode === "signup") setView("signup");
  else setView("login");
}

/* =========================================================
   CUSTOMER DASHBOARD CONTROLLER
   ========================================================= */
function initDashboardPage() {
  bindDiscordLinks();

  if (!loadSession()) {
    window.location.replace("./login.html");
    return;
  }

  let profileData = null;
  let currentTab = "overview";
  const dashStatus = document.getElementById("dashStatus");
  const accountDropdown = document.getElementById("accountDropdown");
  const accountTrigger = document.getElementById("accountMenuTrigger");
  const mobileDrawer = document.getElementById("dashMobileDrawer");
  const mobileMenuBtn = document.getElementById("dashMobileMenuBtn");
  const gateTopbar = document.getElementById("gateTopbar");
  const dashNavEl = document.getElementById("dashPillNav");
  const gateProductStep = document.getElementById("gateProductStep");
  const gateKeyStep = document.getElementById("gateKeyStep");
  const gateNotice = document.getElementById("gateNotice");

  function openGateStep(step) {
    if (!gateProductStep || !gateKeyStep) return;
    const showKey = step === "key";
    gateProductStep.hidden = showKey;
    gateKeyStep.hidden = !showKey;
    if (gateNotice) gateNotice.hidden = true;
    showBanner(dashStatus, "");
    if (showKey) {
      window.setTimeout(() => document.getElementById("redeemKeyInput")?.focus(), 40);
    }
  }

  document.getElementById("gateSelectClient")?.addEventListener("click", () => {
    openGateStep("key");
  });
  document.getElementById("gateBackBtn")?.addEventListener("click", () => {
    openGateStep("select");
  });
  document.getElementById("gateSelectInjection")?.addEventListener("click", () => {
    if (!gateNotice) return;
    gateNotice.textContent =
      "Kaity Injection is currently in development. Select Kaity Client to enter your key.";
    gateNotice.hidden = false;
  });
  document.getElementById("gateLogoutBtn")?.addEventListener("click", () => {
    saveSession(null);
    window.location.replace("./login.html");
  });

  function setTab(tabName) {
    currentTab = tabName;
    const needsKey = !profileData?.hasActiveLicense || !profileData?.license;
    if (gateTopbar) gateTopbar.hidden = !needsKey;
    if (dashNavEl) dashNavEl.hidden = needsKey;
    const activationEl = document.getElementById("activationPanel");
    if (activationEl) activationEl.hidden = !needsKey;
    const unlockedEl = document.getElementById("unlockedDashWrap");
    if (unlockedEl) unlockedEl.hidden = needsKey;
    document.querySelectorAll("[data-dash-panel]").forEach((panel) => {
      const visible = !needsKey && panel.getAttribute("data-dash-panel") === tabName;
      panel.toggleAttribute("hidden", !visible);
      if (visible) panel.classList.add("panel-enter");
    });
    document.querySelectorAll("[data-dash-tab]").forEach((btn) => {
      btn.classList.toggle(
        "is-active",
        btn.getAttribute("data-dash-tab") === tabName,
      );
    });
    if (mobileDrawer && mobileMenuBtn) {
      mobileDrawer.setAttribute("hidden", "");
      mobileMenuBtn.setAttribute("aria-expanded", "false");
    }
  }

  document.querySelectorAll("[data-dash-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      setTab(btn.getAttribute("data-dash-tab") || "overview");
    });
  });

  document.querySelectorAll("[data-jump-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-jump-tab");
      if (target) setTab(target);
    });
  });

  if (mobileMenuBtn && mobileDrawer) {
    mobileMenuBtn.addEventListener("click", () => {
      const open = mobileDrawer.hasAttribute("hidden");
      if (open) mobileDrawer.removeAttribute("hidden");
      else mobileDrawer.setAttribute("hidden", "");
      mobileMenuBtn.setAttribute("aria-expanded", String(open));
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !mobileDrawer.hasAttribute("hidden")) {
        mobileDrawer.setAttribute("hidden", "");
        mobileMenuBtn.setAttribute("aria-expanded", "false");
      }
    });
  }

  if (accountTrigger && accountDropdown) {
    accountTrigger.addEventListener("click", () => {
      const open = accountDropdown.hasAttribute("hidden");
      if (open) accountDropdown.removeAttribute("hidden");
      else accountDropdown.setAttribute("hidden", "");
      accountTrigger.setAttribute("aria-expanded", String(open));
    });
    document.addEventListener("click", (e) => {
      if (
        !accountTrigger.contains(e.target) &&
        !accountDropdown.contains(e.target)
      ) {
        accountDropdown.setAttribute("hidden", "");
        accountTrigger.setAttribute("aria-expanded", "false");
      }
    });
  }

  function setElText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function signOut() {
    saveSession(null);
    window.location.replace("./login.html");
  }
  document.getElementById("logoutBtn")?.addEventListener("click", signOut);
  document
    .getElementById("mobileLogoutBtn")
    ?.addEventListener("click", signOut);
  document
    .getElementById("sidebarLogoutBtn")
    ?.addEventListener("click", signOut);

  function renderProfile(data) {
    profileData = data;
    const manualDistribution = data.distribution?.manual === true;
    document.getElementById("discordLinkPanel").hidden = !manualDistribution;
    document.getElementById("bundleControls").disabled = !manualDistribution;
    document.getElementById("bundleAvailability").hidden = manualDistribution;
    document.getElementById("deviceForm").hidden = !manualDistribution;
    document.getElementById("manualDeviceHelp").hidden = !manualDistribution;
    document.getElementById("legacyResetHwidBtn").hidden = manualDistribution;
    const standalone = document.getElementById("legacyDownload");
    standalone.hidden = manualDistribution && data.distribution.standalone === false;
    if (!manualDistribution) standalone.open = true;
    const registrarUrl = data?.distribution?.registrationUtilityUrl;
    const registrar = document.getElementById("registrarDownload");
    document.getElementById("registrarHelp").hidden = !manualDistribution || !registrarUrl?.startsWith("https://");
    if (registrarUrl?.startsWith("https://")) registrar.href = registrarUrl;
    else registrar.removeAttribute("href");
    saveCachedProfile(data);
    const uname = data.user?.username || "Customer";
    const email = data.user?.email || "";
    const isActive = Boolean(data.hasActiveLicense && data.license);
    const lic = data.license;
    const dashLoadEl = document.getElementById("dashboardLoading");
    if (dashLoadEl) dashLoadEl.hidden = true;
    document.body.classList.toggle("needs-activation", !isActive);
    setTab(currentTab);
    const access = document.getElementById("productAccessStatus");
    if (access) {
      access.textContent = isActive ? "Active license" : "License required";
      access.classList.toggle("is-active", isActive);
    }
    const productAction = document.getElementById("overviewPrimaryBtn");
    if (productAction) productAction.hidden = !isActive;
    const rel = data.activeRelease;

    setElText("sidebarAvatar", uname.slice(0, 1).toUpperCase());
    setElText("sidebarUsername", uname);
    setElText("dropdownUsername", uname);
    setElText("ovAccountHandle", uname);
    setElText("sidebarEmail", email);
    setElText("mobileAccountLabel", uname);
    setElText("gateUserPill", uname);
    const topBadge = document.getElementById("dashTopBadge");
    if (topBadge) {
      topBadge.innerHTML = isActive
        ? "<i></i> ACTIVE"
        : "<i></i> UNBOUND";
    }
    setElText("welcomeLine", uname);

    setElText("accUsername", uname);
    setElText("accEmail", email || "—");
    setElText(
      "accStatus",
      data.user?.status === "active"
        ? "Active"
        : data.user?.status || "Unknown",
    );

    const ovBadge = document.getElementById("ovStatusBadge");
    if (ovBadge) {
      ovBadge.textContent = isActive ? "Active" : "No active license";
      ovBadge.classList.toggle("is-active", isActive);
    }

    if (isActive && lic) {
      const planLabel = `${String(lic.planType || "Active").replace(/^./, (c) => c.toUpperCase())}`;
      setElText("ovPlan", planLabel);
      setElText("ovMaskedKey", lic.maskedKey || "—");
      setElText(
        "ovExpires",
        lic.expiresAt
          ? new Date(lic.expiresAt).toLocaleDateString(undefined, {
              year: "numeric",
              month: "short",
              day: "numeric",
            })
          : "Never (Lifetime)",
      );
      const expBar = document.getElementById("ovExpiresBar");
      if (expBar) {
        expBar.textContent = lic.expiresAt
          ? `● ${planLabel.toUpperCase()} — EXPIRES ${new Date(lic.expiresAt).toLocaleDateString().toUpperCase()}`
          : `● ${planLabel.toUpperCase()} ACCESS — NEVER EXPIRES`;
      }

      const binds = Array.isArray(lic.boundDevices) ? lic.boundDevices : [];
      const hwidText =
        binds.length > 0
          ? `${binds[0].hwidDisplay} (${binds.length}/${lic.maxDevices || 1})`
          : "Awaiting first launch";
      setElText("ovDevice", hwidText);
      setElText("ovBindingState", binds.length > 0 ? "Bound" : "Unbound");
      setElText("accHwid", hwidText);

      setElText("primaryActionHeading", `${planLabel} access`);
      setElText(
        "primaryActionSub",
        rel
          ? `Active ${planLabel.toLowerCase()} license · Version ${rel.version} · Minecraft ${rel.minecraftVersion}`
          : `Active ${planLabel.toLowerCase()} license · Ready to download`,
      );
      setElText("overviewPrimaryBtn", "Open Downloads");
      const dateLabel = (value) => value ? new Date(value).toLocaleString() : "—";
      setElText("deviceStatus", binds.length ? "Registered" : "Not registered");
      setElText("deviceStatusPill", binds.length ? "REGISTERED" : "NOT REGISTERED");
      setElText("deviceHwidSummary", binds.length ? `${binds[0].hwidDisplay} is authorized for this account.` : "Not registered yet. Register from your Minecraft log or utility.");
      setElText("deviceRegisteredAt", dateLabel(binds[0]?.boundAt));
      setElText("deviceAuthenticatedAt", dateLabel(lic.lastAuthAt));
      const nextReset = profileData?.distribution?.resetAvailableAt;
      setElText("deviceCooldown", manualDistribution
        ? (nextReset && Date.parse(nextReset) > Date.now() ? `Until ${dateLabel(nextReset)}` : "Ready")
        : "Shown when requesting a reset");

      setElText("dlArtifactName", `KaityClient-${uname}.jar`);
      setElText(
        "dlArtifactMeta",
        rel
          ? `Version ${rel.version} · Personalized single-use manifest`
          : "Ready to build and download",
      );
      const redeemSec = document.getElementById("redeemSection");
      if (redeemSec) redeemSec.setAttribute("hidden", "");
      const dlBtn = document.getElementById("downloadClientBtn");
      if (dlBtn) dlBtn.disabled = false;
    } else {
      setElText("ovPlan", "None");
      setElText("ovMaskedKey", "None");
      setElText("ovExpires", "—");
      setElText("ovDevice", "Unbound");
      setElText("accHwid", "No active license");

      setElText("primaryActionHeading", "No active license");
      setElText("primaryActionSub", "Add your key to unlock Kaity.");
      setElText("overviewPrimaryBtn", "Redeem key");

      setElText("dlArtifactName", "License required");
      setElText("dlArtifactMeta", "Activate a key in Dashboard to download Kaity.");
      const redeemSec = document.getElementById("redeemSection");
      if (redeemSec) redeemSec.removeAttribute("hidden");
      const dlBtn = document.getElementById("downloadClientBtn");
      if (dlBtn) dlBtn.disabled = true;
    }

    if (rel) {
      setElText("ovRelease", `${rel.version} (Minecraft ${rel.minecraftVersion})`);
      setElText("updTitle", `Kaity Client ${rel.version}`);
      setElText(
        "updDate",
        rel.publishedAt
          ? new Date(rel.publishedAt).toLocaleDateString(undefined, {
              year: "numeric",
              month: "short",
              day: "numeric",
            })
          : "",
      );
      setElText(
        "updChangelog",
        rel.changelog || "Approved Fabric 1.21.11 client release.",
      );
      setElText(
        "updMetaBadge",
        `Minecraft ${rel.minecraftVersion} · Fabric ${rel.fabricLoaderVersion}`,
      );
    } else {
      setElText("ovRelease", "Unavailable");
    }
  }

  async function refreshProfile() {
    const token = await ensureAccessToken();
    if (!token) {
      signOut();
      return;
    }
    const res = await apiRequest("/api/v1/web/me", { token });
    if (res.status === 401) {
      signOut();
      return;
    }
    if (!res.ok || !res.data?.ok) {
      showBanner(
        dashStatus,
        res.data?.message || "Unable to load account details.",
        "error",
      );
      return;
    }
    renderProfile(res.data);
  }

  async function triggerDownload(sourceBtn) {
    if (!profileData?.hasActiveLicense) {
      setTab("overview");
      document.getElementById("redeemKeyInput")?.focus();
      return;
    }
    const token = await ensureAccessToken();
    if (!token) {
      signOut();
      return;
    }
    const origText = sourceBtn.textContent;
    sourceBtn.disabled = true;
    sourceBtn.textContent = "Preparing...";
    showBanner(dashStatus, "");
    try {
      const res = await apiRequest("/api/v1/web/download", {
        method: "POST",
        token,
        body: JSON.stringify({}),
      });
      if (!res.ok || !res.data?.downloadUrl) {
        showBanner(
          dashStatus,
          res.data?.message || "Unable to prepare client download.",
          "error",
        );
        return;
      }
      document.getElementById("dlFileBadge").textContent =
        res.data.fileName || "KaityClient.jar";
      document.getElementById("dlShaBadge").textContent =
        res.data.sha256 || "verified";
      const direct = document.getElementById("dlDirectLink");
      direct.setAttribute("href", res.data.downloadUrl);
      direct.setAttribute("download", res.data.fileName || "KaityClient.jar");
      document.getElementById("downloadResultBox").removeAttribute("hidden");
      showBanner(dashStatus, `Download started: ${res.data.fileName}`, "ok");

      const a = document.createElement("a");
      a.href = res.data.downloadUrl;
      a.download = res.data.fileName || "KaityClient.jar";
      a.rel = "noopener noreferrer";
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch {
      showBanner(
        dashStatus,
        "Network error while preparing download.",
        "error",
      );
    } finally {
      sourceBtn.disabled = false;
      sourceBtn.textContent = origText;
    }
  }

  document
    .getElementById("overviewPrimaryBtn")
    ?.addEventListener("click", (e) => {
      if (profileData?.hasActiveLicense) setTab("download");
      else {
        setTab("overview");
        document.getElementById("redeemKeyInput")?.focus();
      }
    });
  document
    .getElementById("downloadClientBtn")
    ?.addEventListener("click", (e) => triggerDownload(e.currentTarget));

  document
    .getElementById("redeemForm")
    ?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const input = document.getElementById("redeemKeyInput");
      const btn = document.getElementById("redeemSubmitBtn");
      const key = input?.value.trim().toUpperCase() || "";
      if (!key) return;

      const token = await ensureAccessToken();
      if (!token) {
        signOut();
        return;
      }
      btn.disabled = true;
      btn.textContent = "Redeeming...";
      try {
        const res = await apiRequest("/api/v1/web/redeem", {
          method: "POST",
          token,
          body: JSON.stringify({ key }),
        });
        if (!res.ok || !res.data?.ok) {
          showBanner(
            dashStatus,
            res.data?.message || "Unable to redeem license key.",
            "error",
          );
          return;
        }
        if (input) input.value = "";
        showBanner(dashStatus, "License key redeemed successfully.", "ok");
        await refreshProfile();
      } catch {
        showBanner(
          dashStatus,
          "Network error while redeeming license.",
          "error",
        );
      } finally {
        btn.disabled = false;
        btn.textContent = "Activate & open dashboard ↗";
      }
    });

  document
    .getElementById("accRefreshBtn")
    ?.addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      await refreshProfile();
      showBanner(dashStatus, "Account status refreshed.", "ok");
      btn.disabled = false;
    });

  initDistributionForms(refreshProfile, signOut);

  const cachedProfile = loadCachedProfile();
  if (cachedProfile) {
    renderProfile(cachedProfile);
  }
  refreshProfile();
}

function initDistributionForms(refreshProfile, signOut) {
  const byId = (id) => document.getElementById(id);
  const feedback = (element, message, error = false) => {
    element.textContent = message;
    element.dataset.error = String(error);
  };
  const input = byId("bundleMod");
  const controls = byId("bundleControls");
  const drop = byId("bundleDrop");
  const builder = byId("bundleBuild");
  const save = byId("bundleSave");
  const remove = byId("bundleRemove");
  const bundleResult = byId("bundleFeedback");
  byId("discordLinkForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const control = event.submitter;
    const input = byId("discordLinkCode");
    const output = byId("discordLinkFeedback");
    control.disabled = true;
    try {
      const token = await ensureAccessToken();
      if (!token) return signOut();
      const result = await apiRequest("/api/v1/web/link-discord", {
        token, method: "POST", body: JSON.stringify({ code: input.value.trim() }),
      });
      feedback(output, result.data.message || "Could not link the account.", !result.ok);
      if (result.ok) { input.value = ""; await refreshProfile(); }
    } catch {
      feedback(output, "Unable to reach Kaity. Try again later.", true);
    } finally {
      control.disabled = false;
    }
  });
  let file;
  let busy = false;
  function selectFile(selected) {
    if (busy || controls.disabled) return;
    file = null;
    save.hidden = true;
    save.removeAttribute("href");
    builder.disabled = true;
    byId("bundleFile").hidden = true;
    feedback(bundleResult, "");
    if (!selected) return;
    if (!/\.jar$/i.test(selected.name) || selected.size < 1 || selected.size > 64 * 1024 * 1024) {
      input.value = "";
      feedback(bundleResult, "Choose a .jar file no larger than 64 MB.", true);
      return;
    }
    file = selected;
    byId("bundleFilename").textContent = file.name;
    byId("bundleDetails").textContent = `${(file.size / 1024 / 1024).toFixed(2)} MB · Compatibility pending`;
    byId("bundleFile").hidden = false;
    builder.disabled = false;
  }
  input.addEventListener("change", () => selectFile(input.files[0]));
  remove.addEventListener("click", () => { input.value = ""; selectFile(); });
  drop.addEventListener("dragover", (event) => {
    event.preventDefault();
    if (!busy && !controls.disabled) drop.classList.add("is-dragging");
  });
  drop.addEventListener("dragleave", () => drop.classList.remove("is-dragging"));
  drop.addEventListener("drop", (event) => {
    event.preventDefault();
    drop.classList.remove("is-dragging");
    selectFile(event.dataTransfer.files[0]);
  });
  byId("bundleForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!file || busy || controls.disabled) return;
    busy = true;
    builder.disabled = input.disabled = remove.disabled = true;
    save.hidden = true;
    feedback(bundleResult, "Preparing secure upload…");
    try {
      const token = await ensureAccessToken();
      if (!token) return signOut();
      const job = await apiRequest("/api/v1/web/bundle/create", {
        token, method: "POST",
        body: JSON.stringify({ fileName: file.name, size: file.size, minecraftVersion: byId("bundleGameVersion").value, fabricVersion: "0.19.2" }),
      });
      if (!job.ok) return feedback(bundleResult, job.data.message || "Bundle service unavailable.", true);
      feedback(bundleResult, "Uploading and validating your Fabric mod…");
      const workerUrl = new URL(job.data.workerUrl);
      if (workerUrl.protocol !== "https:") throw new Error("Invalid worker URL");
      const result = await fetch(workerUrl, {
        method: "POST", redirect: "error", headers: { Authorization: `Bearer ${job.data.ticket}`, "Content-Type": "application/java-archive" },
        body: file, signal: AbortSignal.timeout(180000),
      });
      if (!result.ok) {
        const error = await result.json().catch(() => ({}));
        if (result.status === 422) byId("bundleDetails").textContent = "Compatibility check failed";
        return feedback(bundleResult, error.message || "Could not process the upload.", true);
      }
      const download = await apiRequest("/api/v1/web/bundle/download", {
        token: await ensureAccessToken(), method: "POST", body: JSON.stringify({ id: job.data.id }),
      });
      if (!download.ok) return feedback(bundleResult, download.data.message || "Could not issue the download link.", true);
      const url = new URL(download.data.downloadUrl);
      if (url.protocol !== "https:" || ![new URL(KAITY_CONFIG.apiBaseUrl).origin, workerUrl.origin].includes(url.origin)) {
        throw new Error("Invalid download URL");
      }
      byId("bundleDetails").textContent = "Compatible with Minecraft 1.21.11 and Fabric 0.19.2";
      save.href = url.href;
      save.download = download.data.fileName;
      save.hidden = false;
      feedback(bundleResult, "Bundle ready. The download link expires in two minutes.");
    } catch {
      feedback(bundleResult, "Upload interrupted. Try preparing the bundle again.", true);
    } finally {
      busy = false;
      builder.disabled = input.disabled = remove.disabled = false;
    }
  });
  byId("deviceForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    await submitDeviceChange(event.submitter?.value === "reset", true);
  });
  byId("legacyResetHwidBtn").addEventListener("click", () => submitDeviceChange(true, false));
  byId("deviceLogInput")?.addEventListener("change", async (event) => {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    const output = byId("deviceFeedback");
    try {
      const text = await file.text();
      const match = text.match(/(?:Registration code|HWID)\s*:\s*(KAITY(?:-[0-9A-HJKMNP-TV-Z]{4}){4})/i);
      if (!match) {
        feedback(output, "No Kaity registration code was found in that log.", true);
        return;
      }
      byId("deviceCode").value = match[1].toUpperCase();
      feedback(output, "Code found. Enter your password and select Register device.");
    } catch {
      feedback(output, "Could not read that log file.", true);
    } finally {
      event.currentTarget.value = "";
    }
  });
  async function submitDeviceChange(reset, manual) {
    if (reset && !window.confirm("Reset this device and revoke its current sessions?")) return;
    const field = byId("devicePassword");
    const output = byId("deviceFeedback");
    const code = byId("deviceCode").value.trim();
    if (!reset && !/^KAITY(?:-[0-9A-HJKMNP-TV-Z]{4}){4}$/i.test(code)) {
      feedback(output, "Enter the complete code from the Kaity log or registration utility.", true);
      byId("deviceCode").focus();
      return;
    }
    byId("deviceRegister").disabled = byId("accResetHwidBtn").disabled = byId("legacyResetHwidBtn").disabled = true;
    feedback(output, manual ? "Confirming your account…" : "Resetting HWID…");
    try {
      const token = await ensureAccessToken();
      if (!token) return signOut();
      const result = await apiRequest(`/api/v1/web/hwid/${reset ? "reset" : "register"}`, {
        token, method: "POST", body: JSON.stringify(manual ? { code, password: field.value } : {}),
      });
      feedback(output, result.data.message || "Device request failed.", !result.ok);
      if (result.ok) {
        byId("deviceCode").value = "";
        await refreshProfile();
      }
    } catch {
      feedback(output, "The request was interrupted. Check device status and retry if needed.", true);
    } finally {
      field.value = "";
      byId("deviceRegister").disabled = byId("accResetHwidBtn").disabled = byId("legacyResetHwidBtn").disabled = false;
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const page = document.body.getAttribute("data-page");
  if (page === "landing") initLandingPage();
  else if (page === "login") initLoginPage();
  else if (page === "dashboard") initDashboardPage();
});
