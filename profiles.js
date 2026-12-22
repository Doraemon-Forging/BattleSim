// ==========================================
// profiles.js — Profile Storage, Picker & Formula Modal
// ==========================================

let _dragSrcEl = null;
let _simActiveProfile = { p: null, e: null };
let _simExpandedClans = {};

// ==========================================
// 1. LOCALSTORAGE CRUD & IMPORT / EXPORT
// ==========================================
function getProfileOrder() {
    const pr = getSavedProfiles();
    let order = JSON.parse(localStorage.getItem('duelSim_profileOrder')) || [];
    order = order.filter(Boolean);

    let validOrder = order.filter(k => pr[k]);
    const missing = Object.keys(pr).filter(k => !validOrder.includes(k));
    validOrder = validOrder.concat(missing);
    writeStorageJson('duelSim_profileOrder', validOrder);
    return validOrder;
}

function wipeAllProfiles() {
    if (confirm("Are you absolutely sure you want to DELETE ALL profiles? This cannot be undone.")) {
        localStorage.removeItem('duelSim_profiles');
        location.reload();
    }
}

function importProfiles(i) {
    const f = i.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = (e) => {
        try {
            const j = JSON.parse(e.target.result);
            const validProfiles = {};
            let foundValid = false;

            for (const k in j) {
                if (k === '_warClans') continue;
                const p = j[k];
                if (p && typeof p === 'object' && !Array.isArray(p) && 'weapon' in p && 'hp' in p && 'dmg' in p && typeof p.weapon === 'string') {
                    validProfiles[k] = p;
                    foundValid = true;
                }
            }

            const validClans = {};
            let foundClans = false;
            if (j && typeof j === 'object' && j._warClans && typeof j._warClans === 'object' && !Array.isArray(j._warClans)) {
                for (const clanName in j._warClans) {
                    const clanObj = j._warClans[clanName];
                    if (clanObj && typeof clanObj === 'object' && Array.isArray(clanObj.members)) {
                        const importedMembers = clanObj.members.map(String);
                        const importedEntry = { members: importedMembers };
                        if (clanObj.tech && typeof clanObj.tech === 'object' && !Array.isArray(clanObj.tech)) {
                            importedEntry.tech = normalizeClanTech(clanObj.tech);
                        }
                        if (clanObj.ranks && typeof clanObj.ranks === 'object' && !Array.isArray(clanObj.ranks)) {
                            const normalizedRanks = normalizeClanRanks(clanObj.ranks, importedMembers);
                            if (Object.keys(normalizedRanks).length > 0) {
                                importedEntry.ranks = normalizedRanks;
                            }
                        }
                        if (clanObj.sortMode === 'rank' || clanObj.sortMode === 'power_desc') {
                            importedEntry.sortMode = clanObj.sortMode;
                        } else if (clanObj.sortMode === 'custom') {
                            importedEntry.sortMode = 'rank';
                        }
                        validClans[clanName] = importedEntry;
                        foundClans = true;
                    }
                }
            }

            if (!foundValid && !foundClans) throw new Error("Invalid FM data");

            if (foundValid) writeStorageJson('duelSim_profiles', { ...getSavedProfiles(), ...validProfiles });
            if (foundClans) setSavedClansMap({ ...getSavedClansMap(), ...validClans });

            updateSimulatorProfileLists();
            if (typeof window.refreshWarView === 'function') window.refreshWarView();

            alert(decodeBase64('UHJvZmlsZXMgaW1wb3J0ZWQgc3VjY2Vzc2Z1bGx5IQ=='));
        } catch (err) {
            alert("Invalid or incompatible JSON file. Cannot import.");
        }
        i.value = "";
    };
    r.readAsText(f);
}

function exportProfiles() {
    const profiles = getSavedProfiles();
    const savedClans = getSavedClansMap();
    const hasProfiles = Object.keys(profiles).length > 0;
    const hasClans = Object.keys(savedClans).length > 0;

    if (!hasProfiles && !hasClans) {
        return alert(decodeBase64('Tm8gc2F2ZWQgcHJvZmlsZXMgdG8gZXhwb3J0IQ=='));
    }

    const exportData = { ...profiles };
    if (hasClans) exportData._warClans = savedClans;

    const b = new Blob([JSON.stringify(exportData)], { type: "application/json" });
    const u = URL.createObjectURL(b);
    const a = document.createElement('a');
    a.href = u;
    a.download = "BattleSim.json";
    a.click();
    URL.revokeObjectURL(u);
}

// ==========================================
// 2. SIMULATOR PROFILE PICKER & MANAGEMENT
// ==========================================
function _attachSimDragHandlers(row) {
    row.draggable = true;
    row.addEventListener('dragstart', _handleSimDragStart);
    row.addEventListener('dragover', _handleSimDragOver);
    row.addEventListener('dragleave', _handleSimDragLeave);
    row.addEventListener('drop', _handleSimDrop);
    row.addEventListener('dragend', _clearSimDragState);
    row.addEventListener('touchstart', _handleSimTouchStart, { passive: false });
    row.addEventListener('touchmove', _handleSimTouchMove, { passive: false });
    row.addEventListener('touchend', _handleSimTouchEnd);
    row.addEventListener('touchcancel', _clearSimDragState);
}

