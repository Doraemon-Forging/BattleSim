// ==========================================
// skills.js — Skill Execution, Slots & Attack Speed Table
// ==========================================

function getUnitSkills(px) {
    const gV = (sx) => document.getElementById(px + sx) ? parseFormattedNumber(document.getElementById(px + sx).value) : 0;
    const activeSlots = [
        document.getElementById(`${px}_slot1`)?.value,
        document.getElementById(`${px}_slot2`)?.value,
        document.getElementById(`${px}_slot3`)?.value
    ];
    const skills = {};

    for (const [id, meta] of Object.entries(skillData)) {
        if (meta.type === 'none') continue;
        const active = activeSlots.includes(id);
        const cd = gV(`_${id}_cd`);

        if (meta.type === 'buff') {
            skills[id] = {
                active,
                hpBonus: meta.hasHp ? gV(`_${id}_hp`) : 0,
                dmgBonus: meta.hasDmg ? gV(`_${id}_dmg`) : 0,
                cd,
                isBuffed: false,
                isDmgActive: false,
                nextOn: 4.0,
                dmgOn: 99999,
                nextOff: 99999
            };
        } else {
            skills[id] = {
                active,
                dmg: gV(`_${id}_dmg`),
                cd,
                nextCast: 4.0
            };
        }
    }

    return skills;
}

// Calculates dynamic drone delay by simulating movement speed & weapon range
function calculateDroneDelay(a, d, isP1) {
    let p1 = isP1 ? a : d;
    let p2 = isP1 ? d : a;
    let v1 = 2.0 * (1 + (p1.msBonus || 0) / 100);
    let v2 = 2.0 * (1 + (p2.msBonus || 0) / 100);
    let r1 = (p1.isMelee ? 0.28 : 7.0) + (p1.rangeBonus || 0);
    let r2 = (p2.isMelee ? 0.28 : 7.0) + (p2.rangeBonus || 0);

    let tick = 0.1, x1 = 0, x2 = 17.0, s1 = false, s2 = false;

    // Phase 1: Pre-cast walking (0.0s to 4.0s)
    for (let i = 1; i <= 40; i++) {
        let dist = x2 - x1;
        if (Math.round(dist * 1000) / 1000 <= r1) s1 = true;
        if (Math.round(dist * 1000) / 1000 <= r2) s2 = true;
        if (!s1) x1 += (v1 * tick);
        if (!s2) x2 -= (v2 * tick);
    }

    let offset = 17.0 / 2;
    let d1_x = x1 - offset;
    let d2_x = x2 + offset;
    let dSpd = 4.25 * tick;
    let h1 = -1, h2 = -1;

    // Phase 2: Drone Flight
    for (let i = 41; i <= 150; i++) {
        let dist = x2 - x1;
        if (Math.round(dist * 1000) / 1000 <= r1) s1 = true;
        if (Math.round(dist * 1000) / 1000 <= r2) s2 = true;
        if (!s1) x1 += (v1 * tick);
        if (!s2) x2 -= (v2 * tick);

        d1_x += dSpd;
        d2_x -= dSpd;

        if (h1 === -1 && d1_x >= x2 - 0.0001) h1 = i * tick;
        if (h2 === -1 && d2_x <= x1 + 0.0001) h2 = i * tick;
    }

    // Engine constraint: minimum 6.0s
    h1 = Math.max(6.0, h1);
    h2 = Math.max(6.0, h2);

    let hitT = isP1 ? h1 : h2;
    return hitT - 4.0; // Return relative delay from the cast point
}

