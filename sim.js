// ==========================================
// sim.js — Core 1v1 Battle Engine & Match Reports
// ==========================================

let _pND = decodeBase64('UGxheWVyIDE='), _eND = decodeBase64('UGxheWVyIDI='), _aR = [];
const cachedAttackTimings = { p: {}, e: {} };

const critHitNumberedRegex = / CRIT with (.*?) (Hit|Bomb) (\d+) for /g;
const hitNumberedRegex = / hit with (.*?) (Hit|Bomb) (\d+) for /g;
const critHitRegex = / CRIT with (.*?) (Hit|Bomb) for /g;
const hitRegex = / hit with (.*?) (Hit|Bomb) for /g;
const critForRegex = / CRIT with (.*?) for /g;
const hitForRegex = / hit with (.*?) for /g;
const hitForBaseRegex = / hit for /g;
const critForBaseRegex = / CRIT for /g;
const damageSuffixRegex = / dmg/g;
const regExpEscapeRegex = /[.*+?^${}()|[\]\\]/g;
const escapeRegExp = (s) => s.replace(regExpEscapeRegex, '\\$&');

function getFighterName(side) {
    return side === 'p' ? _pND : _eND;
}

function setFighterName(side, name) {
    const isP = side === 'p';
    if (isP) _pND = name;
    else _eND = name;

    const headerEl = document.getElementById(`${side}_header_name`);
    if (headerEl) headerEl.innerText = name;

    const ulaEl = document.getElementById(`ula_${isP ? 'p1' : 'p2'}_name`);
    if (ulaEl) ulaEl.innerText = name;
}

// ==========================================
// 1. TIMINGS & PROJECTILE CACHING
// ==========================================
function computeWeaponTimings(wIdNum, oppWIdNum, atkSpd) {
    if (!V) return { fD: 0, sI: 0, dI: 0, dD: 0 };
    return {
        fD: V.gT(wIdNum, oppWIdNum, atkSpd, 3),
        sI: V.gT(wIdNum, oppWIdNum, atkSpd, 0),
        dI: V.gT(wIdNum, oppWIdNum, atkSpd, 1),
        dD: V.gT(wIdNum, oppWIdNum, atkSpd, 2)
    };
}

function updateAttackTimings() {
    if (typeof handleSimulatorInput === 'function') {
        handleSimulatorInput('p');
        handleSimulatorInput('e');
    }
    if (!V) return;
    const pW = document.getElementById('p_weapon').value;
    const eW = document.getElementById('e_weapon').value;
    const pS = parseFormattedNumber(document.getElementById('p_atk_spd').value) || 0;
    const eS = parseFormattedNumber(document.getElementById('e_atk_spd').value) || 0;
    const pI = weaponIds[pW] !== undefined ? weaponIds[pW] : 12;
    const eI = weaponIds[eW] !== undefined ? weaponIds[eW] : 12;
    cachedAttackTimings.p = computeWeaponTimings(pI, eI, pS);
    cachedAttackTimings.e = computeWeaponTimings(eI, pI, eS);
}

function getFirstHitTimings(p, e) {
    if (V && V.gHT) {
        return {
            p1H: V.gHT(p.weapon_id, e.weapon_id, p.atk_speed, p.msBonus, e.msBonus, p.rangeBonus, e.rangeBonus, 0),
            p2H: V.gHT(e.weapon_id, p.weapon_id, e.atk_speed, e.msBonus, p.msBonus, e.rangeBonus, p.rangeBonus, 0)
        };
    }

    const f = V.cDFH;
    return {
        p1H: f(p.isMelee, e.isMelee, p.msBonus, e.msBonus, p.rangeBonus, e.rangeBonus, p.fD, e.fD, !0),
        p2H: f(p.isMelee, e.isMelee, p.msBonus, e.msBonus, p.rangeBonus, e.rangeBonus, p.fD, e.fD, !1)
    };
}

function calcProjectileStepOffset(a, d, hI) {
    const prevH = V.gHT(a.weapon_id, d.weapon_id, a.atk_speed, a.msBonus, d.msBonus, a.rangeBonus, d.rangeBonus, hI);
    const currH = V.gHT(a.weapon_id, d.weapon_id, a.atk_speed, a.msBonus, d.msBonus, a.rangeBonus, d.rangeBonus, hI + 1);
    return Math.round(((currH - prevH) - a.dI) * 10) / 10;
}

// Precomputes projectile interval offsets once before a simulation batch
function buildProjectileOffsetCache(a, d, oST) {
    if (!V || !V.gHT || a.isMelee || a.weapon_id >= 51) return null;
    const minIntv = Math.max(0.1, Math.min(a.sI, a.dI));
    const maxHits = Math.max(1, Math.ceil(oST / minIntv) + 2);
    const cache = new Float64Array(maxHits);
    let prevH = V.gHT(a.weapon_id, d.weapon_id, a.atk_speed, a.msBonus, d.msBonus, a.rangeBonus, d.rangeBonus, 0);
    for (let hI = 0; hI < maxHits; hI++) {
        const currH = V.gHT(a.weapon_id, d.weapon_id, a.atk_speed, a.msBonus, d.msBonus, a.rangeBonus, d.rangeBonus, hI + 1);
        cache[hI] = Math.round(((currH - prevH) - a.dI) * 10) / 10;
        prevH = currH;
    }
    return cache;
}