const _simProfilePicker = createManagedPickerModal({
    modalId: 'sim_profile_modal',
    titleId: 'sim_profile_modal_title',
    searchId: 'sim_profile_search',
    sortId: 'sim_profile_sort',
    listId: 'sim_profile_modal_list',
    footerId: 'sim_profile_modal_footer',
    countId: 'sim_sel_count',
    selectBtnId: 'sim_btn_select',
    defaultTarget: 'p',
    defaultSort: 'custom',
    getTitleHtml: (prefix) => {
        const label = prefix === 'p' ? 'Player 1' : 'Player 2';
        const color = prefix === 'p' ? '#60a5fa' : '#fb923c';
        return `Choose a Profile <span style="color:${color}; font-size:0.9rem; font-weight:500;">(${label})</span>`;
    },
    getSelectBtnClass: (prefix) => (prefix === 'e' ? 'btn-primary sim-btn-orange' : 'btn-primary'),
    onPick: (name, prefix) => loadSimulatorProfile(prefix, name),
    onDelete: (targets) => {
        if (!confirm(`Are you sure you want to permanently delete ${targets.length} profile(s)?`)) return false;

        const pr = getSavedProfiles();
        const order = getProfileOrder();
        const clans = getSavedClansMap();
        let clansModified = false;

        targets.forEach(id => {
            delete pr[id];
            const idx = order.indexOf(id);
            if (idx !== -1) order.splice(idx, 1);

            ['p', 'e'].forEach(side => {
                if (_simActiveProfile[side] === id) {
                    _simActiveProfile[side] = null;
                    localStorage.removeItem(`duelSim_last_${side}`);
                    if (typeof setFighterName === 'function') {
                        setFighterName(side, decodeBase64(side === 'p' ? 'UGxheWVyIDE=' : 'UGxheWVyIDI='));
                    }
                }
            });
        });

        const targetSet = new Set(targets);
        for (const cName in clans) {
            const cObj = clans[cName];
            if (Array.isArray(cObj?.members)) {
                const before = cObj.members.length;
                cObj.members = cObj.members.filter(m => !targetSet.has(m));
                if (cObj.members.length !== before) clansModified = true;
            }
            if (cObj?.ranks && typeof cObj.ranks === 'object' && !Array.isArray(cObj.ranks)) {
                targetSet.forEach(delName => {
                    if (Object.prototype.hasOwnProperty.call(cObj.ranks, delName)) {
                        delete cObj.ranks[delName];
                        clansModified = true;
                    }
                });
                if (Object.keys(cObj.ranks).length === 0) {
                    delete cObj.ranks;
                }
            }
        }

        writeStorageJson('duelSim_profiles', pr);
        writeStorageJson('duelSim_profileOrder', order);
        if (clansModified) setSavedClansMap(clans);

        if (typeof updateLiveAnalytics === 'function') updateLiveAnalytics();
        if (typeof window.refreshWarView === 'function') window.refreshWarView();
        return true;
    },
    renderList: ({ listEl, target, rawQuery, query, sortMode, buildRow }) => {
        const pr = getSavedProfiles();
        const order = getProfileOrder();
        const clans = getSavedClansMap();

        if (order.length === 0) {
            listEl.innerHTML = `<div class="war-empty-state"><p>No saved profiles yet. Configure stats and click Save As to create one.</p></div>`;
            return [];
        }

        const powerCache = {};
        order.forEach(name => { powerCache[name] = computeProfileBasePower(pr[name]); });

        const activeName = _simActiveProfile[target];
        const rowClass = target === 'p' ? 'war-row-c1' : 'war-row-c2';
        const canDrag = (sortMode === 'custom' && query === '');
        const dragHandleHTML = canDrag
            ? `<div class="org-handle sim-drag-handle" title="Drag to reorder"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/></svg></div>`
            : '';

        const makeRow = (name, clanName = '') => {
            const row = buildRow({
                name,
                rowClass,
                isSelected: activeName === name,
                leadingHtml: dragHandleHTML,
                badgesHtml: `<span class="war-member-power">${UI_ICONS.swords} ${formatShortNumber(powerCache[name] || 0)}</span>`,
                renameTitle: 'Rename profile',
                onRename: (n, e) => renameSimulatorProfile(n, e),
                dataset: { name, clan: clanName }
            });
            if (canDrag) _attachSimDragHandlers(row);
            return row;
        };

        const assignedMembers = new Set();
        const clanEntries = [];

        Object.keys(clans).forEach(clanName => {
            const cObj = clans[clanName];
            if (!Array.isArray(cObj?.members)) return;
            const validMembers = cObj.members.filter(m => pr[m]);
            if (validMembers.length === 0) return;

            validMembers.forEach(m => assignedMembers.add(m));
            const totalPower = validMembers.reduce((sum, m) => sum + (powerCache[m] || 0), 0);
            const clanMatches = query !== '' && clanName.toLowerCase().includes(query);
            const matchingMembers = (query === '' || clanMatches)
                ? validMembers
                : validMembers.filter(m => m.toLowerCase().includes(query));

            if (matchingMembers.length > 0) {
                clanEntries.push({
                    clanName,
                    totalCount: validMembers.length,
                    totalPower,
                    members: sortProfileNames(matchingMembers, sortMode, powerCache)
                });
            }
        });

        const unassignedAll = order.filter(name => !assignedMembers.has(name));
        const unassignedFiltered = query === '' ? unassignedAll : unassignedAll.filter(name => name.toLowerCase().includes(query));
        const unassignedSorted = sortProfileNames(unassignedFiltered, sortMode, powerCache);

        if (clanEntries.length === 0 && unassignedSorted.length === 0) {
            listEl.innerHTML = `<div class="war-empty-state"><p>No profiles or clans match "${escapeHtmlAttr(rawQuery)}".</p></div>`;
            return [];
        }

        listEl.innerHTML = '';
        const visibleNames = [];

        if (unassignedSorted.length > 0) {
            const unassignedContainer = document.createElement('div');
            unassignedContainer.className = 'sim-unassigned-list';
            unassignedContainer.dataset.clan = '';
            unassignedSorted.forEach(name => {
                visibleNames.push(name);
                unassignedContainer.appendChild(makeRow(name, ''));
            });
            listEl.appendChild(unassignedContainer);
        }

        if (clanEntries.length > 0) {
            if (unassignedSorted.length > 0) {
                const dividerLabel = document.createElement('div');
                dividerLabel.className = 'sim-section-label';
                dividerLabel.textContent = 'Clans';
                listEl.appendChild(dividerLabel);
            }

            clanEntries.forEach(entry => {
                const isExpanded = query !== '' ? true : !!_simExpandedClans[entry.clanName];
                const groupEl = document.createElement('div');
                groupEl.className = 'sim-clan-group';

                const headerEl = document.createElement('div');
                headerEl.className = `sim-clan-header${isExpanded ? ' is-expanded' : ''}`;
                headerEl.innerHTML = `
                    <div class="sim-clan-header-left">
                        <span class="sim-clan-chevron">${isExpanded ? '▾' : '▸'}</span>
                        <span class="sim-clan-title"></span>
                        <span class="war-count-pill">${entry.totalCount}</span>
                    </div>
                    <span class="war-member-power">${UI_ICONS.swords} ${formatShortNumber(entry.totalPower)}</span>
                `;
                headerEl.querySelector('.sim-clan-title').textContent = entry.clanName;
                headerEl.addEventListener('click', () => {
                    _simExpandedClans[entry.clanName] = !isExpanded;
                    renderSimulatorProfilePickerList();
                });
                groupEl.appendChild(headerEl);

                if (isExpanded) {
                    const bodyEl = document.createElement('div');
                    bodyEl.className = 'sim-clan-body';
                    bodyEl.dataset.clan = entry.clanName;
                    entry.members.forEach(mName => {
                        visibleNames.push(mName);
                        bodyEl.appendChild(makeRow(mName, entry.clanName));
                    });
                    groupEl.appendChild(bodyEl);
                }
                listEl.appendChild(groupEl);
            });
        }

        return visibleNames;
    }
});

