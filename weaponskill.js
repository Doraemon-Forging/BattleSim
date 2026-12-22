// ==========================================
// weaponskill.js — Weapon & Skill Visual Reference Modals
// ==========================================

let _wepModalTargetPrefix = 'p';
let _wepModalActiveTab = 'tiers';
let _wepModalTypeFilter = 'all';

let _skillModalTargetPrefix = 'p';
let _skillModalSlots = ['none', 'none', 'none'];
let _skillModalValues = {};

(function injectModalStyles() {
    if (document.getElementById('ref_modal_styles')) return;
    const style = document.createElement('style');
    style.id = 'ref_modal_styles';
    style.textContent = `
        .wep-label-row {
            display: flex !important;
            align-items: center;
            gap: 6px;
            margin-bottom: 6px;
        }
        .wep-label-row label {
            margin: 0 !important;
            width: auto !important;
            flex: 0 0 auto !important;
        }
        .skill-header-row {
            display: flex !important;
            align-items: center;
            gap: 6px;
        }
        .wep-info-btn {
            width: 16px !important;
            height: 16px !important;
            min-width: 16px !important;
            max-width: 16px !important;
            flex: 0 0 16px !important;
            background: transparent !important;
            border: none !important;
            box-shadow: none !important;
            padding: 0 !important;
            margin: 0 !important;
            color: #94a3b8;
            cursor: pointer;
            display: inline-flex !important;
            align-items: center;
            justify-content: center;
            line-height: 1;
            transition: color 0.15s ease, transform 0.15s ease;
        }
        .wep-info-btn:hover {
            color: #60a5fa;
            transform: scale(1.1);
        }
        .wep-modal-content {
            max-width: 900px !important;
            width: 95vw;
        }
        #skill_ref_modal,
        #weapon_ref_modal {
            z-index: 10005 !important;
        }
        body:has(#skill_ref_modal[style*="flex"]) .fab-btn,
        body:has(#weapon_ref_modal[style*="flex"]) .fab-btn {
            display: none !important;
        }
        .wep-modal-toolbar {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            padding: 12px 16px;
            border-bottom: 1px solid rgba(255, 255, 255, 0.08);
            background: rgba(15, 23, 42, 0.6);
            flex-wrap: wrap;
        }
        .wep-toolbar-left {
            display: flex;
            align-items: center;
            gap: 10px;
            flex-wrap: wrap;
        }
        .wep-modal-tabs, .wep-type-filters {
            display: flex;
            gap: 6px;
            flex-wrap: wrap;
        }
        .wep-tab-btn, .wep-type-btn {
            background: rgba(255, 255, 255, 0.05);
            border: 1px solid rgba(255, 255, 255, 0.1);
            color: #94a3b8;
            padding: 6px 12px;
            border-radius: 8px;
            font-size: 0.82rem;
            font-weight: 600;
            cursor: pointer;
            transition: all 0.15s ease;
        }
        .wep-tab-btn:hover, .wep-type-btn:hover {
            color: #e2e8f0;
            background: rgba(255, 255, 255, 0.09);
        }
        .wep-tab-btn.active, .wep-type-btn.active {
            background: rgba(255, 255, 255, 0.14);
            border-color: rgba(255, 255, 255, 0.35);
            color: #ffffff;
        }
        .wep-type-btn.ranged.active {
            background: rgba(96, 165, 250, 0.18);
            border-color: rgba(96, 165, 250, 0.55);
            color: #60a5fa;
        }
        .wep-type-btn.melee.active {
            background: rgba(251, 146, 60, 0.18);
            border-color: rgba(251, 146, 60, 0.55);
            color: #fb923c;
        }
        #wep_modal_search {
            max-width: 240px;
            margin: 0 !important;
            padding: 6px 12px !important;
            font-size: 0.85rem !important;
        }
        .wep-tier-section {
            margin-bottom: 22px;
        }
        .wep-tier-section:last-child {
            margin-bottom: 4px;
        }
        .wep-tier-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 6px 12px;
            margin-bottom: 10px;
            border-radius: 8px;
            background: rgba(255, 255, 255, 0.04);
            font-weight: 700;
            font-size: 0.9rem;
            color: #e2e8f0;
        }
        .wep-tier-count {
            font-size: 0.75rem;
            font-weight: 600;
            color: #64748b;
        }
        .wep-tile-grid {
            display: grid;
            grid-template-columns: repeat(6, minmax(0, 1fr));
            gap: 10px;
            width: 100%;
            box-sizing: border-box;
        }
        .skill-tile-grid {
            display: grid;
            grid-template-columns: repeat(6, minmax(0, 1fr));
            gap: 10px;
            width: 100%;
            box-sizing: border-box;
        }
        .wep-card-btn {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: space-between;
            gap: 7px;
            padding: 10px 8px 8px;
            border-radius: 12px;
            background: rgba(15, 23, 42, 0.78);
            border: 1px solid rgba(255, 255, 255, 0.08);
            color: #cbd5e1;
            cursor: pointer;
            transition: transform 0.12s ease, border-color 0.12s ease, background 0.12s ease;
            text-align: center;
            min-width: 0;
        }
        .skill-tile-grid .wep-card-btn {
            justify-content: flex-start;
            padding: 12px 8px 10px;
        }
        .wep-card-btn:hover {
            transform: translateY(-2px);
            background: rgba(30, 41, 59, 0.95);
            color: #ffffff;
        }
        .wep-card-btn.ranged:hover,
        .wep-card-btn.dmg:hover,
        .wep-card-btn.buff:hover {
            border-color: rgba(96, 165, 250, 0.65);
        }
        .wep-card-btn.melee:hover {
            border-color: rgba(251, 146, 60, 0.65);
        }
        .wep-card-btn.selected.ranged,
        .wep-card-btn.selected.dmg,
        .wep-card-btn.selected.buff {
            border-color: #60a5fa;
            background: rgba(96, 165, 250, 0.16);
            box-shadow: 0 0 0 1px rgba(96, 165, 250, 0.45);
            color: #ffffff;
        }
        .wep-card-btn.selected.melee {
            border-color: #fb923c;
            background: rgba(251, 146, 60, 0.16);
            box-shadow: 0 0 0 1px rgba(251, 146, 60, 0.45);
            color: #ffffff;
        }
        .wep-card-img-wrap {
            width: 62px;
            height: 62px;
            display: flex;
            align-items: center;
            justify-content: center;
            background: transparent;
            border: none;
            box-shadow: none;
            padding: 0;
        }
        .wep-card-img-wrap img {
            width: 100%;
            height: 100%;
            object-fit: contain;
            background: transparent;
            border: none;
            box-shadow: none;
        }
        .wep-card-name {
            font-size: 0.78rem;
            font-weight: 500;
            line-height: 1.25;
            word-break: break-word;
        }
        .wep-type-pill {
            font-size: 0.64rem;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.04em;
            padding: 2px 7px;
            border-radius: 999px;
        }
        .wep-type-pill.ranged {
            background: rgba(96, 165, 250, 0.14);
            color: #60a5fa;
        }
        .wep-type-pill.melee {
            background: rgba(251, 146, 60, 0.14);
            color: #fb923c;
        }

        /* Skill Modal Equipped Tray (inside scrollable modal-body) */
        .skill-tray-grid {
            display: grid;
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: 10px;
            padding-bottom: 14px;
            margin-bottom: 14px;
            border-bottom: 1px solid rgba(255, 255, 255, 0.08);
            width: 100%;
            box-sizing: border-box;
        }
        .skill-tray-slot {
            display: flex;
            flex-direction: column;
            gap: 10px;
            padding: 12px;
            border-radius: 12px;
            background: rgba(30, 41, 59, 0.6);
            border: 1px solid rgba(255, 255, 255, 0.09);
            min-height: 122px;
            min-width: 0;
            width: 100%;
            box-sizing: border-box;
        }
        .skill-tray-slot.active-dmg,
        .skill-tray-slot.active-buff {
            border-color: rgba(96, 165, 250, 0.48);
            background: rgba(30, 41, 59, 0.78);
        }
        .skill-tray-top {
            display: flex;
            align-items: center;
            gap: 10px;
            min-width: 0;
        }
        .skill-tray-icon {
            width: 40px;
            height: 40px;
            object-fit: contain;
            flex-shrink: 0;
        }
        .skill-tray-info {
            flex: 1;
            min-width: 0;
        }
        .skill-tray-title {
            font-size: 0.9rem;
            font-weight: 600;
            color: #f1f5f9;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        .skill-tray-sub {
            font-size: 0.75rem;
            color: #94a3b8;
            margin-top: 2px;
        }
        .skill-tray-clear {
            width: 24px !important;
            height: 24px !important;
            min-width: 24px !important;
            padding: 0 !important;
            margin: 0 0 0 auto !important;
            border-radius: 6px;
            background: rgba(255, 255, 255, 0.06) !important;
            border: 1px solid rgba(255, 255, 255, 0.12) !important;
            color: #94a3b8;
            cursor: pointer;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            font-size: 0.9rem;
            line-height: 1;
            flex-shrink: 0;
        }
        .skill-tray-clear:hover {
            color: #f87171;
            border-color: rgba(248, 113, 113, 0.45) !important;
            background: rgba(248, 113, 113, 0.12) !important;
        }
        .skill-tray-fields {
            display: flex;
            flex-direction: column;
            gap: 6px;
            margin-top: auto;
            width: 100%;
            min-width: 0;
        }
        .skill-tray-field-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            min-width: 0;
        }
        .skill-tray-field-row label {
            margin: 0 !important;
            font-size: 0.78rem !important;
            color: #94a3b8 !important;
            white-space: nowrap;
            flex-shrink: 0;
        }
        .skill-tray-field-row input.skill-tray-input {
            width: 112px !important;
            max-width: 62% !important;
            min-width: 0 !important;
            margin: 0 !important;
            padding: 5px 8px !important;
            font-size: 0.84rem !important;
            text-align: right;
        }
        .skill-tray-empty-hint {
            margin: auto 0;
            font-size: 0.76rem;
            color: #64748b;
            font-style: italic;
        }
        .skill-footer-status {
            display: flex;
            align-items: center;
            gap: 10px;
        }
        .skill-footer-actions {
            display: flex;
            gap: 8px;
        }
        @keyframes trayPulseWarn {
            0%, 100% { box-shadow: 0 0 0 0 rgba(248, 113, 113, 0); }
            50% { box-shadow: 0 0 0 2px rgba(248, 113, 113, 0.55); }
        }
        .skill-tray-full-warn .skill-tray-slot {
            animation: trayPulseWarn 0.35s ease;
        }

        @media (max-width: 720px) {
            .skill-tray-grid {
                grid-template-columns: minmax(0, 1fr);
                gap: 8px;
                padding-bottom: 12px;
                margin-bottom: 12px;
            }
            .skill-tray-slot {
                min-height: 0;
                padding: 10px 12px;
                gap: 8px;
            }
            .skill-tray-slot.is-empty {
                flex-direction: row;
                align-items: center;
                justify-content: space-between;
                padding: 8px 12px;
            }
            .skill-tray-slot.is-empty .skill-tray-top {
                flex: 1;
            }
            .skill-tray-slot.is-empty .skill-tray-icon {
                width: 32px;
                height: 32px;
            }
            .skill-tray-slot.is-empty .skill-tray-empty-hint {
                margin: 0;
                font-size: 0.73rem;
                flex-shrink: 0;
            }
            .skill-tray-fields {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(0, 1fr));
                gap: 8px;
                margin-top: 0;
            }
            .skill-tray-field-row {
                background: rgba(15, 23, 42, 0.45);
                border: 1px solid rgba(255, 255, 255, 0.06);
                border-radius: 8px;
                padding: 4px 6px 4px 10px;
                gap: 6px;
            }
            .skill-tray-field-row label {
                font-size: 0.76rem !important;
                font-weight: 600;
            }
            .skill-tray-field-row input.skill-tray-input {
                flex: 1 1 auto !important;
                width: 0 !important;
                max-width: none !important;
                min-width: 0 !important;
                padding: 5px 8px !important;
                font-size: 0.84rem !important;
            }
            .skill-tile-grid {
                grid-template-columns: repeat(4, minmax(0, 1fr));
                gap: 8px;
            }
            .skill-tile-grid .wep-card-btn {
                padding: 8px 4px 7px;
                gap: 5px;
            }
            .skill-tile-grid .wep-card-img-wrap {
                width: 46px;
                height: 46px;
            }
            .skill-tile-grid .wep-card-name {
                font-size: 0.72rem;
            }
        }
        @media (max-width: 640px) {
            #skill_modal_subtitle {
                display: none;
            }
            .skill-modal-footer {
                flex-direction: column !important;
                align-items: stretch !important;
                gap: 8px !important;
                padding: 10px 14px !important;
            }
            .skill-footer-status {
                justify-content: space-between;
                width: 100%;
            }
            .skill-footer-actions {
                display: grid !important;
                grid-template-columns: 1fr 1fr;
                gap: 8px !important;
                width: 100%;
            }
            .skill-footer-actions button {
                width: 100% !important;
                margin: 0 !important;
                padding: 9px 12px !important;
                font-size: 0.85rem !important;
                white-space: nowrap;
            }
            .wep-tile-grid {
                grid-template-columns: repeat(auto-fill, minmax(94px, 1fr));
                gap: 8px;
            }
            .wep-card-img-wrap {
                width: 52px;
                height: 52px;
            }
            #wep_modal_search {
                max-width: 100%;
                width: 100%;
            }
        }
        @media (max-width: 480px) {
            .skill-tile-grid {
                grid-template-columns: repeat(3, minmax(0, 1fr));
            }
        }
    `;
    document.head.appendChild(style);
})();