function createBattleSimCache(pBase, eBase) {
    let pNA = pBase.fD, eNA = eBase.fD;
    if (V && (V.gHT || V.cDFH)) {
        const h = getFirstHitTimings(pBase, eBase);
        pNA = h.p1H;
        eNA = h.p2H;
    }
    const pST = 17.29 / (2.0 * (1 + (pBase.msBonus || 0) / 100));
    const eST = 17.29 / (2.0 * (1 + (eBase.msBonus || 0) / 100));
    return {
        pBase,
        eBase,
        pNA,
        eNA,
        pST,
        eST,
        pDFCache: buildProjectileOffsetCache(pBase, eBase, eST),
        eDFCache: buildProjectileOffsetCache(eBase, pBase, pST)
    };
}

// ==========================================
// 2. FIGHTER STATE & BATTLE SIMULATION
// ==========================================
function _readSimFighterInputs(px) {
    const d = {};
    ['dmg', 'hp', 'hp_mult', 'crit', 'crit_dmg', 'block', 'regen', 'life', 'double_chance', 'atk_spd', 'cdr', 'dmg_pct', 'type_pct', 'hp_pct', 'war_dmg', 'war_hp', 'weapon', 'slot1', 'slot2', 'slot3', 'reflect', 'crit_red', 'fifth_dmg', 'ms_bonus', 'range_bonus'].forEach(f => {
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

function buildFighterState(raw, timings, skills, fallbackName, pvpMultOverride = null) {
    const num = (v) => parseFormattedNumber(v || 0) || 0;
    const m = num(pvpMultOverride ?? raw.hp_mult ?? 100);
    const warDmgMult = 1 + num(raw.war_dmg) / 100;
    const warHpMult = 1 + num(raw.war_hp) / 100;
    const fDmg = num(raw.dmg) * warDmgMult;
    const finalHp = num(raw.hp) * warHpMult;
    const fH = Math.floor(finalHp * (m / 100));

    const scaledSkills = {};
    if (skills && typeof skills === 'object') {
        for (const [id, skObj] of Object.entries(skills)) {
            if (!skObj || typeof skObj !== 'object') continue;
            const nextSk = { ...skObj };
            if (nextSk.dmgBonus !== undefined) nextSk.dmgBonus *= warDmgMult;
            if (nextSk.hpBonus !== undefined) nextSk.hpBonus *= warHpMult;
            if (nextSk.dmg !== undefined) nextSk.dmg *= warDmgMult;
            scaledSkills[id] = nextSk;
        }
    }

    const wIdStr = raw.weapon || 'quantum_sword';
    const wIdNum = weaponIds[wIdStr] !== undefined ? weaponIds[wIdStr] : 12;
    const atkSpd = num(raw.atk_spd);

    return {
        nm: raw.name || fallbackName,
        hp: fH,
        mHp: fH,
        bHp: finalHp,
        bD: fDmg,
        cD: fDmg,
        fD: timings.fD,
        sI: timings.sI,
        dI: timings.dI,
        dD: timings.dD,
        dC: num(raw.double_chance),
        cr: num(raw.crit),
        cM: 1 + ((num(raw.crit_dmg) + 20) / 100),
        bl: num(raw.block),
        rf: num(raw.reflect),
        cRed: num(raw.crit_red) / 100,
        fifthDmg: num(raw.fifth_dmg) / 100,
        hitCount: 0,
        ls: num(raw.life) / 100,
        rg: num(raw.regen) / 100,
        sk: scaledSkills,
        pH: [],
        msBonus: num(raw.ms_bonus),
        rangeBonus: num(raw.range_bonus),
        isMelee: weaponMetadata[wIdStr]?.type === 'melee',
        weapon_id: wIdNum,
        atk_speed: atkSpd
    };
}

function getFighterState(px) {
    const raw = _readSimFighterInputs(px);
    const skills = typeof getUnitSkills === 'function' ? getUnitSkills(px) : {};
    return buildFighterState(raw, cachedAttackTimings[px], skills, getFighterName(px));
}

// Fast shallow-clone of pre-read player stats for multi-battle runs
function cloneFighterState(b) {
    const sk = {};
    for (const k in b.sk) {
        sk[k] = Object.assign({}, b.sk[k]);
    }
    return { ...b, hitCount: 0, sk, pH: [] };
}

function simulateBattle(lE, simCache = null) {
    const p = simCache ? cloneFighterState(simCache.pBase) : getFighterState('p');
    const e = simCache ? cloneFighterState(simCache.eBase) : getFighterState('e');
    let t = 0, lg = [], nR = 0.1;

    let pNA = p.fD, eNA = e.fD;
    if (simCache) {
        pNA = simCache.pNA;
        eNA = simCache.eNA;
    } else if (V && (V.gHT || V.cDFH)) {
        const h = getFirstHitTimings(p, e);
        pNA = h.p1H;
        eNA = h.p2H;
    }

    let pHI = 0, eHI = 0;
    const pST = simCache ? simCache.pST : (17.29 / (2.0 * (1 + (p.msBonus || 0) / 100)));
    const eST = simCache ? simCache.eST : (17.29 / (2.0 * (1 + (e.msBonus || 0) / 100)));
    const pDFCache = simCache ? simCache.pDFCache : null;
    const eDFCache = simCache ? simCache.eDFCache : null;

    const st = {
        p: { tD: 0, aD: 0, sD: 0, rD: 0, tH: 0, aT: 0, aA: 0, db: 0, cr: 0, cD: 0, bk: 0, sH: 0, sDt: {}, hDt: {} },
        e: { tD: 0, aD: 0, sD: 0, rD: 0, tH: 0, aT: 0, aA: 0, db: 0, cr: 0, cD: 0, bk: 0, sH: 0, sDt: {}, hDt: {} }
    };
    const aHl = (tK, sN, a) => { st[tK].hDt[sN] = (st[tK].hDt[sN] || 0) + a; st[tK].tH += a; };

    const gHS = () => {
        if (!lE) return "";
        const pP = p.mHp > 0 ? Math.max(0, Math.floor((p.hp / p.mHp) * 100)) : 0;
        const eP = e.mHp > 0 ? Math.max(0, Math.floor((e.hp / e.mHp) * 100)) : 0;
        return ` <span title="${p.nm}: ${pP}% | ${e.nm}: ${eP}%" style="color:#888; font-size:0.9em;">(${pP}% | ${eP}%)</span>`;
    };

    let arr = null, re0 = null, re1 = null;
    const fLM = (m) => {
        if (!arr) {
            arr = p.nm.length > e.nm.length ? [{ n: p.nm, r: "P1" }, { n: e.nm, r: "P2" }] : [{ n: e.nm, r: "P2" }, { n: p.nm, r: "P1" }];
            re0 = new RegExp(escapeRegExp(arr[0].n), 'g');
            re1 = new RegExp(escapeRegExp(arr[1].n), 'g');
        }
        return m.replace(re0, arr[0].r).replace(re1, arr[1].r)
            .replace(critHitNumberedRegex, " $1 [$3] CRIT ").replace(hitNumberedRegex, " $1 [$3] ")
            .replace(critHitRegex, " $1 CRIT ").replace(hitRegex, " $1 ")
            .replace(critForRegex, " $1 CRIT ").replace(hitForRegex, " $1 ")
            .replace(hitForBaseRegex, " hits ").replace(critForBaseRegex, " CRITS ")
            .replace(damageSuffixRegex, "");
    };

    const aLg = (tm, m, ty) => {
        if (!lE) return;
        const c = ty === 'p' ? '#60a5fa' : (ty === 'e' ? '#fb923c' : '#aaa');
        lg.push(`<div class="log-line log-type-${ty}" style="color:${c}">[${tm.toFixed(1)}s] ${fLM(m)}</div>`);
    };

    const eHt = (a, d, dO, iN, sN) => {
        const aK = a === p ? 'p' : 'e', dK = a === p ? 'e' : 'p';
        if (iN) {
            st[aK].aT++;
            a.hitCount = (a.hitCount || 0) + 1;
        } else {
            st[aK].sH++;
        }

        // 1. Block Check
        if (rollChance(d.bl)) {
            st[dK].bk++;
            return aLg(t, `🛡️ ${a.nm}'s ${iN ? 'attack' : (sN || 'skill')} BLOCKED by ${d.nm}!`, aK);
        }

        let fD = dO !== null ? dO : a.cD;
        const iC = iN ? rollChance(a.cr) : false;
        if (iC) { fD *= a.cM; st[aK].cr++; }

        // 2. 5th Hit Bonus (+X% damage on every 5th basic attack)
        if (iN && a.fifthDmg > 0 && (a.hitCount % 5 === 0)) {
            fD *= (1 + a.fifthDmg);
        }

        // 3. Crit Damage Reduction (reduces incoming damage only if it's a crit)
        if (iC && d.cRed > 0) {
            fD *= Math.max(0, 1 - d.cRed);
        }

        fD = Math.floor(fD);
        const eD = Math.max(0, Math.min(d.hp, fD));
        st[aK].tD += eD;

        if (iN) {
            const aR = a.cD > 0 ? Math.min(1, a.bD / a.cD) : 1;
            const eAD = eD * aR, eBD = eD - eAD;
            st[aK].aD += eAD;
            st[aK].sD += eBD;
            if (eBD > 0 && a.sk) {
                let tDB = 0;
                const aBf = {};
                const bNs = { hm: 'Higher Morale', infinite_renewal: 'Infinite Renewal', morale: 'Morale', buff: 'Buff', berserk: 'Berserk' };
                for (const k in bNs) {
                    if (a.sk[k] && a.sk[k].isDmgActive && a.sk[k].dmgBonus > 0) {
                        tDB += a.sk[k].dmgBonus;
                        aBf[bNs[k]] = a.sk[k].dmgBonus;
                    }
                }
                if (tDB > 0) {
                    for (const bN in aBf) st[aK].sDt[bN] = (st[aK].sDt[bN] || 0) + (eBD * (aBf[bN] / tDB));
                }
            }
        } else {
            st[aK].sD += eD;
            const bNm = sN ? sN.replace(/( Hit \d+| Bomb \d+| Bomb| Hit)$/, '') : 'Unknown';
            st[aK].sDt[bNm] = (st[aK].sDt[bNm] || 0) + eD;
        }

        if (iC) st[aK].cD += eD;

        // 4. Lifesteal Application
        let aH = 0;
        if (iN && a.ls > 0 && a.hp > 0) {
            const tH = Math.floor(eD * a.ls), eH = Math.min(a.mHp - a.hp, tH);
            if (eH > 0) { a.hp += eH; aHl(aK, 'Lifesteal', eH); aH = eH; }
        }

        // 5. Defender takes damage
        d.hp -= fD;

        const icn = !iN ? "✨" : "⚔️";
        const aTx = iN ? (iC ? "CRIT" : "hit") : (iC ? `CRIT with ${sN || 'attack'}` : `hit with ${sN || 'attack'}`);
        const hTx = aH > 0 ? ` 🩸${formatShortNumber(aH)}` : "";

        aLg(t, `${icn} ${a.nm} ${aTx} for ${formatShortNumber(fD)}${hTx}${gHS()}`, aK);

        // 6. Reflect Logic
        if (rollChance(d.rf)) {
            a.hp -= fD;
            st[dK].tD += fD;
            st[dK].rD += fD;
            aLg(t, `🪞 ${d.nm} REFLECTS ${formatShortNumber(fD)}${gHS()}`, dK);
        }
    };

    aLg(0, `🏁 BATTLE START <span title="Player 1: ${p.nm} | Player 2: ${e.nm}" style="color:#888; font-size:0.9em;">(${formatShortNumber(p.mHp)} HP | ${formatShortNumber(e.mHp)} HP)</span>`, 'sys');

    while (p.hp > 0 && e.hp > 0 && t < 60.0) {
        t = Math.round((t + 0.1) * 10) / 10;
        if (t >= nR) {
            [
                [p, 'p'],
                [e, 'e']
            ].forEach(([unit, key]) => {
                const regenAmt = Math.floor((unit.bHp * unit.rg) / 10);
                if (regenAmt > 0) {
                    const actual = Math.min(unit.mHp - unit.hp, regenAmt);
                    if (actual > 0) { unit.hp += actual; aHl(key, 'Regen', actual); }
                }
            });
            nR = Math.round((nR + 0.1) * 10) / 10;
        }
        if (typeof processSkills === 'function') {
            processSkills(t, p, e, 'p', aLg, aHl);
            processSkills(t, e, p, 'e', aLg, aHl);
        }
        [p, e].forEach(a => {
            const d = (a === p) ? e : p, rH = [];
            for (let i = a.pH.length - 1; i >= 0; i--) {
                if (t >= a.pH[i].t) rH.unshift(a.pH.splice(i, 1)[0]);
            }
            for (const h of rH) {
                h.iN ? eHt(a, d, null, true, h.name) : eHt(a, d, h.dmg, false, h.name);
            }
        });

        const cAt = (a, d, nA, hI, oST, dfCache) => {
            if (t >= nA) {
                const aK = a === p ? 'p' : 'e';
                st[aK].aA++;
                let intv = 0;
                if (rollChance(a.dC)) {
                    st[aK].db++;
                    eHt(a, d, null, true, "Hit 1");
                    a.pH.push({ t: Math.round((t + a.dD) * 10) / 10, iN: true, name: "Double Hit 2" });
                    intv = a.dI;
                } else {
                    eHt(a, d, null, true, "Single Hit");
                    intv = a.sI;
                }

                if (V && V.gHT && !a.isMelee && a.weapon_id < 51 && t < oST) {
                    const dF = (dfCache && hI < dfCache.length) ? dfCache[hI] : calcProjectileStepOffset(a, d, hI);
                    return Math.round((intv + dF) * 10) / 10;
                }
                return intv;
            }
            return 0;
        };

        const pI = cAt(p, e, pNA, pHI, eST, pDFCache);
        if (pI > 0) { pNA = Math.round((t + pI) * 10) / 10; pHI++; }
        const eI = cAt(e, p, eNA, eHI, pST, eDFCache);
        if (eI > 0) { eNA = Math.round((t + eI) * 10) / 10; eHI++; }

        if (p.hp <= 0 || e.hp <= 0) break;
    }

    let w = (p.hp <= 0 && e.hp <= 0) ? 'D' : (p.hp <= 0 ? 'O' : (e.hp <= 0 ? 'P' : 'D'));
    if (w === 'D' && p.hp > 0 && e.hp > 0) {
        w = (p.hp / p.mHp > e.hp / e.mHp) ? 'P' : ((e.hp / e.mHp > p.hp / p.mHp) ? 'O' : 'D');
        aLg(t, `TIME LIMIT!`, 'sys');
    }
    const wN = w === 'P' ? p.nm : (w === 'O' ? e.nm : 'Draw');
    aLg(t, `=== ${wN} WINS ===${gHS()}`, w === 'P' ? 'p' : (w === 'D' ? 'sys' : 'e'));
    return { w, log: lE ? lg.join('') : "", st, pNm: p.nm, eNm: e.nm, pRH: Math.max(0, p.hp), eRH: Math.max(0, e.hp), pMH: p.mHp, eMH: e.mHp };
}

function _renderReportSide(prefix, px, o, oO, { divisor, formatCount, remHp, maxHp, isOverall, winCount }) {
    const sV = (id, v) => {
        const el = document.getElementById(id);
        if (el) el.innerText = v;
    };
    const avg = (v) => v / divisor;

    sV(`${prefix}_dmg_${px}`, formatShortNumber(Math.round(avg(o.tD ?? o.totalDmg ?? 0))));
    sV(`${prefix}_atk_${px}`, formatShortNumber(Math.round(avg(o.aD ?? o.atkDmg ?? 0))));
    sV(`${prefix}_skl_${px}`, formatShortNumber(Math.round(avg(o.sD ?? o.skillDmg ?? 0))));
    sV(`${prefix}_rfl_${px}`, formatShortNumber(Math.round(avg(o.rD ?? o.reflectDmg ?? 0))));
    sV(`${prefix}_heal_${px}`, formatShortNumber(Math.round(avg(o.tH ?? o.totalHeal ?? 0))));

    const aAt = avg(o.aT ?? o.attacks ?? 0);
    sV(`${prefix}_atk_cnt_${px}`, formatCount(aAt));

    const aDb = avg(o.db ?? o.doubles ?? 0);
    const aAc = avg(o.aA ?? o.attackActions ?? 0);
    const dP = aAc > 0 ? parseFloat(((aDb / aAc) * 100).toFixed(1)) : 0;
    sV(`${prefix}_dbl_${px}`, `${formatCount(aDb)} (${dP}%)`);

    const aCr = avg(o.cr ?? o.crits ?? 0);
    const cP = aAt > 0 ? parseFloat(((aCr / aAt) * 100).toFixed(1)) : 0;
    sV(`${prefix}_crit_${px}`, `${formatCount(aCr)} (${cP}%)`);
    sV(`${prefix}_crit_dmg_${px}`, formatShortNumber(Math.round(avg(o.cD ?? o.critDmg ?? 0))));

    const aBl = avg(o.bk ?? o.blocks ?? 0);
    const tI = avg(oO.aT ?? oO.attacks ?? 0) + avg(oO.sH ?? oO.skillHits ?? 0);
    const bP = tI > 0 ? parseFloat(((aBl / tI) * 100).toFixed(1)) : 0;
    sV(`${prefix}_blk_${px}`, `${formatCount(aBl)} (${bP}%)`);

    if (isOverall) {
        if (winCount > 0) {
            const aRH = remHp / winCount;
            const rP = maxHp > 0 ? (aRH / maxHp) * 100 : 0;
            sV(`${prefix}_rem_hp_${px}`, `${formatShortNumber(Math.round(aRH))} (${rP.toFixed(1)}%)`);
        } else {
            sV(`${prefix}_rem_hp_${px}`, `-`);
        }
    } else {
        const rP = maxHp > 0 ? ((remHp / maxHp) * 100).toFixed(1) : 0;
        sV(`${prefix}_rem_hp_${px}`, `${formatShortNumber(Math.round(remHp))} (${rP}%)`);
    }
}

function _syncHealToggle(prefix, totalHeal1, totalHeal2) {
    const toggleEl = document.getElementById(`${prefix}_heal_toggle`);
    const rowEl = document.getElementById(`row_${prefix}_heal`);
    if (!toggleEl || !rowEl) return;

    if (totalHeal1 === 0 && totalHeal2 === 0) {
        toggleEl.style.display = 'none';
        rowEl.onclick = null;
        rowEl.style.cursor = 'default';
    } else {
        toggleEl.style.display = 'inline-block';
        rowEl.onclick = () => (typeof toggleStatsBreakdown === 'function' ? toggleStatsBreakdown(`${prefix}_heal`) : null);
        rowEl.style.cursor = 'pointer';
    }
}

function runSimulation() {
    if (!V) { alert("Wait for V."); return; }
    updateAttackTimings();
    const sC = parseFormattedNumber(document.getElementById('sim_count').value);
    if (sC <= 0) { alert("Simulation count must be at least 1."); return; }

    let pW = 0;
    _aR = [];
    const aS = {
        p: { tD: 0, aD: 0, sD: 0, rD: 0, tH: 0, aT: 0, aA: 0, db: 0, cr: 0, cD: 0, bk: 0, rH: 0, w: 0, sH: 0, sDt: {}, hDt: {} },
        e: { tD: 0, aD: 0, sD: 0, rD: 0, tH: 0, aT: 0, aA: 0, db: 0, cr: 0, cD: 0, bk: 0, rH: 0, w: 0, sH: 0, sDt: {}, hDt: {} }
    };

    const simCache = createBattleSimCache(getFighterState('p'), getFighterState('e'));
    const MAX_LOGS = 100;

    for (let i = 0; i < sC; i++) {
        const r = simulateBattle(i < MAX_LOGS, simCache);
        if (r.w === 'P') { pW++; aS.p.w++; aS.p.rH += r.pRH; }
        if (r.w === 'O') { aS.e.w++; aS.e.rH += r.eRH; }
        ['p', 'e'].forEach(k => {
            for (const s in aS[k]) {
                if (s === 'sDt' || s === 'hDt') {
                    for (const sk in r.st[k][s]) aS[k][s][sk] = (aS[k][s][sk] || 0) + r.st[k][s][sk];
                } else if (s !== 'rH' && s !== 'w') {
                    aS[k][s] += r.st[k][s];
                }
            }
        });
        if (i < MAX_LOGS) _aR.push(r);
    }

    document.getElementById('p1_summary_name').innerText = _aR[0]?.pNm || 'P1';
    document.getElementById('p2_summary_name').innerText = _aR[0]?.eNm || 'P2';

    const wRV = (pW / sC) * 100, wR = wRV.toFixed(1), sE = Math.sqrt((wRV * (100 - wRV)) / sC), mE = (1.96 * sE).toFixed(1);
    const wRE = document.getElementById('overall_win_rate');
    wRE.innerText = (sC <= 100 && parseFloat(mE) > 0)
        ? `Win Rate: ${parseFloat(wR)}% ±${parseFloat(mE)}%`
        : `Win Rate: ${parseFloat(wR)}%`;
    wRE.style.color = wRV >= 50 ? '#4ade80' : '#f87171';

    const fmtAvg = (v) => (v === 0 ? "0" : (v >= 1 ? v.toFixed(1) : v.toFixed(2)));
    _renderReportSide('o', 'p1', aS.p, aS.e, { divisor: sC, formatCount: fmtAvg, remHp: aS.p.rH, maxHp: _aR[0]?.pMH ?? 1, isOverall: true, winCount: aS.p.w });
    _renderReportSide('o', 'p2', aS.e, aS.p, { divisor: sC, formatCount: fmtAvg, remHp: aS.e.rH, maxHp: _aR[0]?.eMH ?? 1, isOverall: true, winCount: aS.e.w });

    if (typeof renderDetailBreakdown === 'function') {
        renderDetailBreakdown('o_skill_details', aS.p.sDt, aS.e.sDt, sC);
        renderDetailBreakdown('o_heal_details', aS.p.hDt, aS.e.hDt, sC);
    }
    _syncHealToggle('o', aS.p.tH, aS.e.tH);

    const sel = document.getElementById('log_selector'), selLog = document.getElementById('log_selector_log');
    const opts = _aR.map((res, i) => {
        const wN = res.w === 'P' ? res.pNm : (res.w === 'O' ? res.eNm : "Draw");
        return `<option value="${i}">Battle ${i + 1} (${wN})</option>`;
    }).join('');
    if (sel) sel.innerHTML = opts;
    if (selLog) selLog.innerHTML = opts;

    showBattleLog(0);

    const isBothZero = (iP, iE) =>
        parseFormattedNumber(document.getElementById(iP)?.value || "0") === 0 &&
        parseFormattedNumber(document.getElementById(iE)?.value || "0") === 0;

    const hD = isBothZero('p_double_chance', 'e_double_chance');
    const hC = isBothZero('p_crit', 'e_crit');
    const hB = isBothZero('p_block', 'e_block');
    const hR = isBothZero('p_reflect', 'e_reflect');
    const setRowHidden = (rI, hidden) => { const el = document.getElementById(rI); if (el) el.style.display = hidden ? 'none' : ''; };

    setRowHidden('row_o_dbl', hD); setRowHidden('row_m_dbl', hD);
    setRowHidden('row_o_crit', hC); setRowHidden('row_m_crit', hC);
    setRowHidden('row_o_crit_dmg', hC); setRowHidden('row_m_crit_dmg', hC);
    setRowHidden('row_o_blk', hB); setRowHidden('row_m_blk', hB);
    setRowHidden('row_o_rfl', hR); setRowHidden('row_m_rfl', hR);
}

function runSimulationWithUI(src) {
    const dBtn = document.getElementById('main_sim_text');
    const mBtn = document.getElementById('mob_sim_text');

    if (dBtn) dBtn.innerText = "SIMULATING...";
    if (mBtn) mBtn.innerText = "Simulating...";

    setTimeout(() => {
        runSimulation();
        if (dBtn) dBtn.innerText = "SIMULATE BATTLE";
        if (mBtn) mBtn.innerText = "Simulate Battle";
        if (src === 'mob' && typeof jumpToSection === 'function') jumpToSection('sim_count');
    }, 15);
}

// ==========================================
// 3. MATCH LOGS, POWER DISPLAY & LIVE ANALYTICS
// ==========================================
function showBattleLog(i) {
    const s1 = document.getElementById('log_selector'), s2 = document.getElementById('log_selector_log');
    if (s1 && s1.value !== String(i)) s1.value = i;
    if (s2 && s2.value !== String(i)) s2.value = i;

    const r = _aR[i];
    if (!r) return;
    document.getElementById('battleLog').innerHTML = r.log;
    document.getElementById('p1_match_name').innerText = r.pNm || r.pName;
    document.getElementById('p2_match_name').innerText = r.eNm || r.eName;
    document.getElementById('match_report_title').innerText = `Battle ${parseInt(i) + 1}`;

    const sP = r.st ? r.st.p : r.stats.p, sE = r.st ? r.st.e : r.stats.e;
    const fmtInt = (v) => Math.round(v).toLocaleString();
    _renderReportSide('m', 'p1', sP, sE, { divisor: 1, formatCount: fmtInt, remHp: r.pRH ?? r.pRemHp, maxHp: r.pMH ?? r.pMaxHp, isOverall: false });
    _renderReportSide('m', 'p2', sE, sP, { divisor: 1, formatCount: fmtInt, remHp: r.eRH ?? r.eRemHp, maxHp: r.eMH ?? r.eMaxHp, isOverall: false });

    if (typeof renderDetailBreakdown === 'function') {
        renderDetailBreakdown('m_skill_details', sP.sDt || sP.skillDetails || {}, sE.sDt || sE.skillDetails || {}, 1);
        renderDetailBreakdown('m_heal_details', sP.hDt || sP.healDetails || {}, sE.hDt || sE.healDetails || {}, 1);
    }
    _syncHealToggle('m', sP.tH || sP.totalHeal || 0, sE.tH || sE.totalHeal || 0);

    const fS = document.getElementById('log_filter');
    if (fS) filterBattleLog(fS.value);
}

function filterBattleLog(f) {
    const lB = document.getElementById('battleLog');
    if (!lB) return;
    lB.querySelectorAll('.log-line').forEach(l => {
        if (f === 'both') l.style.display = '';
        else if (f === 'p') l.style.display = (l.classList.contains('log-type-p') || l.classList.contains('log-type-sys')) ? '' : 'none';
        else if (f === 'e') l.style.display = (l.classList.contains('log-type-e') || l.classList.contains('log-type-sys')) ? '' : 'none';
    });
}

function updatePowerDisplay(p) {
    const swordIcon = typeof UI_ICONS !== 'undefined'
        ? UI_ICONS.swords
        : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -3 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="1em" height="1em"><path d="M8 16L19 5v-2h-2L6 14Z"/><path d="M5 13l4 4"/><path d="M7 15l-3 3"/><path d="M5 5v-2h2L10 6L8 8Z M16 16L14 14L16 12L18 14Z"/><path d="M19 13l-4 4"/><path d="M17 15l3 3"/></svg>`;

    ['p', 'e'].forEach(side => {
        if (p && p !== side) return;
        const pr = document.getElementById(`${side}_power_display`);
        if (!pr) return;
        const raw = _readSimFighterInputs(side);
        const power = typeof computeProfileBasePower === 'function'
            ? computeProfileBasePower(raw)
            : calculatePowerRating(
                parseFormattedNumber(raw.dmg) / ((1 + parseFormattedNumber(raw.dmg_pct) / 100) * (1 + parseFormattedNumber(raw.type_pct) / 100)),
                parseFormattedNumber(raw.hp) / (1 + parseFormattedNumber(raw.hp_pct) / 100)
            );
        pr.innerHTML = `${swordIcon} ${formatShortNumber(power)}`;
    });
    updateLiveAnalytics();
}

function updateLiveAnalytics() {
    if (typeof calculateManagerSummary !== 'function') return;

    const pRaw = _readSimFighterInputs('p');
    const eRaw = _readSimFighterInputs('e');
    const m1 = calculateManagerSummary(pRaw);
    const m2 = calculateManagerSummary(eRaw);
    const tb = document.getElementById('live_analytics_table');
    if (!m1 || !m2 || !tb) return;

    const calcFHP = (raw) => {
        const h = parseFormattedNumber(raw.hp);
        const wHp = parseFormattedNumber(raw.war_hp || 0);
        return h * (1 + wHp / 100) * (parseFormattedNumber(raw.hp_mult) / 100);
    };

    const _rW = (l, v1, v2, iS, tg) => {
        const tAttr = tg ? `data-target="${tg}" onclick="let tgt = document.getElementById(this.dataset.target); let isHidden = tgt.style.display === 'none'; tgt.style.display = isHidden ? 'block' : 'none'; this.querySelector('.t-icon').innerText = isHidden ? '[-]' : '[+]';"` : '';
        const ptr = tg ? 'cursor: pointer; user-select: none;' : '';
        const lbl = tg ? `<span style="display: flex; align-items: center;">${l}<span class="t-icon" style="font-family: monospace; color: #64748b; margin-left: 4px;">[+]</span></span>` : `<span>${l}</span>`;

        if (iS) {
            return `<div class="stats-row" style="padding-left: 28px; padding-top: 6px; padding-bottom: 6px; border-top: none; min-height: auto;"><span style="color: #94a3b8;">${l}</span><span>${v1}</span><span>${v2}</span></div>`;
        }
        return `<div class="stats-row" style="${ptr}" ${tAttr}>${lbl}<span>${v1}</span><span>${v2}</span></div>`;
    };

    let h = `<div class="stats-row stats-header"><span></span><span id="ula_p1_name" class="p1-color">${document.getElementById('p_header_name').innerText}</span><span id="ula_p2_name" class="p2-color">${document.getElementById('e_header_name').innerText}</span></div>`;

    h += _rW('Max HP', formatShortNumber(Math.round(calcFHP(pRaw))), formatShortNumber(Math.round(calcFHP(eRaw))), false);
    h += _rW('Overall DPS', formatShortNumber(Math.round(m1.tD)), formatShortNumber(Math.round(m2.tD)), false);
    h += _rW('Weapon DPS', formatShortNumber(Math.round(m1.bDPS)), formatShortNumber(Math.round(m2.bDPS)), false);

    h += _rW('Skill DPS', formatShortNumber(Math.round(m1.tSD)), formatShortNumber(Math.round(m2.tSD)), false, 'ula_sk_dt');
    h += `<div id="ula_sk_dt" style="display: none; flex-direction: column; background: rgba(0,0,0,0.15); font-size: 0.85em;">`;
    const aSk = new Set([...Object.keys(m1.sk), ...Object.keys(m2.sk)]);
    if (aSk.size === 0) h += `<div class="stats-row" style="grid-template-columns: 1fr;"><span style="color:#64748b; font-style:italic; padding-left: 12px; font-size: 0.85rem;">No damage skills.</span></div>`;
    aSk.forEach(k => {
        const sN = typeof skillDefinitions !== 'undefined' ? (skillDefinitions.find(s => s.id === k)?.nm || k) : k;
        h += _rW(sN, formatShortNumber(Math.round(m1.sk[k] || 0)), formatShortNumber(Math.round(m2.sk[k] || 0)), true);
    });
    h += `</div>`;

    h += _rW('Attack Rate', m1.aps.toFixed(2), m2.aps.toFixed(2), false, 'ula_ar_dt');
    h += `<div id="ula_ar_dt" style="display: none; flex-direction: column; background: rgba(0,0,0,0.15); font-size: 0.85em;">`;
    h += _rW('Double Atk Interval', m1.dI.toFixed(2) + 's', m2.dI.toFixed(2) + 's', true);
    h += _rW('Single Atk Interval', m1.sI.toFixed(2) + 's', m2.sI.toFixed(2) + 's', true);
    h += `</div>`;

    h += _rW('Heal / Sec', formatShortNumber(Math.round(m1.tH)), formatShortNumber(Math.round(m2.tH)), false, 'ula_hl_dt');
    h += `<div id="ula_hl_dt" style="display: none; flex-direction: column; background: rgba(0,0,0,0.15); font-size: 0.85em;">`;
    let hasHl = false;
    if (m1.hl.lifesteal || m2.hl.lifesteal) {
        h += _rW('Lifesteal', formatShortNumber(Math.round(m1.hl.lifesteal || 0)), formatShortNumber(Math.round(m2.hl.lifesteal || 0)), true);
        hasHl = true;
    }
    if (m1.hl.regen || m2.hl.regen) {
        h += _rW('Regen', formatShortNumber(Math.round(m1.hl.regen || 0)), formatShortNumber(Math.round(m2.hl.regen || 0)), true);
        hasHl = true;
    }

    const aHl = new Set([...Object.keys(m1.hl), ...Object.keys(m2.hl)].filter(k => !['lifesteal', 'regen'].includes(k)));
    aHl.forEach(k => {
        const sN = typeof skillDefinitions !== 'undefined' ? (skillDefinitions.find(s => s.id === k)?.nm || k) : k;
        h += _rW(sN + ' Heal', formatShortNumber(Math.round(m1.hl[k] || 0)), formatShortNumber(Math.round(m2.hl[k] || 0)), true);
        hasHl = true;
    });
    if (!hasHl) h += `<div class="stats-row" style="grid-template-columns: 1fr;"><span style="color:#64748b; font-style:italic; padding-left: 12px; font-size: 0.85rem;">No healing sources.</span></div>`;
    h += `</div>`;

    tb.innerHTML = h;

    const fModal = document.getElementById('formula_modal');
    if (fModal && fModal.style.display === 'flex' && typeof openFormulaModal === 'function') {
        openFormulaModal();
    }
}

// ==========================================
// 4. APPLICATION STARTUP
// ==========================================
window.addEventListener('DOMContentLoaded', () => {
    if (typeof attachInputFormatters === 'function') attachInputFormatters();
    if (typeof populateWeaponDropdowns === 'function') populateWeaponDropdowns();
    if (typeof populateSkillDropdowns === 'function') populateSkillDropdowns();
    if (typeof updateSimulatorProfileLists === 'function') updateSimulatorProfileLists();

    ['p', 'e'].forEach(t => {
        const last = localStorage.getItem(`duelSim_last_${t}`);
        if (last && typeof getSavedProfiles === 'function' && getSavedProfiles()[last]) {
            if (typeof loadSimulatorProfile === 'function') loadSimulatorProfile(t, last);
        }
    });

    if (typeof updateSkillSlots === 'function') {
        updateSkillSlots('p');
        updateSkillSlots('e');
    }
    updateAttackTimings();
    updatePowerDisplay('p');
    updatePowerDisplay('e');
    if (typeof applyCooldownsToInputs === 'function') {
        applyCooldownsToInputs('p');
        applyCooldownsToInputs('e');
    }
    if (typeof switchTab === 'function') switchTab('sim');
});