const openSimulatorProfilePicker = (prefix) => _simProfilePicker.open(prefix);
const closeSimulatorProfilePicker = () => _simProfilePicker.close();
const selectCheckedSimProfile = () => _simProfilePicker.selectSingle();
const deleteSelectedSimProfiles = () => _simProfilePicker.deleteSelected();
const renderSimulatorProfilePickerList = () => _simProfilePicker.render();

function updateSimulatorProfileLists() {
    const pr = getSavedProfiles();
    ['p', 'e'].forEach(side => {
        if (_simActiveProfile[side] && !pr[_simActiveProfile[side]]) {
            _simActiveProfile[side] = null;
        }
    });
    _simProfilePicker.pruneSelection(pr);
    if (_simProfilePicker.isOpen()) renderSimulatorProfilePickerList();
}

function applyProfileRename(oldName, rawNewName, { refreshUI = true } = {}) {
    const pr = getSavedProfiles();
    if (!pr[oldName]) return { ok: false, reason: 'missing' };

    const newName = (rawNewName || '').trim();
    if (!newName) {
        alert("Please enter a profile name.");
        return { ok: false, reason: 'empty' };
    }
    if (newName === oldName) {
        return { ok: true, name: oldName, changed: false };
    }
    if (pr[newName]) {
        alert(`Profile "${newName}" already exists.`);
        return { ok: false, reason: 'duplicate' };
    }

    const order = getProfileOrder();
    const idx = order.indexOf(oldName);
    if (idx !== -1) order[idx] = newName;

    const renamedProfile = pr[oldName];
    if (Object.prototype.hasOwnProperty.call(renamedProfile, 'name')) {
        renamedProfile.name = newName;
    }
    pr[newName] = renamedProfile;
    delete pr[oldName];
    writeStorageJson('duelSim_profiles', pr);
    writeStorageJson('duelSim_profileOrder', order);

    const clans = getSavedClansMap();
    let clansModified = false;
    for (const cName in clans) {
        const cObj = clans[cName];
        if (Array.isArray(cObj?.members)) {
            cObj.members = cObj.members.map(m => {
                if (m === oldName) {
                    clansModified = true;
                    return newName;
                }
                return m;
            });
        }
        if (cObj?.ranks && typeof cObj.ranks === 'object' && Object.prototype.hasOwnProperty.call(cObj.ranks, oldName)) {
            cObj.ranks[newName] = cObj.ranks[oldName];
            delete cObj.ranks[oldName];
            clansModified = true;
        }
    }
    if (clansModified) setSavedClansMap(clans);

    if (_simProfilePicker.selectedSet.has(oldName)) {
        _simProfilePicker.selectedSet.delete(oldName);
        _simProfilePicker.selectedSet.add(newName);
    }

    ['p', 'e'].forEach(side => {
        if (_simActiveProfile[side] === oldName) {
            _simActiveProfile[side] = newName;
            localStorage.setItem(`duelSim_last_${side}`, newName);
            if (typeof setFighterName === 'function') setFighterName(side, newName);
        }
    });

    if (typeof window.onWarProfileRenamed === 'function') window.onWarProfileRenamed(oldName, newName);
    if (refreshUI) {
        if (typeof updateLiveAnalytics === 'function') updateLiveAnalytics();
        if (typeof window.refreshWarView === 'function') window.refreshWarView();
        renderSimulatorProfilePickerList();
    }
    return { ok: true, name: newName, changed: true };
}

function renameSimulatorProfile(oldName, e) {
    if (e) e.stopPropagation();
    if (!getSavedProfiles()[oldName]) return;

    const newName = prompt(decodeBase64('RW50ZXIgbmV3IG5hbWUgZm9yIHByb2ZpbGU6'), oldName);
    if (newName === null || newName.trim() === "" || newName.trim() === oldName) return;
    applyProfileRename(oldName, newName);
}

// ==========================================
// 3. CUSTOM ORDER DRAG & TOUCH HANDLERS
// ==========================================
function _clearSimDragState() {
    document.querySelectorAll('.sim-picker-row').forEach(el => el.classList.remove('dragging', 'drag-over'));
    _dragSrcEl = null;
}

