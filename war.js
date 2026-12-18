/* ==========================================
   war.js — 1v1 Clan War Matchup Planner
   ========================================== */

(function () {
    "use strict";

    const WAR_STORAGE_KEY = "war_roster_state_v1";
    const WAR_PVP_MULT = 600;
    const MAX_CLAN_SIZE = 50;
    const MAX_WAR_TARGETS = 5;
    const MAX_DAY6_BONUS_PCT = 1000;
    const VALID_WAR_SORTS = new Set(["power_desc", "rank"]);

    const normalizeWarSort = (mode) => {
        if (mode === "custom") return "rank";
        return VALID_WAR_SORTS.has(mode) ? mode : "rank";
    };

    const EDITABLE_STAT_FIELDS = [
        { key: "dmg", label: "Damage" },
        { key: "hp", label: "HP" },
        ...STAT_FIELD_DEFS.filter(([k]) => k !== "hr").map(([key, label]) => ({ key, label }))
    ];

    let warState = {
        clan1Name: "Clan 1",
        clan2Name: "Clan 2",
        clan1Preset: "",
        clan2Preset: "",
        clan1Members: [],
        clan2Members: [],
        clan1Ranks: {},
        clan2Ranks: {},
        clan1Tech: createEmptyClanTech(),
        clan2Tech: createEmptyClanTech(),
        clan1Sort: "rank",
        clan2Sort: "rank",
        simCount: 300,
        day6BonusPct: 0
    };

    let selectedSide = null;
    let selectedProfile = null;
    let clanTechOpen = { clan1: false, clan2: false };
    let clanUndoBaseline = { clan1: null, clan2: null };

    let modalTargetClan = null;
    let modalMode = "roster"; // "roster" | "add"
    let modalTempSelection = new Set();
    let modalExpandedClans = new Set();
    let rankPickerOpen = false;
    const rosterRangeTracker = createCheckboxRangeTracker();

    let editingMode = "edit"; // "edit" | "create"
    let editingCreateTargetClan = null;
    let editingProfileName = null;
    let editingProfileOriginal = null;
    let editingSkillDrafts = {};
    let editingIsRenaming = false;

    const matchupCache = new Map();
    const pairWinRateCache = new Map();

    // ==========================================
    // 1. PROFILE, POWER & SIMULATION ADAPTERS
    // ==========================================

    const formatPower = (num) => (Number.isFinite(num) && num > 0 ? formatShortNumber(num) : "0");

    function reloadActiveSimulatorProfiles(profileNames) {
        if (typeof loadSimulatorProfile !== "function") return;
        const nameSet = new Set(Array.isArray(profileNames) ? profileNames : [profileNames]);
        ["p", "e"].forEach((prefix) => {
            const last = localStorage.getItem(`duelSim_last_${prefix}`);
            if (last && nameSet.has(last)) {
                loadSimulatorProfile(prefix, last);
            }
        });
    }

    function buildHeadlessFighter(prof, oppWIdNum, pvpMult, fallbackName) {
        const m = parseNum(pvpMult ?? prof.hp_mult ?? 100);
        const fDmg = parseNum(prof.dmg) * (1 + parseNum(prof.war_dmg) / 100);
        const finalHp = parseNum(prof.hp) * (1 + parseNum(prof.war_hp) / 100);
        const fH = Math.floor(finalHp * (m / 100));

        const wIdStr = prof.weapon || "quantum_sword";
        const wIdNum = weaponIds[wIdStr] !== undefined ? weaponIds[wIdStr] : 12;
        const atkSpd = parseNum(prof.atk_spd);
        const cdr = parseNum(prof.cdr);
        const activeSlots = [prof.slot1, prof.slot2, prof.slot3];

        const sk = {};
        for (const [id, meta] of Object.entries(skillData)) {
            if (meta.type === "none") continue;
            const active = activeSlots.includes(id);
            const cd = getReducedSkillCd(id, cdr);
            sk[id] = meta.type === "buff"
                ? {
                    active,
                    hpBonus: meta.hasHp ? parseNum(prof[`${id}_hp`]) : 0,
                    dmgBonus: meta.hasDmg ? parseNum(prof[`${id}_dmg`]) : 0,
                    cd,
                    isBuffed: false,
                    isDmgActive: false,
                    nextOn: 4.0,
                    dmgOn: 99999,
                    nextOff: 99999
                }
                : { active, dmg: parseNum(prof[`${id}_dmg`]), cd, nextCast: 4.0 };
        }

        return {
            nm: prof.name || fallbackName,
            hp: fH,
            mHp: fH,
            bHp: finalHp,
            bD: fDmg,
            cD: fDmg,
            fD: V.gT(wIdNum, oppWIdNum, atkSpd, 3),
            sI: V.gT(wIdNum, oppWIdNum, atkSpd, 0),
            dI: V.gT(wIdNum, oppWIdNum, atkSpd, 1),
            dD: V.gT(wIdNum, oppWIdNum, atkSpd, 2),
            dC: parseNum(prof.double_chance),
            cr: parseNum(prof.crit),
            cM: 1 + ((parseNum(prof.crit_dmg) + 20) / 100),
            bl: parseNum(prof.block),
            rf: parseNum(prof.reflect),
            cRed: parseNum(prof.crit_red) / 100,
            fifthDmg: parseNum(prof.fifth_dmg) / 100,
            hitCount: 0,
            ls: parseNum(prof.life) / 100,
            rg: parseNum(prof.regen) / 100,
            sk,
            pH: [],
            msBonus: parseNum(prof.ms_bonus),
            rangeBonus: parseNum(prof.range_bonus),
            isMelee: weaponMetadata[wIdStr]?.type === "melee",
            weapon_id: wIdNum,
            atk_speed: atkSpd
        };
    }

    window.simHeadlessMatchup = function (p1Profile, p2Profile, pvpMult, iterations) {
        if (!V || !p1Profile || !p2Profile) return null;

        const count = Math.max(1, Math.floor(Number(iterations) || 100));
        const w1Id = weaponIds[p1Profile.weapon || "quantum_sword"] ?? 12;
        const w2Id = weaponIds[p2Profile.weapon || "quantum_sword"] ?? 12;

        const pBase = buildHeadlessFighter(p1Profile, w2Id, pvpMult, "P1");
        const eBase = buildHeadlessFighter(p2Profile, w1Id, pvpMult, "P2");

        let pNA = pBase.fD, eNA = eBase.fD;
        if (V.gHT || V.cDFH) {
            const h = getFirstHitTimings(pBase, eBase);
            pNA = h.p1H;
            eNA = h.p2H;
        }

        const pST = 17.29 / (2.0 * (1 + (pBase.msBonus || 0) / 100));
        const eST = 17.29 / (2.0 * (1 + (eBase.msBonus || 0) / 100));
        const simCache = {
            pBase, eBase, pNA, eNA, pST, eST,
            pDFCache: buildProjectileOffsetCache(pBase, eBase, eST),
            eDFCache: buildProjectileOffsetCache(eBase, pBase, pST)
        };

        let pWins = 0;
        for (let i = 0; i < count; i++) {
            if (simulateBattle(false, simCache).w === "P") pWins++;
        }
        return parseFloat(((pWins / count) * 100).toFixed(1));
    };

    function simulateWinRate(p1Profile, p2Profile, pvpMult, simCount) {
        const winRate = window.simHeadlessMatchup(p1Profile, p2Profile, pvpMult, simCount);
        if (Number.isFinite(winRate)) return Math.max(0, Math.min(100, winRate));

        const c1 = computeProfileBaseComponents(p1Profile);
        const c2 = computeProfileBaseComponents(p2Profile);
        const p1 = Math.max(0, calculatePowerRating(
            c1.baseDmg * (1 + parseNum(p1Profile?.war_dmg) / 100),
            c1.baseHp * (1 + parseNum(p1Profile?.war_hp) / 100)
        ));
        const p2 = Math.max(0, calculatePowerRating(
            c2.baseDmg * (1 + parseNum(p2Profile?.war_dmg) / 100),
            c2.baseHp * (1 + parseNum(p2Profile?.war_hp) / 100)
        ));

        if (!Number.isFinite(p1) || !Number.isFinite(p2) || p1 + p2 <= 0) return 50;
        return Math.round((p1 / (p1 + p2)) * 1000) / 10;
    }

    function getCachedPairWinRate(attackerName, defenderName, profiles) {
        const key = `${attackerName}|${defenderName}|${WAR_PVP_MULT}|${warState.simCount}`;
        if (pairWinRateCache.has(key)) return pairWinRateCache.get(key);
        const wr = simulateWinRate(profiles[attackerName], profiles[defenderName], WAR_PVP_MULT, warState.simCount);
        pairWinRateCache.set(key, wr);
        return wr;
    }

    // ==========================================
    // 2. STATE PERSISTENCE, SAVED CLANS & CLAN TECH
    // ==========================================

    function filterValidMembers(members, profiles = getSavedProfiles()) {
        return Array.isArray(members)
            ? members.filter((n) => Boolean(profiles[n])).slice(0, MAX_CLAN_SIZE)
            : [];
    }

    function getClanSortMode(clanKey) {
        return normalizeWarSort(warState[`${clanKey}Sort`]);
    }

    function buildSavedClanRecord(clanKey, members = filterValidMembers(warState[`${clanKey}Members`])) {
        const ranks = normalizeClanRanks(warState[`${clanKey}Ranks`], members);
        const record = {
            members: [...members],
            tech: normalizeClanTech(warState[`${clanKey}Tech`]),
            sortMode: getClanSortMode(clanKey)
        };
        if (Object.keys(ranks).length > 0) record.ranks = ranks;
        return record;
    }

    function getRankedClanMembers(clanKey, profiles = getSavedProfiles()) {
        const sortMode = getClanSortMode(clanKey);
        const validMembers = filterValidMembers(warState[`${clanKey}Members`], profiles);
        const powerMap = {};
        validMembers.forEach((name) => {
            powerMap[name] = computeProfileBasePower(profiles[name]);
        });

        const orderedNames = sortMode === "rank"
            ? sortClanMembersByRank(validMembers, warState[`${clanKey}Ranks`], powerMap)
            : [...validMembers].sort((a, b) => powerMap[b] - powerMap[a] || a.localeCompare(b, undefined, { sensitivity: "base" }));

        return orderedNames.map((name, idx) => ({
            name,
            power: powerMap[name] || 0,
            idx,
            rank: idx + 1
        }));
    }

    function syncClanTechInputsFromState(clanKey) {
        const tech = normalizeClanTech(warState[`${clanKey}Tech`]);
        CLAN_TECH_KEYS.forEach((key) => {
            const el = document.getElementById(`war_${clanKey}_tech_${key}`);
            if (!el || document.activeElement === el) return;
            const raw = tech[key];
            el.dataset.raw = raw;
            el.value = raw !== "" ? formatShortNumber(parseNum(raw)) : "";
        });
    }

    function isDefaultClanName(name) {
        const trimmed = (name || "").trim();
        return !trimmed || trimmed === "Clan 1" || trimmed === "Clan 2";
    }

    function captureClanBaseline(clanKey) {
        const members = [...filterValidMembers(warState[`${clanKey}Members`])];
        clanUndoBaseline[clanKey] = {
            preset: warState[`${clanKey}Preset`] || "",
            name: warState[`${clanKey}Name`] || (clanKey === "clan1" ? "Clan 1" : "Clan 2"),
            members,
            ranks: normalizeClanRanks(warState[`${clanKey}Ranks`], members),
            tech: normalizeClanTech(warState[`${clanKey}Tech`]),
            sortMode: getClanSortMode(clanKey)
        };
    }

    function isUnnamedScratchpadDirty(clanKey) {
        if (warState[`${clanKey}Preset`]) return false;
        if (!isDefaultClanName(warState[`${clanKey}Name`])) return false;

        const hasMembers = filterValidMembers(warState[`${clanKey}Members`]).length > 0;
        const tech = normalizeClanTech(warState[`${clanKey}Tech`]);
        const hasTech = CLAN_TECH_KEYS.some((k) => tech[k] !== "");
        return hasMembers || hasTech;
    }

    function updateClanSaveStatusUI(clanKey) {
        const saveBtn = document.getElementById(`war_${clanKey}_save_btn`);
        if (!saveBtn) return;

        const activePreset = warState[`${clanKey}Preset`];
        const currentName = (warState[`${clanKey}Name`] || "").trim();
        const isAutoSaved = Boolean(activePreset) && activePreset === currentName;

        saveBtn.classList.toggle("is-auto-saved", isAutoSaved);
        saveBtn.title = isAutoSaved
            ? `Auto-saved as "${activePreset}"`
            : "Save Clan (change name from default to auto-save)";
    }

    function autoSaveWarClan(clanKey, { promptOnConflict = false } = {}) {
        const defaultName = clanKey === "clan1" ? "Clan 1" : "Clan 2";
        const cleanName = (warState[`${clanKey}Name`] || "").trim().slice(0, 30);
        const activePreset = warState[`${clanKey}Preset`] || "";

        if (isDefaultClanName(cleanName)) {
            if (activePreset) {
                warState[`${clanKey}Preset`] = "";
                warState[`${clanKey}Name`] = cleanName || defaultName;
                clanUndoBaseline[clanKey] = null;
                saveWarState();
            }
            updateClanSaveStatusUI(clanKey);
            return false;
        }

        const savedClans = getSavedClansMap();
        const members = [...filterValidMembers(warState[`${clanKey}Members`])];

        if (activePreset && activePreset !== cleanName) {
            if (savedClans[cleanName]) {
                if (promptOnConflict && !confirm(`Clan "${cleanName}" already exists. Overwrite it?`)) {
                    warState[`${clanKey}Name`] = activePreset;
                    const nameInput = document.getElementById(`war_${clanKey}_name`);
                    if (nameInput) nameInput.value = activePreset;
                    saveWarState();
                    updateClanSaveStatusUI(clanKey);
                    return false;
                }
            }
            delete savedClans[activePreset];
            const otherSide = clanKey === "clan1" ? "clan2" : "clan1";
            if (warState[`${otherSide}Preset`] === activePreset) {
                warState[`${otherSide}Preset`] = cleanName;
                warState[`${otherSide}Name`] = cleanName;
            }
        } else if (!activePreset && savedClans[cleanName] && promptOnConflict) {
            if (!confirm(`Clan "${cleanName}" already exists. Overwrite it with this roster?`)) {
                warState[`${clanKey}Name`] = defaultName;
                const nameInput = document.getElementById(`war_${clanKey}_name`);
                if (nameInput) nameInput.value = defaultName;
                saveWarState();
                updateClanSaveStatusUI(clanKey);
                return false;
            }
        }

        const wasNewlyNamed = !activePreset;
        savedClans[cleanName] = buildSavedClanRecord(clanKey, members);
        setSavedClansMap(savedClans);

        warState[`${clanKey}Preset`] = cleanName;
        warState[`${clanKey}Name`] = cleanName;
        saveWarState();

        if (wasNewlyNamed || !clanUndoBaseline[clanKey]) {
            captureClanBaseline(clanKey);
        }

        if (typeof updateSimulatorProfileLists === "function") updateSimulatorProfileLists();
        updateClanSaveStatusUI(clanKey);
        return true;
    }

    function resetClanSlot(clanKey) {
        warState[`${clanKey}Preset`] = "";
        warState[`${clanKey}Name`] = clanKey === "clan1" ? "Clan 1" : "Clan 2";
        warState[`${clanKey}Members`] = [];
        warState[`${clanKey}Ranks`] = {};
        warState[`${clanKey}Tech`] = createEmptyClanTech();
        warState[`${clanKey}Sort`] = "rank";
        clanUndoBaseline[clanKey] = null;

        if (selectedSide === clanKey) {
            selectedSide = null;
            selectedProfile = null;
        }
        syncClanTechInputsFromState(clanKey);
        updateClanSaveStatusUI(clanKey);
    }

    function loadWarState() {
        const parsed = readStorageJson(WAR_STORAGE_KEY, null);
        if (!parsed) return;
        const savedClans = getSavedClansMap();
        const preset1 = typeof parsed.clan1Preset === "string" ? parsed.clan1Preset : "";
        const preset2 = typeof parsed.clan2Preset === "string" ? parsed.clan2Preset : "";
        const members1 = Array.isArray(parsed.clan1Members) ? parsed.clan1Members.slice(0, MAX_CLAN_SIZE) : [];
        const members2 = Array.isArray(parsed.clan2Members) ? parsed.clan2Members.slice(0, MAX_CLAN_SIZE) : [];
        const rawRanks1 = parsed.clan1Ranks !== undefined ? parsed.clan1Ranks : savedClans[preset1]?.ranks;
        const rawRanks2 = parsed.clan2Ranks !== undefined ? parsed.clan2Ranks : savedClans[preset2]?.ranks;

        warState = {
            ...warState,
            ...parsed,
            clan1Preset: preset1,
            clan2Preset: preset2,
            clan1Members: members1,
            clan2Members: members2,
            clan1Ranks: normalizeClanRanks(rawRanks1, members1),
            clan2Ranks: normalizeClanRanks(rawRanks2, members2),
            clan1Tech: normalizeClanTech(parsed.clan1Tech),
            clan2Tech: normalizeClanTech(parsed.clan2Tech),
            clan1Sort: normalizeWarSort(parsed.clan1Sort ?? savedClans[preset1]?.sortMode),
            clan2Sort: normalizeWarSort(parsed.clan2Sort ?? savedClans[preset2]?.sortMode),
            day6BonusPct: Math.max(0, Math.min(MAX_DAY6_BONUS_PCT, Math.round((Number(parsed.day6BonusPct) || 0) * 100) / 100))
        };

        ["clan1", "clan2"].forEach((clanKey) => {
            const preset = warState[`${clanKey}Preset`];
            if (preset && savedClans[preset]) {
                captureClanBaseline(clanKey);
            }
        });
    }

    const saveWarState = () => writeStorageJson(WAR_STORAGE_KEY, warState);

    function clearMatchupCache() {
        matchupCache.clear();
        pairWinRateCache.clear();
        if (typeof window.onWarCacheCleared === "function") window.onWarCacheCleared();
    }

    function syncActiveClanPresets() {
        const savedClans = getSavedClansMap();
        ["clan1", "clan2"].forEach((clanKey) => {
            const activePreset = warState[`${clanKey}Preset`];
            if (activePreset && !savedClans[activePreset]) {
                warState[`${clanKey}Preset`] = "";
                clanUndoBaseline[clanKey] = null;
            }
        });
    }

    window.toggleWarClanTech = function (clanKey) {
        clanTechOpen[clanKey] = !clanTechOpen[clanKey];
        const isOpen = clanTechOpen[clanKey];
        const drawer = document.getElementById(`war_${clanKey}_tech_drawer`);
        const btn = document.getElementById(`war_${clanKey}_tech_toggle`);
        if (drawer) drawer.style.display = isOpen ? "block" : "none";
        if (btn) {
            btn.classList.toggle("is-open", isOpen);
            btn.setAttribute("aria-expanded", String(isOpen));
        }
        if (isOpen) syncClanTechInputsFromState(clanKey);
    };

    window.updateWarClanTech = function (clanKey) {
        const nextTech = createEmptyClanTech();
        CLAN_TECH_KEYS.forEach((key) => {
            const el = document.getElementById(`war_${clanKey}_tech_${key}`);
            nextTech[key] = getRawFieldValue(el);
        });
        warState[`${clanKey}Tech`] = nextTech;
        saveWarState();
        autoSaveWarClan(clanKey);
    };

    window.applyWarClanTechToMembers = function (clanKey) {
        window.updateWarClanTech(clanKey);
        const members = filterValidMembers(warState[`${clanKey}Members`]);
        if (members.length === 0) {
            alert("No members in this clan to apply Clan Tech to.");
            return;
        }

        const tech = normalizeClanTech(warState[`${clanKey}Tech`]);
        const clanName = warState[`${clanKey}Name`];
        const fmtVal = (v) => (v !== "" ? v : "(blank)");

        const msg = [
            `Overwrite Clan Tech stats for all ${members.length} member(s) in "${clanName}"?`,
            "",
            `• Movespeed Bonus: ${fmtVal(tech.ms_bonus)}`,
            `• Range Bonus: ${fmtVal(tech.range_bonus)}`,
            `• War Dmg Bonus %: ${fmtVal(tech.war_dmg)}`,
            `• War HP Bonus %: ${fmtVal(tech.war_hp)}`
        ].join("\n");

        if (!confirm(msg)) return;

        const storedProfiles = getSavedProfiles();
        members.forEach((name) => {
            if (!storedProfiles[name]) return;
            CLAN_TECH_KEYS.forEach((key) => {
                storedProfiles[name][key] = tech[key];
            });
        });

        writeStorageJson("duelSim_profiles", storedProfiles);

        if (typeof updateSimulatorProfileLists === "function") updateSimulatorProfileLists();
        reloadActiveSimulatorProfiles(members);

        clearMatchupCache();
        renderWarView();

        const btn = document.querySelector(`#war_${clanKey}_tech_drawer .war-apply-tech-btn`);
        if (btn) {
            const origText = btn.textContent;
            btn.textContent = "Applied!";
            btn.style.borderColor = "#10b981";
            btn.style.color = "#10b981";
            setTimeout(() => {
                btn.textContent = origText;
                btn.style.borderColor = "";
                btn.style.color = "";
            }, 1200);
        }
    };

    window.saveNewWarClan = function (clanKey) {
        window.updateWarClanTech(clanKey);
        const currentName = warState[`${clanKey}Name`];
        const defaultPrompt = !isDefaultClanName(currentName) ? currentName : "";
        const inputName = prompt("Enter a name for this clan:", defaultPrompt);
        if (!inputName || !inputName.trim()) return;

        const cleanName = inputName.trim().slice(0, 30);
        if (isDefaultClanName(cleanName)) {
            alert(`Please choose a name other than "${cleanName}".`);
            return;
        }

        const savedClans = getSavedClansMap();
        if (savedClans[cleanName] && !confirm(`Clan "${cleanName}" already exists. Overwrite?`)) return;

        savedClans[cleanName] = buildSavedClanRecord(clanKey);
        setSavedClansMap(savedClans);

        warState[`${clanKey}Name`] = warState[`${clanKey}Preset`] = cleanName;
        captureClanBaseline(clanKey);
        saveWarState();
        if (typeof updateSimulatorProfileLists === "function") updateSimulatorProfileLists();
        renderWarView();
        flashActionButtonSuccess(`war_${clanKey}_save_as_btn`);
    };

    window.createNewWarClan = function (clanKey) {
        if (isUnnamedScratchpadDirty(clanKey)) {
            const label = warState[`${clanKey}Name`];
            if (!confirm(`"${label}" has unsaved members/tech. Clear it and start a new clan?`)) return;
        }
        resetClanSlot(clanKey);
        saveWarState();
        clearMatchupCache();
        renderWarView();
        flashActionButtonSuccess(`war_${clanKey}_new_btn`);
    };

    window.overwriteSavedWarClan = function (clanKey) {
        window.updateWarClanTech(clanKey);
        const cleanName = (warState[`${clanKey}Name`] || "").trim().slice(0, 30);
        if (isDefaultClanName(cleanName)) {
            return window.saveNewWarClan(clanKey);
        }

        if (autoSaveWarClan(clanKey, { promptOnConflict: true })) {
            captureClanBaseline(clanKey);
            renderWarView();
            flashActionButtonSuccess(`war_${clanKey}_save_btn`);
        }
    };

    window.loadSavedWarClan = function (clanKey, clanName) {
        const clanEntry = clanName && getSavedClansMap()[clanName];
        if (!clanEntry) return;

        if (isUnnamedScratchpadDirty(clanKey)) {
            const label = warState[`${clanKey}Name`];
            if (!confirm(`"${label}" has unsaved members/tech. Replace it with "${clanName}"?`)) return;
        }

        const members = filterValidMembers(clanEntry.members);
        warState[`${clanKey}Name`] = warState[`${clanKey}Preset`] = clanName;
        warState[`${clanKey}Members`] = members;
        warState[`${clanKey}Ranks`] = normalizeClanRanks(clanEntry.ranks, members);
        warState[`${clanKey}Tech`] = normalizeClanTech(clanEntry.tech);
        warState[`${clanKey}Sort`] = normalizeWarSort(clanEntry.sortMode);
        captureClanBaseline(clanKey);

        if (selectedSide === clanKey) {
            selectedSide = null;
            selectedProfile = null;
        }

        saveWarState();
        clearMatchupCache();
        renderWarView();
    };

    window.undoWarClanChanges = function (clanKey) {
        const baseline = clanUndoBaseline[clanKey];

        if (baseline) {
            const currentPreset = warState[`${clanKey}Preset`];
            const savedClans = getSavedClansMap();

            if (currentPreset && baseline.preset && currentPreset !== baseline.preset) {
                delete savedClans[currentPreset];
            }

            const restoredMembers = filterValidMembers(baseline.members);
            warState[`${clanKey}Preset`] = baseline.preset;
            warState[`${clanKey}Name`] = baseline.name;
            warState[`${clanKey}Members`] = restoredMembers;
            warState[`${clanKey}Ranks`] = normalizeClanRanks(baseline.ranks, restoredMembers);
            warState[`${clanKey}Tech`] = normalizeClanTech(baseline.tech);
            warState[`${clanKey}Sort`] = normalizeWarSort(baseline.sortMode);

            if (baseline.preset) {
                savedClans[baseline.preset] = buildSavedClanRecord(clanKey, restoredMembers);
                setSavedClansMap(savedClans);
                if (typeof updateSimulatorProfileLists === "function") updateSimulatorProfileLists();
            }

            if (selectedSide === clanKey && !warState[`${clanKey}Members`].includes(selectedProfile)) {
                selectedSide = null;
                selectedProfile = null;
            }
        } else {
            if (isUnnamedScratchpadDirty(clanKey)) {
                const label = warState[`${clanKey}Name`];
                if (!confirm(`Reset "${label}" and clear its unsaved members/tech?`)) return;
            }
            resetClanSlot(clanKey);
        }

        saveWarState();
        clearMatchupCache();
        renderWarView();
        flashActionButtonSuccess(`war_${clanKey}_undo_btn`);
    };

    // ==========================================
    // 3. CHOOSE A CLAN MODAL (SHARED PICKER)
    // ==========================================

    const warClanPicker = createManagedPickerModal({
        modalId: "war_clan_picker_modal",
        titleId: "war_clan_picker_title",
        searchId: "war_clan_picker_search",
        sortId: "war_clan_picker_sort",
        listId: "war_clan_picker_list",
        footerId: "war_clan_picker_footer",
        countId: "war_clan_sel_count",
        selectBtnId: "war_clan_btn_select",
        selectAllBtnId: "war_clan_btn_select_all",
        defaultTarget: "clan1",
        defaultSort: "power_desc",
        getTitleHtml: (clanKey) => {
            const label = clanKey === "clan1" ? "Clan 1" : "Clan 2";
            const color = clanKey === "clan1" ? "#60a5fa" : "#fb923c";
            return `Choose a Clan <span style="color:${color}; font-size:0.9rem; font-weight:500;">(${label})</span>`;
        },
        getSelectBtnClass: (clanKey) => (clanKey === "clan2" ? "btn-primary war-btn-orange" : "btn-primary"),
        onPick: (clanName, clanKey) => window.loadSavedWarClan(clanKey, clanName),
        onDelete: (targets) => {
            const savedClans = getSavedClansMap();
            const profiles = getSavedProfiles();
            const targetSet = new Set(targets);

            // Members belonging to any clan that is NOT being deleted
            const membersInOtherClans = new Set();
            for (const [cName, cObj] of Object.entries(savedClans)) {
                if (targetSet.has(cName) || !Array.isArray(cObj?.members)) continue;
                cObj.members.forEach((m) => membersInOtherClans.add(m));
            }

            // Unique existing profiles across the clan(s) being deleted
            const candidateMembers = new Set();
            targets.forEach((clanName) => {
                const members = savedClans[clanName]?.members;
                if (!Array.isArray(members)) return;
                members.forEach((m) => {
                    if (profiles[m]) candidateMembers.add(m);
                });
            });

            const membersToDelete = [];
            let sharedCount = 0;
            candidateMembers.forEach((name) => {
                if (membersInOtherClans.has(name)) {
                    sharedCount++;
                } else {
                    membersToDelete.push(name);
                }
            });

            const isSingle = targets.length === 1;
            const targetLabel = isSingle ? `"${targets[0]}"` : `${targets.length} saved clans`;
            const scopeLabel = isSingle ? "the clan" : "these clans";
            const delCount = membersToDelete.length;

            let detailMsg;
            if (delCount > 0 && sharedCount > 0) {
                detailMsg = `It will delete ${delCount} member profile${delCount === 1 ? "" : "s"} inside ${scopeLabel}. ${sharedCount} shared member${sharedCount === 1 ? "" : "s"} in other clans will be kept.`;
            } else if (delCount > 0) {
                detailMsg = `It will delete all ${delCount} member profile${delCount === 1 ? "" : "s"} inside ${scopeLabel}.`;
            } else if (sharedCount > 0) {
                detailMsg = `All ${sharedCount} member${sharedCount === 1 ? " is" : "s are"} also in other clans, so no member profiles will be deleted.`;
            } else {
                detailMsg = `There are no member profiles inside ${scopeLabel} to delete.`;
            }

            if (!confirm(`Are you sure you want to delete ${targetLabel}?\n\n${detailMsg}`)) return false;

            targets.forEach((clanName) => {
                delete savedClans[clanName];
                ["clan1", "clan2"].forEach((side) => {
                    if (warState[`${side}Preset`] === clanName) {
                        resetClanSlot(side);
                    }
                });
            });

            if (delCount > 0) {
                const deleteSet = new Set(membersToDelete);
                membersToDelete.forEach((name) => {
                    delete profiles[name];
                });
                writeStorageJson("duelSim_profiles", profiles);

                const order = readStorageJson("duelSim_profileOrder", null);
                if (Array.isArray(order)) {
                    writeStorageJson("duelSim_profileOrder", order.filter((name) => !deleteSet.has(name)));
                }

                ["p", "e"].forEach((side) => {
                    const last = localStorage.getItem(`duelSim_last_${side}`);
                    if (last && deleteSet.has(last)) {
                        localStorage.removeItem(`duelSim_last_${side}`);
                        if (typeof setFighterName === "function") {
                            setFighterName(side, side === "p" ? "Player 1" : "Player 2");
                        }
                    }
                });

                if (selectedProfile && deleteSet.has(selectedProfile)) {
                    selectedSide = null;
                    selectedProfile = null;
                }
            }

            setSavedClansMap(savedClans);
            saveWarState();
            clearMatchupCache();
            if (typeof updateSimulatorProfileLists === "function") updateSimulatorProfileLists();
            if (typeof updateLiveAnalytics === "function") updateLiveAnalytics();
            renderWarView();
            return true;
        },
        renderList: ({ listEl, target, rawQuery, query, sortMode, buildRow }) => {
            const savedClans = getSavedClansMap();
            const profiles = getSavedProfiles();
            const allClanNames = Object.keys(savedClans);

            if (allClanNames.length === 0) {
                listEl.innerHTML = `<div class="war-empty-state"><p>No saved clans yet. Assign members and click Save As to create one.</p></div>`;
                return [];
            }

            const entries = allClanNames.map((clanName) => {
                const members = filterValidMembers(savedClans[clanName]?.members, profiles);
                const totalPower = members.reduce((sum, m) => sum + computeProfileBasePower(profiles[m]), 0);
                return { clanName, members, count: members.length, totalPower };
            }).filter((entry) => !query || entry.clanName.toLowerCase().includes(query) || entry.members.some((m) => m.toLowerCase().includes(query)));

            entries.sort((a, b) => {
                if (sortMode === "power_asc") return a.totalPower - b.totalPower;
                if (sortMode === "name_asc") return a.clanName.localeCompare(b.clanName, undefined, { sensitivity: "base" });
                return b.totalPower - a.totalPower;
            });

            if (entries.length === 0) {
                listEl.innerHTML = `<div class="war-empty-state"><p>No clans match "${escapeHtmlAttr(rawQuery)}".</p></div>`;
                return [];
            }

            const activePreset = warState[`${target}Preset`];
            const rowClass = target === "clan1" ? "war-row-c1" : "war-row-c2";

            listEl.innerHTML = "";
            return entries.map((entry) => {
                listEl.appendChild(buildRow({
                    name: entry.clanName,
                    rowClass,
                    isSelected: activePreset === entry.clanName,
                    badgesHtml: `
                        <span class="war-count-pill">${entry.count} / ${MAX_CLAN_SIZE}</span>
                        <span class="war-member-power">${UI_ICONS.swords} ${formatPower(entry.totalPower)}</span>
                    `,
                    renameTitle: "Rename clan",
                    onRename: (name, e) => window.renameSavedWarClan(name, e)
                }));
                return entry.clanName;
            });
        }
    });

    window.openWarClanPicker = (clanKey) => warClanPicker.open(clanKey);
    window.closeWarClanPicker = () => warClanPicker.close();
    window.selectCheckedWarClan = () => warClanPicker.selectSingle();
    window.toggleSelectAllWarClans = () => warClanPicker.toggleSelectAll();
    window.deleteSelectedWarClans = () => warClanPicker.deleteSelected();
    window.renderWarClanPickerList = () => warClanPicker.render();

    window.renameSavedWarClan = function (oldName, e) {
        if (e) e.stopPropagation();
        const savedClans = getSavedClansMap();
        if (!savedClans[oldName]) return;

        const inputName = prompt("Enter new name for clan:", oldName);
        if (!inputName || !inputName.trim() || inputName.trim() === oldName) return;
        const newName = inputName.trim().slice(0, 30);

        if (isDefaultClanName(newName)) {
            alert(`Please choose a name other than "${newName}".`);
            return;
        }

        if (savedClans[newName]) {
            alert(`Clan "${newName}" already exists.`);
            return;
        }

        savedClans[newName] = savedClans[oldName];
        delete savedClans[oldName];
        setSavedClansMap(savedClans);

        if (warClanPicker.selectedSet.has(oldName)) {
            warClanPicker.selectedSet.delete(oldName);
            warClanPicker.selectedSet.add(newName);
        }

        ["clan1", "clan2"].forEach((side) => {
            if (warState[`${side}Preset`] === oldName) {
                warState[`${side}Preset`] = newName;
                warState[`${side}Name`] = newName;
                if (clanUndoBaseline[side]?.preset === oldName) {
                    clanUndoBaseline[side].preset = newName;
                    clanUndoBaseline[side].name = newName;
                }
            }
        });

        saveWarState();
        if (typeof updateSimulatorProfileLists === "function") updateSimulatorProfileLists();
        renderWarView();
        window.renderWarClanPickerList();
    };

    window.onWarProfileRenamed = function (oldName, newName) {
        if (!oldName || !newName || oldName === newName) return;
        let modified = false;

        ["clan1", "clan2"].forEach((clanKey) => {
            const membersKey = `${clanKey}Members`;
            const ranksKey = `${clanKey}Ranks`;

            if (Array.isArray(warState[membersKey]) && warState[membersKey].includes(oldName)) {
                warState[membersKey] = warState[membersKey].map((m) => (m === oldName ? newName : m));
                modified = true;
            }
            if (warState[ranksKey] && Object.prototype.hasOwnProperty.call(warState[ranksKey], oldName)) {
                warState[ranksKey][newName] = warState[ranksKey][oldName];
                delete warState[ranksKey][oldName];
                modified = true;
            }

            const base = clanUndoBaseline[clanKey];
            if (base) {
                if (Array.isArray(base.members)) {
                    base.members = base.members.map((m) => (m === oldName ? newName : m));
                }
                if (base.ranks && Object.prototype.hasOwnProperty.call(base.ranks, oldName)) {
                    base.ranks[newName] = base.ranks[oldName];
                    delete base.ranks[oldName];
                }
            }
        });

        if (selectedProfile === oldName) selectedProfile = newName;
        if (modalTempSelection.has(oldName)) {
            modalTempSelection.delete(oldName);
            modalTempSelection.add(newName);
        }
        if (editingProfileName === oldName) editingProfileName = newName;

        if (modified) saveWarState();
    };

    // ==========================================
    // 4. MATCHUP CALCULATION & ROSTER RENDERING
    // ==========================================

    function getMatchupsForSelected() {
        if (!selectedSide || !selectedProfile) return null;

        const profiles = getSavedProfiles();
        if (!profiles[selectedProfile]) return null;

        const opposingList = selectedSide === "clan1" ? warState.clan2Members : warState.clan1Members;
        const validOpponents = opposingList.filter((name) => Boolean(profiles[name]));

        const cacheKey = `${selectedSide}|${selectedProfile}|${WAR_PVP_MULT}|${warState.simCount}|${validOpponents.join(",")}`;
        if (matchupCache.has(cacheKey)) return matchupCache.get(cacheKey);

        const results = new Map();
        for (const oppName of validOpponents) {
            const p1Name = selectedSide === "clan1" ? selectedProfile : oppName;
            const p2Name = selectedSide === "clan1" ? oppName : selectedProfile;
            results.set(oppName, getCachedPairWinRate(p1Name, p2Name, profiles));
        }

        matchupCache.set(cacheKey, results);
        return results;
    }

    function renderWarView() {
        const profiles = getSavedProfiles();

        const prevLen1 = warState.clan1Members.length;
        const prevLen2 = warState.clan2Members.length;
        const prevRankCount1 = Object.keys(warState.clan1Ranks || {}).length;
        const prevRankCount2 = Object.keys(warState.clan2Ranks || {}).length;

        warState.clan1Members = filterValidMembers(warState.clan1Members, profiles);
        warState.clan2Members = filterValidMembers(warState.clan2Members, profiles);
        warState.clan1Ranks = normalizeClanRanks(warState.clan1Ranks, warState.clan1Members);
        warState.clan2Ranks = normalizeClanRanks(warState.clan2Ranks, warState.clan2Members);

        const c1Changed = warState.clan1Members.length !== prevLen1 || Object.keys(warState.clan1Ranks).length !== prevRankCount1;
        const c2Changed = warState.clan2Members.length !== prevLen2 || Object.keys(warState.clan2Ranks).length !== prevRankCount2;

        if (c1Changed || c2Changed) {
            saveWarState();
            if (c1Changed) autoSaveWarClan("clan1");
            if (c2Changed) autoSaveWarClan("clan2");
        }

        if (selectedProfile && !profiles[selectedProfile]) {
            selectedSide = null;
            selectedProfile = null;
        }

        const simsInput = document.getElementById("war_sim_count");
        if (simsInput && document.activeElement !== simsInput) simsInput.value = warState.simCount;

        syncActiveClanPresets();
        const winRateMap = getMatchupsForSelected();

        renderClanColumn("clan1", profiles, winRateMap);
        renderClanColumn("clan2", profiles, winRateMap);
    }

    function renderClanColumn(clanKey, profiles, winRateMap) {
        const isClan1 = clanKey === "clan1";
        const members = warState[`${clanKey}Members`];
        const clanName = warState[`${clanKey}Name`];
        const isOpposingSide = selectedSide !== null && selectedSide !== clanKey;

        const nameInput = document.getElementById(`war_${clanKey}_name`);
        if (nameInput && document.activeElement !== nameInput) nameInput.value = clanName;

        updateClanSaveStatusUI(clanKey);
        syncClanTechInputsFromState(clanKey);

        const countEl = document.getElementById(`war_${clanKey}_count`);
        if (countEl) countEl.textContent = `${members.length} / ${MAX_CLAN_SIZE}`;

        const newMemberBtn = document.getElementById(`war_${clanKey}_new_member_btn`);
        if (newMemberBtn) {
            const isFull = members.length >= MAX_CLAN_SIZE;
            newMemberBtn.disabled = isFull;
            newMemberBtn.title = isFull
                ? `Clan is full (${MAX_CLAN_SIZE}/${MAX_CLAN_SIZE})`
                : "Create new profile and add to clan";
        }

        let totalClanPower = 0;
        const enriched = members.map((name) => {
            const power = computeProfileBasePower(profiles[name]);
            totalClanPower += power;
            return {
                name,
                power,
                winRate: isOpposingSide && winRateMap ? winRateMap.get(name) : null
            };
        });

        const totalPowerEl = document.getElementById(`war_${clanKey}_total_power`);
        if (totalPowerEl) totalPowerEl.textContent = formatPower(totalClanPower);

        const sortMode = getClanSortMode(clanKey);
        warState[`${clanKey}Sort`] = sortMode;
        const sortSelect = document.getElementById(`war_${clanKey}_sort`);
        if (sortSelect) sortSelect.value = sortMode;

        const compareByWinRate = (a, b) => {
            const diff = (b.winRate ?? -1) - (a.winRate ?? -1);
            return diff !== 0 ? diff : (isClan1 ? a.power - b.power : b.power - a.power);
        };

        if (sortMode === "rank") {
            const powerMap = Object.fromEntries(enriched.map((item) => [item.name, item.power]));
            const byName = new Map(enriched.map((item) => [item.name, item]));
            const ordered = sortClanMembersByRank(enriched.map((item) => item.name), warState[`${clanKey}Ranks`], powerMap);
            enriched.splice(0, enriched.length, ...ordered.map((name) => byName.get(name)));
        } else {
            enriched.sort((a, b) => b.power - a.power || a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
        }

        const top5Targets = new Set();
        if (isOpposingSide && enriched.length > 0) {
            const byWr = [...enriched].sort(compareByWinRate);
            for (let i = 0; i < Math.min(MAX_WAR_TARGETS, byWr.length); i++) {
                if ((byWr[i].winRate ?? 0) > 0) top5Targets.add(byWr[i].name);
            }
        }

        const bannerEl = document.getElementById(`war_${clanKey}_banner`);
        if (bannerEl) {
            if (isOpposingSide && selectedProfile) {
                const selectedLabel = escapeHtmlAttr(selectedProfile);
                bannerEl.style.display = "flex";
                bannerEl.innerHTML = isClan1
                    ? `<span>Win chance vs <strong class="p2-color">${selectedLabel}</strong></span><span class="war-banner-hint">Top 5 counters highlighted</span>`
                    : `<span>Targets for <strong class="p1-color">${selectedLabel}</strong></span><span class="war-banner-hint">Top 5 targets highlighted</span>`;
            } else {
                bannerEl.style.display = "none";
                bannerEl.innerHTML = "";
            }
        }

        const listEl = document.getElementById(`war_${clanKey}_list`);
        if (!listEl) return;

        if (enriched.length === 0) {
            listEl.innerHTML = `
                <div class="war-empty-state">
                    <p>No members assigned yet.</p>
                </div>`;
            return;
        }

        listEl.innerHTML = enriched.map((item, idx) => {
            const isSelected = selectedSide === clanKey && selectedProfile === item.name;
            const isTop5 = isOpposingSide && top5Targets.has(item.name);
            const rowClasses = [
                "war-member-row",
                isClan1 ? "war-row-c1" : "war-row-c2",
                isSelected ? "is-selected" : "",
                isTop5 ? "is-top-target" : ""
            ].filter(Boolean).join(" ");

            let winBadgeHtml = "";
            let simJumpHtml = "";

            if (isOpposingSide && typeof item.winRate === "number") {
                const wr = item.winRate;
                const tierClass = wr >= 75 ? "wr-high" : wr >= 45 ? "wr-mid" : "wr-low";
                const formattedWr = wr % 1 === 0 ? `${wr}%` : `${wr.toFixed(1)}%`;
                const badgeTitle = isClan1
                    ? `${escapeHtmlAttr(item.name)}'s win rate vs ${escapeHtmlAttr(selectedProfile)}`
                    : `${escapeHtmlAttr(selectedProfile)}'s win rate vs ${escapeHtmlAttr(item.name)}`;
                const starTitle = isClan1 ? "Top 5 Counter" : "Top 5 Target";

                winBadgeHtml = `
                    <span class="war-wr-badge ${tierClass}" title="${badgeTitle}">
                        ${isTop5 ? `<span class="war-top-star" title="${starTitle}">★</span>` : ""}${formattedWr}
                    </span>`;
                simJumpHtml = `
                    <button type="button" class="icon-btn war-sim-jump-btn" title="Open matchup in Simulator"
                        onclick="event.stopPropagation(); window.openMatchupInSimulator('${escapeJsString(item.name)}')">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                            <polyline points="15 3 21 3 21 9"></polyline>
                            <line x1="10" y1="14" x2="21" y2="3"></line>
                        </svg>
                    </button>`;
            }

            return `
                <div class="${rowClasses}" onclick="window.toggleWarMemberSelection('${clanKey}', '${escapeJsString(item.name)}')">
                    <span class="war-rank">#${idx + 1}</span>
                    <span class="war-member-name" title="${escapeHtmlAttr(item.name)}">${escapeHtmlAttr(item.name)}</span>
                    <span class="war-member-power" title="Click to edit profile stats" style="cursor: pointer;"
                        onclick="event.stopPropagation(); window.openWarProfileEditModal('${escapeJsString(item.name)}')">
                        ${UI_ICONS.swords}
                        <span>${formatPower(item.power)}</span>
                    </span>
                    ${winBadgeHtml}
                    ${simJumpHtml}
                </div>`;
        }).join("");
    }

    // ==========================================
    // 5. INTERACTIONS & MATCHUP INSPECTION
    // ==========================================

    window.removeWarMember = function (clanKey, profileName) {
        warState[`${clanKey}Members`] = warState[`${clanKey}Members`].filter((n) => n !== profileName);
        warState[`${clanKey}Ranks`] = normalizeClanRanks(warState[`${clanKey}Ranks`], warState[`${clanKey}Members`]);
        if (selectedSide === clanKey && selectedProfile === profileName) {
            selectedSide = null;
            selectedProfile = null;
        }
        saveWarState();
        autoSaveWarClan(clanKey);
        clearMatchupCache();
        renderWarView();
    };

    window.toggleWarMemberSelection = function (clanKey, profileName) {
        if (selectedSide === clanKey && selectedProfile === profileName) {
            selectedSide = null;
            selectedProfile = null;
        } else {
            selectedSide = clanKey;
            selectedProfile = profileName;
        }
        renderWarView();
    };

    window.changeWarClanSort = function (clanKey, newSort) {
        warState[`${clanKey}Sort`] = normalizeWarSort(newSort);
        saveWarState();
        autoSaveWarClan(clanKey);
        renderWarView();
    };

    window.updateWarClanName = function (clanKey, newName) {
        warState[`${clanKey}Name`] = (newName || "").trim().slice(0, 30) || (clanKey === "clan1" ? "Clan 1" : "Clan 2");
        saveWarState();
        updateClanSaveStatusUI(clanKey);
    };

    window.commitWarClanName = function (clanKey) {
        const input = document.getElementById(`war_${clanKey}_name`);
        if (input) {
            const trimmed = input.value.trim().slice(0, 30);
            warState[`${clanKey}Name`] = trimmed || (clanKey === "clan1" ? "Clan 1" : "Clan 2");
            if (!trimmed) input.value = warState[`${clanKey}Name`];
        }
        autoSaveWarClan(clanKey, { promptOnConflict: true });
    };

    window.updateWarGlobalSettings = function () {
        const simsInput = document.getElementById("war_sim_count");
        warState.simCount = Math.max(10, Math.min(5000, Math.round(Number(simsInput?.value) || 250)));
        if (simsInput) simsInput.value = warState.simCount;
        saveWarState();
        clearMatchupCache();
        renderWarView();
    };

    window.openMatchupInSimulator = function (opponentName) {
        if (!selectedSide || !selectedProfile) return;

        const pairs = selectedSide === "clan1"
            ? [["p", selectedProfile], ["e", opponentName]]
            : [["p", opponentName], ["e", selectedProfile]];

        switchTab("sim");

        pairs.forEach(([prefix, name]) => {
            loadSimulatorProfile(prefix, name);
            const mult = document.getElementById(`${prefix}_hp_mult`);
            if (mult) {
                mult.value = WAR_PVP_MULT;
                mult.dataset.raw = String(WAR_PVP_MULT);
                handleSimulatorInput(prefix);
            }
        });
    };

    // ==========================================
    // 6. TWO-STEP CLAN ROSTER, RANKING & ADD PROFILES MODAL
    // ==========================================

    function resetWarModalMode(mode, titleText) {
        modalMode = mode;
        modalTempSelection.clear();
        modalExpandedClans.clear();
        rankPickerOpen = false;
        rosterRangeTracker.reset();

        const titleEl = document.getElementById("war_modal_title");
        const searchInput = document.getElementById("war_modal_search");
        if (titleEl) titleEl.textContent = titleText;
        if (searchInput) searchInput.value = "";
        renderWarRankPicker();
    }

    window.openWarRosterModal = function (clanKey) {
        modalTargetClan = clanKey;
        resetWarModalMode("roster", `Members — ${warState[`${clanKey}Name`]}`);

        const sortEl = document.getElementById("war_modal_sort");
        if (sortEl) sortEl.value = "rank";

        const modal = document.getElementById("war_select_modal");
        if (modal) {
            modal.querySelectorAll('[onclick*="openWarCreateProfileModal"]').forEach((btn) => {
                if (btn.id !== "war_modal_create_btn") btn.style.display = "none";
            });
        }

        renderWarModalList();
        if (modal) modal.style.display = "flex";
    };

    window.closeWarRosterModal = function () {
        const modal = document.getElementById("war_select_modal");
        if (modal) modal.style.display = "none";
        modalTargetClan = null;
        modalMode = "roster";
        modalTempSelection.clear();
        modalExpandedClans.clear();
        rankPickerOpen = false;
        rosterRangeTracker.reset();
        renderWarRankPicker();
    };

    window.switchWarModalToAddMode = function () {
        if (!modalTargetClan) return;
        const currentMembers = filterValidMembers(warState[`${modalTargetClan}Members`]);
        if (currentMembers.length >= MAX_CLAN_SIZE) return;

        resetWarModalMode("add", `Add Profiles — ${warState[`${modalTargetClan}Name`]}`);
        renderWarModalList();
    };

    window.switchWarModalToRosterMode = function () {
        if (!modalTargetClan) return;
        resetWarModalMode("roster", `Members — ${warState[`${modalTargetClan}Name`]}`);
        renderWarModalList();
    };

    window.toggleWarModalClanGroup = function (clanName) {
        if (modalExpandedClans.has(clanName)) modalExpandedClans.delete(clanName);
        else modalExpandedClans.add(clanName);
        renderWarModalList();
    };

    window.filterWarModalList = () => renderWarModalList();

    window.toggleWarModalProfile = function (profileName, checkboxEl, event) {
        if (!modalTargetClan) return;

        if (modalMode === "roster") {
            const targetState = checkboxEl.checked;
            const checkboxes = Array.from(document.querySelectorAll("#war_modal_list .war-select-checkbox"));

            rosterRangeTracker.handle(checkboxes, checkboxEl, event, (cb) => {
                const name = cb.dataset.profile;
                if (!name) return;
                if (targetState) modalTempSelection.add(name);
                else modalTempSelection.delete(name);
            });

            checkboxes.forEach((box) => {
                box.checked = modalTempSelection.has(box.dataset.profile);
            });

            updateWarModalFooter();
            return;
        }

        // modalMode === "add"
        const profiles = getSavedProfiles();
        const existingMembers = filterValidMembers(warState[`${modalTargetClan}Members`], profiles);
        const existingSet = new Set(existingMembers);
        const remainingSlots = Math.max(0, MAX_CLAN_SIZE - existingSet.size);

        if (existingSet.has(profileName)) {
            checkboxEl.checked = true;
            return;
        }

        const targetState = checkboxEl.checked;
        if (targetState && modalTempSelection.size >= remainingSlots) {
            checkboxEl.checked = false;
            return;
        }

        const enabledCheckboxes = Array.from(
            document.querySelectorAll("#war_modal_list .war-select-checkbox:not(:disabled)")
        );

        rosterRangeTracker.handle(enabledCheckboxes, checkboxEl, event, (cb) => {
            const name = cb.dataset.profile;
            if (!name || existingSet.has(name)) return;
            if (targetState) {
                if (!modalTempSelection.has(name)) {
                    if (modalTempSelection.size >= remainingSlots) {
                        cb.checked = false;
                        return false;
                    }
                    modalTempSelection.add(name);
                }
            } else {
                modalTempSelection.delete(name);
            }
        });

        const isAtCap = modalTempSelection.size >= remainingSlots;
        document.querySelectorAll("#war_modal_list .war-select-checkbox").forEach((box) => {
            const name = box.dataset.profile;
            if (existingSet.has(name)) {
                box.checked = true;
                box.disabled = true;
                return;
            }
            const checked = modalTempSelection.has(name);
            box.checked = checked;
            box.disabled = !checked && isAtCap;
        });

        const savedClans = getSavedClansMap();
        document.querySelectorAll("#war_modal_list .war-modal-clan-group").forEach((groupEl) => {
            const cName = groupEl.dataset.clan;
            const pill = groupEl.querySelector(".war-modal-clan-count");
            if (!cName || !pill || !savedClans[cName]) return;
            const validMembers = filterValidMembers(savedClans[cName].members, profiles);
            const selCount = validMembers.filter((m) => modalTempSelection.has(m)).length;
            pill.textContent = selCount > 0 ? `${selCount} / ${validMembers.length} selected` : `${validMembers.length} members`;
            pill.classList.toggle("has-selected", selCount > 0);
        });

        updateWarModalFooter();
    };

    window.onWarModalSecondaryAction = function () {
        if (modalMode === "add") {
            return window.switchWarModalToRosterMode();
        }
        if (modalTempSelection.size === 0) return;
        rankPickerOpen = !rankPickerOpen;
        renderWarRankPicker();
        updateWarModalFooter();
    };

    window.assignSelectedWarRank = function (targetRank) {
        if (!modalTargetClan || modalMode !== "roster" || modalTempSelection.size === 0) return;

        const members = filterValidMembers(warState[`${modalTargetClan}Members`]);
        const ranksKey = `${modalTargetClan}Ranks`;
        const selectedNames = Array.from(modalTempSelection).filter((n) => members.includes(n));
        if (selectedNames.length === 0) return;

        const result = applyClanRankAssignment(members, warState[ranksKey], selectedNames, targetRank);
        if (result.reason) return;

        if (result.changed) {
            warState[ranksKey] = result.ranks;
            saveWarState();
            autoSaveWarClan(modalTargetClan);
        }

        rankPickerOpen = false;
        modalTempSelection.clear();
        rosterRangeTracker.reset();

        const sortEl = document.getElementById("war_modal_sort");
        if (sortEl) sortEl.value = "rank";

        renderWarModalList();
        renderWarView();
    };

    function renderWarRankPicker() {
        const pickerEl = document.getElementById("war_rank_picker");
        if (!pickerEl) return;

        if (!modalTargetClan || modalMode !== "roster" || modalTempSelection.size === 0 || !rankPickerOpen) {
            pickerEl.style.display = "none";
            pickerEl.innerHTML = "";
            return;
        }

        const currentMembers = filterValidMembers(warState[`${modalTargetClan}Members`]);
        const ranksMap = warState[`${modalTargetClan}Ranks`] || {};
        const selectedNames = Array.from(modalTempSelection).filter((n) => currentMembers.includes(n));

        if (selectedNames.length === 0) {
            rankPickerOpen = false;
            pickerEl.style.display = "none";
            pickerEl.innerHTML = "";
            return;
        }

        const selCount = selectedNames.length;
        const hintText = selCount === 1
            ? "1-slot ranks swap automatically"
            : "Select 1 member for Leader / Cmdr / Capt";

        const buttonsHtml = CLAN_RANK_DEFS.map((def) => {
            const status = getClanRankOptionStatus(currentMembers, ranksMap, selectedNames, def.key);
            const alreadyInTarget = selectedNames.filter((n) => getMemberClanRank(ranksMap, n) === def.key).length;

            let countLabel = "";
            let titleText = `Assign ${def.label}`;

            if (def.limit === 1) {
                if (selCount > 1) {
                    countLabel = `${status.currentCount}/1`;
                    titleText = `${def.label} is limited to 1 member (select 1 member to swap)`;
                } else if (status.isCurrent) {
                    countLabel = "Current";
                    titleText = `Already ${def.label}`;
                } else if (status.willSwap && status.swapTarget) {
                    countLabel = "Swap";
                    titleText = `Swap ${def.label} with ${status.swapTarget}`;
                } else {
                    countLabel = `${status.currentCount}/1`;
                }
            } else if (Number.isFinite(def.limit)) {
                countLabel = `${status.currentCount}/${def.limit}`;
                if (status.disabled) {
                    const remaining = Math.max(0, def.limit - status.currentCount);
                    const needed = selCount - alreadyInTarget;
                    titleText = `Not enough ${def.label} slots (need ${needed}, ${remaining} left)`;
                } else if (status.isCurrent) {
                    titleText = `Already ${def.label}`;
                } else {
                    titleText = `Assign ${def.label} (${status.currentCount}/${def.limit} used)`;
                }
            } else {
                countLabel = `${status.currentCount}/∞`;
                titleText = status.isCurrent
                    ? `Already ${def.label}`
                    : `Assign ${def.label} (no limit)`;
            }

            const classes = ["war-rank-option-btn", status.isCurrent ? "is-current" : ""].filter(Boolean).join(" ");

            return `
                <button type="button" class="${classes}"
                    ${status.disabled ? "disabled" : ""}
                    title="${escapeHtmlAttr(titleText)}"
                    onclick="window.assignSelectedWarRank('${escapeJsString(def.key)}')">
                    <span class="war-rank-option-name">${escapeHtmlAttr(def.label)}</span>
                    <span class="war-rank-option-count">${escapeHtmlAttr(countLabel)}</span>
                </button>`;
        }).join("");

        pickerEl.style.display = "flex";
        pickerEl.innerHTML = `
            <div class="war-rank-picker-header">
                <span class="war-rank-picker-title">Assign Rank (${selCount} selected)</span>
                <span class="war-rank-picker-hint">${escapeHtmlAttr(hintText)}</span>
            </div>
            <div class="war-rank-picker-grid">${buttonsHtml}</div>
        `;
    }

    window.applyWarRosterModal = function () {
        if (!modalTargetClan) return;

        if (modalMode === "roster") {
            if (modalTempSelection.size === 0) {
                return window.switchWarModalToAddMode();
            }

            const membersKey = `${modalTargetClan}Members`;
            const ranksKey = `${modalTargetClan}Ranks`;
            warState[membersKey] = warState[membersKey].filter((n) => !modalTempSelection.has(n));
            warState[ranksKey] = normalizeClanRanks(warState[ranksKey], warState[membersKey]);

            if (selectedSide === modalTargetClan && modalTempSelection.has(selectedProfile)) {
                selectedSide = null;
                selectedProfile = null;
            }

            rankPickerOpen = false;
            modalTempSelection.clear();
            rosterRangeTracker.reset();
            saveWarState();
            autoSaveWarClan(modalTargetClan);
            clearMatchupCache();
            renderWarModalList();
            renderWarView();
            return;
        }

        // modalMode === "add"
        if (modalTempSelection.size === 0) return;

        const profiles = getSavedProfiles();
        const membersKey = `${modalTargetClan}Members`;
        const existing = filterValidMembers(warState[membersKey], profiles);
        const existingSet = new Set(existing);
        const additions = Array.from(modalTempSelection).filter((n) => Boolean(profiles[n]) && !existingSet.has(n));

        warState[membersKey] = [...existing, ...additions].slice(0, MAX_CLAN_SIZE);

        saveWarState();
        autoSaveWarClan(modalTargetClan);
        clearMatchupCache();
        closeWarRosterModal();
        renderWarView();
    };

    function renderWarModalList() {
        const listEl = document.getElementById("war_modal_list");
        if (!listEl || !modalTargetClan) return;

        const profiles = getSavedProfiles();
        const getPower = (name) => computeProfileBasePower(profiles[name]);
        const accentClass = modalTargetClan === "clan2" ? "war-modal-c2" : "war-modal-c1";
        const query = (document.getElementById("war_modal_search")?.value || "").trim().toLowerCase();
        const rawSort = document.getElementById("war_modal_sort")?.value || "rank";
        const sortMode = rawSort === "custom" ? "rank" : rawSort;

        // ------------------------------------------
        // VIEW 1: CURRENT CLAN MEMBERS (RANK / REMOVE MODE)
        // ------------------------------------------
        if (modalMode === "roster") {
            const currentMembers = filterValidMembers(warState[`${modalTargetClan}Members`], profiles);
            const ranksMap = warState[`${modalTargetClan}Ranks`] || {};

            if (currentMembers.length === 0) {
                listEl.innerHTML = `<div class="war-empty-state"><p>No members in this clan yet. Use "Create New" or "Add Existing Profile" below.</p></div>`;
                updateWarModalFooter();
                return;
            }

            const matching = query ? currentMembers.filter((name) => name.toLowerCase().includes(query)) : currentMembers;
            const filtered = sortMode === "rank"
                ? sortClanMembersByRank(matching, ranksMap, getPower)
                : sortProfileNames(matching, sortMode, getPower);

            if (filtered.length === 0) {
                listEl.innerHTML = `<div class="war-empty-state"><p>No members match "${escapeHtmlAttr(query)}".</p></div>`;
                updateWarModalFooter();
                return;
            }

            listEl.innerHTML = filtered.map((name) => {
                const isChecked = modalTempSelection.has(name);
                const rankDef = getClanRankDef(getMemberClanRank(ranksMap, name));
                return `
                    <label class="war-member-row war-modal-item ${accentClass}" data-profile="${escapeHtmlAttr(name)}">
                        <input type="checkbox" class="war-select-checkbox"
                            data-profile="${escapeHtmlAttr(name)}"
                            ${isChecked ? "checked" : ""}
                            onclick="window.toggleWarModalProfile('${escapeJsString(name)}', this, event)" />
                        <span class="war-modal-name">${escapeHtmlAttr(name)}</span>
                        <span class="war-member-rank-badge is-${rankDef.key}" title="${escapeHtmlAttr(rankDef.label)}">${escapeHtmlAttr(rankDef.short)}</span>
                        <span class="war-member-power">${UI_ICONS.swords} ${formatPower(getPower(name))}</span>
                    </label>`;
            }).join("");

            updateWarModalFooter();
            return;
        }

        // ------------------------------------------
        // VIEW 2: ADD FROM EXISTING PROFILES
        // ------------------------------------------
        const savedClans = getSavedClansMap();
        const orderList = getProfileOrder().filter((name) => Boolean(profiles[name]));
        const orderIndexMap = new Map(orderList.map((name, idx) => [name, idx]));

        const existingSet = new Set(filterValidMembers(warState[`${modalTargetClan}Members`], profiles));
        const remainingSlots = Math.max(0, MAX_CLAN_SIZE - existingSet.size);
        const isAtCap = modalTempSelection.size >= remainingSlots;

        const opposingClanKey = modalTargetClan === "clan1" ? "clan2" : "clan1";
        const opposingMembers = new Set(warState[`${opposingClanKey}Members`]);
        const opposingClanName = warState[`${opposingClanKey}Name`];

        if (orderList.length === 0) {
            listEl.innerHTML = `<div class="war-empty-state"><p>No saved profiles yet.</p></div>`;
            updateWarModalFooter();
            return;
        }

        const renderMemberRowHtml = (name) => {
            const alreadyInClan = existingSet.has(name);
            const isChecked = alreadyInClan || modalTempSelection.has(name);
            const isDisabled = alreadyInClan || (!isChecked && isAtCap);

            let badgeHtml = "";
            if (alreadyInClan) {
                badgeHtml = `<span class="war-other-clan-tag">In Clan</span>`;
            } else if (opposingMembers.has(name)) {
                badgeHtml = `<span class="war-other-clan-tag">In ${escapeHtmlAttr(opposingClanName)}</span>`;
            }

            const greyedStyle = alreadyInClan ? ` style="opacity: 0.45; cursor: not-allowed;"` : "";

            return `
                <label class="war-member-row war-modal-item ${accentClass}${alreadyInClan ? " is-already-member" : ""}"${greyedStyle}>
                    <input type="checkbox" class="war-select-checkbox"
                        data-profile="${escapeHtmlAttr(name)}"
                        ${isChecked ? "checked" : ""}
                        ${isDisabled ? "disabled" : ""}
                        onclick="window.toggleWarModalProfile('${escapeJsString(name)}', this, event)" />
                    <span class="war-modal-name">${escapeHtmlAttr(name)}</span>
                    ${badgeHtml}
                    <span class="war-member-power">${UI_ICONS.swords} ${formatPower(getPower(name))}</span>
                </label>`;
        };

        const assignedInAnyClan = new Set();
        const clanEntries = Object.entries(savedClans).map(([clanName, clanData]) => {
            const validMembers = filterValidMembers(clanData?.members, profiles);
            validMembers.forEach((m) => assignedInAnyClan.add(m));
            const totalPower = validMembers.reduce((sum, m) => sum + getPower(m), 0);
            const clanNameMatches = query && clanName.toLowerCase().includes(query);
            const rawMatching = query && !clanNameMatches
                ? validMembers.filter((m) => m.toLowerCase().includes(query))
                : validMembers;
            const clanRanks = clanData?.ranks || {};
            const matchingMembers = sortMode === "rank" && Object.keys(clanRanks).length > 0
                ? sortClanMembersByRank(rawMatching, clanRanks, getPower)
                : sortProfileNames(rawMatching, sortMode, getPower, orderIndexMap);

            return { clanName, validMembers, matchingMembers, totalPower };
        }).filter((entry) => !query || entry.matchingMembers.length > 0);

        clanEntries.sort((a, b) => {
            if (sortMode === "power_asc") return a.totalPower - b.totalPower;
            if (sortMode === "name_asc") return a.clanName.localeCompare(b.clanName, undefined, { sensitivity: "base" });
            if (sortMode === "power_desc") return b.totalPower - a.totalPower;
            return 0;
        });

        const unassignedMembers = sortProfileNames(
            orderList.filter((name) => !assignedInAnyClan.has(name) && (!query || name.toLowerCase().includes(query))),
            sortMode,
            getPower,
            orderIndexMap
        );

        if (clanEntries.length === 0 && unassignedMembers.length === 0) {
            listEl.innerHTML = `<div class="war-empty-state"><p>No matching profiles or clans found.</p></div>`;
            updateWarModalFooter();
            return;
        }

        const sectionsHtml = [];

        clanEntries.forEach((entry) => {
            const isExpanded = Boolean(query) || modalExpandedClans.has(entry.clanName);
            const selCount = entry.validMembers.filter((m) => modalTempSelection.has(m)).length;
            const countLabel = selCount > 0 ? `${selCount} / ${entry.validMembers.length} selected` : `${entry.validMembers.length} members`;

            const bodyHtml = isExpanded
                ? (entry.matchingMembers.length > 0
                    ? entry.matchingMembers.map(renderMemberRowHtml).join("")
                    : `<div class="war-modal-clan-empty">No members in this clan</div>`)
                : "";

            sectionsHtml.push(`
                <div class="war-modal-clan-group" data-clan="${escapeHtmlAttr(entry.clanName)}">
                    <div class="war-modal-clan-header${isExpanded ? " is-expanded" : ""}" onclick="window.toggleWarModalClanGroup('${escapeJsString(entry.clanName)}')">
                        <span class="war-modal-clan-chevron">${UI_ICONS.chevron_right}</span>
                        <span class="war-modal-clan-title">${escapeHtmlAttr(entry.clanName)}</span>
                        <span class="war-count-pill war-modal-clan-count${selCount > 0 ? " has-selected" : ""}">${countLabel}</span>
                        <span class="war-member-power">${UI_ICONS.swords} ${formatPower(entry.totalPower)}</span>
                    </div>
                    ${isExpanded ? `<div class="war-modal-clan-body">${bodyHtml}</div>` : ""}
                </div>
            `);
        });

        if (unassignedMembers.length > 0) {
            if (clanEntries.length > 0) {
                sectionsHtml.push(`<div class="war-modal-section-label">Unassigned Profiles (${unassignedMembers.length})</div>`);
            }
            sectionsHtml.push(unassignedMembers.map(renderMemberRowHtml).join(""));
        }

        listEl.innerHTML = sectionsHtml.join("");
        updateWarModalFooter();
    }

    window.renderWarModalList = renderWarModalList;

    function updateWarModalFooter() {
        const counterEl = document.getElementById("war_modal_counter");
        const applyBtn = document.getElementById("war_modal_apply_btn");
        const btnGroup = applyBtn?.parentElement;
        const secondaryBtn = document.getElementById("war_modal_secondary_btn") || btnGroup?.querySelector(".btn-secondary");

        const currentMembers = modalTargetClan ? filterValidMembers(warState[`${modalTargetClan}Members`]) : [];
        const basePrimaryClass = modalTargetClan === "clan2" ? "btn-primary war-btn-orange" : "btn-primary";
        const isClan2 = modalTargetClan === "clan2";

        let createBtn = document.getElementById("war_modal_create_btn");
        if (!createBtn && btnGroup && applyBtn) {
            createBtn = document.createElement("button");
            createBtn.type = "button";
            createBtn.id = "war_modal_create_btn";
            createBtn.textContent = "Create New";
            createBtn.onclick = () => window.openWarCreateProfileModal(modalTargetClan);
            btnGroup.insertBefore(createBtn, applyBtn);
        }

        const clearSecondaryInlineHighlight = () => {
            if (!secondaryBtn) return;
            secondaryBtn.style.removeProperty("background");
            secondaryBtn.style.removeProperty("border-color");
            secondaryBtn.style.removeProperty("color");
        };

        if (modalMode === "roster") {
            const selCount = modalTempSelection.size;
            if (selCount === 0) rankPickerOpen = false;

            if (counterEl) {
                counterEl.textContent = selCount > 0
                    ? `Selected: ${selCount}`
                    : `Members: ${currentMembers.length} / ${MAX_CLAN_SIZE}`;
            }

            if (secondaryBtn) {
                secondaryBtn.textContent = "Rank";
                secondaryBtn.className = basePrimaryClass;
                secondaryBtn.disabled = selCount === 0;
                secondaryBtn.setAttribute("aria-expanded", String(selCount > 0 && rankPickerOpen));
                secondaryBtn.title = selCount === 0
                    ? "Select 1 or more members to assign a rank"
                    : (rankPickerOpen ? "Hide rank picker" : "Assign rank to selected member(s)");

                if (selCount > 0 && rankPickerOpen) {
                    secondaryBtn.style.setProperty("background", isClan2 ? "rgba(249, 115, 22, 0.28)" : "rgba(59, 130, 246, 0.28)", "important");
                    secondaryBtn.style.setProperty("border-color", isClan2 ? "#fb923c" : "#60a5fa", "important");
                    secondaryBtn.style.setProperty("color", "#ffffff", "important");
                } else {
                    clearSecondaryInlineHighlight();
                }
            }

            if (createBtn) {
                if (selCount > 0) {
                    createBtn.style.display = "none";
                } else {
                    const isFull = currentMembers.length >= MAX_CLAN_SIZE;
                    createBtn.style.display = "";
                    createBtn.className = basePrimaryClass;
                    createBtn.disabled = isFull;
                    createBtn.title = isFull
                        ? `Clan is full (${MAX_CLAN_SIZE}/${MAX_CLAN_SIZE})`
                        : "Create a new profile and add to clan";
                }
            }

            if (applyBtn) {
                if (selCount > 0) {
                    applyBtn.className = "btn-primary";
                    applyBtn.style.background = "#dc2626";
                    applyBtn.style.borderColor = "#ef4444";
                    applyBtn.style.color = "#ffffff";
                    applyBtn.disabled = false;
                    applyBtn.title = "Remove selected members from clan";
                    applyBtn.textContent = `Remove (${selCount})`;
                } else {
                    const isFull = currentMembers.length >= MAX_CLAN_SIZE;
                    applyBtn.className = basePrimaryClass;
                    applyBtn.style.background = "";
                    applyBtn.style.borderColor = "";
                    applyBtn.style.color = "";
                    applyBtn.disabled = isFull;
                    applyBtn.title = isFull
                        ? `Clan is full (${MAX_CLAN_SIZE}/${MAX_CLAN_SIZE})`
                        : "Add existing profiles to clan";
                    applyBtn.textContent = "Add Existing Profile";
                }
            }

            renderWarRankPicker();
            return;
        }

        // modalMode === "add"
        rankPickerOpen = false;
        renderWarRankPicker();
        if (createBtn) createBtn.style.display = "none";

        const addCount = modalTempSelection.size;
        const projectedTotal = currentMembers.length + addCount;

        if (counterEl) {
            counterEl.textContent = `Selected: ${addCount} (${projectedTotal} / ${MAX_CLAN_SIZE})`;
        }

        if (secondaryBtn) {
            clearSecondaryInlineHighlight();
            secondaryBtn.className = basePrimaryClass;
            secondaryBtn.disabled = false;
            secondaryBtn.removeAttribute("aria-expanded");
            secondaryBtn.title = "Return to member list";
            secondaryBtn.textContent = "Back";
        }

        if (applyBtn) {
            applyBtn.className = basePrimaryClass;
            applyBtn.style.background = "";
            applyBtn.style.borderColor = "";
            applyBtn.style.color = "";
            applyBtn.disabled = addCount === 0;
            applyBtn.title = addCount === 0 ? "Select at least one profile to add" : "Add selected profiles to clan";
            applyBtn.textContent = addCount > 0 ? `Add Profiles (${addCount})` : "Add Profiles";
        }
    }

    // ==========================================
    // 7. INLINE PROFILE STATS & NEW PROFILE MODAL
    // ==========================================

    function getRawFieldValue(el) {
        if (!el) return "";
        const liveVal = el.value.replace(/,/g, "").trim();
        if (document.activeElement === el) return liveVal;
        return el.dataset.raw !== undefined && el.dataset.raw !== "" ? el.dataset.raw : liveVal;
    }

    function captureCurrentSkillInputsToDrafts() {
        for (const [id, meta] of Object.entries(skillData)) {
            if (meta.type === "none") continue;
            const dmgEl = document.getElementById(`war_edit_${id}_dmg`);
            const hpEl = document.getElementById(`war_edit_${id}_hp`);
            if (dmgEl) editingSkillDrafts[`${id}_dmg`] = getRawFieldValue(dmgEl);
            if (hpEl) editingSkillDrafts[`${id}_hp`] = getRawFieldValue(hpEl);
        }
    }

    function collectEditedProfileData() {
        if (!editingProfileOriginal) return null;

        const active = document.activeElement;
        if (active?.classList?.contains("fmt-input") && active.id?.startsWith("war_edit_")) {
            active.dataset.raw = active.value.replace(/,/g, "").trim();
        }

        captureCurrentSkillInputsToDrafts();
        const updated = JSON.parse(JSON.stringify(editingProfileOriginal));

        EDITABLE_STAT_FIELDS.forEach(({ key }) => {
            const el = document.getElementById(`war_edit_${key}`);
            if (el) updated[key] = getRawFieldValue(el);
        });

        const weaponEl = document.getElementById("war_edit_weapon");
        if (weaponEl?.value) updated.weapon = weaponEl.value;

        [1, 2, 3].forEach((i) => {
            const slotEl = document.getElementById(`war_edit_slot${i}`);
            if (slotEl) updated[`slot${i}`] = slotEl.value || "none";
        });

        Object.assign(updated, editingSkillDrafts);
        return updated;
    }

    function hasWarProfileEditorChanges() {
        if (!editingProfileOriginal) return false;
        const nameInput = document.getElementById("war_edit_modal_name_input");
        if (editingMode === "create") {
            const nameVal = (nameInput?.value || "").trim();
            if (nameVal !== "") return true;
        } else if (editingIsRenaming && nameInput) {
            const nameVal = nameInput.value.trim();
            if (nameVal !== (editingProfileName || "")) return true;
        }

        const current = collectEditedProfileData();
        if (!current) return false;

        for (const { key } of EDITABLE_STAT_FIELDS) {
            if (parseNum(current[key]) !== parseNum(editingProfileOriginal[key])) return true;
        }
        if ((current.weapon || "quantum_sword") !== (editingProfileOriginal.weapon || "quantum_sword")) return true;

        for (const i of [1, 2, 3]) {
            if ((current[`slot${i}`] || "none") !== (editingProfileOriginal[`slot${i}`] || "none")) return true;
        }
        for (const [id, meta] of Object.entries(skillData)) {
            if (meta.type === "none") continue;
            if (parseNum(current[`${id}_dmg`]) !== parseNum(editingProfileOriginal[`${id}_dmg`])) return true;
            if (parseNum(current[`${id}_hp`]) !== parseNum(editingProfileOriginal[`${id}_hp`])) return true;
        }
        return false;
    }

    function updateWarEditModalPowerPreview() {
        const powerEl = document.getElementById("war_edit_modal_power");
        if (!powerEl) return;
        powerEl.innerHTML = `${UI_ICONS.swords} <span>${formatPower(computeProfileBasePower(collectEditedProfileData()))}</span>`;
    }

    function renderWarEditSkillSlots(slotValues) {
        const container = document.getElementById("war_edit_skills_container");
        if (!container) return;

        const cdrVal = parseNum(getRawFieldValue(document.getElementById("war_edit_cdr")));
        const skillEntries = Object.entries(skillData);

        container.innerHTML = [1, 2, 3].map((slotIdx) => {
            const activeSkill = slotValues[slotIdx - 1] || "none";
            const meta = skillData[activeSkill];
            const optionsHtml = skillEntries
                .map(([id, m]) => `<option value="${escapeHtmlAttr(id)}" ${id === activeSkill ? "selected" : ""}>${escapeHtmlAttr(m.nm)}</option>`)
                .join("");

            let subRowsHtml = "";
            if (meta && meta.type !== "none") {
                const renderSubInput = (suffix, label) => {
                    const raw = editingSkillDrafts[`${activeSkill}_${suffix}`] ?? "";
                    const disp = raw !== "" ? formatShortNumber(parseNum(raw)) : "";
                    return `
                        <div class="stat-row">
                            <label>${label}</label>
                            <input type="text" id="war_edit_${escapeHtmlAttr(activeSkill)}_${suffix}"
                                value="${escapeHtmlAttr(disp)}" data-raw="${escapeHtmlAttr(raw)}"
                                class="fmt-input stat-input-clean"
                                oninput="window.onWarEditStatInput()">
                        </div>`;
                };

                subRowsHtml = `
                    <div class="skill-stats-area">
                        <div class="stat-row">
                            <label>Cooldown</label>
                            <span id="war_edit_cd_${escapeHtmlAttr(activeSkill)}">${getReducedSkillCd(activeSkill, cdrVal).toFixed(1)}s</span>
                        </div>
                        ${meta.hasDmg ? renderSubInput("dmg", "Damage") : ""}
                        ${meta.hasHp ? renderSubInput("hp", "HP") : ""}
                    </div>`;
            }

            return `
                <div class="skill-col">
                    <div class="skill-slot-card">
                        <select id="war_edit_slot${slotIdx}" class="skill-dropdown-seamless" onchange="window.onWarEditSkillSlotChange()">
                            ${optionsHtml}
                        </select>
                        ${subRowsHtml}
                    </div>
                </div>`;
        }).join("");

        enforceUniqueSkillSlots("war_edit");
    }

    function renderWarProfileModalForm(prof) {
        const bodyEl = document.getElementById("war_edit_modal_body");
        if (!bodyEl) return;

        const formatField = (key) => {
            const raw = prof[key] !== undefined && prof[key] !== null ? String(prof[key]) : "";
            const disp = raw !== "" ? formatShortNumber(parseNum(raw)) : "";
            return { raw, disp };
        };

        const dmgField = formatField("dmg");
        const hpField = formatField("hp");
        const statGridHtml = buildStatInputsHTML("war_edit", {
            getFieldState: formatField,
            oninputOverride: "window.onWarEditStatInput()"
        });

        bodyEl.innerHTML = `
            <div class="grid-2-col" style="align-items: flex-end;">
                <div class="input-wrapper">
                    <label>Damage</label>
                    <input type="text" id="war_edit_dmg" value="${escapeHtmlAttr(dmgField.disp)}" data-raw="${escapeHtmlAttr(dmgField.raw)}" class="fmt-input" oninput="window.onWarEditStatInput()">
                </div>
                <div class="input-wrapper">
                    <label>HP</label>
                    <input type="text" id="war_edit_hp" value="${escapeHtmlAttr(hpField.disp)}" data-raw="${escapeHtmlAttr(hpField.raw)}" class="fmt-input" oninput="window.onWarEditStatInput()">
                </div>
            </div>
            <div class="grid-2-col gap-vertical" style="margin-top: 16px; margin-bottom: 24px;">
                <div class="input-wrapper">
                    <div class="wep-label-row">
                        <label for="war_edit_tier">Tier</label>
                        <button type="button" class="wep-info-btn" onclick="openWeaponModal('war_edit')" title="Visual Weapon Guide" aria-label="Visual Weapon Guide">${UI_ICONS.info}</button>
                    </div>
                    <select id="war_edit_tier" onchange="updateWeaponList('war_edit_tier', 'war_edit_weapon', false); window.onWarEditStatInput()">${buildWeaponTierOptionsHTML()}</select>
                </div>
                <div class="input-wrapper">
                    <label for="war_edit_weapon">Weapon</label>
                    <select id="war_edit_weapon" onchange="window.onWarEditStatInput()"></select>
                </div>
            </div>
            <div class="grid-2-col gap-vertical">${statGridHtml}</div>
            <div class="section-title skill-header-row">
                <span>Skills</span>
                <button type="button" class="wep-info-btn" onclick="openSkillModal('war_edit')" title="Visual Skill Guide" aria-label="Visual Skill Guide">${UI_ICONS.info}</button>
            </div>
            <div id="war_edit_skills_container" class="skills-grid"></div>
        `;

        setWeaponSelection("war_edit", prof.weapon || "quantum_sword");
        renderWarEditSkillSlots([prof.slot1 || "none", prof.slot2 || "none", prof.slot3 || "none"]);
        updateWarEditModalPowerPreview();
    }

    function resetWarEditModalScroll() {
        const modal = document.getElementById("war_edit_profile_modal");
        const bodyEl = document.getElementById("war_edit_modal_body");
        if (bodyEl) bodyEl.scrollTop = 0;
        if (modal) {
            modal.scrollTop = 0;
            const contentEl = modal.querySelector(".modal-content");
            if (contentEl) contentEl.scrollTop = 0;
        }
    }

    window.startWarEditProfileRename = function () {
        if (editingMode !== "edit" || !editingProfileName) return;
        const titleEl = document.getElementById("war_edit_modal_title");
        const renameBtn = document.getElementById("war_edit_modal_rename_btn");
        const nameInput = document.getElementById("war_edit_modal_name_input");
        if (!nameInput) return;

        editingIsRenaming = true;
        if (titleEl) titleEl.style.display = "none";
        if (renameBtn) renameBtn.style.display = "none";
        nameInput.style.display = "inline-block";
        nameInput.value = editingProfileName;
        nameInput.focus({ preventScroll: true });
        nameInput.select();
    };

    window.cancelWarEditProfileRename = function () {
        if (editingMode !== "edit") return;
        const titleEl = document.getElementById("war_edit_modal_title");
        const renameBtn = document.getElementById("war_edit_modal_rename_btn");
        const nameInput = document.getElementById("war_edit_modal_name_input");

        editingIsRenaming = false;
        if (titleEl) {
            titleEl.style.display = "";
            titleEl.textContent = editingProfileName || "";
        }
        if (renameBtn) renameBtn.style.display = "inline-flex";
        if (nameInput) {
            nameInput.style.display = "none";
            nameInput.value = "";
        }
    };

    window.onWarEditNameKeydown = function (e) {
        if (e.key === "Escape" && editingMode === "edit") {
            e.preventDefault();
            e.stopPropagation();
            window.cancelWarEditProfileRename();
        } else if (e.key === "Enter") {
            e.preventDefault();
            e.target.blur();
        }
    };

    window.openWarProfileEditModal = function (profileName) {
        const prof = getSavedProfiles()[profileName];
        if (!prof) return;

        editingMode = "edit";
        editingCreateTargetClan = null;
        editingProfileName = profileName;
        editingProfileOriginal = JSON.parse(JSON.stringify(prof));
        editingSkillDrafts = {};
        editingIsRenaming = false;

        for (const [id, meta] of Object.entries(skillData)) {
            if (meta.type === "none") continue;
            if (prof[`${id}_dmg`] !== undefined) editingSkillDrafts[`${id}_dmg`] = String(prof[`${id}_dmg`]);
            if (prof[`${id}_hp`] !== undefined) editingSkillDrafts[`${id}_hp`] = String(prof[`${id}_hp`]);
        }

        const modal = document.getElementById("war_edit_profile_modal");
        const titleEl = document.getElementById("war_edit_modal_title");
        const renameBtn = document.getElementById("war_edit_modal_rename_btn");
        const nameInput = document.getElementById("war_edit_modal_name_input");
        const saveBtn = document.getElementById("war_edit_modal_save_btn");
        if (!modal) return;

        if (titleEl) {
            titleEl.style.display = "";
            titleEl.classList.remove("is-create-label");
            titleEl.textContent = profileName;
        }
        if (renameBtn) {
            if (!renameBtn.querySelector("svg") && typeof UI_ICONS !== "undefined" && UI_ICONS.pencil) {
                renameBtn.innerHTML = UI_ICONS.pencil;
            }
            renameBtn.style.display = "inline-flex";
        }
        if (nameInput) {
            nameInput.style.display = "none";
            nameInput.value = "";
        }
        if (saveBtn) saveBtn.textContent = "Save Changes";

        renderWarProfileModalForm(prof);
        modal.style.display = "flex";
        resetWarEditModalScroll();
    };

    window.openWarCreateProfileModal = function (clanKeyOverride) {
        const targetClan = clanKeyOverride || modalTargetClan || "clan1";

        if ((warState[`${targetClan}Members`]?.length || 0) >= MAX_CLAN_SIZE) {
            return;
        }

        const tech = normalizeClanTech(warState[`${targetClan}Tech`]);

        const blankProfile = {
            dmg: "",
            hp: "",
            hp_mult: "600",
            weapon: "cat_ranged",
            crit: "",
            crit_dmg: "",
            block: "",
            regen: "",
            life: "",
            double_chance: "",
            dmg_pct: "",
            type_pct: "",
            atk_spd: "",
            cdr: "",
            hp_pct: "",
            reflect: "",
            crit_red: "",
            fifth_dmg: "",
            ms_bonus: tech.ms_bonus,
            range_bonus: tech.range_bonus,
            war_dmg: tech.war_dmg,
            war_hp: tech.war_hp,
            slot1: "none",
            slot2: "none",
            slot3: "none"
        };

        editingMode = "create";
        editingCreateTargetClan = targetClan;
        editingProfileName = null;
        editingProfileOriginal = JSON.parse(JSON.stringify(blankProfile));
        editingSkillDrafts = {};
        editingIsRenaming = false;

        const modal = document.getElementById("war_edit_profile_modal");
        const titleEl = document.getElementById("war_edit_modal_title");
        const renameBtn = document.getElementById("war_edit_modal_rename_btn");
        const nameInput = document.getElementById("war_edit_modal_name_input");
        const saveBtn = document.getElementById("war_edit_modal_save_btn");
        if (!modal) return;

        if (titleEl) {
            titleEl.style.display = "";
            titleEl.classList.add("is-create-label");
            titleEl.textContent = "New Profile:";
        }
        if (renameBtn) renameBtn.style.display = "none";
        if (nameInput) {
            nameInput.style.display = "inline-block";
            nameInput.value = "";
        }
        if (saveBtn) saveBtn.textContent = "Create Profile";

        renderWarProfileModalForm(blankProfile);
        modal.style.display = "flex";
        resetWarEditModalScroll();
        if (nameInput) setTimeout(() => nameInput.focus({ preventScroll: true }), 20);
    };

    window.onWarEditSkillSlotChange = function () {
        captureCurrentSkillInputsToDrafts();
        renderWarEditSkillSlots([1, 2, 3].map((i) => document.getElementById(`war_edit_slot${i}`)?.value || "none"));
    };

    window.applyWarEditSkills = function (slots, values) {
        Object.assign(editingSkillDrafts, values);
        renderWarEditSkillSlots(slots);
        window.onWarEditStatInput();
    };

    window.onWarEditStatInput = function () {
        updateWarEditModalPowerPreview();
        const cdrVal = parseNum(getRawFieldValue(document.getElementById("war_edit_cdr")));
        [1, 2, 3].forEach((i) => {
            const sk = document.getElementById(`war_edit_slot${i}`)?.value;
            const cdEl = sk && sk !== "none" ? document.getElementById(`war_edit_cd_${sk}`) : null;
            if (cdEl) cdEl.textContent = getReducedSkillCd(sk, cdrVal).toFixed(1) + "s";
        });
    };

    function closeWarProfileEditModalImmediately() {
        resetWarEditModalScroll();
        const modal = document.getElementById("war_edit_profile_modal");
        if (modal) modal.style.display = "none";
        const renameBtn = document.getElementById("war_edit_modal_rename_btn");
        if (renameBtn) renameBtn.style.display = "none";
        document.getElementById("war_edit_modal_title")?.classList.remove("is-create-label");
        editingMode = "edit";
        editingCreateTargetClan = null;
        editingProfileName = null;
        editingProfileOriginal = null;
        editingSkillDrafts = {};
        editingIsRenaming = false;
    }

    window.requestCloseWarProfileEditModal = function () {
        const promptMsg = editingMode === "create"
            ? "Do you want to create this new profile before closing?"
            : "Do you want to save the changes?";
        if (hasWarProfileEditorChanges() && confirm(promptMsg)) {
            return window.saveWarProfileEditModal();
        }
        closeWarProfileEditModalImmediately();
    };

    window.saveWarProfileEditModal = function () {
        if (!editingProfileOriginal) {
            return closeWarProfileEditModalImmediately();
        }

        if (editingMode === "create") {
            const nameInput = document.getElementById("war_edit_modal_name_input");
            const cleanName = (nameInput?.value || "").trim().slice(0, 40);
            if (!cleanName) {
                alert("Please enter a profile name.");
                if (nameInput) nameInput.focus();
                return;
            }

            const storedProfiles = getSavedProfiles();
            if (storedProfiles[cleanName] && !confirm(`Profile "${cleanName}" already exists. Overwrite it?`)) {
                return;
            }

            const newProfile = collectEditedProfileData();
            newProfile.name = cleanName;
            storedProfiles[cleanName] = newProfile;
            writeStorageJson("duelSim_profiles", storedProfiles);

            if (typeof getProfileOrder === "function") getProfileOrder();
            if (typeof updateSimulatorProfileLists === "function") updateSimulatorProfileLists();

            const directTargetClan = !modalTargetClan ? editingCreateTargetClan : null;

            closeWarProfileEditModalImmediately();

            if (modalTargetClan) {
                if (modalMode === "add") {
                    const existingCount = filterValidMembers(warState[`${modalTargetClan}Members`], storedProfiles).length;
                    if (existingCount + modalTempSelection.size < MAX_CLAN_SIZE) {
                        modalTempSelection.add(cleanName);
                    }
                } else {
                    const membersKey = `${modalTargetClan}Members`;
                    const currentMembers = filterValidMembers(warState[membersKey], storedProfiles);
                    if (!currentMembers.includes(cleanName) && currentMembers.length < MAX_CLAN_SIZE) {
                        currentMembers.push(cleanName);
                        warState[membersKey] = currentMembers;
                        saveWarState();
                        autoSaveWarClan(modalTargetClan);
                    }
                }
                clearMatchupCache();
                renderWarModalList();
                renderWarView();
            } else if (directTargetClan) {
                const membersKey = `${directTargetClan}Members`;
                const currentMembers = filterValidMembers(warState[membersKey], storedProfiles);
                if (!currentMembers.includes(cleanName) && currentMembers.length < MAX_CLAN_SIZE) {
                    currentMembers.push(cleanName);
                    warState[membersKey] = currentMembers;
                    saveWarState();
                    autoSaveWarClan(directTargetClan);
                }
                clearMatchupCache();
                renderWarView();
            }
            return;
        }

        if (!editingProfileName) {
            return closeWarProfileEditModalImmediately();
        }

        let targetName = editingProfileName;
        const nameInput = document.getElementById("war_edit_modal_name_input");
        let pendingNewName = null;

        if (editingIsRenaming && nameInput) {
            const trimmedName = nameInput.value.trim().slice(0, 40);
            if (!trimmedName) {
                alert("Please enter a profile name.");
                nameInput.focus();
                return;
            }
            if (trimmedName !== editingProfileName) {
                const existingProfiles = getSavedProfiles();
                if (existingProfiles[trimmedName]) {
                    alert(`Profile "${trimmedName}" already exists.`);
                    nameInput.focus();
                    nameInput.select();
                    return;
                }
                pendingNewName = trimmedName;
            }
        }

        const updatedProfile = collectEditedProfileData();

        if (pendingNewName) {
            const renameRes = applyProfileRename(editingProfileName, pendingNewName, { refreshUI: false });
            if (!renameRes || !renameRes.ok) {
                if (nameInput) nameInput.focus();
                return;
            }
            targetName = renameRes.name;
        }

        if (updatedProfile && Object.prototype.hasOwnProperty.call(updatedProfile, "name")) {
            updatedProfile.name = targetName;
        }

        const storedProfiles = getSavedProfiles();
        storedProfiles[targetName] = updatedProfile;
        writeStorageJson("duelSim_profiles", storedProfiles);

        if (typeof updateSimulatorProfileLists === "function") updateSimulatorProfileLists();
        reloadActiveSimulatorProfiles(targetName);
        if (pendingNewName && typeof updateLiveAnalytics === "function") updateLiveAnalytics();

        closeWarProfileEditModalImmediately();
        clearMatchupCache();
        renderWarView();
    };

    // ==========================================
    // 8. SHARED BRIDGE & INITIALIZATION
    // ==========================================

    window.WarShared = {
        WAR_PVP_MULT,
        MAX_CLAN_SIZE,
        MAX_DAY6_BONUS_PCT,
        pairWinRateCache,
        getState: () => warState,
        saveState: saveWarState,
        getClanSortMode,
        getRankedClanMembers,
        calculateBasePower: computeProfileBasePower,
        simulateWinRate,
        formatPower,
        escapeHtml: escapeHtmlAttr
    };

    function installTabSwitcherHook() {
        if (typeof window.switchTab !== "function" || window.switchTab._warHooked) return;

        const origSwitchTab = window.switchTab;
        window.switchTab = function (tabName) {
            const result = origSwitchTab.apply(this, arguments);
            const isWar = tabName === "war";
            const warView = document.getElementById("view_war");

            if (warView) warView.style.display = isWar ? "grid" : "none";
            document.getElementById("nav_war")?.classList.toggle("active", isWar);
            document.getElementById("mob_nav_war")?.classList.toggle("active", isWar);
            if (isWar) window.refreshWarView();

            return result;
        };
        window.switchTab._warHooked = true;
    }

    function setupClanNameAutoSaveListeners() {
        ["clan1", "clan2"].forEach((clanKey) => {
            const input = document.getElementById(`war_${clanKey}_name`);
            if (!input || input.dataset.autoSaveBound) return;
            input.dataset.autoSaveBound = "true";

            let isCommitting = false;
            const handleCommit = () => {
                if (isCommitting) return;
                isCommitting = true;
                try {
                    window.commitWarClanName(clanKey);
                } finally {
                    isCommitting = false;
                }
            };

            input.addEventListener("change", handleCommit);
            input.addEventListener("blur", handleCommit);
            input.addEventListener("keydown", (e) => {
                if (e.key === "Enter") {
                    e.preventDefault();
                    input.blur();
                }
            });
        });
    }

    window.refreshWarView = function () {
        clearMatchupCache();
        renderWarView();
    };

    installTabSwitcherHook();

    document.addEventListener("DOMContentLoaded", () => {
        installTabSwitcherHook();
        loadWarState();
        setupClanNameAutoSaveListeners();
        renderWarView();
    });
})();