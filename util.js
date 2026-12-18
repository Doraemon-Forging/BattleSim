// ==========================================
// util.js — Formatting, Math & Shared UI Helpers
// ==========================================

const decodeBase64 = s => decodeURIComponent(escape(atob(s)));

const UI_ICONS = {
    swords: `<svg viewBox="0 -3 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 16L19 5v-2h-2L6 14Z"/><path d="M5 13l4 4"/><path d="M7 15l-3 3"/><path d="M5 5v-2h2L10 6L8 8Z M16 16L14 14L16 12L18 14Z"/><path d="M19 13l-4 4"/><path d="M17 15l3 3"/></svg>`,
    swords_mob: `<svg viewBox="0 -1.5 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 16L19 5v-2h-2L6 14Z"/><path d="M5 13l4 4"/><path d="M7 15l-3 3"/><path d="M5 5v-2h2L10 6L8 8Z M16 16L14 14L16 12L18 14Z"/><path d="M19 13l-4 4"/><path d="M17 15l3 3"/></svg>`,
    save: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>`,
    save_plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12.5 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h10.2a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V12"/><path d="M16 13H8a1 1 0 0 0-1 1v7"/><path d="M19 22v-6"/><path d="M22 19h-6"/><path d="M7 3v4a1 1 0 0 0 1 1h7"/></svg>`,
    undo: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H11"/></svg>`,
    pencil: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>`,
    file_plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11.35 22H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.706.706l3.588 3.588A2.4 2.4 0 0 1 20 8v5.35"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M14 19h6"/><path d="M17 16v6"/></svg>`,
    close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
    export: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></svg>`,
    import: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>`,
    chevron: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#475569" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>`,
    chevron_right: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>`,
    shield: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
    info: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="3"/><path d="m16 16-1.9-1.9"/></svg>`,
    menu: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>`
};

// [key, label, simDefault, customSimOnInput]
const STAT_FIELD_DEFS = [
    ["crit", "Crit Chance", "50"],
    ["crit_dmg", "Crit Damage", "300"],
    ["block", "Block Chance", ""],
    ["regen", "Regen", ""],
    ["life", "Lifesteal", "40"],
    ["double_chance", "Double Chance", "100"],
    ["dmg_pct", "Damage %", ""],
    ["type_pct", "Melee/Ranged %", ""],
    ["atk_spd", "Attack Speed", "100", () => "updateAttackTimings()"],
    ["cdr", "Cooldown Reduction", "", p => `applyCooldownsToInputs('${p}'); handleSimulatorInput('${p}')`],
    ["hp_pct", "Health %", ""],
    ["reflect", "Reflect Chance", ""],
    ["crit_red", "Crit Dmg Reduction", ""],
    ["fifth_dmg", "5th Hit Dmg", ""],
    ["hr"],
    ["ms_bonus", "Movespeed Bonus", ""],
    ["range_bonus", "Range Bonus", ""],
    ["war_dmg", "War Dmg Bonus %", ""],
    ["war_hp", "War HP Bonus %", ""]
];

const CLAN_TECH_KEYS = ["ms_bonus", "range_bonus", "war_dmg", "war_hp"];

function createEmptyClanTech() {
    return { ms_bonus: "", range_bonus: "", war_dmg: "", war_hp: "" };
}

function normalizeClanTech(raw) {
    const base = createEmptyClanTech();
    if (!raw || typeof raw !== "object") return base;
    CLAN_TECH_KEYS.forEach((k) => {
        base[k] = raw[k] !== undefined && raw[k] !== null ? String(raw[k]).trim() : "";
    });
    return base;
}

const CLAN_RANK_DEFS = [
    { key: "leader",    label: "Leader",    short: "Leader", order: 0, limit: 1 },
    { key: "commander", label: "Commander", short: "Cmdr",   order: 1, limit: 1 },
    { key: "captain",   label: "Captain",   short: "Capt",   order: 2, limit: 1 },
    { key: "r1",        label: "R1",        short: "R1",     order: 3, limit: 3 },
    { key: "r2",        label: "R2",        short: "R2",     order: 4, limit: 5 },
    { key: "r3",        label: "R3",        short: "R3",     order: 5, limit: 7 },
    { key: "r4",        label: "R4",        short: "R4",     order: 6, limit: Infinity },
    { key: "r5",        label: "R5",        short: "R5",     order: 7, limit: Infinity }
];

const DEFAULT_CLAN_RANK = "r5";
const CLAN_RANK_MAP = Object.fromEntries(CLAN_RANK_DEFS.map((r) => [r.key, r]));

function isValidClanRank(rank) {
    return typeof rank === "string" && Object.prototype.hasOwnProperty.call(CLAN_RANK_MAP, rank);
}

function getClanRankDef(rank) {
    return CLAN_RANK_MAP[rank] || CLAN_RANK_MAP[DEFAULT_CLAN_RANK];
}

function getMemberClanRank(ranksMap, name) {
    if (!ranksMap || !Object.prototype.hasOwnProperty.call(ranksMap, name)) return DEFAULT_CLAN_RANK;
    const key = ranksMap[name];
    return isValidClanRank(key) ? key : DEFAULT_CLAN_RANK;
}

function normalizeClanRanks(rawRanks, validMembers = null) {
    const out = {};
    if (!rawRanks || typeof rawRanks !== "object" || Array.isArray(rawRanks)) return out;

    const allowedSet = Array.isArray(validMembers) ? new Set(validMembers) : null;
    const counts = {};
    CLAN_RANK_DEFS.forEach((r) => { counts[r.key] = 0; });

    for (const [name, rankVal] of Object.entries(rawRanks)) {
        if (allowedSet && !allowedSet.has(name)) continue;
        const key = typeof rankVal === "string" ? rankVal.toLowerCase().trim() : "";
        if (!isValidClanRank(key) || key === DEFAULT_CLAN_RANK) continue;
        const def = CLAN_RANK_MAP[key];
        if (counts[key] >= def.limit) continue;
        out[name] = key;
        counts[key]++;
    }
    return out;
}

function countClanRanks(members, ranksMap) {
    const counts = {};
    CLAN_RANK_DEFS.forEach((r) => { counts[r.key] = 0; });
    (members || []).forEach((name) => {
        counts[getMemberClanRank(ranksMap, name)]++;
    });
    return counts;
}

function sortClanMembersByRank(members, ranksMap, powerMap) {
    const getPower = (name) => (typeof powerMap === "function" ? powerMap(name) : (powerMap[name] || 0));
    return [...(members || [])].sort((a, b) => {
        const ra = getClanRankDef(getMemberClanRank(ranksMap, a)).order;
        const rb = getClanRankDef(getMemberClanRank(ranksMap, b)).order;
        if (ra !== rb) return ra - rb;
        const pDiff = getPower(b) - getPower(a);
        if (pDiff !== 0) return pDiff;
        return a.localeCompare(b, undefined, { sensitivity: "base" });
    });
}

function getClanRankOptionStatus(members, ranksMap, selectedNames, targetRank) {
    const def = getClanRankDef(targetRank);
    const selected = (selectedNames || []).filter(Boolean);
    const counts = countClanRanks(members, ranksMap);
    const currentCount = counts[def.key] || 0;
    const alreadyInTarget = selected.filter((n) => getMemberClanRank(ranksMap, n) === def.key).length;
    const isCurrent = selected.length > 0 && alreadyInTarget === selected.length;
    const incomingCount = selected.length - alreadyInTarget;

    if (selected.length === 0) {
        return { def, currentCount, disabled: true, isCurrent: false, willSwap: false, swapTarget: null };
    }
    if (def.limit === 1) {
        if (selected.length > 1) {
            return { def, currentCount, disabled: true, isCurrent: false, willSwap: false, swapTarget: null };
        }
        const holder = (members || []).find((m) => m !== selected[0] && getMemberClanRank(ranksMap, m) === def.key) || null;
        return { def, currentCount, disabled: false, isCurrent, willSwap: Boolean(holder), swapTarget: holder };
    }
    const disabled = Number.isFinite(def.limit) && (currentCount + incomingCount > def.limit);
    return { def, currentCount, disabled, isCurrent, willSwap: false, swapTarget: null };
}

function applyClanRankAssignment(members, ranksMap, selectedNames, targetRank) {
    const nextRanks = normalizeClanRanks(ranksMap, members);
    const memberSet = new Set(members || []);
    const selected = Array.from(new Set((selectedNames || []).filter((n) => memberSet.has(n))));
    const def = getClanRankDef(targetRank);

    if (selected.length === 0) return { changed: false, ranks: nextRanks };

    if (def.limit === 1) {
        if (selected.length > 1) return { changed: false, reason: "single_only", ranks: nextRanks };
        const name = selected[0];
        const prevRank = getMemberClanRank(nextRanks, name);
        if (prevRank === def.key) return { changed: false, ranks: nextRanks };

        const holder = (members || []).find((m) => m !== name && getMemberClanRank(nextRanks, m) === def.key) || null;
        nextRanks[name] = def.key;
        if (holder) {
            if (prevRank === DEFAULT_CLAN_RANK) delete nextRanks[holder];
            else nextRanks[holder] = prevRank;
        }
        return {
            changed: true,
            ranks: normalizeClanRanks(nextRanks, members),
            swappedWith: holder,
            previousRank: prevRank
        };
    }

    const status = getClanRankOptionStatus(members, nextRanks, selected, def.key);
    if (status.disabled) return { changed: false, reason: "limit_exceeded", ranks: nextRanks };

    let changed = false;
    selected.forEach((name) => {
        if (getMemberClanRank(nextRanks, name) !== def.key) changed = true;
        if (def.key === DEFAULT_CLAN_RANK) delete nextRanks[name];
        else nextRanks[name] = def.key;
    });

    return {
        changed,
        ranks: normalizeClanRanks(nextRanks, members),
        swappedWith: null
    };
}

function buildStatInputsHTML(prefix, { getFieldState, oninputOverride } = {}) {
    return STAT_FIELD_DEFS.map(([key, label, defVal, customHandler]) => {
        if (key === "hr") {
            return `<div style="grid-column: 1 / -1;"><hr style="border: 0; border-top: 1px solid rgba(255,255,255,0.1); margin: 8px 0;"></div>`;
        }
        const oninput = oninputOverride || (customHandler ? customHandler(prefix) : `handleSimulatorInput('${prefix}')`);
        if (getFieldState) {
            const { raw, disp } = getFieldState(key);
            return `<div class="inline-stat"><label>${escapeHtmlAttr(label)}</label><input type="text" id="${prefix}_${escapeHtmlAttr(key)}" value="${escapeHtmlAttr(disp)}" data-raw="${escapeHtmlAttr(raw)}" class="fmt-input short-input" oninput="${oninput}"></div>`;
        }
        return `<div class="inline-stat"><label>${label}</label><input type="text" id="${prefix}_${key}" value="${defVal}" class="fmt-input short-input" oninput="${oninput}"></div>`;
    }).join("");
}

function buildWeaponTierOptionsHTML() {
    return Object.entries(weaponTiers)
        .map(([k, label]) => `<option value="${escapeHtmlAttr(k)}">${escapeHtmlAttr(label)}</option>`)
        .join("");
}

function buildSkillSlotsHTML(prefix) {
    return [1, 2, 3].map(i => `
        <div class="skill-col">
            <div class="skill-slot-card">
                <select id="${prefix}_slot${i}" class="skill-dropdown-seamless" onchange="updateSkillSlots('${prefix}')"></select>
                <div id="${prefix}_active_slot${i}"></div>
            </div>
        </div>`).join("");
}

function buildPlayerCardHTML(prefix, title) {
    const cdStyle = "width:40px !important; color:#94a3b8 !important; background: transparent !important; border: none !important; box-shadow: none !important;";
    const hiddenSkills = Object.entries(skillData)
        .filter(([, meta]) => meta.type !== "none")
        .map(([key, meta]) => `
        <div id="${prefix}_${key}_block" class="skill-stats-area">
            <div class="stat-row"><label>Cooldown</label><span><input type="text" id="${prefix}_${key}_cd" value="${meta.cd}" data-base="${meta.cd}" readonly tabindex="-1" class="stat-input-clean" style="${cdStyle}">s</span></div>
            ${meta.hasDmg ? `<div class="stat-row"><label>Damage</label><input type="text" id="${prefix}_${key}_dmg" value="" class="fmt-input stat-input-clean" oninput="handleSimulatorInput('${prefix}')"></div>` : ""}
            ${meta.hasHp ? `<div class="stat-row"><label>HP</label><input type="text" id="${prefix}_${key}_hp" value="" class="fmt-input stat-input-clean" oninput="handleSimulatorInput('${prefix}')"></div>` : ""}
        </div>`).join("");

    return `
        <div class="card-header">
            <h3 id="${prefix}_header_name">${title}</h3>
            <span id="${prefix}_power_display" class="power-text">0</span>
        </div>
        <div class="grid-2-col" style="align-items: flex-end;">
            <div class="input-wrapper">
                <label>Damage</label>
                <input type="text" id="${prefix}_dmg" value="1m" class="fmt-input" oninput="handleSimulatorInput('${prefix}')">
            </div>
            <div class="input-wrapper">
                <label class="flex-label">
                    HP <span class="pvp-mult-label">(Multi: <input type="text" id="${prefix}_hp_mult" value="600" class="fmt-input tiny-input" oninput="handleSimulatorInput('${prefix}')" tabindex="-1">%)</span>
                </label>
                <input type="text" id="${prefix}_hp" value="8m" class="fmt-input" oninput="handleSimulatorInput('${prefix}')">
            </div>
        </div>
        <div class="grid-2-col gap-vertical" style="margin-top: 16px; margin-bottom: 24px;">
            <div class="input-wrapper">
                <div class="wep-label-row">
                    <label for="${prefix}_tier">Tier</label>
                    <button type="button" class="wep-info-btn" onclick="openWeaponModal('${prefix}')" title="Visual Weapon Guide" aria-label="Visual Weapon Guide">${UI_ICONS.info}</button>
                </div>
                <select id="${prefix}_tier" onchange="updateWeaponList('${prefix}_tier', '${prefix}_weapon', false)"></select>
            </div>
            <div class="input-wrapper">
                <label for="${prefix}_weapon">Weapon</label>
                <select id="${prefix}_weapon" onchange="updateAttackTimings()"></select>
            </div>
        </div>
        <div class="grid-2-col gap-vertical">${buildStatInputsHTML(prefix)}</div>
        <div class="section-title skill-header-row">
            <span>Skills</span>
            <button type="button" class="wep-info-btn" onclick="openSkillModal('${prefix}')" title="Visual Skill Guide" aria-label="Visual Skill Guide">${UI_ICONS.info}</button>
        </div>
        <div class="skills-grid">${buildSkillSlotsHTML(prefix)}</div>
        <div id="${prefix}_hidden_skills" style="display:none;">${hiddenSkills}</div>`;
}

function buildPlayerPresetCardHTML(prefix) {
    const btnClass = prefix === 'e' ? 'btn-primary sim-btn-orange' : 'btn-primary';
    return `
        <div class="sim-preset-row">
            <button type="button" id="${prefix}_choose_profile_btn" class="${btnClass}" onclick="openSimulatorProfilePicker('${prefix}')">Choose a Profile</button>
            <div class="sim-preset-actions">
                <button type="button" id="${prefix}_new_btn" class="icon-btn" onclick="createNewSimulatorProfile('${prefix}')" title="New Profile">${UI_ICONS.file_plus}</button>
                <button type="button" id="${prefix}_save_btn" class="icon-btn" onclick="overwriteSimulatorProfile('${prefix}')" title="Save">${UI_ICONS.save}</button>
                <button type="button" id="${prefix}_save_as_btn" class="icon-btn" onclick="saveSimulatorProfileAs('${prefix}')" title="Save As">${UI_ICONS.save_plus}</button>
                <button type="button" id="${prefix}_undo_btn" class="icon-btn" onclick="undoSimulatorProfile('${prefix}')" title="Undo Changes">${UI_ICONS.undo}</button>
            </div>
        </div>`;
}

function buildStatsTableHTML(pfx, isOverall) {
    const rows = [
        ["Overall Damage", "dmg"],
        ["Weapon Damage", "atk"],
        ["Total Crit Damage", "crit_dmg", `row_${pfx}_crit_dmg`],
        ["Skill Damage", "skl", null, `${pfx}_skill`],
        ["Reflect Damage", "rfl", `row_${pfx}_rfl`],
        ["Heal", "heal", `row_${pfx}_heal`, `${pfx}_heal`],
        ["Total Attacks", "atk_cnt"],
        ["Double Attacks", "dbl", `row_${pfx}_dbl`],
        ["Critical Hits", "crit", `row_${pfx}_crit`],
        ["Blocked Hits", "blk", `row_${pfx}_blk`],
        [isOverall ? "Remaining HP in Wins" : "Remaining HP", "rem_hp", `row_${pfx}_rem_hp`, null, true]
    ];

    const header = isOverall
        ? `<div class="stats-row stats-header"><span></span><span id="p1_summary_name" class="p1-color">Player 1</span><span id="p2_summary_name" class="p2-color">Player 2</span></div>`
        : `<div class="stats-row stats-header"><span id="match_report_title"></span><span id="p1_match_name" class="p1-color">Player 1</span><span id="p2_match_name" class="p2-color">Player 2</span></div>`;

    return header + rows.map(([label, key, rowId, toggleKey, isRemHp]) => {
        const idAttr = rowId ? ` id="${rowId}"` : "";
        const c1 = isRemHp ? ` class="p1-text"` : "";
        const c2 = isRemHp ? ` class="p2-text"` : "";
        if (toggleKey) {
            const clickAttr = toggleKey.endsWith("_skill") ? ` onclick="toggleStatsBreakdown('${toggleKey}')"` : "";
            return `
                <div class="stats-row"${idAttr} style="cursor: pointer; user-select: none;"${clickAttr}>
                    <span style="display: flex; align-items: center;">${label}<span id="${toggleKey}_toggle" style="font-family: monospace; color: #64748b; margin-left: 4px;">[+]</span></span>
                    <span id="${pfx}_${key}_p1">-</span>
                    <span id="${pfx}_${key}_p2">-</span>
                </div>
                <div id="${toggleKey}_details" style="display: none; flex-direction: column; background: rgba(0,0,0,0.15); font-size: 0.85em;"></div>`;
        }
        return `<div class="stats-row"${idAttr}><span>${label}</span><span id="${pfx}_${key}_p1"${c1}>-</span><span id="${pfx}_${key}_p2"${c2}>-</span></div>`;
    }).join("");
}

function buildWarPresetCardHTML(clanKey) {
    const btnClass = clanKey === "clan2" ? "btn-primary sim-btn-orange" : "btn-primary";
    return `
        <div class="sim-preset-row">
            <button type="button" id="war_${clanKey}_choose_btn" class="${btnClass}" onclick="window.openWarClanPicker('${clanKey}')">Choose a Clan</button>
            <div class="sim-preset-actions">
                <button type="button" id="war_${clanKey}_new_btn" class="icon-btn" onclick="window.createNewWarClan('${clanKey}')" title="New Clan">${UI_ICONS.file_plus}</button>
                <button type="button" id="war_${clanKey}_save_btn" class="icon-btn" onclick="window.overwriteSavedWarClan('${clanKey}')" title="Save">${UI_ICONS.save}</button>
                <button type="button" id="war_${clanKey}_save_as_btn" class="icon-btn" onclick="window.saveNewWarClan('${clanKey}')" title="Save As">${UI_ICONS.save_plus}</button>
                <button type="button" id="war_${clanKey}_undo_btn" class="icon-btn" onclick="window.undoWarClanChanges('${clanKey}')" title="Undo Changes">${UI_ICONS.undo}</button>
            </div>
        </div>`;
}

function buildWarClanCardHTML(clanKey, num) {
    const isP2 = num === 2;
    return `
        <div class="card-header war-clan-header">
            <input type="text" id="war_${clanKey}_name" class="war-clan-name-input ${isP2 ? "p2-color" : "p1-color"}" value="Clan ${num}" maxlength="30" onchange="window.updateWarClanName('${clanKey}', this.value)" aria-label="Clan ${num} Name">
            <div class="war-clan-meta">
                <span id="war_${clanKey}_count" class="war-count-pill">0 / 50</span>
                <span class="power-text${isP2 ? " war-p2-power" : ""}" title="Combined Clan Base Power">
                    ${UI_ICONS.swords}
                    <span id="war_${clanKey}_total_power">0</span>
                </span>
            </div>
        </div>
        <div class="war-toolbar war-toolbar-top-row">
            <div class="war-toolbar-actions">
                <button type="button" class="btn-primary${isP2 ? " war-btn-orange" : ""}" onclick="window.openWarRosterModal('${clanKey}')">Members</button>
                <button type="button" id="war_${clanKey}_new_member_btn" class="btn-primary${isP2 ? " war-btn-orange" : ""}" onclick="window.openWarCreateProfileModal('${clanKey}')" title="Create new profile and add to clan">+ New</button>
                <button type="button" id="war_${clanKey}_tech_toggle" class="btn-primary${isP2 ? " war-btn-orange" : ""} war-tech-toggle-btn" aria-expanded="false" onclick="window.toggleWarClanTech('${clanKey}')">
                    ${UI_ICONS.shield}
                    <span>Clan Tech</span>
                </button>
            </div>
        </div>
        <div id="war_${clanKey}_tech_drawer" class="war-clan-tech-drawer${isP2 ? " is-p2" : ""}" style="display: none;">
            <div class="war-clan-tech-grid">
                <div class="inline-stat">
                    <label for="war_${clanKey}_tech_ms_bonus">Movespeed Bonus</label>
                    <input type="text" id="war_${clanKey}_tech_ms_bonus" class="fmt-input short-input" placeholder="0" oninput="window.updateWarClanTech('${clanKey}')" onchange="window.updateWarClanTech('${clanKey}')">
                </div>
                <div class="inline-stat">
                    <label for="war_${clanKey}_tech_range_bonus">Range Bonus</label>
                    <input type="text" id="war_${clanKey}_tech_range_bonus" class="fmt-input short-input" placeholder="0" oninput="window.updateWarClanTech('${clanKey}')" onchange="window.updateWarClanTech('${clanKey}')">
                </div>
                <div class="inline-stat">
                    <label for="war_${clanKey}_tech_war_dmg">War Dmg Bonus %</label>
                    <input type="text" id="war_${clanKey}_tech_war_dmg" class="fmt-input short-input" placeholder="0" oninput="window.updateWarClanTech('${clanKey}')" onchange="window.updateWarClanTech('${clanKey}')">
                </div>
                <div class="inline-stat">
                    <label for="war_${clanKey}_tech_war_hp">War HP Bonus %</label>
                    <input type="text" id="war_${clanKey}_tech_war_hp" class="fmt-input short-input" placeholder="0" oninput="window.updateWarClanTech('${clanKey}')" onchange="window.updateWarClanTech('${clanKey}')">
                </div>
            </div>
            <div class="war-clan-tech-footer">
                <span class="war-clan-tech-hint">Pre-fills new profiles created in this clan</span>
                <button type="button" class="btn-secondary war-apply-tech-btn" onclick="window.applyWarClanTechToMembers('${clanKey}')">Apply to Current Members</button>
            </div>
        </div>
        <div class="war-toolbar war-toolbar-sub-row">
            <select id="war_${clanKey}_sort" class="war-sort-select" onchange="window.changeWarClanSort('${clanKey}', this.value)" aria-label="Sort Clan ${num}">
                <option value="rank">Rank</option>
                <option value="power_desc">Power: High → Low</option>
            </select>
            <span class="war-edit-hint">Click power to edit profile</span>
        </div>
        <div id="war_${clanKey}_banner" class="war-inspection-banner" style="display: none;"></div>
        <div id="war_${clanKey}_list" class="war-member-list"></div>`;
}

function buildNukeSlotsHTML() {
    const skills = [
        ["none", "None"], ["meteor", "Meteor"], ["bomb", "Bomb"], ["worm", "Worm"],
        ["lightning", "Lightning"], ["stampede", "Stampede"], ["thorns", "Thorns"],
        ["arrow_rain", "Arrow Rain"], ["shuriken", "Shuriken"], ["cannon", "Cannon"]
    ];
    const opts = skills.map(([v, t]) => `<option value="${v}">${t}</option>`).join("");
    const baseStyle = "margin: 0 !important; width: 100% !important; max-width: 100% !important; box-sizing: border-box !important;";
    return [1, 2, 3].map(i => `
        <div id="nuke_slot_${i}_wrapper" style="display: flex; flex-direction: column; flex: 1 1 180px; max-width: 220px; align-items: stretch;">
            <select id="nuke_s${i}" class="skill-dropdown-seamless" style="margin: 0 0 8px 0 !important; width: 100% !important; max-width: 100% !important; box-sizing: border-box !important;" onchange="handleNukeSkillChange(${i})">${opts}</select>
            <input type="text" id="nuke_d${i}" class="fmt-input" placeholder="Damage" style="${baseStyle} text-align: left;" oninput="updateNukeUI()">
        </div>`).join("");
}

function buildMoreMenuHTML() {
    const row = (tag, attrs, stroke, path, label, isExt) => `
        <${tag} ${attrs} class="more-menu-btn">
            <div style="display: flex; align-items: center; gap: 12px;">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${path}</svg>
                ${label}
            </div>
            ${isExt ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#475569" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>` : UI_ICONS.chevron}
        </${tag}>`;

    return `
        <h3 class="dashboard-title" style="margin-bottom: 20px; text-align: center;">More Options</h3>
        <div class="section-title">Tools</div>
        <div class="more-menu-group">
            ${row("button", `onclick="switchTab('table')"`, "#60a5fa", `<path d="m11 19-6-6"/><path d="m5 21-2-2"/><path d="m8 16-4 4"/><path d="M9.5 17.5 21 6V3h-3L6.5 14.5"/>`, "Attack Speed Breakpoints")}
            ${row("a", `href="https://doraemon-forging.github.io/TechPlanner/" target="_blank" rel="noopener noreferrer"`, "#a855f7", `<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="m9 16 2 2 4-4"/>`, "Tech Planner", true)}
        </div>
        <div class="section-title">Data</div>
        <div class="more-menu-group">
            ${row("button", `onclick="exportProfiles()"`, "#10b981", `<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>`, "Download JSON")}
            ${row("button", `onclick="document.getElementById('import_file').click()"`, "#10b981", `<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>`, "Upload JSON")}
        </div>
        <div class="section-title">About</div>
        <div class="more-menu-group">
            ${row("button", `onclick="switchTab('readme')"`, "#f87171", `<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="M12 8v4"/><path d="M12 16h.01"/>`, "Read Me")}
        </div>`;
}

function initAppUI() {
    const setHTML = (id, html) => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = html;
    };

    setHTML("p_preset_card", buildPlayerPresetCardHTML("p"));
    setHTML("e_preset_card", buildPlayerPresetCardHTML("e"));
    setHTML("p_card", buildPlayerCardHTML("p", "Player 1"));
    setHTML("e_card", buildPlayerCardHTML("e", "Player 2"));
    setHTML("overall_stats_table", buildStatsTableHTML("o", true));
    setHTML("match_stats_table", buildStatsTableHTML("m", false));
    setHTML("war_clan1_preset_card", buildWarPresetCardHTML("clan1"));
    setHTML("war_clan2_preset_card", buildWarPresetCardHTML("clan2"));
    setHTML("war_clan1_card", buildWarClanCardHTML("clan1", 1));
    setHTML("war_clan2_card", buildWarClanCardHTML("clan2", 2));
    setHTML("nuke_slots_container", buildNukeSlotsHTML());
    setHTML("more_options_card", buildMoreMenuHTML());

    document.querySelectorAll("[data-icon]").forEach(el => {
        const key = el.getAttribute("data-icon");
        if (!UI_ICONS[key]) return;
        el.innerHTML = UI_ICONS[key];
        const size = el.getAttribute("data-icon-size");
        const style = el.getAttribute("data-icon-style");
        if (style) el.style.cssText = style;
        if (size && el.firstElementChild) {
            el.firstElementChild.setAttribute("width", size);
            el.firstElementChild.setAttribute("height", size);
        }
    });
}

initAppUI();

function formatShortNumber(num) {
    let n = typeof num === 'number' ? num : parseFormattedNumber(num);
    if (isNaN(n)) return '';
    if (n === 0) return '0';

    const abs = Math.abs(n);
    const sign = n < 0 ? '-' : '';
    const fmt = (val) => parseFloat(val.toFixed(2)).toString();

    if (abs >= 1e18) return sign + fmt(abs / 1e18) + 'A';
    if (abs >= 1e15) return sign + fmt(abs / 1e15) + 'q';
    if (abs >= 1e12) return sign + fmt(abs / 1e12) + 't';
    if (abs >= 1e9)  return sign + fmt(abs / 1e9) + 'b';
    if (abs >= 1e6)  return sign + fmt(abs / 1e6) + 'm';
    if (abs >= 1e3)  return sign + fmt(abs / 1e3) + 'k';
    return sign + fmt(abs);
}

function parseFormattedNumber(v) {
    if (v === undefined || v === null || v === '') return 0;
    if (typeof v === 'number') return v;
    let s = String(v).toLowerCase().replace(/,/g, '').trim(), m = 1;
    if (s.endsWith('k')) m = 1e3;
    else if (s.endsWith('m')) m = 1e6;
    else if (s.endsWith('b')) m = 1e9;
    else if (s.endsWith('t')) m = 1e12;
    else if (s.endsWith('q') || s.endsWith('qa')) m = 1e15;
    else if (s.endsWith('a')) m = 1e18;
    let n = parseFloat(s);
    return isNaN(n) ? 0 : n * m;
}

function parseNum(v) {
    const n = parseFormattedNumber(v);
    return Number.isFinite(n) ? n : 0;
}

function rollChance(c) {
    return Math.random() * 100 < c;
}

function applyCooldownReduction(b, cP) {
    if (!V) return 0;
    return V.aC(b, cP);
}

function getReducedSkillCd(skillId, cdr, roundToTenth = true) {
    const ce = document.getElementById(`p_${skillId}_cd`) || document.getElementById(`e_${skillId}_cd`);
    const fallbackCd = (typeof skillData !== "undefined" && skillData[skillId]?.cd)
        || (typeof defaultSkillCooldowns !== "undefined" && defaultSkillCooldowns[skillId])
        || 8.1;
    const base = ce?.getAttribute("data-base")
        ? (parseFloat(ce.getAttribute("data-base")) || fallbackCd)
        : fallbackCd;
    const reduced = applyCooldownReduction(base, cdr);
    const val = (reduced !== 0 || base === 0) ? reduced : base * (1 - cdr / 100);
    return roundToTenth ? Math.round(val * 10) / 10 : val;
}

function calculatePowerRating(d, h) {
    return (24 * (d || 0)) + (3 * (h || 0));
}

function calculateCombatMetrics(d) {
    let sP = parseFormattedNumber(d.atk_spd), wI = weaponIds[d.weapon] !== undefined ? weaponIds[d.weapon] : 12;
    let sI = V ? V.gT(wI, 0, sP, 0) : 1.5, dI = V ? V.gT(wI, 0, sP, 1) : 1.5;
    let dC = Math.max(0, Math.min(1, parseFormattedNumber(d.double_chance) / 100)), aI = (sI * (1 - dC)) + (dI * dC), aH = 1 + dC, aps = aH / aI;
    let iC = parseFormattedNumber(d.crit), cC = Math.min(100, iC) / 100, nCC = Math.max(0, 100 - Math.min(100, iC));
    let cD = parseFormattedNumber(d.crit_dmg), cM = 1 + ((cD + 20) / 100), aDM = (1 - cC) * 1 + (cC * cM);

    let wDmg = parseFormattedNumber(d.war_dmg || d.p_war_dmg || 0);
    let rawDmg = parseFormattedNumber(d.dmg || d.p_dmg);

    let bD = rawDmg * (1 + wDmg / 100);

    let rawBDPS = bD * aDM * aps; // Pure Weapon DPS without 5th hit
    let fthD = parseFormattedNumber(d.fifth_dmg || d.p_fifth_dmg || 0);
    let fthDPS = rawBDPS * ((fthD / 100) / 5); // 5th hit bonus DPS (e.g. 200% / 5 = 40% of Weapon DPS)
    let bDPS = rawBDPS + fthDPS; // Total basic attack DPS

    return { sI, dI, aI, aps, aH, aDM, bSD: bD * aDM, bDPS, rawBDPS, fthDPS, cM, nCC, bD, fthD };
}

// ==========================================
// WEAPON DROPDOWN HELPERS
// ==========================================
function formatWeaponName(k) {
    if (!k) return "None";
    if (k === 'quantum_sword') return 'Quantum Sword and Shield';
    if (k === 'light_shield') return 'Light & Shield';

    if (k.endsWith('_ranged')) return k.replace('_ranged', '').split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') + ' (Ranged)';
    if (k.endsWith('_melee')) return k.replace('_melee', '').split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') + ' (Melee)';

    return k.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

function populateWeaponDropdowns() {
    const pairs = [
        { t: 'p_tier', w: 'p_weapon', as: false },        // Simulator Player 1
        { t: 'e_tier', w: 'e_weapon', as: false },        // Simulator Player 2
        { t: 'as_tier', w: 'as_weapon_select', as: true } // Attack Speed Breakpoints
    ];

    const tierOptionsHTML = buildWeaponTierOptionsHTML();

    pairs.forEach(p => {
        let tEl = document.getElementById(p.t);
        if (tEl) {
            tEl.innerHTML = tierOptionsHTML;

            if (p.as) {
                tEl.value = 'skin_ranged';
                updateWeaponList(p.t, p.w, p.as);
                let wEl = document.getElementById(p.w);
                if (wEl) wEl.value = 'single_atk';
            } else {
                tEl.value = 'divine';
                updateWeaponList(p.t, p.w, p.as);
                let wEl = document.getElementById(p.w);
                if (wEl) wEl.value = 'staff_of_wisdom';
            }
        }
    });
}

function updateWeaponList(tId, wId, isAS) {
    let tEl = document.getElementById(tId), wEl = document.getElementById(wId);
    if (!tEl || !wEl) return;

    let t = tEl.value;
    wEl.innerHTML = '';

    // Only inject "Single Attack" for the AS table (isAS) AND if a Skin tier is selected
    if (isAS && (t === 'skin_ranged' || t === 'skin_melee')) {
        wEl.insertAdjacentHTML('beforeend', `<option value="single_atk" style="color:#fb923c; font-weight:bold;">Single Attack</option>`);
    }

    let ws = weaponsByTier[t] || [];
    let rG = document.createElement('optgroup'), mG = document.createElement('optgroup');
    rG.label = "Ranged";
    mG.label = "Melee";

    ws.forEach(w => {
        let o = document.createElement('option');
        o.value = w;
        o.textContent = formatWeaponName(w);
        if (weaponMetadata[w]?.type === 'ranged') rG.appendChild(o);
        else mG.appendChild(o);
    });

    if (rG.children.length > 0) wEl.appendChild(rG);
    if (mG.children.length > 0) wEl.appendChild(mG);

    if (isAS && typeof generateAttackSpeedTable === 'function') generateAttackSpeedTable();
    else if (!isAS && typeof updateAttackTimings === 'function') updateAttackTimings();
}

function setWeaponSelection(prefix, weaponKey) {
    if (!weaponKey || weaponKey === 'none') weaponKey = 'quantum_sword';
    let foundTier = 'quantum';
    for (let t in weaponsByTier) {
        if (weaponsByTier[t].includes(weaponKey)) { foundTier = t; break; }
    }

    let tEl = document.getElementById(prefix + '_tier');
    if (tEl) tEl.value = foundTier;

    let wId = prefix === 'as' ? 'as_weapon_select' : prefix + '_weapon';
    updateWeaponList(prefix + '_tier', wId, prefix === 'as');

    let wEl = document.getElementById(wId);
    if (wEl) wEl.value = weaponKey;

    if (prefix === 'as' && typeof generateAttackSpeedTable === 'function') {
        generateAttackSpeedTable();
    } else if (prefix !== 'as' && typeof updateAttackTimings === 'function') {
        updateAttackTimings();
    }
}

// ==========================================
// NAVIGATION & INPUT FORMATTERS
// ==========================================
function switchTab(t) {
    ['sim', 'war', 'table', 'readme', 'more'].forEach(id => {
        let el = document.getElementById('view_' + id), nav = document.getElementById('nav_' + id), mNav = document.getElementById('mob_nav_' + id);
        if (el) el.style.display = decodeBase64('bm9uZQ==');
        if (nav) nav.classList.remove('active');
        if (mNav) mNav.classList.remove('active');
    });

    let tv = document.getElementById('view_' + t), tn = document.getElementById('nav_' + t), tm = document.getElementById('mob_nav_' + t);
    if (tv) tv.style.display = 'grid';
    if (tn) tn.classList.add('active');
    if (tm) tm.classList.add('active');
    else if (['table', 'readme'].includes(t)) document.getElementById('mob_nav_more').classList.add('active');

    if (t === 'table' && typeof generateAttackSpeedTable === 'function') generateAttackSpeedTable();

    let fab = document.getElementById('mobile_fab');
    if (fab) fab.style.display = (t === 'sim') ? 'flex' : 'none';
    let jm = document.getElementById('jump_menu_overlay');
    if (jm && t !== 'sim') jm.style.display = 'none';
}

function toggleJumpMenu() {
    let m = document.getElementById('jump_menu_overlay');
    if (m) {
        m.style.display = (m.style.display === 'flex') ? 'none' : 'flex';
    }
}

function jumpToSection(id) {
    let el = document.getElementById(id);
    if (!el) return;
    toggleJumpMenu();
    setTimeout(() => {
        let targetEl = el.closest('.card') || el.closest('.controls') || el;
        let isInnerScroll = false;
        let activeContainer = document.querySelector('.container:not([style*="display: none"])');
        if (activeContainer) {
            const overflowY = getComputedStyle(activeContainer).overflowY;
            isInnerScroll = (overflowY === 'auto' || overflowY === 'scroll')
                && activeContainer.scrollHeight > activeContainer.clientHeight;
        }

        if (isInnerScroll && activeContainer) {
            let containerRect = activeContainer.getBoundingClientRect();
            let elRect = targetEl.getBoundingClientRect();
            let targetScroll = activeContainer.scrollTop + (elRect.top - containerRect.top) - 20;
            activeContainer.scrollTo({ top: targetScroll, behavior: 'smooth' });
        } else {
            let top = targetEl.getBoundingClientRect().top + window.scrollY - 16;
            window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
        }
    }, 50);
}

function toggleStatsBreakdown(p) {
    let d = document.getElementById(`${p}_details`), t = document.getElementById(`${p}_toggle`);
    if (!d || !t || d.innerHTML.trim() === '') return;
    if (d.style.display === 'none') {
        d.style.display = 'flex';
        t.innerText = '[-]';
    } else {
        d.style.display = 'none';
        t.innerText = '[+]';
    }
}

function renderDetailBreakdown(cId, p1D, p2D, d = 1) {
    let c = document.getElementById(cId);
    if (!c) return;
    c.innerHTML = '';
    new Set([...Object.keys(p1D), ...Object.keys(p2D)]).forEach(k => {
        let d1 = (p1D[k] || 0) / d, d2 = (p2D[k] || 0) / d;
        if (d1 > 0 || d2 > 0) {
            c.insertAdjacentHTML('beforeend', `<div class="stats-row" style="padding-left: 28px; padding-top: 6px; padding-bottom: 6px; border-top: none; min-height: auto; color: #cbd5e1;"><span style="color: #94a3b8;">${k}</span><span>${formatShortNumber(Math.round(d1))}</span><span>${formatShortNumber(Math.round(d2))}</span></div>`);
        }
    });
}

function attachInputFormatters() {
    document.querySelectorAll('.fmt-input').forEach(i => {
        const raw = i.value.trim();
        const num = parseFormattedNumber(raw);
        if (raw === "" || isNaN(num) || num === 0) {
            i.dataset.raw = "";
            i.value = "";
        } else {
            i.dataset.raw = raw;
            i.value = formatShortNumber(num);
        }
    });

    document.addEventListener('focusin', (e) => {
        if (e.target.classList && e.target.classList.contains('fmt-input')) {
            if (e.target.dataset.raw !== undefined) {
                e.target.value = e.target.dataset.raw;
            }
        }
    });

    document.addEventListener('focusout', (e) => {
        if (e.target.classList && e.target.classList.contains('fmt-input')) {
            let val = e.target.value.trim();
            if (val === "") {
                e.target.dataset.raw = "";
                return;
            }

            let num = parseFormattedNumber(val);
            if (isNaN(num) || num === 0) {
                e.target.dataset.raw = "";
                e.target.value = "";
            } else {
                e.target.dataset.raw = val;
                e.target.value = formatShortNumber(num);
            }

            if (window.innerWidth <= 900) {
                window.scrollTo(0, 0);
            }

            let id = e.target.id;
            if (id.startsWith('p_') || id.startsWith('e_')) {
                if (typeof updateAttackTimings === 'function') updateAttackTimings();
                if (typeof updatePowerDisplay === 'function') updatePowerDisplay(id.charAt(0));
            }
        }
    });

    document.addEventListener('change', (e) => {
        if (e.target.tagName === 'SELECT') {
            let id = e.target.id;
            if (id.startsWith('p_') || id.startsWith('e_')) {
                if (typeof updateAttackTimings === 'function') updateAttackTimings();
                if (typeof updatePowerDisplay === 'function') updatePowerDisplay(id.charAt(0));
            }
        }
    });
}

// ==========================================
// SHARED STORAGE, ESCAPING & PICKER HELPERS
// ==========================================

function readStorageJson(key, fallback) {
    try {
        const parsed = JSON.parse(localStorage.getItem(key));
        return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : fallback;
    } catch (_) {
        return fallback;
    }
}

function writeStorageJson(key, val) {
    try {
        localStorage.setItem(key, JSON.stringify(val));
    } catch (_) {}
}

const getSavedProfiles = () => readStorageJson("duelSim_profiles", {});
const getSavedClansMap = () => readStorageJson("war_saved_clans_v1", {});
const setSavedClansMap = (clansMap) => writeStorageJson("war_saved_clans_v1", clansMap);

function escapeHtmlAttr(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function escapeJsString(str) {
    return String(str).replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

function computeProfileBaseComponents(profile) {
    if (!profile || typeof profile !== "object") return { baseDmg: 0, baseHp: 0, power: 0 };

    const rawDmg = parseNum(profile.dmg ?? profile.damage);
    const rawHp = parseNum(profile.hp ?? profile.health);
    let baseDmg = rawDmg;
    let baseHp = rawHp;

    if (!profile.isBaseStats) {
        const dmgPct = parseNum(profile.dmg_pct ?? profile.dmgPct ?? profile.damagePct);
        const typePct = parseNum(
            profile.type_pct ?? profile.typePct ?? profile.weaponTypePct ??
            profile.meleePct ?? profile.rangedPct ?? profile.melee_pct ?? profile.ranged_pct
        );
        const hpPct = parseNum(profile.hp_pct ?? profile.hpPct ?? profile.healthPct);
        const dmgDiv = (1 + dmgPct / 100) * (1 + typePct / 100);
        const hpDiv = 1 + hpPct / 100;
        baseDmg = dmgDiv > 0 ? rawDmg / dmgDiv : 0;
        baseHp = hpDiv > 0 ? rawHp / hpDiv : 0;
    }

    baseDmg = Math.max(0, Number.isFinite(baseDmg) ? baseDmg : 0);
    baseHp = Math.max(0, Number.isFinite(baseHp) ? baseHp : 0);

    let power = calculatePowerRating(baseDmg, baseHp);
    if (typeof window.computeProfilePower === "function") {
        const val = window.computeProfilePower(profile);
        if (Number.isFinite(val) && val > 0) power = val;
    }
    return { baseDmg, baseHp, power: Math.max(0, power) };
}

const computeProfileBasePower = (profile) => computeProfileBaseComponents(profile).power;

function sortProfileNames(names, sortMode, powerMap, customOrderMap = null) {
    const getPower = (name) => (typeof powerMap === "function" ? powerMap(name) : (powerMap[name] || 0));
    return [...names].sort((a, b) => {
        if (sortMode === "power_desc") return getPower(b) - getPower(a);
        if (sortMode === "power_asc") return getPower(a) - getPower(b);
        if (sortMode === "name_asc") return a.localeCompare(b, undefined, { sensitivity: "base" });
        if (customOrderMap) return (customOrderMap.get(a) ?? 999999) - (customOrderMap.get(b) ?? 999999);
        return 0;
    });
}

function flashActionButtonSuccess(btnId, durationMs = 1000) {
    const btn = document.getElementById(btnId);
    if (!btn) return;
    if (!btn.dataset.origHtml) btn.dataset.origHtml = btn.innerHTML;
    btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
    clearTimeout(btn._flashTimer);
    btn._flashTimer = setTimeout(() => {
        if (btn.dataset.origHtml) {
            btn.innerHTML = btn.dataset.origHtml;
            delete btn.dataset.origHtml;
        }
    }, durationMs);
}

function createCheckboxRangeTracker() {
    let lastEl = null;
    return {
        reset() {
            lastEl = null;
        },
        handle(items, currentEl, event, onToggle) {
            const start = lastEl ? items.indexOf(lastEl) : -1;
            const end = items.indexOf(currentEl);
            if (event?.shiftKey && start !== -1 && end !== -1) {
                const [min, max] = [Math.min(start, end), Math.max(start, end)];
                for (let i = min; i <= max; i++) {
                    if (onToggle(items[i], i) === false) break;
                }
            } else {
                onToggle(currentEl, end);
            }
            lastEl = currentEl;
        }
    };
}

function createManagedPickerModal(cfg) {
    const selectedSet = new Set();
    const rangeTracker = createCheckboxRangeTracker();
    let target = cfg.defaultTarget || null;
    let visibleNames = [];

    const getEl = (id) => (id ? document.getElementById(id) : null);
    const getCheckboxes = () => Array.from(document.querySelectorAll(`#${cfg.listId} .sim-select-checkbox`));

    function updateFooter(names = visibleNames) {
        visibleNames = names;
        const footer = getEl(cfg.footerId);
        const countEl = getEl(cfg.countId);
        const selBtn = getEl(cfg.selectBtnId);
        const selAllBtn = getEl(cfg.selectAllBtnId);
        if (!footer || !countEl) return;

        const count = selectedSet.size;
        if (count === 0) {
            footer.style.display = "none";
            if (selBtn) selBtn.style.display = "none";
            return;
        }

        footer.style.display = "flex";
        countEl.textContent = `${count} Selected`;

        if (selBtn) {
            selBtn.style.display = count === 1 ? "inline-flex" : "none";
            if (cfg.getSelectBtnClass) selBtn.className = cfg.getSelectBtnClass(target);
        }

        if (selAllBtn) {
            const allVisible = visibleNames.length > 0 && visibleNames.every((n) => selectedSet.has(n));
            selAllBtn.textContent = allVisible ? "Unselect All" : "Select All";
        }
    }

    function render() {
        const listEl = getEl(cfg.listId);
        if (!listEl) return;
        const searchEl = getEl(cfg.searchId);
        const sortEl = getEl(cfg.sortId);
        const rawQuery = searchEl ? searchEl.value : "";

        const nextVisible = cfg.renderList({
            listEl,
            target,
            rawQuery,
            query: rawQuery.trim().toLowerCase(),
            sortMode: sortEl ? sortEl.value : (cfg.defaultSort || "power_desc"),
            selectedSet,
            buildRow,
            updateFooter
        });

        if (Array.isArray(nextVisible)) updateFooter(nextVisible);
    }

    function buildRow({
        name,
        rowClass = "",
        isSelected = false,
        leadingHtml = "",
        badgesHtml = "",
        renameTitle = "Rename",
        onRename,
        dataset = {}
    }) {
        const row = document.createElement("div");
        row.className = `war-member-row ${rowClass} sim-picker-row${isSelected ? " is-selected" : ""}`;
        Object.entries(dataset).forEach(([k, v]) => { row.dataset[k] = v; });

        row.innerHTML = `
            ${leadingHtml}
            <input type="checkbox" class="sim-select-checkbox" ${selectedSet.has(name) ? "checked" : ""} title="Select">
            <span class="war-member-name"></span>
            ${badgesHtml}
            <button type="button" class="icon-btn sim-rename-btn" title="${escapeHtmlAttr(renameTitle)}" aria-label="${escapeHtmlAttr(renameTitle)}">${UI_ICONS.pencil}</button>
        `;

        row.querySelector(".war-member-name").textContent = name;

        const chk = row.querySelector(".sim-select-checkbox");
        chk.value = name;
        chk.addEventListener("click", (e) => {
            e.stopPropagation();
            const chks = getCheckboxes();
            const checked = chk.checked;
            rangeTracker.handle(chks, chk, e, (box) => {
                box.checked = checked;
                if (checked) selectedSet.add(box.value);
                else selectedSet.delete(box.value);
            });
            updateFooter(chks.map((c) => c.value));
        });

        const renameBtn = row.querySelector(".sim-rename-btn");
        if (onRename) {
            renameBtn.addEventListener("click", (e) => {
                e.stopPropagation();
                onRename(name, e);
            });
        } else {
            renameBtn.remove();
        }

        row.addEventListener("click", (e) => {
            if (e.target.closest(".sim-select-checkbox") || e.target.closest(".sim-rename-btn") || e.target.closest(".sim-drag-handle")) return;
            cfg.onPick(name, target);
            close();
        });

        return row;
    }

    function open(nextTarget) {
        target = nextTarget;
        selectedSet.clear();
        rangeTracker.reset();

        const titleEl = getEl(cfg.titleId);
        if (titleEl && cfg.getTitleHtml) titleEl.innerHTML = cfg.getTitleHtml(target);

        const searchEl = getEl(cfg.searchId);
        if (searchEl) searchEl.value = "";

        render();

        const modal = getEl(cfg.modalId);
        if (modal) modal.style.display = "flex";
        if (searchEl && window.innerWidth > 900) searchEl.focus();
    }

    function close() {
        selectedSet.clear();
        rangeTracker.reset();
        const modal = getEl(cfg.modalId);
        if (modal) modal.style.display = "none";
    }

    function selectSingle() {
        if (selectedSet.size !== 1) return;
        const [picked] = Array.from(selectedSet);
        cfg.onPick(picked, target);
        close();
    }

    function toggleSelectAll() {
        const chks = getCheckboxes();
        if (chks.length === 0) return;
        const names = chks.map((c) => c.value);
        const allSelected = names.every((n) => selectedSet.has(n));

        names.forEach((n) => (allSelected ? selectedSet.delete(n) : selectedSet.add(n)));
        chks.forEach((c) => { c.checked = selectedSet.has(c.value); });
        updateFooter(names);
    }

    function deleteSelected() {
        const targets = Array.from(selectedSet);
        if (targets.length === 0) return;
        if (!cfg.onDelete || !cfg.onDelete(targets)) return;
        selectedSet.clear();
        rangeTracker.reset();
        render();
    }

    return {
        selectedSet,
        getTarget: () => target,
        isOpen: () => getEl(cfg.modalId)?.style.display === "flex",
        open,
        close,
        render,
        selectSingle,
        toggleSelectAll,
        deleteSelected,
        pruneSelection(validLookup) {
            for (const item of Array.from(selectedSet)) {
                if (!validLookup[item]) selectedSet.delete(item);
            }
        }
    };
}