function _commitSimProfileReorder(srcRow, tgtRow) {
    if (!srcRow || !tgtRow || srcRow === tgtRow) return;
    const srcClan = srcRow.dataset.clan || '';
    const tgtClan = tgtRow.dataset.clan || '';
    if (srcClan !== tgtClan) return;

    const srcName = srcRow.dataset.name;
    const tgtName = tgtRow.dataset.name;

    if (srcClan === '') {
        const order = getProfileOrder();
        const oSrc = order.indexOf(srcName);
        if (oSrc !== -1) {
            const moved = order.splice(oSrc, 1)[0];
            const oTgt = order.indexOf(tgtName);
            order.splice(oTgt !== -1 ? oTgt : order.length, 0, moved);
            writeStorageJson('duelSim_profileOrder', order);
        }
    } else {
        const clans = getSavedClansMap();
        if (Array.isArray(clans[srcClan]?.members)) {
            const members = clans[srcClan].members;
            const mSrc = members.indexOf(srcName);
            if (mSrc !== -1) {
                const moved = members.splice(mSrc, 1)[0];
                const mTgt = members.indexOf(tgtName);
                members.splice(mTgt !== -1 ? mTgt : members.length, 0, moved);
                setSavedClansMap(clans);
                if (typeof window.refreshWarView === 'function') window.refreshWarView();
            }
        }
    }

    renderSimulatorProfilePickerList();
}

function _handleSimDragStart(e) {
    _dragSrcEl = this;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', this.dataset.name || '');
    this.classList.add('dragging');
}

function _handleSimDragOver(e) {
    if (e.preventDefault) e.preventDefault();
    if (_dragSrcEl && (_dragSrcEl.dataset.clan || '') === (this.dataset.clan || '')) {
        e.dataTransfer.dropEffect = 'move';
        this.classList.add('drag-over');
    }
    return false;
}

function _handleSimDragLeave() {
    this.classList.remove('drag-over');
}

function _handleSimDrop(e) {
    if (e.stopPropagation) e.stopPropagation();
    _commitSimProfileReorder(_dragSrcEl, this);
    _clearSimDragState();
    return false;
}

function _handleSimTouchStart(e) {
    if (!e.target.closest('.sim-drag-handle')) return;
    _dragSrcEl = this;
    this.classList.add('dragging');
}

function _handleSimTouchMove(e) {
    if (!_dragSrcEl) return;
    e.preventDefault();
    const touch = e.touches[0];
    const target = document.elementFromPoint(touch.clientX, touch.clientY);
    const item = target ? target.closest('.sim-picker-row') : null;

    document.querySelectorAll('.sim-picker-row').forEach(el => el.classList.remove('drag-over'));
    if (item && item !== _dragSrcEl && (item.dataset.clan || '') === (_dragSrcEl.dataset.clan || '')) {
        item.classList.add('drag-over');
    }
}

function _handleSimTouchEnd(e) {
    if (!_dragSrcEl) return _clearSimDragState();
    const touch = e.changedTouches[0];
    const target = document.elementFromPoint(touch.clientX, touch.clientY);
    const item = target ? target.closest('.sim-picker-row') : null;

    _commitSimProfileReorder(_dragSrcEl, item);
    _clearSimDragState();
}

// ==========================================
// 4. SIMULATOR NEW / LOAD / SAVE / UNDO ACTIONS
// ==========================================
function resetSimulatorFieldsToDefault(t) {
    const defaults = {
        hp_mult: '600'
    };

    document.querySelectorAll(`#view_sim [id^="${t}_"]`).forEach(e => {
        const key = e.id.substring(2);
        if (['header_name', 'power_display', 'choose_profile_btn', 'new_btn', 'save_btn', 'save_as_btn', 'undo_btn', 'hidden_skills'].includes(key)) return;
        if (key === 'tier' || key === 'weapon' || key.startsWith('active_slot') || key.endsWith('_block') || key.endsWith('_cd')) return;

        if (key === 'slot1' || key === 'slot2' || key === 'slot3') {
            e.value = 'none';
        } else if (e.tagName === 'INPUT') {
            const defVal = defaults[key] !== undefined ? defaults[key] : '';
            if (e.classList.contains('fmt-input')) {
                e.dataset.raw = defVal;
                e.value = defVal ? formatShortNumber(parseFormattedNumber(defVal)) : '';
            } else {
                e.value = defVal;
            }
        }
    });
}

function createNewSimulatorProfile(p) {
    const sideLabel = p === 'p' ? 'Player 1' : 'Player 2';
    const activeName = _simActiveProfile[p];
    const msg = activeName
        ? `Create a new profile for ${sideLabel}?\n\nAny unsaved changes to "${activeName}" will be lost.`
        : `Create a new profile for ${sideLabel}?\n\nAll current fields will be cleared.`;

    if (!confirm(msg)) return;

    _simActiveProfile[p] = null;
    localStorage.removeItem(`duelSim_last_${p}`);
    resetSimulatorFieldsToDefault(p);
    setWeaponSelection(p, 'cat_ranged');
    if (typeof setFighterName === 'function') {
        setFighterName(p, decodeBase64(p === 'p' ? 'UGxheWVyIDE=' : 'UGxheWVyIDI='));
    }
    if (typeof updatePowerDisplay === 'function') updatePowerDisplay(p);
    if (typeof updateAttackTimings === 'function') updateAttackTimings();
    if (typeof updateSkillSlots === 'function') updateSkillSlots(p);
    if (typeof updateLiveAnalytics === 'function') updateLiveAnalytics();
    flashActionButtonSuccess(`${p}_new_btn`);
}

function loadSimulatorProfile(t, n) {
    if (!n || n === "none") return;
    const d = getSavedProfiles()[n];
    if (!d) return;

    resetSimulatorFieldsToDefault(t);

    for (const [k, v] of Object.entries(d)) {
        if (k === '_notes') continue;
        if (k === 'weapon') { setWeaponSelection(t, v); continue; }
        const e = document.getElementById(`${t}_${k}`);
        if (e) {
            if (e.classList.contains('fmt-input')) {
                const raw = v !== undefined && v !== null ? String(v).trim() : '';
                const num = parseFormattedNumber(raw);
                if (raw === '' || isNaN(num) || num === 0) {
                    e.dataset.raw = '';
                    e.value = '';
                } else {
                    e.dataset.raw = raw;
                    e.value = formatShortNumber(num);
                }
            } else {
                e.value = v;
            }
        }
    }
    _simActiveProfile[t] = n;
    if (typeof setFighterName === 'function') setFighterName(t, n);
    if (typeof updatePowerDisplay === 'function') updatePowerDisplay(t);
    if (typeof updateAttackTimings === 'function') updateAttackTimings();
    if (typeof updateSkillSlots === 'function') updateSkillSlots(t);
    localStorage.setItem(`duelSim_last_${t}`, n);
}

