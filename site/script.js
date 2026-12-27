/* SAS Digital Studio - landing page script
 * Vanilla JavaScript, no dependencies. Handles navigation, scroll effects,
 * the gallery lightbox with zoom, and the booking form (Supabase backend
 * or demo mode).
 */
(() => {
  'use strict';

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------------------------------------------------------------
   * Header state, hero parallax and mobile menu
   * ------------------------------------------------------------------- */
  const header = $('.site-header');
  const toggle = $('.nav-toggle');
  const navLinks = $('.nav-links');
  const hero = $('.hero');

  const closeMenu = () => {
    if (!navLinks || !toggle) return;
    navLinks.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
  };

  if (toggle && navLinks) {
    toggle.addEventListener('click', () => {
      const open = navLinks.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
    });
    $$('a', navLinks).forEach((link) => link.addEventListener('click', closeMenu));
    document.addEventListener('click', (event) => {
      if (navLinks.classList.contains('open') && !navLinks.contains(event.target) && !toggle.contains(event.target)) closeMenu();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && navLinks.classList.contains('open')) { closeMenu(); toggle.focus(); }
    });
  }

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(() => {
      const y = window.scrollY || 0;
      if (header) header.classList.toggle('scrolled', y > 24);
      if (hero && !reduceMotion) hero.style.setProperty('--parallax', `${Math.min(y * 0.22, 160)}px`);
      ticking = false;
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------------------------------------------------------------------
   * Scroll spy (highlights the active navigation link)
   * ------------------------------------------------------------------- */
  const navAnchors = $$('.nav-links a[href^="#"]');
  const sections = navAnchors
    .map((a) => document.getElementById(a.getAttribute('href').slice(1)))
    .filter(Boolean);
  if ('IntersectionObserver' in window && sections.length) {
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        navAnchors.forEach((a) => {
          if (a.getAttribute('href') === `#${entry.target.id}`) a.setAttribute('aria-current', 'true');
          else a.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });
    sections.forEach((section) => spy.observe(section));
  }

  /* ---------------------------------------------------------------------
   * Reveal elements on scroll
   * ------------------------------------------------------------------- */
  const revealItems = $$('.reveal');
  if ('IntersectionObserver' in window && !reduceMotion) {
    const revealer = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    revealItems.forEach((item) => revealer.observe(item));
  } else {
    revealItems.forEach((item) => item.classList.add('visible'));
  }

  /* ---------------------------------------------------------------------
   * Gallery filters
   * ------------------------------------------------------------------- */
  const filterButtons = $$('.filter-btn');
  const galleryItems = $$('.gallery-item');
  const visibleItems = () => galleryItems.filter((item) => !item.classList.contains('is-hidden'));

  filterButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const category = button.dataset.filter || 'all';
      filterButtons.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
      galleryItems.forEach((item) => {
        item.classList.toggle('is-hidden', category !== 'all' && item.dataset.category !== category);
      });
    });
  });

  /* ---------------------------------------------------------------------
   * Lightbox with zoom (buttons, wheel, double click, drag to pan)
   * ------------------------------------------------------------------- */
  const lightbox = $('#lightbox');
  const lbImage = $('#lb-img');
  const lbCaption = $('#lb-caption');

  if (lightbox && lbImage) {
    const stage = $('.lb-stage', lightbox);
    const MIN_SCALE = 1;
    const MAX_SCALE = 5;
    const state = { list: [], index: 0, scale: 1, x: 0, y: 0, dragging: false, startX: 0, startY: 0, originX: 0, originY: 0 };
    let lastFocused = null;

    const applyTransform = (animate = true) => {
      lbImage.style.transition = animate ? '' : 'none';
      lbImage.style.transform = `translate(${state.x}px, ${state.y}px) scale(${state.scale})`;
    };
    const clampPan = () => {
      if (state.scale <= 1) { state.x = 0; state.y = 0; return; }
      const maxX = (lbImage.clientWidth * (state.scale - 1)) / 2;
      const maxY = (lbImage.clientHeight * (state.scale - 1)) / 2;
      state.x = Math.max(-maxX, Math.min(maxX, state.x));
      state.y = Math.max(-maxY, Math.min(maxY, state.y));
    };
    const resetZoom = (animate = true) => {
      state.scale = 1; state.x = 0; state.y = 0;
      applyTransform(animate);
    };
    const setScale = (next) => {
      const clamped = Math.max(MIN_SCALE, Math.min(MAX_SCALE, next));
      if (clamped === 1) { state.x = 0; state.y = 0; }
      else { state.x *= clamped / state.scale; state.y *= clamped / state.scale; }
      state.scale = clamped;
      clampPan();
      applyTransform();
    };
    const render = () => {
      const item = state.list[state.index];
      if (!item) return;
      state.scale = 1; state.x = 0; state.y = 0;
      lbImage.style.transition = 'none';
      lbImage.style.transform = 'none';
      lbImage.src = item.full;
      lbImage.alt = item.caption || 'Gallery image';
      if (lbCaption) {
        const counter = `${state.index + 1} / ${state.list.length}`;
        lbCaption.textContent = item.caption ? `${item.caption} · ${counter}` : counter;
      }
    };
    const openLightbox = (items, index) => {
      state.list = items;
      state.index = index;
      lastFocused = document.activeElement;
      lightbox.classList.add('open');
      lightbox.setAttribute('aria-hidden', 'false');
      document.body.classList.add('no-scroll');
      render();
      const closeBtn = $('.lb-close', lightbox);
      if (closeBtn) closeBtn.focus();
    };
    const closeLightbox = () => {
      lightbox.classList.remove('open');
      lightbox.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('no-scroll');
      resetZoom(false);
      if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus();
    };
    const step = (offset) => {
      if (!state.list.length) return;
      state.index = (state.index + offset + state.list.length) % state.list.length;
      render();
    };
    const dataFromButton = (button) => {
      const figure = button.closest('.gallery-item');
      return {
        full: button.dataset.full || '',
        caption: button.dataset.caption || (figure ? figure.dataset.category : '') || '',
      };
    };

    galleryItems.forEach((item) => {
      const button = $('.gallery-btn', item);
      if (!button) return;
      button.addEventListener('click', () => {
        const visible = visibleItems();
        const list = visible.map((fig) => {
          const btn = $('.gallery-btn', fig);
          return btn ? dataFromButton(btn) : null;
        }).filter(Boolean);
        openLightbox(list, Math.max(0, visible.indexOf(item)));
      });
    });

    lightbox.addEventListener('click', (event) => {
      const action = event.target.closest('[data-lb]');
      if (!action) {
        if (event.target === lightbox) closeLightbox();
        return;
      }
      switch (action.dataset.lb) {
        case 'close': closeLightbox(); break;
        case 'prev': step(-1); break;
        case 'next': step(1); break;
        case 'zoom-in': setScale(state.scale + 0.5); break;
        case 'zoom-out': setScale(state.scale - 0.5); break;
        case 'reset': resetZoom(); break;
        default: break;
      }
    });

    lbImage.addEventListener('dblclick', () => setScale(state.scale > 1 ? 1 : 2.5));

    if (stage) {
      stage.addEventListener('wheel', (event) => {
        event.preventDefault();
        setScale(state.scale + (event.deltaY < 0 ? 0.4 : -0.4));
      }, { passive: false });

      stage.addEventListener('pointerdown', (event) => {
        if (state.scale <= 1) return;
        state.dragging = true;
        state.startX = event.clientX;
        state.startY = event.clientY;
        state.originX = state.x;
        state.originY = state.y;
        stage.classList.add('dragging');
        stage.setPointerCapture(event.pointerId);
      });
      stage.addEventListener('pointermove', (event) => {
        if (!state.dragging) return;
        state.x = state.originX + (event.clientX - state.startX);
        state.y = state.originY + (event.clientY - state.startY);
        clampPan();
        applyTransform(false);
      });
      const endDrag = (event) => {
        if (!state.dragging) return;
        state.dragging = false;
        stage.classList.remove('dragging');
        if (stage.hasPointerCapture(event.pointerId)) stage.releasePointerCapture(event.pointerId);
        applyTransform();
      };
      stage.addEventListener('pointerup', endDrag);
      stage.addEventListener('pointercancel', endDrag);
    }

    document.addEventListener('keydown', (event) => {
      if (!lightbox.classList.contains('open')) return;
      switch (event.key) {
        case 'Escape': closeLightbox(); break;
        case 'ArrowLeft': step(-1); break;
        case 'ArrowRight': step(1); break;
        case '+': case '=': setScale(state.scale + 0.5); break;
        case '-': setScale(state.scale - 0.5); break;
        case '0': resetZoom(); break;
        case 'Tab': {
          // Keep keyboard focus inside the open viewer.
          const focusable = $$('button', lightbox).filter((el) => el.offsetParent !== null);
          if (!focusable.length) break;
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
          break;
        }
        default: break;
      }
    });
  }

  /* ---------------------------------------------------------------------
   * "Book this service" shortcuts
   * ------------------------------------------------------------------- */
  const serviceSelect = $('#bf-service');
  $$('.service-cta').forEach((cta) => {
    cta.addEventListener('click', () => {
      if (!serviceSelect) return;
      const service = cta.dataset.service || '';
      const match = Array.from(serviceSelect.options).find((option) => option.value === service);
      if (match) serviceSelect.value = service;
    });
  });

  /* ---------------------------------------------------------------------
   * Booking form: validation and submit (Supabase REST or demo mode)
   * ------------------------------------------------------------------- */
  const form = $('#booking-form');
  if (form) {
    const status = $('#bf-status', form);
    const submit = $('#bf-submit', form);
    const fields = {
      name: $('#bf-name', form),
      email: $('#bf-email', form),
      phone: $('#bf-phone', form),
      service: $('#bf-service', form),
      date: $('#bf-date', form),
      message: $('#bf-message', form),
    };
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    const setError = (input, message) => {
      if (!input) return;
      const errorEl = document.getElementById(`${input.id}-err`);
      const invalid = Boolean(message);
      input.setAttribute('aria-invalid', String(invalid));
      if (errorEl) {
        errorEl.textContent = message || '';
        errorEl.hidden = !invalid;
      }
    };
    const showStatus = (message, kind) => {
      if (!status) return;
      status.textContent = message;
      status.classList.remove('success', 'error');
      if (kind) status.classList.add(kind);
    };
    const validate = () => {
      let ok = true;
      if (fields.name.value.trim().length < 2) {
        setError(fields.name, 'Please enter your name (at least 2 characters).');
        ok = false;
      } else setError(fields.name, '');

      if (!emailPattern.test(fields.email.value.trim())) {
        setError(fields.email, 'Please enter a valid email address.');
        ok = false;
      } else setError(fields.email, '');

      if (fields.message.value.trim().length < 10) {
        setError(fields.message, 'Please describe your project in at least 10 characters.');
        ok = false;
      } else setError(fields.message, '');
      return ok;
    };

    ['name', 'email', 'message'].forEach((key) => {
      const input = fields[key];
      if (input) {
        input.addEventListener('input', () => {
          if (input.getAttribute('aria-invalid') === 'true') setError(input, '');
        });
      }
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      showStatus('', null);
      if (!validate()) {
        const firstInvalid = $('[aria-invalid="true"]', form);
        if (firstInvalid) firstInvalid.focus();
        showStatus('Please fix the highlighted fields and try again.', 'error');
        return;
      }

      const payload = {
        name: fields.name.value.trim(),
        email: fields.email.value.trim(),
        phone: fields.phone && fields.phone.value.trim() ? fields.phone.value.trim() : null,
        service: fields.service && fields.service.value ? fields.service.value : null,
        preferred_date: fields.date && fields.date.value ? fields.date.value : null,
        message: fields.message.value.trim(),
        source: 'sas-landing-page',
      };
      const config = window.SAS_BOOKING_CONFIG || {};

      if (submit) { submit.disabled = true; submit.textContent = 'Sending…'; }
      try {
        if (config.mode === 'supabase' && config.endpoint && config.apikey) {
          const headers = {
            'Content-Type': 'application/json',
            'apikey': config.apikey,
            'Prefer': 'return=minimal',
          };
          // Legacy anon keys are JWTs and must also go in the Authorization header.
          if (config.apikey.split('.').length === 3) headers.Authorization = `Bearer ${config.apikey}`;
          const response = await fetch(config.endpoint, {
            method: 'POST',
            headers,
            body: JSON.stringify(payload),
          });
          if (!response.ok) {
            let detail = `HTTP ${response.status}`;
            try {
              const data = await response.json();
              detail = data.message || data.hint || detail;
            } catch (_) { /* response was not JSON */ }
            throw new Error(detail);
          }
        } else {
          // Demo mode: no backend is connected yet. Simulate a short request.
          await new Promise((resolve) => window.setTimeout(resolve, 500));
        }
        const firstName = payload.name.split(/\s+/)[0];
        form.reset();
        showStatus(`Thanks ${firstName}! Your request was sent. We will reply within one business day.`, 'success');
      } catch (error) {
        const email = config.email || '';
        const fallback = email ? ` Please email us directly at ${email}.` : '';
        showStatus(`We could not send your request right now.${fallback}`, 'error');
      } finally {
        if (submit) { submit.disabled = false; submit.textContent = 'Request booking'; }
      }
    });
  }

  /* ---------------------------------------------------------------------
   * Footer year
   * ------------------------------------------------------------------- */
  const year = $('#year');
  if (year) year.textContent = String(new Date().getFullYear());
})();
