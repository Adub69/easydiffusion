;(function () {
  "use strict"

  const PHYSICS_TAGS = {
    off: [],
    subtle: ["Natural Fabric Drape", "Gravity Aware Folds"],
    standard: ["Realistic Cloth Physics", "Natural Fabric Drape", "Gravity Aware Folds", "Weighted Garment Hang"],
    cinematic: [
      "Realistic Cloth Physics",
      "Natural Fabric Drape",
      "Soft Body Dynamics",
      "Gravity Aware Folds",
      "Wind Swept Fabric",
      "Layered Clothing Interaction",
      "Silk Flow",
    ],
  }

  const ANATOMY_CORE = [
    "Correct Anatomy",
    "Natural Proportions",
    "Accurate Hands",
    "Balanced Pose",
    "Natural Weight Distribution",
  ]

  const state = {
    filter: "all",
    catalog: null,
    activeTags: [],
    generating: false,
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
    sheetUse: document.getElementById("sheet-use"),
    subjectInput: document.getElementById("subject-input"),
    activeTags: document.getElementById("active-tags"),
    clearTags: document.getElementById("clear-tags"),
    aspectSelect: document.getElementById("aspect-select"),
    physicsBoost: document.getElementById("physics-boost"),
    generateBtn: document.getElementById("generate-btn"),
    generateStatus: document.getElementById("generate-status"),
    resultStage: document.getElementById("result-stage"),
    resultImage: document.getElementById("result-image"),
    resultOpen: document.getElementById("result-open"),
    resultAgain: document.getElementById("result-again"),
  }

  function uniquePush(list, tag) {
    if (!list.includes(tag)) {
      list.push(tag)
    }
  }

  function setActiveTags(tags, { replace = false } = {}) {
    if (replace) {
      state.activeTags = []
    }
    ;(tags || []).forEach((tag) => uniquePush(state.activeTags, tag))
    renderActiveTags()
  }

  function renderActiveTags() {
    els.activeTags.innerHTML = ""
    if (state.activeTags.length === 0) {
      const empty = document.createElement("li")
      empty.className = "empty"
      empty.textContent = "No pack tags yet — pick a preset or catalog item"
      els.activeTags.appendChild(empty)
      return
    }
    state.activeTags.forEach((tag) => {
      const li = document.createElement("li")
      li.innerHTML = `<span>${tag}</span><button type="button" aria-label="Remove ${tag}">×</button>`
      li.querySelector("button").addEventListener("click", () => {
        state.activeTags = state.activeTags.filter((t) => t !== tag)
        renderActiveTags()
      })
      els.activeTags.appendChild(li)
    })
  }

  function buildPrompt() {
    const subject = (els.subjectInput.value || "").trim()
    const physics = PHYSICS_TAGS[els.physicsBoost.value] || []
    const tags = [...state.activeTags]
    physics.forEach((tag) => uniquePush(tags, tag))
    if (!tags.some((t) => ANATOMY_CORE.includes(t))) {
      ANATOMY_CORE.slice(0, 3).forEach((tag) => uniquePush(tags, tag))
    }
    const pack = tags.join(", ")
    const base =
      subject ||
      "fashion model, full body, studio lighting, highly detailed clothing"
    return `${base}, ${pack}, photorealistic, detailed fabric, natural anatomy`
  }

  function imageUrlForPrompt(prompt) {
    const [w, h] = (els.aspectSelect.value || "768x1152").split("x")
    const seed = Math.floor(Math.random() * 1e9)
    const encoded = encodeURIComponent(prompt)
    return `https://image.pollinations.ai/prompt/${encoded}?width=${w}&height=${h}&nologo=true&enhance=true&seed=${seed}`
  }

  function startCooldown(seconds) {
    const until = Date.now() + seconds * 1000
    localStorage.setItem("wearHouseGenCooldownUntil", String(until))
    tickCooldown()
  }

  function tickCooldown() {
    const until = parseInt(localStorage.getItem("wearHouseGenCooldownUntil") || "0", 10)
    const remaining = Math.ceil((until - Date.now()) / 1000)
    if (remaining > 0) {
      els.generateBtn.disabled = true
      els.generateBtn.textContent = `Wait ${remaining}s`
      clearTimeout(tickCooldown._timer)
      tickCooldown._timer = setTimeout(tickCooldown, 1000)
      return true
    }
    if (!state.generating) {
      els.generateBtn.disabled = false
      els.generateBtn.textContent = "Generate look"
    }
    return false
  }

  function loadGeneratedImage(url) {
    return new Promise((resolve, reject) => {
      const img = els.resultImage
      const onLoad = () => {
        cleanup()
        resolve(img)
      }
      const onError = () => {
        cleanup()
        reject(new Error("Image failed to load"))
      }
      const cleanup = () => {
        img.removeEventListener("load", onLoad)
        img.removeEventListener("error", onError)
      }
      img.addEventListener("load", onLoad)
      img.addEventListener("error", onError)
      img.src = url
      els.resultOpen.href = url
      els.resultStage.hidden = false
    })
  }

  async function generateLook() {
    if (state.generating || tickCooldown()) {
      return
    }
    const prompt = buildPrompt()
    const url = imageUrlForPrompt(prompt)
    state.generating = true
    els.generateBtn.disabled = true
    els.generateBtn.textContent = "Generating…"
    els.generateStatus.textContent = "Rendering look with Wear House pack…"
    els.resultStage.hidden = true
    els.resultStage.scrollIntoView({ behavior: "smooth", block: "nearest" })

    try {
      await loadGeneratedImage(url)
      // Rate-limit placeholder pages are still valid images; detect by tiny natural size heuristics is unreliable,
      // so always enforce a short cooldown after a successful paint.
      els.generateStatus.textContent = "Done — your Wear House look is ready."
      startCooldown(45)
    } catch (err) {
      console.error(err)
      els.generateStatus.textContent = "Generation failed. Wait a moment and try again."
      startCooldown(20)
    } finally {
      state.generating = false
      tickCooldown()
    }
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
    els.sheetUse.dataset.tags = (payload.tags || []).join("||")
    els.sheetUse.dataset.replace = payload.replace ? "1" : "0"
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
      const card = document.createElement("div")
      card.className = "preset-card"
      card.setAttribute("role", "listitem")
      card.innerHTML = `
        <strong>${preset.label}</strong>
        <span>${preset.blurb}</span>
        <span class="pill">${preset.physics} physics</span>
        <div class="preset-actions">
          <button type="button" class="btn ghost small use-btn">Use pack</button>
          <button type="button" class="btn primary small gen-btn">Generate</button>
        </div>`
      card.querySelector(".use-btn").addEventListener("click", () => {
        els.physicsBoost.value = preset.physics
        setActiveTags(preset.tags, { replace: true })
        document.getElementById("studio").scrollIntoView({ behavior: "smooth" })
      })
      card.querySelector(".gen-btn").addEventListener("click", async () => {
        els.physicsBoost.value = preset.physics
        setActiveTags(preset.tags, { replace: true })
        document.getElementById("studio").scrollIntoView({ behavior: "smooth" })
        await generateLook()
      })
      card.addEventListener("click", (e) => {
        if (e.target.closest("button")) {
          return
        }
        openSheet({
          title: preset.label,
          meta: preset.blurb,
          tags: preset.tags,
          thumb: "",
          replace: true,
        })
      })
      els.presetList.appendChild(card)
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
          replace: false,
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
    els.sheetUse.addEventListener("click", () => {
      const tags = (els.sheetUse.dataset.tags || "").split("||").filter(Boolean)
      setActiveTags(tags, { replace: els.sheetUse.dataset.replace === "1" })
      closeSheet()
      document.getElementById("studio").scrollIntoView({ behavior: "smooth" })
    })
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !els.sheet.hidden) {
        closeSheet()
      }
    })
  }

  function wireStudio() {
    const saved = localStorage.getItem("wearHouseMobileSubject")
    if (saved) {
      els.subjectInput.value = saved
    } else {
      els.subjectInput.value =
        "a fashion model in motion, full body, natural proportions, editorial lighting"
    }
    els.subjectInput.addEventListener("change", () => {
      localStorage.setItem("wearHouseMobileSubject", els.subjectInput.value)
    })
    els.clearTags.addEventListener("click", () => {
      state.activeTags = []
      renderActiveTags()
    })
    els.generateBtn.addEventListener("click", generateLook)
    els.resultAgain.addEventListener("click", generateLook)
    tickCooldown()
  }

  function wireNav() {
    const links = document.querySelectorAll(".bottom-nav a[data-nav]")
    const sections = ["studio", "presets", "catalog"].map((id) => document.getElementById(id))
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

  async function boot() {
    const res = await fetch("catalog.json")
    state.catalog = await res.json()
    // Default starter pack so Generate works immediately
    const starter = state.catalog.presets[0]
    if (starter) {
      els.physicsBoost.value = starter.physics
      setActiveTags(starter.tags, { replace: true })
    } else {
      renderActiveTags()
    }
    renderPresets()
    renderModifiers()
    wireFilters()
    wireSheet()
    wireStudio()
    wireNav()
  }

  boot().catch((err) => {
    console.error(err)
    document.body.insertAdjacentHTML(
      "afterbegin",
      `<p style="padding:20px;color:#f3efe6">Could not load Wear House catalog.</p>`
    )
  })
})()