function collectSimulatorProfileData(p) {
    const d = { _notes: "" };
    const skip = ['profile_list', 'header_name', 'choose_profile_btn', 'new_btn', 'save_btn', 'save_as_btn', 'undo_btn'];
    document.querySelectorAll(`[id^="${p}_"]`).forEach(e => {
        if ((e.tagName === 'INPUT' || e.tagName === 'SELECT') && !skip.some(s => e.id.includes(s))) {
            d[e.id.substring(2)] = e.classList.contains('fmt-input') ? (e.dataset.raw || e.value.replace(/,/g, '')) : e.value;
        }
    });
    return d;
}

function saveSimulatorProfileAs(p) {
    let n = prompt(decodeBase64('RW50ZXIgYSBuYW1lIGZvciB0aGlzIG5ldyBwcm9maWxlOg=='));
    if (!n || n.trim() === "") return;
    n = n.trim();
    const pr = getSavedProfiles();
    if (pr[n] && !confirm(decodeBase64('UHJvZmlsZSAi') + n + decodeBase64('IiBhbHJlYWR5IGV4aXN0cy4gT3ZlcndyaXRlPw=='))) return;
    pr[n] = collectSimulatorProfileData(p);
    writeStorageJson('duelSim_profiles', pr);
    _simActiveProfile[p] = n;
    localStorage.setItem(`duelSim_last_${p}`, n);
    updateSimulatorProfileLists();
    if (typeof setFighterName === 'function') setFighterName(p, n);
    if (typeof updateLiveAnalytics === 'function') updateLiveAnalytics();
}

function overwriteSimulatorProfile(p) {
    const pr = getSavedProfiles();
    const n = _simActiveProfile[p];
    if (!n || !pr[n]) return saveSimulatorProfileAs(p);

    if (confirm(decodeBase64('RG8geW91IHdhbnQgdG8gb3ZlcndyaXRlIHRoZSBwcm9maWxlICI=') + n + decodeBase64('IiB3aXRoIHRoZXNlIG5ldyBzdGF0cz8='))) {
        const d = pr[n] || {};
        Object.assign(d, collectSimulatorProfileData(p));
        pr[n] = d;
        writeStorageJson('duelSim_profiles', pr);
        updateSimulatorProfileLists();
        flashActionButtonSuccess(`${p}_save_btn`);
    }
}

function undoSimulatorProfile(p) {
    const pr = getSavedProfiles();
    const n = _simActiveProfile[p];

    if (n && pr[n]) {
        loadSimulatorProfile(p, n);
    } else {
        _simActiveProfile[p] = null;
        resetSimulatorFieldsToDefault(p);
        setWeaponSelection(p, 'cat_ranged');
        if (typeof setFighterName === 'function') {
            setFighterName(p, decodeBase64(p === 'p' ? 'UGxheWVyIDE=' : 'UGxheWVyIDI='));
        }
        if (typeof updatePowerDisplay === 'function') updatePowerDisplay(p);
        if (typeof updateAttackTimings === 'function') updateAttackTimings();
        if (typeof updateSkillSlots === 'function') updateSkillSlots(p);
    }
    flashActionButtonSuccess(`${p}_undo_btn`);
}

