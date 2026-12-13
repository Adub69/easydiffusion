;(function () {
  "use strict"

  const state = {
    filter: "all",
    catalog: null,
    deferredPrompt: null,
  }

  const els = {
    presetList: document.getElementById("preset-list"),
    grid: document.getElementById("modifier-grid"),
    sheet: document.getElementById("sheet"),
    sheetTitle: document.getElementById("sheet-title"),
    sheetMeta: document.getElementById("sheet-meta"),
    sheetTags: document.getElementById("sheet-tags"),
    sheetThumb: document.getElementById("sheet-thumb"),
    sheetCopy: document.getElementById("sheet-copy"),
    installHint: document.getElementById("install-hint"),
  }

  function openSheet(payload) {
    els.sheetTitle.textContent = payload.title
    els.sheetMeta.textContent = payload.meta || ""
    els.sheetThumb.src = payload.thumb || ""
    els.sheetThumb.alt = payload.title
    els.sheetThumb.hidden = !payload.thumb
    els.sheetTags.innerHTML = ""
    ;(payload.tags || []).forEach((tag) => {
      const li = document.createElement("li")
      li.textContent = tag
      els.sheetTags.appendChild(li)
    })
    els.sheetCopy.dataset.tags = (payload.tags || []).join(", ")
    els.sheet.hidden = false
    document.body.classList.add("sheet-open")
  }

  function closeSheet() {
    els.sheet.hidden = true
    document.body.classList.remove("sheet-open")
  }

  function renderPresets() {
    els.presetList.innerHTML = ""
    state.catalog.presets.forEach((preset) => {
      const btn = document.createElement("button")
      btn.type = "button"
      btn.className = "preset-card"
      btn.setAttribute("role", "listitem")
      btn.innerHTML = `<strong>${preset.label}</strong><span>${preset.blurb}</span><span class="pill">${preset.physics} physics</span>`
      btn.addEventListener("click", () => {
        openSheet({
          title: preset.label,
          meta: preset.blurb,
          tags: preset.tags,
          thumb: "",
        })
      })
      els.presetList.appendChild(btn)
    })
  }

  function renderModifiers() {
    els.grid.innerHTML = ""
    const items = state.catalog.modifiers.filter(
      (m) => state.filter === "all" || m.category === state.filter
    )
    items.forEach((mod, index) => {
      const btn = document.createElement("button")
      btn.type = "button"
      btn.className = "mod-card"
      btn.style.animationDelay = `${Math.min(index, 12) * 0.03}s`
      btn.innerHTML = `
        <img src="${mod.thumb}" alt="" loading="lazy" width="120" height="160" />
        <div class="meta">
          <small>${mod.category}</small>
          <strong>${mod.name}</strong>
        </div>`
      btn.addEventListener("click", () => {
        openSheet({
          title: mod.name,
          meta: `${mod.category} modifier for Wear House prompts`,
          tags: [mod.name],
          thumb: mod.thumb,
        })
      })
      els.grid.appendChild(btn)
    })
  }

  function wireFilters() {
    document.querySelectorAll(".chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        document.querySelectorAll(".chip").forEach((c) => {
          c.classList.toggle("active", c === chip)
          c.setAttribute("aria-selected", c === chip ? "true" : "false")
        })
        state.filter = chip.dataset.filter
        renderModifiers()
      })
    })
  }

  function wireSheet() {
    els.sheet.querySelectorAll("[data-close]").forEach((el) => {
      el.addEventListener("click", closeSheet)
    })
    els.sheetCopy.addEventListener("click", async () => {
      const text = els.sheetCopy.dataset.tags || ""
      try {
        await navigator.clipboard.writeText(text)
        els.sheetCopy.textContent = "Copied"
        setTimeout(() => {
          els.sheetCopy.textContent = "Copy prompt tags"
        }, 1400)
      } catch (e) {
        els.sheetCopy.textContent = "Copy failed"
      }
    })
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !els.sheet.hidden) {
        closeSheet()
      }
    })
  }

  function wireNav() {
    const links = document.querySelectorAll(".bottom-nav a[data-nav]")
    const sections = ["presets", "catalog"].map((id) => document.getElementById(id))
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return
          links.forEach((link) => {
            link.classList.toggle("active", link.dataset.nav === entry.target.id)
          })
        })
      },
      { rootMargin: "-40% 0px -45% 0px", threshold: 0.01 }
    )
    sections.forEach((section) => section && observer.observe(section))
  }

  function wireInstall() {
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault()
      state.deferredPrompt = e
      els.installHint.classList.add("active")
    })
    els.installHint.addEventListener("click", async () => {
      if (state.deferredPrompt) {
        state.deferredPrompt.prompt()
        await state.deferredPrompt.userChoice
        state.deferredPrompt = null
        return
      }
      openSheet({
        title: "Add to Home Screen",
        meta:
          "On iPhone: Share → Add to Home Screen. On Android Chrome: menu → Install app / Add to Home screen.",
        tags: ["Wear House", "mobile"],
        thumb: "",
      })
    })
  }

  async function boot() {
    const res = await fetch("catalog.json")
    state.catalog = await res.json()
    renderPresets()
    renderModifiers()
    wireFilters()
    wireSheet()
    wireNav()
    wireInstall()
  }

  boot().catch((err) => {
    console.error(err)
    document.body.insertAdjacentHTML(
      "afterbegin",
      `<p style="padding:20px;color:#f3efe6">Could not load Wear House catalog.</p>`
    )
  })
})()
