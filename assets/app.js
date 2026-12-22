(function () {
  // 1. Subtle KPI count-up on load
  document.querySelectorAll("[data-count]").forEach((el) => {
    const target = parseFloat(el.dataset.count);
    const decimals = parseInt(el.dataset.decimals || "0", 10);
    const prefix = el.dataset.prefix || "";
    const suffix = el.dataset.suffix || "";
    const start = performance.now();
    const dur = 620;
    const fmt = (v) => {
      if (decimals > 0) return v.toFixed(decimals).replace(".", ",");
      return Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f");
    };
    function tick(now) {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = prefix + fmt(target * eased) + suffix;
      if (t < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  });

  // 2. Smooth animated "En chiffres parlants" toggle + interactive comparison shuffler
  const funBtn = document.getElementById("funToggle");
  const funCollapse = document.getElementById("funCollapse");
  const funGrid = document.getElementById("funGrid");
  const shuffleBtn = document.getElementById("shuffleFun");
  const funDataEl = document.getElementById("fun-data");

  if (funBtn && funCollapse) {
    funBtn.addEventListener("click", () => {
      const open = funCollapse.classList.toggle("open");
      funBtn.setAttribute("aria-pressed", open ? "true" : "false");
    });
  }

  if (funDataEl && funGrid && shuffleBtn) {
    const pool = JSON.parse(funDataEl.textContent);
    let offset = 0;

    function renderTrio() {
      const slice = [];
      for (let i = 0; i < 3; i++) {
        slice.push(pool[(offset + i) % pool.length]);
      }
      funGrid.innerHTML = slice.map((item) =>
        `<div><div class="fun-item-val">${item.val}</div><div class="fun-item-lbl">${item.lbl}</div></div>`
      ).join("");
    }

    shuffleBtn.addEventListener("click", () => {
      shuffleBtn.classList.add("spinning");
      funGrid.classList.add("swapping");
      setTimeout(() => {
        offset = (offset + 3) % pool.length;
        renderTrio();
        funGrid.classList.remove("swapping");
      }, 170);
      setTimeout(() => {
        shuffleBtn.classList.remove("spinning");
      }, 460);
    });
  }

  // 3. Native Web Share (with clipboard fallback)
  const shareBtn = document.getElementById("shareBtn");
  if (shareBtn) {
    shareBtn.addEventListener("click", async () => {
      const title = document.title;
      const url = window.location.href;
      try {
        if (navigator.share) {
          await navigator.share({ title, url });
        } else if (navigator.clipboard) {
          await navigator.clipboard.writeText(url);
          const orig = shareBtn.textContent;
          shareBtn.textContent = "Lien copié !";
          setTimeout(() => { shareBtn.textContent = orig; }, 1800);
        }
      } catch (_) {}
    });
  }

  // 4. Interactive Touch / Mouse Elevation Scrubber
  const dataEl = document.getElementById("profile-data");
  const svg = document.getElementById("elevSvg");
  if (!dataEl || !svg) return;

  const cfg = JSON.parse(dataEl.textContent);
  const pts = cfg.points;
  if (!pts || pts.length < 2) return;

  const guide = document.getElementById("scrubGuide");
  const dot = document.getElementById("scrubDot");
  const outKm = document.getElementById("outKm");
  const outEle = document.getElementById("outEle");
  const outGrade = document.getElementById("outGrade");

  const { padL, padR, padT, padB, vbW, vbH, maxKm, minEle, maxEle } = cfg;
  const plotW = vbW - padL - padR;
  const plotH = vbH - padT - padB;
  const eleSpan = Math.max(100, maxEle - minEle);

  const px = (k) => padL + (k / Math.max(0.01, maxKm)) * plotW;
  const py = (e) => padT + plotH - ((e - minEle) / eleSpan) * plotH;

  function updateAtRatio(ratio) {
    const clamped = Math.max(0, Math.min(1, ratio));
    const targetKm = clamped * maxKm;

    let lo = 0, hi = pts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (pts[mid][0] < targetKm) lo = mid + 1;
      else hi = mid;
    }
    const idx = lo;
    const [km, ele] = pts[idx];

    const pPrev = pts[Math.max(0, idx - 2)];
    const pNext = pts[Math.min(pts.length - 1, idx + 2)];
    const dk = (pNext[0] - pPrev[0]) * 1000;
    const grade = dk > 5 ? ((pNext[1] - pPrev[1]) / dk) * 100 : 0;

    const x = px(km);
    const y = py(ele);
    guide.setAttribute("x1", x.toFixed(1));
    guide.setAttribute("x2", x.toFixed(1));
    guide.setAttribute("opacity", "0.55");
    dot.setAttribute("cx", x.toFixed(1));
    dot.setAttribute("cy", y.toFixed(1));
    dot.setAttribute("opacity", "1");

    outKm.textContent = km.toFixed(1).replace(".", ",") + " km";
    outEle.textContent = Math.round(ele) + " m";
    const sign = grade > 0.4 ? "+" : "";
    outGrade.textContent = sign + Math.round(grade) + " %";
  }

  function handlePointer(clientX) {
    const rect = svg.getBoundingClientRect();
    const xSvg = ((clientX - rect.left) / rect.width) * vbW;
    const ratio = (xSvg - padL) / plotW;
    updateAtRatio(ratio);
  }

  let dragging = false;
  svg.addEventListener("pointerdown", (e) => {
    dragging = true;
    svg.setPointerCapture(e.pointerId);
    handlePointer(e.clientX);
  });
  svg.addEventListener("pointermove", (e) => {
    if (dragging || e.pointerType === "mouse") handlePointer(e.clientX);
  });
  svg.addEventListener("pointerup", () => { dragging = false; });
  svg.addEventListener("pointercancel", () => { dragging = false; });

  updateAtRatio(cfg.summitKm / Math.max(0.01, maxKm));
})();