// ==========================================
// 5. ANALYTICS SUMMARY & FORMULA MODAL
// ==========================================
function calculateManagerSummary(rawD) {
    if (!rawD) return null;
    const d = JSON.parse(JSON.stringify(rawD));

    const _fill = (key, domId) => {
        if (d[key] === undefined || d[key] === null) {
            const el = document.getElementById(domId);
            if (el) d[key] = el.value;
        }
    };

    _fill('dmg', 'p_dmg'); _fill('hp', 'p_hp'); _fill('dmg_pct', 'p_dmg_pct'); _fill('type_pct', 'p_type_pct'); _fill('hp_pct', 'p_hp_pct');
    _fill('war_dmg', 'p_war_dmg'); _fill('war_hp', 'p_war_hp');
    _fill('crit', 'p_crit'); _fill('crit_dmg', 'p_crit_dmg');
    _fill('double_chance', 'p_double_chance'); _fill('cdr', 'p_cdr');
    _fill('block', 'p_block'); _fill('reflect', 'p_reflect');
    _fill('crit_red', 'p_crit_red'); _fill('fifth_dmg', 'p_fifth_dmg');
    _fill('life', 'p_life'); _fill('regen', 'p_regen');

    const s1 = (d.slot1 || d.p_slot1 || d.e_slot1 || 'none').replace(/^p_/, '').replace(/^e_/, '');
    const s2 = (d.slot2 || d.p_slot2 || d.e_slot2 || 'none').replace(/^p_/, '').replace(/^e_/, '');
    const s3 = (d.slot3 || d.p_slot3 || d.e_slot3 || 'none').replace(/^p_/, '').replace(/^e_/, '');

    [s1, s2, s3].forEach(id => {
        if (!id || id === 'none') return;
        _fill(id + '_dmg', 'p_' + id + '_dmg');
        _fill('p_' + id + '_dmg', 'p_' + id + '_dmg');
        _fill(id + '_hp', 'p_' + id + '_hp');
        _fill('p_' + id + '_hp', 'p_' + id + '_hp');
    });

    const m = (typeof calculateCombatMetrics === 'function' ? calculateCombatMetrics : () => ({}))(d);

    const sI = parseFloat(m.sI) || 0, dI = parseFloat(m.dI) || 0, aI = parseFloat(m.aI) || 0, aps = parseFloat(m.aps) || 0, aH = parseFloat(m.aH) || 0;
    const aDM = parseFloat(m.aDM) || 0, bDPS = parseFloat(m.bDPS) || 0, rawBDPS = parseFloat(m.rawBDPS) || 0, fthDPS = parseFloat(m.fthDPS) || 0, cM = parseFloat(m.cM) || 0, nCC = parseFloat(m.nCC) || 0;
    const fthD = parseFloat(m.fthD) || 0;

    const dC = Math.max(0, Math.min(1, parseFormattedNumber(d.double_chance !== undefined ? d.double_chance : d.p_double_chance) / 100));
    const cdr = parseFormattedNumber(d.cdr !== undefined ? d.cdr : d.p_cdr);

    const r = { bDPS, rawBDPS, fthDPS, fthD, aps, sI, dI, aH, aI, aDM, cM, nCC, dC, cdr, sk: {}, hl: {}, tSD: 0, tBD: 0, tSH: 0, tH: 0, tD: 0, d };

    const wDmg = parseFormattedNumber(d.war_dmg !== undefined ? d.war_dmg : d.p_war_dmg) || 0;
    const wHp = parseFormattedNumber(d.war_hp !== undefined ? d.war_hp : d.p_war_hp) || 0;
    const warDmgMult = 1 + (wDmg / 100);
    const warHpMult = 1 + (wHp / 100);

    [s1, s2, s3].forEach(id => {
        if (!id || id === 'none') return;

        const rawDB = parseFormattedNumber(d[id + '_dmg'] !== undefined ? d[id + '_dmg'] : d['p_' + id + '_dmg']) || 0;
        const rawHB = parseFormattedNumber(d[id + '_hp'] !== undefined ? d[id + '_hp'] : d['p_' + id + '_hp']) || 0;
        const dB = rawDB * warDmgMult;
        const hB = rawHB * warHpMult;
        const cd = getReducedSkillCd(id, cdr, false);
        let sD = 0, dr = 8.1;

        if (['hm', 'infinite_renewal', 'morale', 'buff', 'meat'].includes(id)) {
            dr = SKILL_BUFF_DURATIONS[id];
            if (hB > 0) {
                const sHpS = hB / (dr + cd);
                r.hl[id] = sHpS;
                r.tSH += sHpS;
            }
        }
        if (['hm', 'infinite_renewal', 'morale', 'buff', 'berserk'].includes(id)) {
            dr = ['morale', 'buff'].includes(id) ? 10.1 : 8.1;
            const sw = aI > 0 ? (dr / aI) * aH : 0;
            sD = (dB * sw * aDM) / (dr + cd);
            r.tBD += sD;
            r.sk[id] = sD;
        } else if (id !== 'meat') {
            const ht = SKILL_HIT_COUNTS[id] || 1;
            const iD = id === 'drone';
            const eDmg = (id === 'arrow_rain') ? (dB / 15) : (id === 'stomp' ? (dB / 4) : (id === 'death_laser' ? (dB * 0.125) : dB));
            const eDr = iD ? 10.1 : dr;
            sD = (eDmg * ht) / (iD ? (cd + eDr) : cd);
            r.sk[id] = sD;
        }
        r.tSD += sD;
    });

    r.tD = bDPS + r.tSD;

    const baseHp = parseFormattedNumber(d.hp !== undefined ? d.hp : d.p_hp);
    const pHP = baseHp * warHpMult;

    const pRegen = parseFormattedNumber(d.regen !== undefined ? d.regen : d.p_regen);
    const pLife = parseFormattedNumber(d.life !== undefined ? d.life : d.p_life);

    r.hl.regen = pHP * (pRegen / 100);
    r.hl.lifesteal = (bDPS + r.tBD) * (pLife / 100);
    r.tH = r.hl.regen + r.hl.lifesteal + r.tSH;

    return r;
}

function _collectLiveSimPlayerRaw(px) {
    const d = {};
    ['dmg', 'hp', 'hp_mult', 'crit', 'crit_dmg', 'block', 'regen', 'life', 'double_chance', 'atk_spd', 'cdr', 'dmg_pct', 'type_pct', 'hp_pct', 'war_dmg', 'war_hp', 'weapon', 'slot1', 'slot2', 'slot3', 'reflect', 'crit_red', 'fifth_dmg'].forEach(f => {
        const el = document.getElementById(`${px}_${f}`);
        if (el) d[f] = el.classList.contains('fmt-input') ? (el.dataset.raw || el.value.replace(/,/g, '')) : el.value;
    });
    if (typeof skillDefinitions !== 'undefined') {
        skillDefinitions.forEach(s => {
            if (s.id === 'none') return;
            const dE = document.getElementById(`${px}_${s.id}_dmg`), hE = document.getElementById(`${px}_${s.id}_hp`);
            if (dE) d[`${s.id}_dmg`] = dE.dataset.raw || dE.value.replace(/,/g, '');
            if (hE) d[`${s.id}_hp`] = hE.dataset.raw || hE.value.replace(/,/g, '');
        });
    }
    return d;
}