// ==========================================
// WEAPON VISUAL REFERENCE MODAL
// ==========================================
function openWeaponModal(prefix) {
    _wepModalTargetPrefix = prefix || 'p';
    const wId = prefix === 'as' ? 'as_weapon_select' : prefix + '_weapon';
    const currentWep = document.getElementById(wId)?.value || '';
    const isSkin = currentWep.endsWith('_ranged') || currentWep.endsWith('_melee');

    _wepModalActiveTab = isSkin ? 'skins' : 'tiers';
    _wepModalTypeFilter = 'all';

    const searchEl = document.getElementById('wep_modal_search');
    if (searchEl) {
        searchEl.value = '';
        if (!searchEl.dataset.enterSelectBound) {
            searchEl.addEventListener('keydown', (e) => {
                if (e.key !== 'Enter') return;
                e.preventDefault();
                renderWeaponModalGrid();
                const cards = document.querySelectorAll('#wep_modal_body .wep-card-btn');
                if (cards.length === 1 && cards[0].dataset.weapon) {
                    selectWeaponFromModal(cards[0].dataset.weapon);
                }
            });
            searchEl.dataset.enterSelectBound = '1';
        }
    }

    setWeaponModalType('all', false);
    setWeaponModalTab(_wepModalActiveTab);

    const modal = document.getElementById('weapon_ref_modal');
    if (modal) {
        modal.style.display = 'flex';
        if (searchEl) searchEl.focus({ preventScroll: true });
        requestAnimationFrame(() => {
            const sel = modal.querySelector('.wep-card-btn.selected');
            if (sel) sel.scrollIntoView({ block: 'center', behavior: 'smooth' });
        });
    }
}

