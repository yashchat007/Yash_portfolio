import "./styles.css";
import { initPalette } from "./palette";
import { initTerminal } from "./terminal";

type NavigatorHints = Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
};

function allowCore(): boolean {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const nav = navigator as NavigatorHints;
  if (nav.connection?.saveData) return false;
  if (typeof nav.deviceMemory === "number" && nav.deviceMemory <= 2) return false;
  return true;
}

function initTheme(): () => void {
  const button = document.querySelector<HTMLButtonElement>("#theme-toggle");
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');

  const apply = (light: boolean) => {
    document.documentElement.classList.toggle("light", light);
    try {
      localStorage.setItem("theme", light ? "light" : "dark");
    } catch {
      /* private mode */
    }
    button?.setAttribute("aria-pressed", light ? "true" : "false");
    button?.setAttribute("aria-label", light ? "Switch to dark theme" : "Switch to light theme");
    if (meta) meta.content = light ? "#f7f7f5" : "#090a0d";
    document.dispatchEvent(new Event("themechange"));
  };

  apply(document.documentElement.classList.contains("light"));
  const toggle = () => apply(!document.documentElement.classList.contains("light"));
  button?.addEventListener("click", toggle);
  return toggle;
}

function initNav(): void {
  const links = [...document.querySelectorAll<HTMLAnchorElement>("[data-nav]")];
  const railLinks = [...document.querySelectorAll<HTMLAnchorElement>(".rail a")];
  const ids = links.map((link) => link.getAttribute("href")?.slice(1)).filter((id): id is string => Boolean(id));
  const sections = ids
    .map((id) => document.getElementById(id))
    .filter((section): section is HTMLElement => section !== null);
  const visible = new Set<string>();
  const mark = () => {
    let current = "";
    for (const id of ids) if (visible.has(id)) current = id;
    for (const link of [...links, ...railLinks]) {
      const id = link.getAttribute("href")?.slice(1);
      if (id && id === current) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
  };
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target.id);
        else visible.delete(entry.target.id);
      }
      mark();
    },
    { rootMargin: "-20% 0px -55% 0px", threshold: 0.01 },
  );
  sections.forEach((section) => observer.observe(section));

  const header = document.querySelector(".site-header");
  const progress = document.querySelector<HTMLElement>("#scroll-progress");
  const ticker = document.querySelector<HTMLElement>(".ticker-track");
  const portrait = document.querySelector<HTMLElement>(".portrait");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let scrollRatio = 0;
  const onScroll = () => {
    const y = window.scrollY;
    header?.classList.toggle("is-scrolled", y > 8);
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    scrollRatio = Math.min(1, Math.max(0, y / max));
    if (progress) {
      progress.style.transform = `scaleX(${scrollRatio})`;
    }
    if (!reduceMotion) {
      if (ticker) {
        const shift = Math.max(-140, Math.min(140, (y - 320) * -0.14));
        ticker.style.transform = `translate3d(${shift}px, 0, 0)`;
      }
      if (portrait && y < 700) {
        portrait.style.transform = `translate3d(0, ${y * -0.06}px, 0)`;
      }
    }
  };
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  // Animated full-page zigzag scroll comet
  const cometCanvas = document.querySelector<HTMLCanvasElement>("#scroll-comet");
  if (cometCanvas && !reduceMotion) {
    const ctx = cometCanvas.getContext("2d");
    if (ctx) {
      let cw = 0;
      let ch = 0;
      const resizeComet = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        cw = window.innerWidth;
        ch = window.innerHeight;
        cometCanvas.width = Math.round(cw * dpr);
        cometCanvas.height = Math.round(ch * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };
      resizeComet();
      window.addEventListener("resize", resizeComet, { passive: true });

      let smoothRatio = scrollRatio;
      const trail: { x: number; y: number }[] = [];
      const MAX_TRAIL = 26;

      const animateComet = (now: number) => {
        requestAnimationFrame(animateComet);
        if (document.hidden) return;
        smoothRatio += (scrollRatio - smoothRatio) * 0.08;
        ctx.clearRect(0, 0, cw, ch);

        // Only show once user starts scrolling slightly so hero stays ultra-clean
        const vis = Math.min(1, Math.max(0, (smoothRatio - 0.015) / 0.06));
        if (vis <= 0.01) {
          trail.length = 0;
          return;
        }

        const t = now / 1000;
        const isLight = document.documentElement.classList.contains("light");
        // Smooth S-curve / zigzag sweep across the viewport as you scroll down
        const x = cw * (0.5 + Math.sin(smoothRatio * Math.PI * 5.2) * 0.36);
        const y = ch * (0.16 + smoothRatio * 0.68) + Math.sin(t * 2.2) * 6;

        trail.push({ x, y });
        if (trail.length > MAX_TRAIL) trail.shift();

        // Draw tapering luminous comet tail
        for (let i = 1; i < trail.length; i++) {
          const p0 = trail[i - 1];
          const p1 = trail[i];
          const frac = i / trail.length;
          ctx.strokeStyle = isLight
            ? `rgba(43, 108, 176, ${(frac * 0.32 * vis).toFixed(3)})`
            : `rgba(140, 200, 255, ${(frac * 0.42 * vis).toFixed(3)})`;
          ctx.lineWidth = frac * 3.2;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }

        // Draw pulsing outer halo + crisp core orb
        const pulse = 1 + Math.sin(t * 3.2) * 0.14;
        const halo = ctx.createRadialGradient(x, y, 2, x, y, 36 * pulse);
        if (isLight) {
          halo.addColorStop(0, `rgba(43, 108, 176, ${(0.35 * vis).toFixed(3)})`);
          halo.addColorStop(1, "rgba(43, 108, 176, 0)");
        } else {
          halo.addColorStop(0, `rgba(140, 200, 255, ${(0.45 * vis).toFixed(3)})`);
          halo.addColorStop(1, "rgba(140, 200, 255, 0)");
        }
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(x, y, 36 * pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = isLight
          ? `rgba(43, 108, 176, ${(0.95 * vis).toFixed(3)})`
          : `rgba(244, 245, 247, ${(0.95 * vis).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, 4.2, 0, Math.PI * 2);
        ctx.fill();
      };
      requestAnimationFrame(animateComet);
    }
  }
}

function initReveal(): void {
  const nodes = [...document.querySelectorAll<HTMLElement>(".reveal, .reveal-stagger")];
  if (!nodes.length) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    nodes.forEach((n) => n.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
  );
  nodes.forEach((n) => observer.observe(n));

  const bands = [...document.querySelectorAll<HTMLElement>(".band")];
  const bandObs = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("band-visible");
        bandObs.unobserve(entry.target);
      }
    },
    { rootMargin: "0px 0px -10% 0px", threshold: 0.05 },
  );
  bands.forEach((b) => bandObs.observe(b));

  // Animated count-up for numeric metrics
  const counters = [...document.querySelectorAll<HTMLElement>("[data-count]")];
  const countObs = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target as HTMLElement;
        const target = Number(el.dataset.count || 0);
        const suffix = el.dataset.suffix || "";
        const duration = 700;
        const start = performance.now();
        const step = (now: number) => {
          const p = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - p, 3);
          el.textContent = `${Math.round(target * eased).toLocaleString("en-US")}${suffix}`;
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
        countObs.unobserve(el);
      }
    },
    { threshold: 0.35 },
  );
  counters.forEach((c) => countObs.observe(c));
}

function initSpotlight(): void {
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!fine || reduce) return;
  document.querySelectorAll<HTMLElement>(".project").forEach((card) => {
    card.addEventListener("pointermove", (event) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${event.clientX - rect.left}px`);
      card.style.setProperty("--my", `${event.clientY - rect.top}px`);
    });
  });

  // Subtle magnetic pull on primary buttons
  document.querySelectorAll<HTMLElement>(".btn").forEach((btn) => {
    btn.addEventListener("pointermove", (event) => {
      const rect = btn.getBoundingClientRect();
      const dx = (event.clientX - (rect.left + rect.width / 2)) * 0.16;
      const dy = (event.clientY - (rect.top + rect.height / 2)) * 0.16;
      btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    });
    btn.addEventListener("pointerleave", () => {
      btn.style.transform = "";
    });
  });
}

function initCopy(): void {
  const button = document.querySelector<HTMLButtonElement>("#copy-email");
  const email = document.body.dataset.email ?? "";
  if (!button) return;
  let timer = 0;
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(email);
      button.textContent = "Copied";
    } catch {
      button.textContent = email;
    }
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      button.textContent = "Copy";
    }, 1600);
  });
}

function initCore(): void {
  const canvas = document.querySelector<HTMLCanvasElement>("#core-canvas");
  const core = document.querySelector<HTMLElement>("#core");
  const state = document.querySelector("#stage-state");
  if (!canvas || !core || !allowCore()) return;

  const start = () => {
    const run = () => {
      import("./scene")
        .then(({ mount }) => {
          mount(canvas, () => {
            core.classList.add("is-live");
            if (state) state.textContent = "Live";
          });
        })
        .catch(() => {
          if (state) state.textContent = "Still";
        });
    };
    requestIdleCallback(run, { timeout: 1800 });
  };

  if (document.readyState === "complete") start();
  else window.addEventListener("load", start, { once: true });
}

const toggleTheme = initTheme();
initPalette(toggleTheme);
initTerminal();
initNav();
initReveal();
initSpotlight();
initCopy();
initCore();