function _buildPlayerFormulaCardHTML(m1, playerName, accentColor) {
    const _bT = (t, f, m) => `<div style="margin-bottom: 12px;"><div style="color: #cbd5e1; font-weight: 600; font-size: 0.9rem; margin-bottom: 2px;">${t}</div><div style="color: #64748b; font-size: 0.8rem; margin-bottom: 2px;">${f}</div><div style="font-family: 'SF Mono', Consolas, monospace; color: #93c5fd; font-size: 0.85rem; word-break: break-word;">${m}</div></div>`;
    const _bS = (v) => `<strong style="color: #e2e8f0;">${v}</strong>`;
    const _dsh = `<div style="border-top: 1px dashed rgba(255,255,255,0.1); margin: 14px 0;"></div>`;

    const mDmg = parseFormattedNumber(m1.d.dmg);
    const mHp = parseFormattedNumber(m1.d.hp);
    const hpMult = parseFormattedNumber(m1.d.hp_mult || 600);
    const wDmg1 = parseFormattedNumber(m1.d.war_dmg || 0);
    const wHp1 = parseFormattedNumber(m1.d.war_hp || 0);
    const warDmgMult1 = 1 + wDmg1 / 100;
    const warHpMult1 = 1 + wHp1 / 100;
    const fCrit = parseFormattedNumber(m1.d.crit);
    const fCritDmg = parseFormattedNumber(m1.d.crit_dmg);
    const fLife = parseFormattedNumber(m1.d.life);
    const fRegen = parseFormattedNumber(m1.d.regen);

    const fDmg1 = mDmg * warDmgMult1;
    const warHp1 = mHp * warHpMult1;
    const pvpMaxHp = warHp1 * (hpMult / 100);

    let hT = `<div class="formula-player-card">`;
    hT += `<div class="formula-player-header" style="color: ${accentColor}; border-bottom-color: ${accentColor}33;">${playerName}</div>`;

    if (wHp1 > 0) {
        hT += _bT('Max HP (PvP)', 'Base HP × (1 + WarHp% / 100) × PvP Mult%', `${formatShortNumber(mHp)} × (1 + ${wHp1}% / 100) × ${hpMult}% = ${_bS(formatShortNumber(Math.round(pvpMaxHp)))}`);
    } else {
        hT += _bT('Max HP (PvP)', 'Base HP × PvP Mult%', `${formatShortNumber(mHp)} × ${hpMult}% = ${_bS(formatShortNumber(Math.round(pvpMaxHp)))}`);
    }

    if (wDmg1 > 0) {
        hT += _bT('War Damage', 'Base Dmg × (1 + WarDmg% / 100)', `${formatShortNumber(mDmg)} × (1 + ${wDmg1}% / 100) = ${_bS(formatShortNumber(Math.round(fDmg1)))}`);
    }

    hT += _bT('Overall DPS', 'Weapon DPS + Skill DPS', `${formatShortNumber(Math.round(m1.bDPS))} + ${formatShortNumber(Math.round(m1.tSD))} = ${_bS(formatShortNumber(Math.round(m1.tD)))}`);
    hT += _dsh;

    if (m1.fthDPS > 0) {
        hT += _bT('Weapon DPS', 'Standard Hits + 5th Hit Bonus', `${formatShortNumber(Math.round(m1.rawBDPS))} + ${formatShortNumber(Math.round(m1.fthDPS))} = ${_bS(formatShortNumber(Math.round(m1.bDPS)))}`);
        const fthD = m1.fthD !== undefined ? m1.fthD : (parseFormattedNumber(m1.d.fifth_dmg) || 0);
        const fthBonusPct = (fthD / 5).toFixed(1);
        hT += _bT('5th Hit Bonus', `Standard Hits × (${fthD}% / 5)`, `${formatShortNumber(Math.round(m1.rawBDPS))} × ${fthBonusPct}% = ${_bS(formatShortNumber(Math.round(m1.fthDPS)))}`);
        hT += _bT('Standard Hits', 'Final Dmg × Avg Crit Mult × Attack Rate', `${formatShortNumber(fDmg1)} × ${m1.aDM.toFixed(2)} × ${m1.aps.toFixed(2)} = ${_bS(formatShortNumber(Math.round(m1.rawBDPS)))}`);
    } else {
        hT += _bT('Weapon DPS', 'Final Dmg × Avg Crit Mult × Attack Rate', `${formatShortNumber(fDmg1)} × ${m1.aDM.toFixed(2)} × ${m1.aps.toFixed(2)} = ${_bS(formatShortNumber(Math.round(m1.bDPS)))}`);
    }
    hT += _bT('Avg Crit Mult', '(Non-Crit% × 1) + (Crit% × Crit Dmg Mult)', `(${m1.nCC.toFixed(1)}% × 1) + (${fCrit.toFixed(1)}% × ${m1.cM.toFixed(2)}) = ${_bS(m1.aDM.toFixed(2))}`);
    hT += _bT('Crit Dmg Mult', '1 + (Crit Dmg% + 20% base) / 100', `1 + (${fCritDmg}% + 20%) / 100 = ${_bS(m1.cM.toFixed(2))}`);
    hT += _dsh;

    let sFH = '';
    [m1.d.slot1, m1.d.slot2, m1.d.slot3].forEach(rawId => {
        if (!rawId || rawId === 'none') return;
        const id = rawId.replace(/^p_/, '').replace(/^e_/, '');
        const rawDB = parseFormattedNumber(m1.d[id + '_dmg']) || 0;
        const dB = rawDB * warDmgMult1;
        const cd = getReducedSkillCd(id, m1.cdr, false);
        const sN = typeof skillDefinitions !== 'undefined' ? (skillDefinitions.find(s => s.id === id)?.nm || id) : id;
        const sD = m1.sk[id] || 0;

        if (sD > 0) {
            const dBaseLbl = wDmg1 > 0 ? 'Base Dmg × (1 + WarDmg% / 100)' : 'Base Dmg';
            if (['hm', 'infinite_renewal', 'morale', 'buff', 'berserk'].includes(id)) {
                const dr = ['morale', 'buff'].includes(id) ? 10.1 : 8.1;
                sFH += _bT(`${sN} DPS`, `(Duration / Avg Int) × Avg Hits × Avg Crit Mult × ${dBaseLbl} ÷ (Duration + CD)`, `(${dr}s / ${m1.aI.toFixed(2)}s) × ${m1.aH.toFixed(2)} × ${m1.aDM.toFixed(2)} × ${formatShortNumber(dB)} ÷ (${dr}s + ${cd.toFixed(1)}s) = ${_bS(formatShortNumber(Math.round(sD)))}`);
            } else if (id !== 'meat') {
                if (id === 'stomp' || id === 'death_laser') {
                    sFH += _bT(`${sN} DPS`, `${dBaseLbl} ÷ CD`, `${formatShortNumber(Math.round(dB))} ÷ ${cd.toFixed(1)}s = ${_bS(formatShortNumber(Math.round(sD)))}`);
                } else {
                    const ht = SKILL_HIT_COUNTS[id] || 1;
                    const iD = id === 'drone';
                    const eDmg = (id === 'arrow_rain') ? (dB / 15) : dB;
                    const dLbl = id === 'arrow_rain' ? `(${dBaseLbl} / 15)` : dBaseLbl;
                    sFH += _bT(`${sN} DPS`, `${dLbl} × Hits ÷ ${iD ? '(Duration + CD)' : 'CD'}`, `${formatShortNumber(Math.round(eDmg))} × ${ht} ÷ ${iD ? `(10.1s + ${cd.toFixed(1)}s)` : `${cd.toFixed(1)}s`} = ${_bS(formatShortNumber(Math.round(sD)))}`);
                }
            }
        }
    });

    if (sFH) hT += sFH;
    else hT += `<div style="color: #64748b; font-style: italic; margin-bottom: 12px; font-size: 0.85rem;">No damage skills equipped.</div>`;
    hT += _dsh;

    hT += _bT('Attack Rate', 'Avg Hits ÷ Avg Interval', `${m1.aH.toFixed(2)} ÷ ${m1.aI.toFixed(2)}s = ${_bS(m1.aps.toFixed(2))}`);
    hT += _bT('Avg Hits', '1 + Double Chance', `1 + ${(m1.dC * 100).toFixed(1)}% = ${_bS(m1.aH.toFixed(2))}`);
    hT += _bT('Avg Interval', '(Single Int × Single%) + (Double Int × Double%)', `(${m1.sI.toFixed(2)}s × ${((1 - m1.dC) * 100).toFixed(1)}%) + (${m1.dI.toFixed(2)}s × ${(m1.dC * 100).toFixed(1)}%) = ${_bS(m1.aI.toFixed(2) + 's')}`);
    hT += _dsh;

    hT += _bT('Heal / Sec', 'Lifesteal + Regen + Skill Healing', `${formatShortNumber(Math.round(m1.hl.lifesteal || 0))} + ${formatShortNumber(Math.round(m1.hl.regen || 0))} + ${formatShortNumber(Math.round(m1.tSH))} = ${_bS(formatShortNumber(Math.round(m1.tH)))}`);
    hT += _bT('Atk Lifesteal', '(Weapon DPS + Buff Skill DPS) × Lifesteal %', `(${formatShortNumber(Math.round(m1.bDPS))} + ${formatShortNumber(Math.round(m1.tBD))}) × ${fLife}% = ${_bS(formatShortNumber(Math.round(m1.hl.lifesteal || 0)))}`);

    const lp1 = fLife / 100;
    hT += _bT('Weapon Lifesteal', 'Weapon DPS × Lifesteal %', `${formatShortNumber(Math.round(m1.bDPS))} × ${fLife}% = ${_bS(formatShortNumber(Math.round(m1.bDPS * lp1)))}`);

    ['hm', 'infinite_renewal', 'morale', 'buff', 'berserk'].forEach(k => {
        if (m1.sk[k]) {
            const sN = typeof skillDefinitions !== 'undefined' ? (skillDefinitions.find(s => s.id === k)?.nm || k) : k;
            const bH = m1.sk[k] * lp1;
            if (bH > 0) hT += _bT(`${sN} DPS Lifesteal`, `${sN} DPS × Lifesteal %`, `${formatShortNumber(Math.round(m1.sk[k]))} × ${fLife}% = ${_bS(formatShortNumber(Math.round(bH)))}`);
        }
    });

    hT += _bT('Regen', 'Base War HP × Regen %', `${formatShortNumber(Math.round(warHp1))} × ${fRegen}% = ${_bS(formatShortNumber(Math.round(m1.hl.regen || 0)))}`);

    for (const [id, v] of Object.entries(m1.hl)) {
        if (SKILL_BUFF_DURATIONS[id] && v > 0) {
            const sN = typeof skillDefinitions !== 'undefined' ? (skillDefinitions.find(s => s.id === id)?.nm || id) : id;
            const rawHB = parseFormattedNumber(m1.d[id + '_hp']) || 0;
            const cd = getReducedSkillCd(id, m1.cdr, false);
            const hFormula = wHp1 > 0 ? 'HP Bonus × (1 + WarHp% / 100) ÷ (Duration + CD)' : 'HP Bonus ÷ (Duration + CD)';
            const hMath = wHp1 > 0
                ? `${formatShortNumber(rawHB)} × (1 + ${wHp1}% / 100)`
                : formatShortNumber(rawHB);
            hT += _bT(`${sN} Heal`, hFormula, `${hMath} ÷ (${SKILL_BUFF_DURATIONS[id]}s + ${cd.toFixed(1)}s) = ${_bS(formatShortNumber(Math.round(v)))}`);
        }
    }

    hT += `</div>`;
    return hT;
}

function openFormulaModal() {
    const bodyEl = document.getElementById('formula_modal_body');
    const modal = document.getElementById('formula_modal');
    if (!bodyEl || !modal) return;

    const m1 = calculateManagerSummary(_collectLiveSimPlayerRaw('p'));
    const m2 = calculateManagerSummary(_collectLiveSimPlayerRaw('e'));
    const p1Name = document.getElementById('p_header_name')?.innerText || 'Player 1';
    const p2Name = document.getElementById('e_header_name')?.innerText || 'Player 2';

    bodyEl.innerHTML = (m1 && m2)
        ? `<div class="formula-grid">${_buildPlayerFormulaCardHTML(m1, p1Name, '#60a5fa')}${_buildPlayerFormulaCardHTML(m2, p2Name, '#fb923c')}</div>`
        : `<div class="war-empty-state"><p>Unable to calculate formulas.</p></div>`;

    modal.style.display = 'flex';
}

function closeFormulaModal() {
    const modal = document.getElementById('formula_modal');
    if (modal) modal.style.display = 'none';
}