function closeWeaponModal() {
    const modal = document.getElementById('weapon_ref_modal');
    if (modal) modal.style.display = 'none';
}

function setWeaponModalTab(tab) {
    _wepModalActiveTab = tab;
    document.getElementById('wep_tab_tiers')?.classList.toggle('active', tab === 'tiers');
    document.getElementById('wep_tab_skins')?.classList.toggle('active', tab === 'skins');
    renderWeaponModalGrid();
}

function setWeaponModalType(type, shouldRender = true) {
    _wepModalTypeFilter = type;
    document.getElementById('wep_type_all')?.classList.toggle('active', type === 'all');
    document.getElementById('wep_type_ranged')?.classList.toggle('active', type === 'ranged');
    document.getElementById('wep_type_melee')?.classList.toggle('active', type === 'melee');
    if (shouldRender) renderWeaponModalGrid();
}

function selectWeaponFromModal(weaponKey) {
    const prefix = _wepModalTargetPrefix;
    setWeaponSelection(prefix, weaponKey);

    if (prefix === 'mgr') {
        if (typeof handleManagerInput === 'function') handleManagerInput();
    } else if (prefix === 'p' || prefix === 'e') {
        if (typeof updatePowerDisplay === 'function') updatePowerDisplay(prefix);
    } else if (prefix === 'war_edit') {
        if (typeof window.onWarEditStatInput === 'function') window.onWarEditStatInput();
    } else if (prefix === 'as') {
        if (typeof generateAttackSpeedTable === 'function') generateAttackSpeedTable();
    }

    closeWeaponModal();

    const wId = prefix === 'as' ? 'as_weapon_select' : `${prefix}_weapon`;
    document.getElementById(wId)?.focus({ preventScroll: true });
}

