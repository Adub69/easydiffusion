/**
 * Wear House — anatomy, body/cloth physics, and fashion quality controls.
 *
 * Adds a Wear House panel with:
 * - Anatomy Guard (negative-prompt hardening for common figure failures)
 * - Body Physics boost levels that push cloth/soft-body modifiers into the prompt
 * - One-click fashion presets that combine Wear House + Anatomy + Body Physics tags
 */
;(function() {
    "use strict"

    const STORAGE_KEY = "wearHouseSettings"
    const ANATOMY_NEGATIVES =
        "bad anatomy, poorly drawn hands, poorly drawn feet, extra limbs, missing limbs, " +
        "mutated hands, fused fingers, too many fingers, long neck, deformed, disfigured, " +
        "malformed limbs, unnatural body proportions, floating limbs, disconnected limbs"

    const PHYSICS_LEVELS = {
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

    const PRESETS = {
        editorial: {
            label: "Editorial Fashion",
            tags: [
                "Editorial Fashion",
                "Correct Anatomy",
                "Natural Proportions",
                "Anatomically Correct Face",
                "Realistic Cloth Physics",
                "Natural Fabric Drape",
                "Silk Flow",
                "Accessories Detail",
            ],
            physics: "standard",
        },
        streetwear: {
            label: "Streetwear Lookbook",
            tags: [
                "Streetwear Lookbook",
                "Correct Anatomy",
                "Natural Proportions",
                "Accurate Hands",
                "Realistic Cloth Physics",
                "Thick Fabric Volume",
                "Layered Clothing Interaction",
                "Layered Outerwear",
            ],
            physics: "standard",
        },
        suiting: {
            label: "Tailored Suiting",
            tags: [
                "Tailored Suiting",
                "Correct Anatomy",
                "Natural Proportions",
                "Defined Collarbones",
                "Natural Weight Distribution",
                "Weighted Garment Hang",
                "Denim Structure",
                "Crisp Shirt and Trousers",
            ],
            physics: "subtle",
        },
        athleisure: {
            label: "Athleisure Fit",
            tags: [
                "Athleisure Fit",
                "Correct Anatomy",
                "Detailed Musculature",
                "Natural Proportions",
                "Stretch and Compression",
                "Soft Body Dynamics",
                "Realistic Skin Texture",
            ],
            physics: "standard",
        },
        couture: {
            label: "Haute Couture",
            tags: [
                "Haute Couture Drape",
                "Flowing Evening Gown",
                "Correct Anatomy",
                "Natural Proportions",
                "Realistic Cloth Physics",
                "Natural Fabric Drape",
                "Wind Swept Fabric",
                "Sheer Fabric Translucency",
                "Silk Flow",
            ],
            physics: "cinematic",
        },
        techwear: {
            label: "Techwear",
            tags: [
                "Techwear Silhouette",
                "Correct Anatomy",
                "Natural Proportions",
                "Balanced Pose",
                "Layered Clothing Interaction",
                "Thick Fabric Volume",
                "Layered Outerwear",
            ],
            physics: "standard",
        },
    }

    const defaults = {
        anatomyGuard: true,
        physicsLevel: "standard",
        autoAnatomy: true,
        panelOpen: false,
    }

    function loadSettings() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY)
            if (!raw) {
                return Object.assign({}, defaults)
            }
            return Object.assign({}, defaults, JSON.parse(raw))
        } catch (e) {
            return Object.assign({}, defaults)
        }
    }

    function saveSettings(settings) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
    }

    let settings = loadSettings()

    function ensureTag(name) {
        if (typeof activeTags === "undefined") {
            return
        }
        const trimmed = typeof trimModifiers === "function" ? trimModifiers(name) : name
        if (
            activeTags
                .map((x) => (typeof trimModifiers === "function" ? trimModifiers(x.name) : x.name))
                .includes(trimmed)
        ) {
            return
        }

        let origin = null
        document.querySelectorAll("#editor-modifiers .modifier-card").forEach((card) => {
            if ((card.dataset.fullName || "") === name) {
                origin = card
            }
        })

        if (origin && typeof toggleCardState === "function") {
            activeTags.push({
                name: name,
                element: origin.cloneNode(true),
                originElement: origin,
            })
            toggleCardState(name, true)
        } else if (typeof createModifierCard === "function") {
            const card = createModifierCard(name, undefined, false)
            activeTags.push({
                name: name,
                element: card,
                originElement: undefined,
            })
        }

        if (typeof refreshTagsList === "function") {
            refreshTagsList()
        }
    }

    function applyTagList(tags) {
        tags.forEach((tag) => ensureTag(tag))
        document.dispatchEvent(new Event("refreshImageModifiers"))
    }

    function applyPhysicsLevel(level) {
        const tags = PHYSICS_LEVELS[level] || []
        applyTagList(tags)
    }

    function applyPreset(key) {
        const preset = PRESETS[key]
        if (!preset) {
            return
        }
        settings.physicsLevel = preset.physics
        saveSettings(settings)
        const physicsSelect = document.querySelector("#wear-house-physics-level")
        if (physicsSelect) {
            physicsSelect.value = settings.physicsLevel
        }
        const tags = preset.tags.slice()
        if (settings.autoAnatomy) {
            ANATOMY_CORE.forEach((tag) => {
                if (!tags.includes(tag)) {
                    tags.push(tag)
                }
            })
        }
        applyTagList(tags)
        applyPhysicsLevel(settings.physicsLevel)
        flashStatus(`Applied ${preset.label}`)
    }

    function flashStatus(message) {
        const el = document.querySelector("#wear-house-status")
        if (!el) {
            return
        }
        el.textContent = message
        el.classList.add("active")
        clearTimeout(flashStatus._timer)
        flashStatus._timer = setTimeout(() => {
            el.classList.remove("active")
            el.textContent = ""
        }, 2200)
    }

    function mergeAnatomyNegatives(negativePrompt) {
        const existing = (negativePrompt || "").trim()
        if (!settings.anatomyGuard) {
            return existing
        }
        const lower = existing.toLowerCase()
        if (lower.includes("bad anatomy") && lower.includes("poorly drawn hands")) {
            return existing
        }
        return existing ? `${existing}, ${ANATOMY_NEGATIVES}` : ANATOMY_NEGATIVES
    }

    function injectPanel() {
        if (document.querySelector("#wear-house-panel")) {
            return
        }

        const style = document.createElement("style")
        style.textContent = `
            #wear-house-panel {
                margin: 10px 0 14px;
                padding: 12px 14px;
                border: 1px solid var(--input-border-color, #555);
                border-radius: 8px;
                background: linear-gradient(160deg, rgba(40, 48, 62, 0.55), rgba(28, 32, 40, 0.35));
            }
            #wear-house-panel .wear-house-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                cursor: pointer;
                user-select: none;
            }
            #wear-house-panel .wear-house-title {
                font-weight: 650;
                letter-spacing: 0.02em;
                margin: 0;
                display: flex;
                align-items: center;
                gap: 8px;
            }
            #wear-house-panel .wear-house-title .badge {
                font-size: 0.7em;
                font-weight: 600;
                opacity: 0.8;
                border: 1px solid rgba(255,255,255,0.25);
                border-radius: 4px;
                padding: 1px 6px;
            }
            #wear-house-panel .wear-house-body {
                display: none;
                margin-top: 12px;
            }
            #wear-house-panel.open .wear-house-body {
                display: block;
            }
            #wear-house-panel .wear-house-row {
                display: flex;
                flex-wrap: wrap;
                gap: 10px 16px;
                align-items: center;
                margin-bottom: 10px;
            }
            #wear-house-panel label.inline {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                margin: 0;
                font-weight: 500;
            }
            #wear-house-panel .preset-grid {
                display: grid;
                grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
                gap: 8px;
                margin-top: 4px;
            }
            #wear-house-panel .preset-grid button {
                width: 100%;
            }
            #wear-house-panel .wear-house-help {
                opacity: 0.75;
                font-size: 0.9em;
                margin: 0 0 10px;
            }
            #wear-house-status {
                min-height: 1.2em;
                font-size: 0.9em;
                opacity: 0;
                transition: opacity 0.2s ease;
            }
            #wear-house-status.active {
                opacity: 0.9;
            }
            #wear-house-panel .chevron {
                transition: transform 0.15s ease;
                opacity: 0.7;
            }
            #wear-house-panel.open .chevron {
                transform: rotate(90deg);
            }
            #wear-house-toolbar-btn {
                white-space: nowrap;
            }
            @media screen and (max-width: 700px) {
                #wear-house-panel {
                    margin: 8px 0 12px;
                    padding: 12px;
                    border-radius: 12px;
                }
                #wear-house-panel .wear-house-header {
                    min-height: 44px;
                }
                #wear-house-panel .wear-house-title {
                    font-size: 1.05rem;
                    flex-wrap: wrap;
                }
                #wear-house-panel .wear-house-row {
                    flex-direction: column;
                    align-items: stretch;
                    gap: 12px;
                }
                #wear-house-panel label.inline {
                    min-height: 44px;
                    padding: 8px 10px;
                    border: 1px solid rgba(255,255,255,0.08);
                    border-radius: 10px;
                    justify-content: space-between;
                }
                #wear-house-panel select,
                #wear-house-panel .wear-house-row button,
                #wear-house-panel .preset-grid button {
                    min-height: 44px;
                    font-size: 1rem;
                }
                #wear-house-panel .preset-grid {
                    grid-template-columns: 1fr 1fr;
                    gap: 10px;
                }
                #prompt-toolbar {
                    flex-wrap: wrap;
                    gap: 8px;
                }
                #prompt-toolbar-right {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 6px;
                    width: 100%;
                }
                #prompt-toolbar-right .tertiaryButton {
                    flex: 1 1 auto;
                    min-height: 40px;
                }
                #wear-house-mobile-fab {
                    position: fixed;
                    right: 14px;
                    bottom: calc(14px + env(safe-area-inset-bottom, 0px));
                    z-index: 1200;
                    border: 0;
                    border-radius: 999px;
                    padding: 12px 16px;
                    font-weight: 650;
                    background: #d4a574;
                    color: #1a120a;
                    box-shadow: 0 8px 24px rgba(0,0,0,0.35);
                }
                #wear-house-generate {
                    width: 100%;
                    min-height: 48px;
                }
            }
            .wear-house-generate-row {
                margin-top: 4px;
            }
            #wear-house-generate {
                width: 100%;
            }
            @media screen and (min-width: 701px) {
                #wear-house-mobile-fab {
                    display: none !important;
                }
            }
        `
        document.head.appendChild(style)

        const panel = document.createElement("div")
        panel.id = "wear-house-panel"
        if (settings.panelOpen) {
            panel.classList.add("open")
        }

        const presetButtons = Object.keys(PRESETS)
            .map(
                (key) =>
                    `<button type="button" class="tertiaryButton smallButton wear-house-preset" data-preset="${key}">${PRESETS[key].label}</button>`
            )
            .join("")

        panel.innerHTML = `
            <div class="wear-house-header" id="wear-house-toggle">
                <h4 class="wear-house-title">Wear House <span class="badge">Anatomy + Physics</span></h4>
                <i class="fa-solid fa-chevron-right chevron"></i>
            </div>
            <div class="wear-house-body">
                <p class="wear-house-help">
                    Boost figure anatomy and cloth/body physics for fashion and character renders.
                    Presets stack Wear House style tags with anatomy and fabric dynamics.
                </p>
                <div class="wear-house-row">
                    <label class="inline">
                        <input type="checkbox" id="wear-house-anatomy-guard" ${
                            settings.anatomyGuard ? "checked" : ""
                        } />
                        Anatomy Guard
                    </label>
                    <label class="inline">
                        <input type="checkbox" id="wear-house-auto-anatomy" ${settings.autoAnatomy ? "checked" : ""} />
                        Auto anatomy core
                    </label>
                    <label class="inline">
                        Body physics
                        <select id="wear-house-physics-level">
                            <option value="off">Off</option>
                            <option value="subtle">Subtle</option>
                            <option value="standard">Standard</option>
                            <option value="cinematic">Cinematic</option>
                        </select>
                    </label>
                </div>
                <div class="wear-house-row">
                    <button type="button" class="tertiaryButton smallButton" id="wear-house-apply-physics">Apply physics level</button>
                    <button type="button" class="tertiaryButton smallButton" id="wear-house-apply-anatomy">Apply anatomy core</button>
                </div>
                <div class="preset-grid">${presetButtons}</div>
                <div class="wear-house-row wear-house-generate-row">
                    <button type="button" class="primaryButton" id="wear-house-generate">Generate with Wear House</button>
                </div>
                <div id="wear-house-status"></div>
            </div>
        `

        const promptSection = document.querySelector("#editor-inputs-prompt")
        const editorInputs = document.querySelector("#editor-inputs")

        if (promptSection && promptSection.parentElement) {
            promptSection.parentElement.insertBefore(panel, promptSection.nextSibling)
        } else if (editorInputs) {
            editorInputs.insertBefore(panel, editorInputs.firstChild)
        } else {
            document.body.appendChild(panel)
        }

        const toolbarRight = document.querySelector("#prompt-toolbar-right")
        if (toolbarRight && !document.querySelector("#wear-house-toolbar-btn")) {
            const toolbarBtn = document.createElement("button")
            toolbarBtn.id = "wear-house-toolbar-btn"
            toolbarBtn.type = "button"
            toolbarBtn.className = "tertiaryButton smallButton"
            toolbarBtn.textContent = "Wear House"
            toolbarBtn.title = "Anatomy, body physics, and fashion presets"
            toolbarBtn.addEventListener("click", () => {
                panel.classList.add("open")
                settings.panelOpen = true
                saveSettings(settings)
                panel.scrollIntoView({ behavior: "smooth", block: "nearest" })
            })
            toolbarRight.appendChild(toolbarBtn)
        }

        if (!document.querySelector("#wear-house-mobile-fab")) {
            const fab = document.createElement("button")
            fab.id = "wear-house-mobile-fab"
            fab.type = "button"
            fab.textContent = "Wear House"
            fab.setAttribute("aria-label", "Open Wear House")
            fab.addEventListener("click", () => {
                panel.classList.add("open")
                settings.panelOpen = true
                saveSettings(settings)
                panel.scrollIntoView({ behavior: "smooth", block: "start" })
            })
            document.body.appendChild(fab)
        }

        const physicsSelect = panel.querySelector("#wear-house-physics-level")
        physicsSelect.value = settings.physicsLevel

        panel.querySelector("#wear-house-toggle").addEventListener("click", () => {
            panel.classList.toggle("open")
            settings.panelOpen = panel.classList.contains("open")
            saveSettings(settings)
        })

        panel.querySelector("#wear-house-anatomy-guard").addEventListener("change", (e) => {
            settings.anatomyGuard = e.target.checked
            saveSettings(settings)
            flashStatus(settings.anatomyGuard ? "Anatomy Guard on" : "Anatomy Guard off")
        })

        panel.querySelector("#wear-house-auto-anatomy").addEventListener("change", (e) => {
            settings.autoAnatomy = e.target.checked
            saveSettings(settings)
        })

        physicsSelect.addEventListener("change", (e) => {
            settings.physicsLevel = e.target.value
            saveSettings(settings)
        })

        panel.querySelector("#wear-house-apply-physics").addEventListener("click", () => {
            applyPhysicsLevel(settings.physicsLevel)
            flashStatus(`Physics: ${settings.physicsLevel}`)
        })

        panel.querySelector("#wear-house-apply-anatomy").addEventListener("click", () => {
            applyTagList(ANATOMY_CORE)
            flashStatus("Anatomy core applied")
        })

        panel.querySelectorAll(".wear-house-preset").forEach((btn) => {
            btn.addEventListener("click", () => applyPreset(btn.dataset.preset))
        })

        panel.querySelector("#wear-house-generate").addEventListener("click", () => {
            applyPhysicsLevel(settings.physicsLevel)
            if (settings.autoAnatomy) {
                applyTagList(ANATOMY_CORE)
            }
            flashStatus("Generating…")
            if (typeof makeImage === "function") {
                makeImage()
            } else {
                const makeBtn = document.querySelector("#makeImage")
                if (makeBtn) {
                    makeBtn.click()
                } else {
                    flashStatus("Make Image control not found")
                }
            }
        })
    }

    // Inject anatomy negatives just before a render task is created.
    PLUGINS["TASK_CREATE"].push(function wearHouseTaskCreate(eventInfo) {
        if (!eventInfo || !eventInfo.reqBody) {
            return
        }
        eventInfo.reqBody.negative_prompt = mergeAnatomyNegatives(eventInfo.reqBody.negative_prompt)
    })

    // Also keep the visible negative prompt in sync when Guard is on and Make Image is pressed,
    // without overwriting the user's field until render time (TASK_CREATE handles the request).

    function boot() {
        injectPanel()
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", boot)
    } else {
        boot()
    }

    // Re-inject after plugins/modifiers finish loading, in case the editor mounts late.
    document.addEventListener("loadImageModifiers", () => {
        injectPanel()
    })
})()
