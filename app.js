/* konyok landing — vanilla JS only. All content works without it. */
(function () {
  "use strict";

  /* landing pages: never restore the old scroll position on reload —
     the page should always open at the top, not glide somewhere by itself */
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";

  /* theme toggle: dark by default, the choice persists */
  var rootEl = document.documentElement;
  var themeBtn = document.getElementById("theme-toggle");
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var next = rootEl.getAttribute("data-theme") === "light" ? "dark" : "light";
      rootEl.setAttribute("data-theme", next);
      var m = document.getElementById("meta-theme");
      if (m) m.setAttribute("content", next === "light" ? "#f5f6fc" : "#07080f");
      try { localStorage.setItem("konyok-theme", next); } catch (e) {}
    });
  }

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(pointer: fine)").matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- audience tabs ---------- */
  var tablist = $("[role=tablist]");
  if (tablist) {
    var tabs = $$("[role=tab]", tablist);
    var panels = tabs.map(function (t) { return document.getElementById(t.getAttribute("aria-controls")); });
    var ind = $(".tab-ind", tablist);
    var order = ["hobby", "enthusiast", "research", "dev"];

    function moveInd(tab) {
      if (!ind || !tab) return;
      ind.style.setProperty("--x", tab.offsetLeft + "px");
      ind.style.setProperty("--w", tab.offsetWidth + "px");
    }

    function activate(id, focus) {
      var i = order.indexOf(id);
      if (i < 0) i = 0;
      tabs.forEach(function (t, j) {
        var on = j === i;
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
        if (panels[j]) {
          panels[j].classList.toggle("active", on);
          if (on) { panels[j].removeAttribute("hidden"); } else { panels[j].setAttribute("hidden", ""); }
        }
        if (on && focus) { try { t.focus({ preventScroll: true }); } catch (e) { t.focus(); } }
      });
      document.body.setAttribute("data-audience", order[i]);
      moveInd(tabs[i]);
      /* keep the active tab visible inside the tab bar only — never scroll the page */
      var tl = tabs[i].offsetLeft - 6;
      var tr = tl + tabs[i].offsetWidth + 12;
      if (tl < tablist.scrollLeft) tablist.scrollLeft = Math.max(0, tl);
      else if (tr > tablist.scrollLeft + tablist.clientWidth) tablist.scrollLeft = tr - tablist.clientWidth;
      if (location.hash !== "#" + order[i]) {
        try { history.replaceState(null, "", "#" + order[i]); } catch (e) { location.hash = order[i]; }
      }
    }

    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { activate(order[i]); });
      t.addEventListener("keydown", function (e) {
        var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : e.key === "Home" ? -99 : e.key === "End" ? 99 : 0;
        if (!d) return;
        e.preventDefault();
        var n = d === -99 ? 0 : d === 99 ? tabs.length - 1 : (i + d + tabs.length) % tabs.length;
        activate(order[n], true);
      });
    });

    var fromHash = (location.hash || "").replace("#", "");
    activate(order.indexOf(fromHash) >= 0 ? fromHash : "hobby");
    window.addEventListener("hashchange", function () {
      var h = (location.hash || "").replace("#", "");
      if (order.indexOf(h) >= 0) activate(h);
    });
    window.addEventListener("resize", function () { moveInd(tabs.filter(function (t) { return t.getAttribute("aria-selected") === "true"; })[0] || tabs[0]); });
  }

  /* ---------- reveal on scroll + pause off-screen ---------- */
  var revealIO = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add("in"); revealIO.unobserve(e.target); }
    });
  }, { threshold: 0.25, rootMargin: "0px 0px -8% 0px" });
  $$(".reveal").forEach(function (el) { revealIO.observe(el); });

  var sleepIO = new IntersectionObserver(function (es) {
    es.forEach(function (e) { e.target.classList.toggle("asleep", !e.isIntersecting); });
  }, { rootMargin: "10% 0px" });
  $$("section, footer").forEach(function (el) { sleepIO.observe(el); });

  document.addEventListener("visibilitychange", function () {
    document.body.classList.toggle("hidden", document.hidden);
  });

  /* ---------- aurora: scroll hue + pointer parallax ---------- */
  if (!reduced) {
    var ticking = false;
    window.addEventListener("scroll", function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        document.documentElement.style.setProperty("--scroll-hue", (window.scrollY * 0.018) + "deg");
        ticking = false;
      });
    }, { passive: true });

    if (finePointer) {
      window.addEventListener("pointermove", function (e) {
        var x = (e.clientX / window.innerWidth - 0.5).toFixed(3);
        var y = (e.clientY / window.innerHeight - 0.5).toFixed(3);
        document.documentElement.style.setProperty("--px", x);
        document.documentElement.style.setProperty("--py", y);
      }, { passive: true });
    }
  }

  /* ---------- 3D tilt cards ---------- */
  if (!reduced && finePointer) {
    $$("[data-tilt]").forEach(function (card) {
      card.addEventListener("pointermove", function (e) {
        var r = card.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width;
        var py = (e.clientY - r.top) / r.height;
        card.style.setProperty("--ry", ((px - 0.5) * 7).toFixed(2) + "deg");
        card.style.setProperty("--rx", ((0.5 - py) * 7).toFixed(2) + "deg");
        card.style.setProperty("--mx", (px * 100).toFixed(1) + "%");
        card.style.setProperty("--my", (py * 100).toFixed(1) + "%");
      });
      card.addEventListener("pointerleave", function () {
        card.style.setProperty("--rx", "0deg");
        card.style.setProperty("--ry", "0deg");
      });
    });

    /* magnetic primary button */
    $$("[data-magnet]").forEach(function (btn) {
      btn.addEventListener("pointermove", function (e) {
        var r = btn.getBoundingClientRect();
        var dx = (e.clientX - r.left - r.width / 2) * 0.18;
        var dy = (e.clientY - r.top - r.height / 2) * 0.3;
        btn.style.transform = "translate3d(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px,0)";
      });
      btn.addEventListener("pointerleave", function () { btn.style.transform = ""; });
    });
  }

  /* ---------- copy buttons with spark confetti ---------- */
  $$(".codeblock").forEach(function (block) {
    var btn = $(".copy", block);
    var code = $("pre", block);
    if (!btn || !code) return;
    btn.addEventListener("click", function () {
      var text = code.textContent.replace(/\n+$/, "");
      function done() {
        btn.classList.add("done");
        btn.setAttribute("aria-label", "Copied");
        if (!reduced) {
          for (var i = 0; i < 8; i++) {
            var s = document.createElement("i");
            s.className = "spark";
            var a = (Math.PI * 2 * i) / 8 + Math.random() * 0.6;
            var d = 18 + Math.random() * 22;
            s.style.setProperty("--dx", (Math.cos(a) * d).toFixed(0) + "px");
            s.style.setProperty("--dy", (Math.sin(a) * d).toFixed(0) + "px");
            s.style.setProperty("--sc", ["#2dd4bf", "#e879f9", "#818cf8", "#a855f7"][i % 4]);
            btn.appendChild(s);
            setTimeout(function (el) { return function () { el.remove(); }; }(s), 700);
          }
        }
        setTimeout(function () { btn.classList.remove("done"); btn.setAttribute("aria-label", "Copy"); }, 1600);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, done);
      } else {
        var ta = document.createElement("textarea");
        ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select();
        try { document.execCommand("copy"); } catch (e) {}
        ta.remove(); done();
      }
    });
  });

  /* ---------- count-up numbers ---------- */
  if (!reduced) {
    var countIO = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        countIO.unobserve(e.target);
        var el = e.target;
        var target = parseFloat(el.getAttribute("data-count"));
        var dec = (el.getAttribute("data-dec") | 0);
        var t0 = null, dur = 1100;
        function step(ts) {
          if (!t0) t0 = ts;
          var p = Math.min(1, (ts - t0) / dur);
          var ease = 1 - Math.pow(1 - p, 3);
          el.textContent = (target * ease).toFixed(dec);
          if (p < 1) requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
      });
    }, { threshold: 0.6 });
    $$("[data-count]").forEach(function (el) { countIO.observe(el); });
  }

  /* ---------- install command for the visitor's OS ---------- */
  (function () {
    var cmds = {
      unix: "curl -fsSL https://oy-ai.dev/install.sh | sh",
      win: "irm https://oy-ai.dev/install.ps1 | iex"
    };
    var ua = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || navigator.userAgent || "";
    var os = /win/i.test(ua) ? "win" : "unix";
    function apply(k) {
      $$("[data-install]").forEach(function (el) {
        el.textContent = el.textContent.split(cmds.unix).join(cmds[k]).split(cmds.win).join(cmds[k]);
      });
      $$("[data-os]").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-os") === k ? "true" : "false"); });
    }
    $$("[data-os]").forEach(function (b) {
      b.addEventListener("click", function () { apply(b.getAttribute("data-os")); });
    });
    apply(os);
  })();

  /* ---------- koschei download: pick the asset for the visitor's OS ---------- */
  (function () {
    var KOSCHEI_RELEASED = false;
    if (!KOSCHEI_RELEASED) return;
    var btn = document.getElementById("koschei-dl");
    if (!btn) return;
    var base = "https://github.com/oy-ai/koschei/releases/latest/download/";
    /* we ship one macOS build (arm64) and one Linux build; no Windows build yet */
    var assets = { mac: "koschei-macos-arm64.dmg", linux: "koschei-linux.AppImage" };
    var labels = { mac: "Download for macOS", linux: "Download for Linux" };
    var ua = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || navigator.userAgent || "";
    var os = /win/i.test(ua) ? "win" : /mac/i.test(ua) ? "mac" : /linux|x11|cros/i.test(ua) ? "linux" : "";
    var label = $(".dl-label", btn) || btn;
    if (os === "win") {
      label.textContent = "Coming soon";
      btn.removeAttribute("href");
      btn.setAttribute("aria-disabled", "true");
      btn.setAttribute("tabindex", "0");
      btn.style.cursor = "default";
    } else if (assets[os]) {
      btn.href = base + assets[os];
      label.textContent = labels[os];
    }
    /* unknown OS: keep the default link to the releases page */
  })();

  /* ---------- typing install command ---------- */
  var typeEl = $("[data-type]");
  if (typeEl && !reduced) {
    var full = typeEl.textContent;
    var started = false;
    var typeIO = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting || started) return;
        started = true;
        typeIO.disconnect();
        typeEl.textContent = "";
        var cur = document.createElement("span");
        cur.className = "type-cursor";
        cur.setAttribute("aria-hidden", "true");
        typeEl.after(cur);
        var i = 0;
        (function tick() {
          typeEl.textContent = full.slice(0, ++i);
          if (i < full.length) setTimeout(tick, 26 + Math.random() * 30);
          else setTimeout(function () { cur.remove(); }, 1600);
        })();
      });
    }, { threshold: 0.5 });
    typeIO.observe(typeEl);
  }
  /* ---------- koschei screenshots carousel (no autoplay) ---------- */
  var shotsTrack = document.getElementById("shots-track");
  if (shotsTrack) {
    var shotsNav = $(".shots-nav");
    var slides = $$(".shot", shotsTrack);
    var dots = $$(".shots-dots button", shotsNav);
    var stepBtns = $$(".shots-btn", shotsNav);
    var current = 0;

    function show(i) {
      i = Math.max(0, Math.min(slides.length - 1, i));
      shotsTrack.scrollTo({ left: slides[i].offsetLeft - slides[0].offsetLeft, behavior: reduced ? "auto" : "smooth" });
    }
    function sync() {
      var pitch = slides.length > 1 ? slides[1].offsetLeft - slides[0].offsetLeft : 1;
      current = Math.max(0, Math.min(slides.length - 1, Math.round(shotsTrack.scrollLeft / (pitch || 1))));
      dots.forEach(function (d, j) {
        if (j === current) d.setAttribute("aria-current", "true"); else d.removeAttribute("aria-current");
      });
      stepBtns[0].disabled = current === 0;
      stepBtns[1].disabled = current === slides.length - 1;
    }

    stepBtns.forEach(function (b) {
      b.addEventListener("click", function () { show(current + Number(b.getAttribute("data-step"))); });
    });
    dots.forEach(function (d, j) { d.addEventListener("click", function () { show(j); }); });
    shotsTrack.addEventListener("keydown", function (e) {
      var to = { ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: slides.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      show(to);
    });
    var syncQueued = false;
    shotsTrack.addEventListener("scroll", function () {
      if (syncQueued) return;
      syncQueued = true;
      requestAnimationFrame(function () { syncQueued = false; sync(); });
    }, { passive: true });
    shotsNav.removeAttribute("hidden");
    sync();
  }
})();