function renderWeaponCardHTML(weaponKey, currentWep) {
    const type = weaponMetadata[weaponKey]?.type || 'ranged';
    const iconFile = (typeof weaponIcons !== 'undefined' && weaponIcons[weaponKey]) ? `icons/${weaponIcons[weaponKey]}` : '';
    const label = formatWeaponName(weaponKey);
    const isSelected = weaponKey === currentWep ? ' selected' : '';
    const typeLabel = type === 'melee' ? 'Melee' : 'Ranged';

    return `
        <button type="button" class="wep-card-btn ${type}${isSelected}" data-weapon="${weaponKey}" onclick="selectWeaponFromModal('${weaponKey}')" title="${label}">
            <div class="wep-card-img-wrap">
                ${iconFile ? `<img src="${iconFile}" alt="${label}" loading="lazy">` : ''}
            </div>
            <span class="wep-card-name">${label}</span>
            <span class="wep-type-pill ${type}">${typeLabel}</span>
        </button>`;
}

function renderWeaponModalGrid() {
    const body = document.getElementById('wep_modal_body');
    if (!body) return;

    const query = (document.getElementById('wep_modal_search')?.value || '').toLowerCase().trim();
    const wId = _wepModalTargetPrefix === 'as' ? 'as_weapon_select' : _wepModalTargetPrefix + '_weapon';
    const currentWep = document.getElementById(wId)?.value || '';

    const standardTierKeys = Object.keys(weaponTiers).filter(t => !t.startsWith('skin_'));
    const skinTierKeys = ['skin_ranged', 'skin_melee'];

    const tierKeys = query
        ? (_wepModalActiveTab === 'skins'
            ? [...skinTierKeys, ...standardTierKeys]
            : [...standardTierKeys, ...skinTierKeys])
        : (_wepModalActiveTab === 'tiers' ? standardTierKeys : skinTierKeys);

    const sectionsHTML = tierKeys.map(tierKey => {
        const tierName = weaponTiers[tierKey];
        if (!tierName) return '';
        const tierMatches = query && tierName.toLowerCase().includes(query);
        const items = (weaponsByTier[tierKey] || []).filter(w => {
            const type = weaponMetadata[w]?.type || 'ranged';
            if (_wepModalTypeFilter !== 'all' && type !== _wepModalTypeFilter) return false;
            return !query || tierMatches || formatWeaponName(w).toLowerCase().includes(query);
        });

        if (items.length === 0) return '';

        return `
            <div class="wep-tier-section">
                <div class="wep-tier-header">
                    <span>${tierName}</span>
                    <span class="wep-tier-count">${items.length}</span>
                </div>
                <div class="wep-tile-grid">
                    ${items.map(w => renderWeaponCardHTML(w, currentWep)).join('')}
                </div>
            </div>`;
    }).join('');

    body.innerHTML = sectionsHTML || `<div style="padding: 32px; text-align: center; color: #64748b;">No matching weapons found.</div>`;
}

