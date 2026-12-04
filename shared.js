/* Концепты v2 — общий интерактив без зависимостей.
   Шапка (прозрачная → плотная, бургер, подсветка раздела), просмотр партитуры
   с масштабом, лайтбокс галереи, появление блоков, «живые» листы.
   Без JS всё остаётся рабочим: ссылки ведут прямо на файлы изображений. */
(() => {
  "use strict";
  window.cvReady = true;
  // Серия 04–08 дополнительно: курсор прокрутки [data-progress], ↑ D.C. [data-dc],
  // переключатель темы [data-theme-toggle].

  const root = document.documentElement;
  root.classList.add("js");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const canDialog = typeof HTMLDialogElement === "function" && "showModal" in HTMLDialogElement.prototype;
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

  /* ---------- Капсула вариантов: на узком экране текущий пункт — по центру ---------- */
  const centerActiveSwitch = () => {
    const active = document.querySelector('.cv-switch a[aria-current="page"]');
    const sw = active && active.closest(".cv-switch");
    if (!sw || sw.scrollWidth <= sw.clientWidth) return;
    try {
      active.scrollIntoView({ inline: "center", block: "nearest", behavior: "instant" });
    } catch (_) {
      active.scrollIntoView({ inline: "center", block: "nearest" }); // старый Safari
    }
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", centerActiveSwitch, { once: true });
  } else {
    centerActiveSwitch();
  }

  /* ---------- Шапка ---------- */
  const header = document.querySelector("[data-header]");
  if (header) {
    const marker = header.dataset.solidWhen ? document.querySelector(header.dataset.solidWhen) : null;
    const updateHeader = () => {
      const solid = marker
        ? marker.getBoundingClientRect().top <= header.offsetHeight + 1
        : window.scrollY > 8;
      header.classList.toggle("is-solid", solid);
    };
    updateHeader();
    window.addEventListener("scroll", updateHeader, { passive: true });
    window.addEventListener("resize", updateHeader);

    const burger = header.querySelector("[data-burger]");
    const nav = burger && document.getElementById(burger.getAttribute("aria-controls"));
    if (burger && nav) {
      const setMenu = (open) => {
        header.classList.toggle("is-open", open);
        root.classList.toggle("menu-open", open);
        burger.setAttribute("aria-expanded", String(open));
        burger.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
      };
      burger.addEventListener("click", () => setMenu(!header.classList.contains("is-open")));
      nav.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && header.classList.contains("is-open")) { setMenu(false); burger.focus(); }
      });
      window.matchMedia("(min-width: 769px)").addEventListener("change", (m) => { if (m.matches) setMenu(false); });
    }

    // Подсветка текущего раздела в навигации
    const links = [...header.querySelectorAll('.site-nav a[href^="#"]')];
    if ("IntersectionObserver" in window && links.length) {
      const byId = new Map(links.map((a) => [a.getAttribute("href").slice(1), a]));
      const spy = new IntersectionObserver((entries) => {
        for (const en of entries) {
          if (!en.isIntersecting) continue;
          links.forEach((a) => a.removeAttribute("aria-current"));
          byId.get(en.target.id)?.setAttribute("aria-current", "location");
        }
      }, { rootMargin: "-45% 0px -50% 0px" });
      byId.forEach((_, id) => { const s = document.getElementById(id); if (s) spy.observe(s); });
    }
  }

  /* ---------- Затухание hero при прокрутке (--fade: 0…1) ---------- */
  const fadeEl = document.querySelector("[data-hero-fade]");
  if (fadeEl) {
    let ticking = false;
    const setFade = () => {
      ticking = false;
      fadeEl.style.setProperty("--fade", clamp(window.scrollY / (window.innerHeight || 1), 0, 1).toFixed(3));
    };
    setFade();
    window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(setFade); } }, { passive: true });
  }

  /* ---------- Курсор прокрутки (--progress: 0…1) и кнопка ↑ D.C. ---------- */
  const progress = document.querySelector("[data-progress]");
  const dc = document.querySelector("[data-dc]");
  if (progress || dc) {
    let pending = false;
    const onScroll = () => {
      pending = false;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? clamp(window.scrollY / max, 0, 1) : 0;
      progress?.style.setProperty("--progress", p.toFixed(4));
      dc?.classList.toggle("is-visible", window.scrollY > window.innerHeight * 0.6);
    };
    onScroll();
    const schedule = () => { if (!pending) { pending = true; requestAnimationFrame(onScroll); } };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    // D.C. — da capo: плавно к началу и фокус на первую ссылку шапки
    dc?.addEventListener("click", (e) => {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
      document.querySelector("[data-header] .brand")?.focus({ preventScroll: true });
    });
  }

  /* ---------- Светлая / тёмная тема (data-theme на <html>, по умолчанию — как в системе) ---------- */
  const themeToggles = document.querySelectorAll("[data-theme-toggle]");
  if (themeToggles.length) {
    const KEY = "cv-theme";
    const systemDark = window.matchMedia("(prefers-color-scheme: dark)");
    const current = () => root.dataset.theme || (systemDark.matches ? "dark" : "light");
    const sync = () => {
      const dark = current() === "dark";
      themeToggles.forEach((b) => {
        b.setAttribute("aria-pressed", String(dark));
        b.title = dark ? (b.dataset.titleDark || "Тёмная тема включена") : (b.dataset.titleLight || "Светлая тема включена");
      });
    };
    themeToggles.forEach((b) => b.addEventListener("click", () => {
      const next = current() === "dark" ? "light" : "dark";
      root.dataset.theme = next;
      try { localStorage.setItem(KEY, next); } catch { /* приватный режим — тема до перезагрузки */ }
      sync();
    }));
    systemDark.addEventListener?.("change", sync);
    sync();
  }

  /* ---------- Появление блоков ---------- */
  const reveals = document.querySelectorAll("[data-reveal]");
  if ("IntersectionObserver" in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); }
      }
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.06 });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("is-in"));
  }

  /* ---------- «Живой» лист: лёгкий наклон за курсором ---------- */
  if (finePointer && !reduceMotion) {
    document.querySelectorAll("[data-tilt]").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        el.style.setProperty("--ry", `${(x * 7).toFixed(2)}deg`);
        el.style.setProperty("--rx", `${(-y * 7).toFixed(2)}deg`);
        el.style.setProperty("--gx", `${((x + 0.5) * 100).toFixed(1)}%`);
        el.style.setProperty("--gy", `${((y + 0.5) * 100).toFixed(1)}%`);
      });
      el.addEventListener("pointerleave", () => {
        ["--rx", "--ry", "--gx", "--gy"].forEach((p) => el.style.removeProperty(p));
      });
    });
  }

  if (!canDialog) return; // старый браузер: ссылки откроют файлы напрямую

  /* ---------- Общее для окон ---------- */
  let returnFocus = null;
  const makeDialog = (cls, label, html) => {
    const d = document.createElement("dialog");
    d.className = cls;
    d.setAttribute("aria-label", label);
    d.innerHTML = html;
    document.body.append(d);
    d.addEventListener("close", () => {
      root.classList.remove("has-modal");
      returnFocus?.focus({ preventScroll: true });
      returnFocus = null;
    });
    return d;
  };
  const openDialog = (d, trigger) => {
    returnFocus = trigger;
    d.showModal();
    root.classList.add("has-modal");
  };

  /* ---------- Просмотр партитуры ---------- */
  const scoreLinks = document.querySelectorAll("a[data-score]");
  if (scoreLinks.length) {
    const v = makeDialog("cv-viewer", "Просмотр партитуры", `
      <div class="cv-viewer__bar">
        <div class="cv-viewer__title"><strong data-v-title></strong><span data-v-meta></span></div>
        <div class="cv-viewer__tools" role="toolbar" aria-label="Масштаб">
          <button type="button" data-v-step="-1" aria-label="Уменьшить">−</button>
          <output data-v-level aria-live="polite">100%</output>
          <button type="button" data-v-step="1" aria-label="Увеличить">+</button>
          <button type="button" data-v-fit>Целиком</button>
          <button type="button" class="cv-close" data-v-close aria-label="Закрыть просмотр" autofocus>×</button>
        </div>
      </div>
      <div class="cv-viewer__stage" data-v-stage><img data-v-img alt="" draggable="false"></div>
      <p class="cv-viewer__hint">Клик по листу — приблизить · перетаскивание — сдвиг · Esc — закрыть</p>`);
    const stage = v.querySelector("[data-v-stage]");
    const img = v.querySelector("[data-v-img]");
    const level = v.querySelector("[data-v-level]");
    const STEPS = [1, 1.5, 2, 3];
    let step = 0;

    // «Целиком» — лист вписан в окно и по высоте, и по ширине
    const fitHeight = () => {
      const cs = getComputedStyle(stage);
      const w = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const h = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      const ratio = img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 1400 / 1981;
      return Math.max(120, Math.min(h, w / ratio));
    };

    // Масштаб с удержанием точки (cx, cy) под курсором/в центре
    const zoomTo = (next, cx, cy) => {
      const sr = stage.getBoundingClientRect();
      const before = img.getBoundingClientRect();
      const px = cx ?? sr.left + sr.width / 2;
      const py = cy ?? sr.top + sr.height / 2;
      const fx = clamp((px - before.left) / (before.width || 1), 0, 1);
      const fy = clamp((py - before.top) / (before.height || 1), 0, 1);
      step = clamp(next, 0, STEPS.length - 1);
      img.style.height = `${Math.round(fitHeight() * STEPS[step])}px`;
      v.classList.toggle("is-zoomed", step > 0);
      level.value = `${Math.round(STEPS[step] * 100)}%`;
      const after = img.getBoundingClientRect();
      stage.scrollLeft += after.left + fx * after.width - px;
      stage.scrollTop += after.top + fy * after.height - py;
    };

    // Перетаскивание мышью при увеличении
    let drag = null;
    let dragged = false;
    stage.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || step === 0 || e.button !== 0) return;
      drag = { x: e.clientX, y: e.clientY, l: stage.scrollLeft, t: stage.scrollTop };
      dragged = false;
    });
    window.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!dragged && Math.hypot(dx, dy) > 4) { dragged = true; v.classList.add("is-dragging"); }
      if (dragged) { stage.scrollLeft = drag.l - dx; stage.scrollTop = drag.t - dy; }
    });
    window.addEventListener("pointerup", () => {
      drag = null;
      v.classList.remove("is-dragging");
      setTimeout(() => { dragged = false; }, 0);
    });

    img.addEventListener("click", (e) => {
      if (dragged) return;
      zoomTo(step === 0 ? 2 : 0, e.clientX, e.clientY);
    });
    img.addEventListener("load", () => { if (v.open) zoomTo(0); });
    v.querySelectorAll("[data-v-step]").forEach((b) =>
      b.addEventListener("click", () => zoomTo(step + Number(b.dataset.vStep))));
    v.querySelector("[data-v-fit]").addEventListener("click", () => zoomTo(0));
    v.querySelector("[data-v-close]").addEventListener("click", () => v.close());
    // Клик по фону (вне листа и панели) — закрыть
    v.addEventListener("click", (e) => {
      if (!dragged && (e.target === v || e.target === stage)) v.close();
    });
    v.addEventListener("keydown", (e) => {
      if (e.key === "+" || e.key === "=") { e.preventDefault(); zoomTo(step + 1); }
      else if (e.key === "-" || e.key === "_") { e.preventDefault(); zoomTo(step - 1); }
      else if (e.key === "0") { e.preventDefault(); zoomTo(0); }
    });
    window.addEventListener("resize", () => { if (v.open) zoomTo(step); });

    scoreLinks.forEach((a) => a.addEventListener("click", (e) => {
      e.preventDefault();
      v.querySelector("[data-v-title]").textContent = a.dataset.title || "Партитура";
      v.querySelector("[data-v-meta]").textContent = a.dataset.meta || "";
      img.alt = a.dataset.title ? `Партитура «${a.dataset.title}», первая страница` : "Партитура";
      step = 0;
      openDialog(v, a);
      const src = a.getAttribute("href");
      if (img.getAttribute("src") !== src) img.setAttribute("src", src);
      if (img.complete && img.naturalWidth) zoomTo(0);
      stage.scrollTo(0, 0);
    }));
  }

  /* ---------- Лайтбокс галереи ---------- */
  const items = [...document.querySelectorAll("a[data-lightbox]")];
  if (items.length) {
    const lb = makeDialog("cv-lightbox", "Фотогалерея", `
      <div class="cv-lightbox__top">
        <span data-lb-count aria-live="polite"></span>
        <button type="button" class="cv-close" data-lb-close aria-label="Закрыть галерею" autofocus>×</button>
      </div>
      <figure class="cv-lightbox__figure" data-lb-figure>
        <img data-lb-img alt="">
        <figcaption data-lb-cap></figcaption>
      </figure>
      <div class="cv-lightbox__nav">
        <button type="button" data-lb-step="-1"><span aria-hidden="true">←</span>&nbsp;Назад</button>
        <button type="button" data-lb-step="1">Вперёд&nbsp;<span aria-hidden="true">→</span></button>
      </div>`);
    const figure = lb.querySelector("[data-lb-figure]");
    const img = lb.querySelector("[data-lb-img]");
    const cap = lb.querySelector("[data-lb-cap]");
    const count = lb.querySelector("[data-lb-count]");
    const pad = (n) => String(n).padStart(2, "0");
    let index = 0;

    const show = (n) => {
      index = (n + items.length) % items.length;
      const a = items[index];
      const thumb = a.querySelector("img");
      img.classList.remove("is-in");
      img.alt = thumb?.alt || "";
      img.src = a.getAttribute("href");
      if (img.complete && img.naturalWidth) img.classList.add("is-in");
      cap.textContent = a.dataset.caption || thumb?.alt || "";
      count.textContent = `${pad(index + 1)} / ${pad(items.length)}`;
      // Подгрузить соседей, чтобы листание было мгновенным
      [index - 1, index + 1].forEach((k) => {
        const next = items[(k + items.length) % items.length];
        new Image().src = next.getAttribute("href");
      });
    };
    img.addEventListener("load", () => img.classList.add("is-in"));

    items.forEach((a, n) => a.addEventListener("click", (e) => {
      e.preventDefault();
      show(n);
      openDialog(lb, a);
    }));
    lb.querySelectorAll("[data-lb-step]").forEach((b) =>
      b.addEventListener("click", () => show(index + Number(b.dataset.lbStep))));
    lb.querySelector("[data-lb-close]").addEventListener("click", () => lb.close());
    lb.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") { e.preventDefault(); show(index - 1); }
      else if (e.key === "ArrowRight") { e.preventDefault(); show(index + 1); }
    });
    // Клик по фону — закрыть
    lb.addEventListener("click", (e) => { if (e.target === lb || e.target === figure) lb.close(); });
    // Свайп на телефоне
    let touchX = null;
    figure.addEventListener("touchstart", (e) => { touchX = e.touches[0].clientX; }, { passive: true });
    figure.addEventListener("touchend", (e) => {
      if (touchX === null) return;
      const dx = e.changedTouches[0].clientX - touchX;
      touchX = null;
      if (Math.abs(dx) > 50) show(index + (dx < 0 ? 1 : -1));
    });
  }
})();