function processSkills(t, u, o, uT, aL, aH) {
    if (!V) return;
    const iUR = !u.isMelee;
    const iOR = !o.isMelee;

    for (let sK in u.sk) {
        let s = u.sk[sK];
        if (!s.active) continue;

        const meta = skillData[sK];
        if (!meta || meta.type === 'none') continue;

        const sX = meta.wasmId;
        const sC = s.cd > 0 ? s.cd : 999;
        const nN = meta.nm;

        if (meta.type === 'buff') {
            if (!s.isBuffed && t >= s.nextOn) {
                s.isBuffed = true;
                if (s.hpBonus > 0) {
                    u.mHp += s.hpBonus;
                    u.hp += s.hpBonus;
                    u.bHp += s.hpBonus;
                    if (aH) aH(uT, nN, s.hpBonus);
                }
                if (s.dmgBonus > 0) {
                    s.dmgOn = Math.round((t + 0.1) * 10) / 10;
                }
                let d = V.gSD(sX);
                s.nextOff = Math.round((t + d) * 10) / 10;
                s.nextOn = Math.round((t + d + sC) * 10) / 10;

                let p1 = uT === 'p' ? u : o, p2 = uT === 'p' ? o : u;
                let p1Pc = p1.mHp > 0 ? Math.max(0, Math.floor((p1.hp / p1.mHp) * 100)) : 0;
                let p2Pc = p2.mHp > 0 ? Math.max(0, Math.floor((p2.hp / p2.mHp) * 100)) : 0;
                let gS = ` <span title="${p1.nm}: ${p1Pc}% | ${p2.nm}: ${p2Pc}%" style="color:#888; font-size:0.9em;">(${p1Pc}% | ${p2Pc}%)</span>`;

                aL(t, `💪 ${u.nm} ${nN}!${gS}`, uT);
            } else if (s.isBuffed && !s.isDmgActive && t >= s.dmgOn && t < s.nextOff) {
                s.isDmgActive = true;
                if (s.dmgBonus > 0) u.cD += s.dmgBonus;
                s.dmgOn = 99999;
            } else if (s.isBuffed && t >= s.nextOff) {
                s.isBuffed = false;
                if (s.hpBonus > 0) {
                    u.mHp -= s.hpBonus;
                    u.bHp -= s.hpBonus;
                    if (u.hp > u.mHp) u.hp = u.mHp;
                }
                if (s.isDmgActive) {
                    s.isDmgActive = false;
                    if (s.dmgBonus > 0) u.cD -= s.dmgBonus;
                }
                s.dmgOn = 99999;
                aL(t, `< ${u.nm}'s ${nN} ends.`, uT);
            }
        } else {
            if (t >= s.nextCast) {
                let iF = Math.abs(s.nextCast - 4.0) < 0.01;

                // Intercept Drone for exact physics timing
                if (sK === 'drone') {
                    if (s.droneDelay === undefined) {
                        s.droneDelay = calculateDroneDelay(u, o, uT === 'p');
                    }

                    let hitT = s.nextCast + s.droneDelay;
                    let maxT = s.nextCast + 10.1; // 10.1s Active Duration Cap
                    let k = 0;

                    while (hitT <= maxT + 0.01) {
                        u.pH.push({ t: Math.round(hitT * 10) / 10, dmg: s.dmg, name: `${nN} Hit ${k + 1}`, iN: false });
                        hitT += 0.7; // Fixed 0.7s Hit Interval
                        k++;
                    }

                    // Next Cast = Cast Time + Active Duration + CD
                    let aD = 10.1 + sC;
                    s.nextCast = Math.round((s.nextCast + aD) * 10) / 10;
                } else {
                    let hC = V.gSHC(sX, iUR, iOR, iF);
                    let hitLabel = meta.hitLabel || 'Hit';

                    for (let k = 0; k < hC; k++) {
                        let d = V.gSHD(sX, k, iUR, iOR, iF);
                        let eHT = Math.round((t + d) * 10) / 10;
                        let hitDmg = meta.hitDmg ? meta.hitDmg(s.dmg, k) : s.dmg;
                        u.pH.push({ t: eHT, dmg: hitDmg, name: `${nN} ${hitLabel} ${k + 1}`, iN: false });
                    }

                    s.nextCast = Math.round((s.nextCast + sC) * 10) / 10;
                }
            }
        }
    }
}

// ==========================================
// SIMULATOR SKILL SLOTS & COOLDOWN UI
// ==========================================
function populateSkillDropdowns() {
    ['p', 'e', 'mgr'].forEach(px => {
        [1, 2, 3].forEach(sl => {
            const sE = document.getElementById(`${px}_slot${sl}`);
            if (!sE) return;
            sE.innerHTML = '';
            for (const [id, meta] of Object.entries(skillData)) {
                const o = document.createElement('option');
                o.value = id;
                o.textContent = meta.nm;
                sE.appendChild(o);
            }
            if (sl === 1) sE.value = 'falling_blades';
            else if (sl === 2) sE.value = 'ghost_rush';
            else sE.value = 'barrel_roll';
        });
    });
}

function updateSkillSlots(p) {
    if (p === 'mgr') return handleManagerInput();
    enforceUniqueSkillSlots(p);
    let s = [1, 2, 3].map(i => document.getElementById(`${p}_slot${i}`)?.value), hc = document.getElementById(`${p}_hidden_skills`);
    if (!hc) return;
    [1, 2, 3].forEach(i => {
        let a = document.getElementById(`${p}_active_slot${i}`);
        if (a && a.firstElementChild) {
            a.firstElementChild.style.display = 'none';
            hc.appendChild(a.firstElementChild);
        }
    });
    s.forEach((id, i) => {
        if (!id || id === 'none') return;
        let b = document.getElementById(`${p}_${id}_block`), a = document.getElementById(`${p}_active_slot${i + 1}`);
        if (b && a) {
            b.style.display = 'block';
            a.appendChild(b);
        }
    });
    if (typeof applyCooldownsToInputs === 'function') applyCooldownsToInputs(p);
    handleSimulatorInput(p);
}

function enforceUniqueSkillSlots(p) {
    let s = [1, 2, 3].map(i => document.getElementById(`${p}_slot${i}`));
    if (!s[0] || !s[1] || !s[2]) return;
    let v = s.map(el => el.value);
    s.forEach(el => {
        Array.from(el.options).forEach(o => {
            if (o.value === 'none') { o.disabled = false; return; }
            o.disabled = v.includes(o.value) && o.value !== el.value;
        });
    });
}

function applyCooldownsToInputs(p) {
    let i = document.getElementById(p + '_cdr'), c = i ? parseFormattedNumber(i.value) : 0;
    let cFn = typeof applyCooldownReduction === 'function' ? applyCooldownReduction : null;
    for (const [k, meta] of Object.entries(skillData)) {
        if (meta.type === 'none') continue;
        let inp = document.getElementById(`${p}_${k}_cd`);
        if (inp) {
            let b = parseFloat(inp.getAttribute('data-base')), v = b;
            if (cFn) {
                let w = cFn(b, c);
                v = (w !== 0 || b === 0) ? w : b * (1 - (c / 100));
            }
            inp.value = Math.round(v * 10) / 10;
        }
    }
}

function handleSimulatorInput(p) {
    if (typeof updatePowerDisplay === 'function') updatePowerDisplay(p);
    applyCooldownsToInputs(p);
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