// ==========================================
// SKILL VISUAL REFERENCE MODAL
// ==========================================
function getSkillIconSrc(skillKey) {
    const name = skillData[skillKey]?.nm || 'None';
    return `icons/${name}.png`;
}

function getContextCdr(prefix) {
    const el = document.getElementById(`${prefix}_cdr`);
    if (!el) return 0;
    const raw = (document.activeElement === el)
        ? el.value.replace(/,/g, '').trim()
        : (el.dataset.raw !== undefined && el.dataset.raw !== '' ? el.dataset.raw : el.value.replace(/,/g, '').trim());
    return parseFormattedNumber(raw) || 0;
}

function getReducedSkillCooldownText(skillKey, prefix) {
    const base = skillData[skillKey]?.cd;
    if (base === undefined) return '';
    const cdr = getContextCdr(prefix);
    const reduced = typeof applyCooldownReduction === 'function'
        ? applyCooldownReduction(base, cdr)
        : base * (1 - cdr / 100);
    const val = (reduced !== 0 || base === 0) ? reduced : base * (1 - cdr / 100);
    return `${(Math.round(val * 10) / 10).toFixed(1)}s Cooldown`;
}

function readInitialSkillValues(prefix) {
    const values = {};
    let baseSource = {};

    if (prefix === 'mgr' && typeof _cMP === 'string' && _cMP && typeof getSavedProfiles === 'function') {
        baseSource = getSavedProfiles()[_cMP] || {};
    } else if (prefix === 'war_edit' && typeof getSavedProfiles === 'function') {
        const profName = document.getElementById('war_edit_modal_title')?.textContent || '';
        baseSource = getSavedProfiles()[profName] || {};
    }

    for (const [id, meta] of Object.entries(skillData)) {
        if (meta.type === 'none') continue;
        if (meta.hasDmg) {
            const domEl = document.getElementById(`${prefix}_${id}_dmg`);
            if (domEl) {
                values[`${id}_dmg`] = domEl.dataset.raw !== undefined && domEl.dataset.raw !== ''
                    ? String(domEl.dataset.raw)
                    : domEl.value.replace(/,/g, '').trim();
            } else if (baseSource[`${id}_dmg`] !== undefined) {
                values[`${id}_dmg`] = String(baseSource[`${id}_dmg`]);
            } else {
                values[`${id}_dmg`] = '';
            }
        }
        if (meta.hasHp) {
            const domEl = document.getElementById(`${prefix}_${id}_hp`);
            if (domEl) {
                values[`${id}_hp`] = domEl.dataset.raw !== undefined && domEl.dataset.raw !== ''
                    ? String(domEl.dataset.raw)
                    : domEl.value.replace(/,/g, '').trim();
            } else if (baseSource[`${id}_hp`] !== undefined) {
                values[`${id}_hp`] = String(baseSource[`${id}_hp`]);
            } else {
                values[`${id}_hp`] = '';
            }
        }
    }
    return values;
}

function ensureSkillModalDOM() {
    let modal = document.getElementById('skill_ref_modal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'skill_ref_modal';
    modal.className = 'modal-overlay';
    modal.style.display = 'none';
    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeSkillModal();
    });

    modal.innerHTML = `
        <div class="modal-content wep-modal-content">
            <div class="modal-header">
                <div style="display: flex; align-items: center; gap: 10px; min-width: 0;">
                    <h3 style="margin: 0; color: #ffffff; font-size: 1.1rem;">Skills Reference</h3>
                    <span id="skill_modal_subtitle" style="font-size: 0.78rem; color: #94a3b8;">Select up to 3 skills &amp; enter stats</span>
                </div>
                <button type="button" class="icon-btn" onclick="closeSkillModal()" aria-label="Close">${UI_ICONS.close}</button>
            </div>
            <div id="skill_modal_body" class="modal-body" style="padding: 16px;">
                <div id="skill_modal_tray" class="skill-tray-grid"></div>
                <div id="skill_modal_grid_container"></div>
            </div>
            <div class="modal-footer skill-modal-footer">
                <div class="skill-footer-status">
                    <span id="skill_modal_counter" style="font-size: 0.85rem; color: #94a3b8; font-weight: 600; white-space: nowrap;">Equipped: 0 / 3</span>
                    <button type="button" class="btn-secondary" style="padding: 6px 10px; font-size: 0.8rem; white-space: nowrap;" onclick="clearAllModalSkills()">Clear All</button>
                </div>
                <div class="skill-footer-actions">
                    <button type="button" class="btn-secondary" onclick="closeSkillModal()">Cancel</button>
                    <button type="button" class="btn-primary" onclick="applySkillModalSelection()">Apply Skills</button>
                </div>
            </div>
        </div>`;

    document.body.appendChild(modal);
    return modal;
}

function openSkillModal(prefix = 'p') {
    _skillModalTargetPrefix = prefix;

    const rawSlots = [1, 2, 3].map(i => document.getElementById(`${prefix}_slot${i}`)?.value || 'none');
    const seen = new Set();
    _skillModalSlots = rawSlots.map(id => {
        if (!id || id === 'none' || !skillData[id] || seen.has(id)) return 'none';
        seen.add(id);
        return id;
    });

    _skillModalValues = readInitialSkillValues(prefix);

    const modal = ensureSkillModalDOM();
    const body = document.getElementById('skill_modal_body');
    if (body) body.scrollTop = 0;

    renderSkillModalTray();
    renderSkillModalGrid();

    modal.style.display = 'flex';
}

function closeSkillModal() {
    const modal = document.getElementById('skill_ref_modal');
    if (modal) modal.style.display = 'none';
}

function handleSkillModalValueInput(skillKey, field, inputEl) {
    const raw = inputEl.value.replace(/,/g, '').trim();
    inputEl.dataset.raw = raw;
    _skillModalValues[`${skillKey}_${field}`] = raw;
}

function handleSkillModalValueFocus(inputEl) {
    if (inputEl.dataset.raw !== undefined) {
        inputEl.value = inputEl.dataset.raw;
    }
}

function handleSkillModalValueBlur(skillKey, field, inputEl) {
    const raw = inputEl.value.replace(/,/g, '').trim();
    inputEl.dataset.raw = raw;
    _skillModalValues[`${skillKey}_${field}`] = raw;
    if (raw === '') {
        inputEl.value = '';
        return;
    }
    const num = parseFormattedNumber(raw);
    if (!isNaN(num)) {
        inputEl.value = formatShortNumber(num);
    }
}

function clearSkillModalSlot(slotIdx) {
    _skillModalSlots[slotIdx] = 'none';
    renderSkillModalTray();
    renderSkillModalGrid();
}

function clearAllModalSkills() {
    _skillModalSlots = ['none', 'none', 'none'];
    renderSkillModalTray();
    renderSkillModalGrid();
}

function toggleSkillFromModal(skillKey) {
    if (skillKey === 'none') return;

    const existingIdx = _skillModalSlots.indexOf(skillKey);
    if (existingIdx !== -1) {
        _skillModalSlots[existingIdx] = 'none';
        renderSkillModalTray();
        renderSkillModalGrid();
        return;
    }

    const emptyIdx = _skillModalSlots.indexOf('none');
    if (emptyIdx === -1) {
        const tray = document.getElementById('skill_modal_tray');
        const body = document.getElementById('skill_modal_body');
        if (body) body.scrollTo({ top: 0, behavior: 'smooth' });
        if (tray) {
            tray.classList.remove('skill-tray-full-warn');
            void tray.offsetWidth;
            tray.classList.add('skill-tray-full-warn');
        }
        return;
    }

    _skillModalSlots[emptyIdx] = skillKey;
    renderSkillModalTray();
    renderSkillModalGrid();
}

function renderSkillModalTray() {
    const tray = document.getElementById('skill_modal_tray');
    if (!tray) return;

    const equippedCount = _skillModalSlots.filter(id => id && id !== 'none').length;
    const counterEl = document.getElementById('skill_modal_counter');
    if (counterEl) counterEl.textContent = `Equipped: ${equippedCount} / 3`;

    tray.innerHTML = _skillModalSlots.map((skillKey, idx) => {
        const meta = skillData[skillKey] || skillData.none;
        const isEmpty = !skillKey || skillKey === 'none';
        const stateClass = isEmpty ? ' is-empty' : ' active-dmg';
        const iconSrc = getSkillIconSrc(isEmpty ? 'none' : skillKey);

        if (isEmpty) {
            return `
                <div class="skill-tray-slot${stateClass}">
                    <div class="skill-tray-top">
                        <img src="${iconSrc}" alt="None" class="skill-tray-icon">
                        <div class="skill-tray-info">
                            <div class="skill-tray-title" style="color: #94a3b8;">Slot ${idx + 1}: None</div>
                            <div class="skill-tray-sub">Empty slot</div>
                        </div>
                    </div>
                    <div class="skill-tray-empty-hint">Tap skill to equip</div>
                </div>`;
        }

        const cdText = getReducedSkillCooldownText(skillKey, _skillModalTargetPrefix);
        const renderInputRow = (field, label) => {
            const raw = _skillModalValues[`${skillKey}_${field}`] ?? '';
            const disp = raw !== '' ? formatShortNumber(parseFormattedNumber(raw)) : '';
            const safeRaw = String(raw).replace(/"/g, '&quot;');
            const safeDisp = String(disp).replace(/"/g, '&quot;');
            return `
                <div class="skill-tray-field-row">
                    <label>${label}</label>
                    <input type="text"
                        value="${safeDisp}"
                        data-raw="${safeRaw}"
                        placeholder="0"
                        class="skill-tray-input"
                        onfocus="handleSkillModalValueFocus(this)"
                        onblur="handleSkillModalValueBlur('${skillKey}', '${field}', this)"
                        oninput="handleSkillModalValueInput('${skillKey}', '${field}', this)">
                </div>`;
        };

        return `
            <div class="skill-tray-slot${stateClass}">
                <div class="skill-tray-top">
                    <img src="${iconSrc}" alt="${meta.nm}" class="skill-tray-icon">
                    <div class="skill-tray-info">
                        <div class="skill-tray-title" title="${meta.nm}">${meta.nm}</div>
                        <div class="skill-tray-sub">Slot ${idx + 1} · ${cdText}</div>
                    </div>
                    <button type="button" class="skill-tray-clear" onclick="clearSkillModalSlot(${idx})" title="Unequip Slot ${idx + 1}">&times;</button>
                </div>
                <div class="skill-tray-fields">
                    ${meta.hasDmg ? renderInputRow('dmg', 'Dmg') : ''}
                    ${meta.hasHp ? renderInputRow('hp', 'HP') : ''}
                </div>
            </div>`;
    }).join('');
}

function renderSkillModalGrid() {
    const container = document.getElementById('skill_modal_grid_container');
    if (!container || typeof skillData === 'undefined') return;

    const equippedSet = new Set(_skillModalSlots.filter(id => id && id !== 'none'));
    const items = Object.entries(skillData).filter(([key, meta]) => key !== 'none' && meta.type !== 'none');

    const cardsHTML = items.map(([key, meta]) => {
        const isSelected = equippedSet.has(key);
        const typeClass = meta.type === 'buff' ? 'buff' : 'dmg';
        const iconSrc = getSkillIconSrc(key);

        return `
            <button type="button" class="wep-card-btn ${typeClass}${isSelected ? ' selected' : ''}" onclick="toggleSkillFromModal('${key}')" title="${meta.nm}">
                <div class="wep-card-img-wrap">
                    <img src="${iconSrc}" alt="${meta.nm}" loading="lazy">
                </div>
                <span class="wep-card-name">${meta.nm}</span>
            </button>`;
    }).join('');

    container.innerHTML = `<div class="skill-tile-grid">${cardsHTML}</div>`;
}

function applySkillModalSelection() {
    const prefix = _skillModalTargetPrefix;

    [1, 2, 3].forEach((slotNum, idx) => {
        const selectEl = document.getElementById(`${prefix}_slot${slotNum}`);
        if (selectEl) selectEl.value = _skillModalSlots[idx] || 'none';
    });

    if (prefix === 'p' || prefix === 'e') {
        for (const [id, meta] of Object.entries(skillData)) {
            if (meta.type === 'none') continue;
            if (meta.hasDmg) {
                const el = document.getElementById(`${prefix}_${id}_dmg`);
                if (el && _skillModalValues[`${id}_dmg`] !== undefined) {
                    const raw = _skillModalValues[`${id}_dmg`];
                    el.dataset.raw = raw;
                    el.value = raw !== '' ? formatShortNumber(parseFormattedNumber(raw)) : '';
                }
            }
            if (meta.hasHp) {
                const el = document.getElementById(`${prefix}_${id}_hp`);
                if (el && _skillModalValues[`${id}_hp`] !== undefined) {
                    const raw = _skillModalValues[`${id}_hp`];
                    el.dataset.raw = raw;
                    el.value = raw !== '' ? formatShortNumber(parseFormattedNumber(raw)) : '';
                }
            }
        }
        if (typeof updateSkillSlots === 'function') updateSkillSlots(prefix);
        if (typeof updateAttackTimings === 'function') updateAttackTimings();
    } else if (prefix === 'mgr') {
        if (typeof updateManagerSkillCards === 'function') updateManagerSkillCards(_skillModalValues);
        if (typeof handleManagerSkillSlotChange === 'function') handleManagerSkillSlotChange();
    } else if (prefix === 'war_edit') {
        if (typeof window.applyWarEditSkills === 'function') {
            window.applyWarEditSkills(_skillModalSlots, _skillModalValues);
        } else if (typeof window.onWarEditSkillSlotChange === 'function') {
            window.onWarEditSkillSlotChange();
        }
    }

    closeSkillModal();
}

// ==========================================
// ATTACK SPEED BREAKPOINT TABLE
// ==========================================
function calculateAttackSpeedBreakpoint(wK, sP) {
    if (wK === 'single_atk') {
        let sD = sP === 0 ? -0.000001 : sP / 100;
        const sI = Math.ceil(((1.5 / (1 + sD)) + 0.1) * 10) / 10;
        return Math.round(sI * 10) / 10;
    }
    if (!V || weaponIds[wK] === undefined) return 0;
    return V.cB(weaponIds[wK], sP);
}

function generateAttackSpeedTable() {
    let w = document.getElementById('as_weapon_select').value, tb = document.getElementById('as_table_body');
    tb.innerHTML = '';
    let cI = calculateAttackSpeedBreakpoint(w, 0), hC = document.querySelector('#view_table thead th:nth-child(2)');
    if (hC) hC.innerText = w === 'single_atk' ? 'SINGLE ATTACK INTERVAL' : 'DOUBLE ATTACK INTERVAL';
    tb.insertAdjacentHTML('beforeend', `<tr><td>0.0%</td><td>${cI.toFixed(1)}s</td></tr>`);
    for (let i = 1; i <= 3200; i++) {
        let p = i / 10, nI = calculateAttackSpeedBreakpoint(w, p);
        if (nI < cI) {
            tb.insertAdjacentHTML('beforeend', `<tr><td>${p.toFixed(1)}%</td><td>${nI.toFixed(1)}s</td></tr>`);
            cI = nI;
        }
    }
}