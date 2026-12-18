/* ==========================================
   warplan.js — Algorithmic 1v1 Clan War Matchup Optimizer ("Battle Plan")
   ========================================== */

(function () {
    "use strict";

    const DEFAULT_TICKETS_PER_MEMBER = 5;
    const DEFAULT_MIN_WIN_RATE = 80;
    const FALLBACK_MAX_DAY6_BONUS_PCT = 200;

    const getBridge = () => window.WarShared;

    const battlePlanState = {
        minWinRate: DEFAULT_MIN_WIN_RATE,
        selectedWaveIndex: 0,
        isComputing: false,
        computeGeneration: 0,
        lastMatrixMeta: null,
        lastSolution: null
    };

    function getMaxDay6BonusPct() {
        const { MAX_DAY6_BONUS_PCT } = getBridge();
        return Number.isFinite(MAX_DAY6_BONUS_PCT) ? MAX_DAY6_BONUS_PCT : FALLBACK_MAX_DAY6_BONUS_PCT;
    }

    function formatWinRate(wr, decimals = 1) {
        return wr % 1 === 0 ? `${wr}%` : `${wr.toFixed(decimals)}%`;
    }

    // ==========================================
    // 1. RESET & SCORING HELPERS
    // ==========================================

    /**
     * Enemy Clan Reset Threshold:
     * - 1..4 enemies: must defeat all N members to reset
     * - 5..9 enemies: must defeat 5 members to reset
     * - 10+ enemies:  must defeat N - 5 members to reset
     */
    function getResetThreshold(enemyCount) {
        if (enemyCount <= 0) return 0;
        if (enemyCount < 5) return enemyCount;
        return Math.max(5, enemyCount - 5);
    }

    /**
     * Unboosted base points for enemy rank #r (50 for rank #1 down to 1 for rank #50).
     */
    function getBaseEnemyPoints(enemyRank) {
        const { MAX_CLAN_SIZE } = getBridge();
        return Math.max(1, MAX_CLAN_SIZE + 1 - enemyRank);
    }

    /**
     * Calculates points earned for defeating enemy rank #r (1-indexed).
     * Base points always start at 50 for rank #1 and drop by 1 per rank (50, 49, 48... 1),
     * regardless of enemy clan size, with Day 6 Extra Point % rounded to nearest integer.
     */
    function getEnemyPoints(enemyRank, bonusPct) {
        const basePts = getBaseEnemyPoints(enemyRank);
        const mult = 1 + Math.max(0, Number(bonusPct) || 0) / 100;
        return Math.round(basePts * mult);
    }

    function getActiveClanRoster(clanKey, profiles) {
        const { getRankedClanMembers, getState, calculateBasePower } = getBridge();
        if (typeof getRankedClanMembers === "function") {
            return getRankedClanMembers(clanKey, profiles);
        }

        const warState = getState();
        const sortMode = warState[`${clanKey}Sort`] || "rank";
        const ranksMap = warState[`${clanKey}Ranks`] || {};
        const list = (warState[`${clanKey}Members`] || [])
            .filter((name) => Boolean(profiles[name]))
            .map((name) => ({
                name,
                power: calculateBasePower(profiles[name])
            }));

        if (sortMode === "rank" && typeof sortClanMembersByRank === "function") {
            const powerMap = Object.fromEntries(list.map((item) => [item.name, item.power]));
            const ordered = sortClanMembersByRank(list.map((item) => item.name), ranksMap, powerMap);
            return ordered.map((name, idx) => ({
                name,
                power: powerMap[name] || 0,
                idx,
                rank: idx + 1
            }));
        }

        list.sort((a, b) => b.power - a.power || a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
        return list.map((item, idx) => ({
            ...item,
            idx,
            rank: idx + 1
        }));
    }

    function buildPowerOrderMapping(roster) {
        const byPower = [...roster].sort((a, b) => b.power - a.power || a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
        const idxToPowerIdx = new Int32Array(roster.length);
        for (let pIdx = 0; pIdx < byPower.length; pIdx++) {
            idxToPowerIdx[byPower[pIdx].idx] = pIdx;
        }
        return { byPower, idxToPowerIdx };
    }

    // ==========================================
    // 2. BIPARTITE MATCHING & PRUNED MATRIX
    // ==========================================

    /**
     * Exact Maximum-Weight Bipartite Matching (Kuhn-Munkres / Hungarian Algorithm)
     * with cardinality constraint `maxMatches` using flat Float64Array storage.
     */
    function solveMaxWeightBipartiteMatching(numAttackers, numDefenders, maxMatches, weightFn) {
        const A = numAttackers;
        const D = numDefenders;
        const K = Math.max(0, Math.min(A, D, maxMatches));

        if (A === 0 || D === 0 || K === 0) {
            return new Int32Array(A).fill(-1);
        }

        const V_dummy = D - K;
        const S = A + V_dummy;
        const FORBIDDEN = -1e9;

        const W = new Float64Array(S * S);
        for (let r = 0; r < S; r++) {
            const rowOff = r * S;
            if (r < A) {
                for (let c = 0; c < D; c++) {
                    const val = weightFn(r, c);
                    W[rowOff + c] = Number.isFinite(val) && val > 0 ? val : 0;
                }
            } else {
                for (let c = D; c < S; c++) {
                    W[rowOff + c] = FORBIDDEN;
                }
            }
        }

        const u = new Float64Array(S + 1);
        const v = new Float64Array(S + 1);
        const p = new Int32Array(S + 1);
        const way = new Int32Array(S + 1);

        for (let i = 1; i <= S; i++) {
            p[0] = i;
            let j0 = 0;
            const minv = new Float64Array(S + 1).fill(Infinity);
            const used = new Uint8Array(S + 1);

            do {
                used[j0] = 1;
                const i0 = p[j0];
                let delta = Infinity;
                let j1 = 0;
                const rowOff = (i0 - 1) * S;

                for (let j = 1; j <= S; j++) {
                    if (!used[j]) {
                        const cost = -W[rowOff + (j - 1)];
                        const cur = cost - u[i0] - v[j];
                        if (cur < minv[j]) {
                            minv[j] = cur;
                            way[j] = j0;
                        }
                        if (minv[j] < delta) {
                            delta = minv[j];
                            j1 = j;
                        }
                    }
                }

                for (let j = 0; j <= S; j++) {
                    if (used[j]) {
                        u[p[j]] += delta;
                        v[j] -= delta;
                    } else {
                        minv[j] -= delta;
                    }
                }
                j0 = j1;
            } while (p[j0] !== 0);

            do {
                const j1 = way[j0];
                p[j0] = p[j1];
                j0 = j1;
            } while (j0 !== 0);
        }

        const assignment = new Int32Array(A).fill(-1);
        for (let j = 1; j <= S; j++) {
            const r = p[j] - 1;
            const c = j - 1;
            if (r >= 0 && r < A && c >= 0 && c < D && W[r * S + c] > 0) {
                assignment[r] = c;
            }
        }
        return assignment;
    }

    /**
     * Smart Diagonal Matrix Pruning + Async Chunked Simulation
     * Always scans in power-sorted order so custom War tab rankings never break
     * the 2-step pruning guard or produce false downCutoffs:
     * - Stops scanning UP (higher power) after 2 consecutive enemies with win rate < 15%
     * - Stops scanning DOWN (lower power) after 2 consecutive enemies with win rate > 98%
     *   (or >= minWR when minWR is raised to 99% or 100%)
     */
    function buildPrunedWinRateMatrixAsync(clan1Roster, clan2Roster, profiles, minWR, onProgress, onComplete) {
        const { WAR_PVP_MULT, pairWinRateCache, getState, simulateWinRate } = getBridge();
        const warState = getState();
        const effectiveMinWR = Math.max(15, Math.min(100, Number(minWR) || DEFAULT_MIN_WIN_RATE));
        const isDownStopWR = (wr) => (effectiveMinWR > 98 ? wr >= effectiveMinWR : wr > 98);

        const attMap = buildPowerOrderMapping(clan1Roster);
        const defMap = buildPowerOrderMapping(clan2Roster);
        const attByPower = attMap.byPower;
        const defByPower = defMap.byPower;

        const M = attByPower.length;
        const N = defByPower.length;
        const generation = ++battlePlanState.computeGeneration;

        const matrix = Array.from({ length: M }, () => new Array(N).fill(null));
        const downCutoff = new Int32Array(M).fill(-1);

        let simulatedCount = 0;
        let cachedHitCount = 0;
        let simsThisSlice = 0;
        let i = 0;

        let phase = "init";
        let startJ = 0;
        let curJ = 0;
        let upLowStreak = 0;
        let downHighStreak = 0;

        const evalPairWR = (pi, pj) => {
            const aName = attByPower[pi].name;
            const dName = defByPower[pj].name;
            const key = `${aName}|${dName}|${WAR_PVP_MULT}|${warState.simCount}`;
            if (pairWinRateCache.has(key)) {
                cachedHitCount++;
                return pairWinRateCache.get(key);
            }
            const wr = simulateWinRate(profiles[aName], profiles[dName], WAR_PVP_MULT, warState.simCount);
            pairWinRateCache.set(key, wr);
            simulatedCount++;
            simsThisSlice++;
            return wr;
        };

        const startDownOrNext = () => {
            if (startJ < N - 1) {
                curJ = startJ + 1;
                phase = "down";
            } else {
                phase = "next";
            }
        };

        function stepBatch() {
            if (generation !== battlePlanState.computeGeneration) return;

            const BATCH_BUDGET = 16;
            simsThisSlice = 0;

            while (i < M && simsThisSlice < BATCH_BUDGET) {
                if (phase === "init") {
                    startJ = N === 1
                        ? 0
                        : Math.min(N - 1, Math.max(0, Math.round((i / Math.max(1, M - 1)) * (N - 1))));

                    const wr = evalPairWR(i, startJ);
                    matrix[i][startJ] = wr;

                    upLowStreak = wr < 15 ? 1 : 0;
                    downHighStreak = isDownStopWR(wr) ? 1 : 0;

                    if (startJ > 0) {
                        curJ = startJ - 1;
                        phase = "up";
                    } else {
                        startDownOrNext();
                    }
                } else if (phase === "up") {
                    if (curJ < 0) {
                        startDownOrNext();
                    } else {
                        const wr = evalPairWR(i, curJ);
                        matrix[i][curJ] = wr;

                        if (wr < 15) {
                            upLowStreak++;
                            if (upLowStreak >= 2) {
                                startDownOrNext();
                            } else {
                                curJ--;
                            }
                        } else {
                            upLowStreak = 0;
                            curJ--;
                        }
                    }
                } else if (phase === "down") {
                    if (curJ >= N) {
                        phase = "next";
                    } else {
                        const wr = evalPairWR(i, curJ);
                        matrix[i][curJ] = wr;

                        if (isDownStopWR(wr)) {
                            downHighStreak++;
                            if (downHighStreak >= 2) {
                                downCutoff[i] = curJ;
                                phase = "next";
                            } else {
                                curJ++;
                            }
                        } else {
                            downHighStreak = 0;
                            curJ++;
                        }
                    }
                } else if (phase === "next") {
                    i++;
                    phase = "init";
                }
            }

            if (typeof onProgress === "function") {
                onProgress(Math.min(100, Math.round((i / Math.max(1, M)) * 100)), simulatedCount, cachedHitCount);
            }

            if (i < M) {
                setTimeout(stepBatch, 0);
            } else {
                onComplete({
                    matrix,
                    downCutoff,
                    attIdxToPowerIdx: attMap.idxToPowerIdx,
                    defIdxToPowerIdx: defMap.idxToPowerIdx,
                    simulatedCount,
                    cachedHitCount,
                    totalPossiblePairs: M * N
                });
            }
        }

        stepBatch();
    }

    // ==========================================
    // 3. MULTI-WAVE ASSIGNMENT SOLVER
    // ==========================================

    /**
     * Ticket-Aware Multi-Hit Edge Weight Formula:
     * 1) +10,000 Viability Bias: Always maximizes total kills up to `resetThreshold`.
     * 2) -500 * (hitNum - 1) Spread Penalty: Strictly spreads 1 hit per distinct member
     *    before assigning any 2nd or 3rd hit within the same reset.
     * 3) Whale Conservation (+60 on 1st hit, +65 on repeat hits): Uses power rank so
     *    weaker capable hitters act first even when officers are placed at the top in
     *    custom order.
     * 4) Normalized Base Points (1..50): Uses the defender's active War tab rank
     *    (power_desc or custom) without Day 6 % multipliers distorting ticket conservation.
     */
    function computeMultiHitEdgeScore(
        wr,
        minWR,
        attPowerIdx,
        hitNum,
        ticketsAvail,
        defPowerIdx,
        M,
        N,
        baseDefenderPoints
    ) {
        if (wr < minWR || ticketsAvail < hitNum) return 0;

        const VIABILITY_BIAS = 10000;
        const REPEAT_HIT_PENALTY = 500;
        const FIRST_HIT_WEAKEST_BONUS = 60.0;
        const REPEAT_HIT_WEAKEST_BONUS = 65.0;
        const FIRST_HIT_TICKET_BALANCE_BONUS = 12.0;
        const REPEAT_HIT_TICKET_BALANCE_BONUS = 15.0;
        const OVERKILL_WEIGHT = 2.5;

        const normA = M > 1 ? attPowerIdx / (M - 1) : 0;
        const normD = N > 1 ? defPowerIdx / (N - 1) : 0;
        const ticketRatio = ticketsAvail / DEFAULT_TICKETS_PER_MEMBER;

        const spreadPenalty = (hitNum - 1) * REPEAT_HIT_PENALTY;
        const expectedBasePts = (wr / 100) * baseDefenderPoints;

        if (hitNum === 1) {
            const keepStrongReserveBonus = normA * FIRST_HIT_WEAKEST_BONUS;
            const ticketBalanceBonus = ticketRatio * FIRST_HIT_TICKET_BALANCE_BONUS;
            const rankOverkill = Math.max(0, normD - normA);
            const overkillPenalty = OVERKILL_WEIGHT * Math.pow(rankOverkill, 1.5) + 0.05 * Math.abs(normD - normA);
            return VIABILITY_BIAS + expectedBasePts + keepStrongReserveBonus + ticketBalanceBonus - overkillPenalty;
        }

        const saveWhalesBonus = normA * REPEAT_HIT_WEAKEST_BONUS;
        const repeatTicketBonus = ticketRatio * REPEAT_HIT_TICKET_BALANCE_BONUS;
        return VIABILITY_BIAS - spreadPenalty + expectedBasePts + saveWhalesBonus + repeatTicketBonus;
    }

    function solveSingleWaveMultiHit(
        ticketCounts,
        fullWrGrid,
        clan2Roster,
        attIdxToPowerIdx,
        defIdxToPowerIdx,
        M,
        N,
        maxMatches,
        minWR
    ) {
        if (maxMatches <= 0 || M === 0 || N === 0) return [];

        const slots = [];
        for (let i = 0; i < M; i++) {
            const rem = Math.min(ticketCounts[i], maxMatches);
            for (let hitNum = 1; hitNum <= rem; hitNum++) {
                slots.push({ fullAttIdx: i, hitNum, ticketsAvail: ticketCounts[i] });
            }
        }
        if (slots.length === 0) return [];

        const targetK = Math.min(slots.length, N, maxMatches);
        const assignment = solveMaxWeightBipartiteMatching(
            slots.length,
            N,
            targetK,
            (sIdx, fullDefIdx) => {
                const slot = slots[sIdx];
                const wr = fullWrGrid[slot.fullAttIdx][fullDefIdx];
                const basePts = getBaseEnemyPoints(clan2Roster[fullDefIdx].rank);
                return computeMultiHitEdgeScore(
                    wr,
                    minWR,
                    attIdxToPowerIdx[slot.fullAttIdx],
                    slot.hitNum,
                    slot.ticketsAvail,
                    defIdxToPowerIdx[fullDefIdx],
                    M,
                    N,
                    basePts
                );
            }
        );

        const matches = [];
        for (let sIdx = 0; sIdx < slots.length; sIdx++) {
            const fullDefIdx = assignment[sIdx];
            if (fullDefIdx >= 0 && fullDefIdx < N) {
                matches.push({
                    fullAttIdx: slots[sIdx].fullAttIdx,
                    hitNum: slots[sIdx].hitNum,
                    fullDefIdx
                });
            }
        }
        return matches;
    }

    function buildWaveSolution(
        waveNum,
        ticketsBefore,
        waveMatches,
        clan1Roster,
        clan2Roster,
        fullWrGrid,
        minWR,
        resetThreshold,
        bonusPct
    ) {
        const M = clan1Roster.length;
        const N = clan2Roster.length;

        const activeBeaterCountByDefIdx = new Int32Array(N);
        for (let i = 0; i < M; i++) {
            if (ticketsBefore[i] <= 0) continue;
            for (let j = 0; j < N; j++) {
                if (fullWrGrid[i][j] >= minWR) {
                    activeBeaterCountByDefIdx[j]++;
                }
            }
        }

        const enemyBottlenecks = [];
        for (let j = 0; j < N; j++) {
            const activeCounters = activeBeaterCountByDefIdx[j];
            if (activeCounters <= 2) {
                const def = clan2Roster[j];
                enemyBottlenecks.push({
                    ...def,
                    points: getEnemyPoints(def.rank, bonusPct),
                    activeCounters
                });
            }
        }
        enemyBottlenecks.sort((a, b) => a.activeCounters - b.activeCounters || a.rank - b.rank);

        const assignmentsByAttacker = Array.from({ length: M }, () => []);
        let projectedRawPoints = 0;

        for (const m of waveMatches) {
            const defObj = clan2Roster[m.fullDefIdx];
            const pts = getEnemyPoints(defObj.rank, bonusPct);
            const wr = fullWrGrid[m.fullAttIdx][m.fullDefIdx];
            assignmentsByAttacker[m.fullAttIdx].push({
                target: { ...defObj, points: pts },
                winRate: wr,
                points: pts,
                hitNum: m.hitNum
            });
            projectedRawPoints += pts;
        }

        const ticketsAfter = new Int32Array(ticketsBefore);
        for (let i = 0; i < M; i++) {
            assignmentsByAttacker[i].sort((a, b) => a.hitNum - b.hitNum);
            ticketsAfter[i] = Math.max(0, ticketsBefore[i] - assignmentsByAttacker[i].length);
        }

        let leftoverTickets = 0;
        for (let i = 0; i < M; i++) leftoverTickets += ticketsAfter[i];

        const attackerPlans = clan1Roster.map((att) => {
            const assignedList = assignmentsByAttacker[att.idx];
            const assignedNames = new Set(assignedList.map((a) => a.target.name));
            const tBefore = ticketsBefore[att.idx];
            const tAfter = ticketsAfter[att.idx];

            const otherTargets = [];
            let bestTarget = null;
            let hasViableTarget = false;

            for (let j = 0; j < N; j++) {
                const def = clan2Roster[j];
                const pts = getEnemyPoints(def.rank, bonusPct);
                const wr = fullWrGrid[att.idx][j];

                if (wr >= 0) {
                    if (!bestTarget || wr > bestTarget.winRate || (wr === bestTarget.winRate && def.rank < bestTarget.rank)) {
                        bestTarget = { ...def, points: pts, winRate: wr };
                    }
                    if (wr >= minWR) hasViableTarget = true;
                }

                if (assignedNames.has(def.name)) continue;
                if (wr >= minWR) {
                    const activeCounters = activeBeaterCountByDefIdx[j];
                    otherTargets.push({
                        ...def,
                        points: pts,
                        winRate: wr,
                        activeCounters,
                        isTight: activeCounters <= 2
                    });
                }
            }

            otherTargets.sort((a, b) => a.rank - b.rank);

            return {
                ...att,
                ticketsBefore: tBefore,
                ticketsAfter: tAfter,
                outOfTickets: tBefore <= 0,
                assignments: assignedList,
                otherTargets,
                bestTarget,
                hasViableTarget,
                isReserve: assignedList.length === 0
            };
        });

        const reserveHitters = attackerPlans.filter((p) => p.isReserve && !p.outOfTickets);
        const exhaustedHittersCount = attackerPlans.filter((p) => p.outOfTickets).length;

        return {
            waveNum,
            isFullReset: resetThreshold > 0 && waveMatches.length >= resetThreshold,
            shortfall: Math.max(0, resetThreshold - waveMatches.length),
            assignedCount: waveMatches.length,
            projectedRawPoints,
            leftoverTickets,
            reserveHitters,
            exhaustedHittersCount,
            enemyBottlenecks,
            attackerPlans,
            ticketsAfter
        };
    }

    function computeBattlePlanAssignments(clan1Roster, clan2Roster, matrixMeta) {
        const { getState } = getBridge();
        const warState = getState();
        const maxBonusPct = getMaxDay6BonusPct();

        const M = clan1Roster.length;
        const N = clan2Roster.length;
        const minWR = Math.max(15, Math.min(100, Number(battlePlanState.minWinRate) || DEFAULT_MIN_WIN_RATE));
        const bonusPct = Math.max(0, Math.min(maxBonusPct, Math.round((Number(warState.day6BonusPct) || 0) * 100) / 100));
        const resetThreshold = getResetThreshold(N);

        const getEffectiveWR = (fullI, fullJ) => {
            const pi = matrixMeta.attIdxToPowerIdx[fullI];
            const pj = matrixMeta.defIdxToPowerIdx[fullJ];
            const direct = matrixMeta.matrix[pi][pj];
            if (typeof direct === "number") return direct;
            const cutoff = matrixMeta.downCutoff[pi];
            if (cutoff !== -1 && pj > cutoff) {
                const wrAtCutoff = matrixMeta.matrix[pi][cutoff];
                const wrBeforeCutoff = cutoff > 0 ? matrixMeta.matrix[pi][cutoff - 1] : null;
                if (typeof wrAtCutoff === "number" && typeof wrBeforeCutoff === "number") {
                    return Math.max(wrAtCutoff, wrBeforeCutoff);
                }
                return typeof wrAtCutoff === "number" ? wrAtCutoff : 100.0;
            }
            return -1;
        };

        const fullWrGrid = Array.from({ length: M }, (_, i) => {
            const row = new Float64Array(N);
            for (let j = 0; j < N; j++) {
                row[j] = getEffectiveWR(i, j);
            }
            return row;
        });

        const totalInitialTickets = M * DEFAULT_TICKETS_PER_MEMBER;
        let tickets = new Int32Array(M).fill(DEFAULT_TICKETS_PER_MEMBER);
        const waves = [];
        let completedResets = 0;

        const maxPossibleWaves = resetThreshold > 0
            ? Math.ceil(totalInitialTickets / resetThreshold) + 1
            : 1;

        for (let w = 0; w < maxPossibleWaves; w++) {
            const remainingTickets = tickets.reduce((sum, t) => sum + t, 0);
            if (remainingTickets <= 0 && w > 0) break;

            const maxMatches = Math.min(remainingTickets, N, resetThreshold);
            const waveMatches = solveSingleWaveMultiHit(
                tickets,
                fullWrGrid,
                clan2Roster,
                matrixMeta.attIdxToPowerIdx,
                matrixMeta.defIdxToPowerIdx,
                M,
                N,
                maxMatches,
                minWR
            );

            const waveSol = buildWaveSolution(
                w,
                tickets,
                waveMatches,
                clan1Roster,
                clan2Roster,
                fullWrGrid,
                minWR,
                resetThreshold,
                bonusPct
            );
            waves.push(waveSol);

            if (!waveSol.isFullReset) {
                break;
            }

            completedResets++;
            tickets = new Int32Array(waveSol.ticketsAfter);
        }

        const lastFullWave = completedResets > 0 ? waves[completedResets - 1] : null;
        const leftoverTicketsAfterFullResets = lastFullWave ? lastFullWave.leftoverTickets : totalInitialTickets;
        const totalProjectedPoints = waves.reduce((sum, w) => sum + (w.projectedRawPoints || 0), 0);

        const solution = {
            minWR,
            bonusPct,
            resetThreshold,
            totalInitialTickets,
            safeResetsPossible: completedResets,
            leftoverTicketsAfterFullResets,
            totalProjectedPoints,
            waves
        };

        battlePlanState.lastSolution = solution;
        return solution;
    }

    // ==========================================
    // 4. BATTLE PLAN MODAL UI
    // ==========================================

    function setupBattlePlanModalLayout(minWR = battlePlanState.minWinRate) {
        const modal = document.getElementById("war_battle_plan_modal");
        if (!modal) return;

        const table = document.getElementById("bp_assignment_tbody")?.closest("table");
        if (!table) return;

        const ths = table.querySelectorAll("thead th");
        if (ths.length >= 4) {
            ths[3].textContent = `Other Targets (≥${minWR}%)`;
        }
    }

    window.openBattlePlanModal = function () {
        const { getState, getClanSortMode, escapeHtml } = getBridge();
        const warState = getState();
        const maxBonusPct = getMaxDay6BonusPct();

        const profiles = getSavedProfiles();
        const clan1Roster = getActiveClanRoster("clan1", profiles);
        const clan2Roster = getActiveClanRoster("clan2", profiles);

        if (clan1Roster.length === 0 || clan2Roster.length === 0) {
            alert("Please assign at least 1 member to both Clan 1 and Clan 2 before opening Battle Plan.");
            return;
        }

        battlePlanState.selectedWaveIndex = 0;

        const modal = document.getElementById("war_battle_plan_modal");
        if (modal) modal.style.display = "flex";

        setupBattlePlanModalLayout(battlePlanState.minWinRate);

        const pill = document.getElementById("bp_matchup_pill");
        if (pill) {
            const c1Tag = typeof getClanSortMode === "function" && getClanSortMode("clan1") === "rank" ? " · Rank" : "";
            const c2Tag = typeof getClanSortMode === "function" && getClanSortMode("clan2") === "rank" ? " · Rank" : "";
            pill.innerHTML = `<span class="p1-color">${escapeHtml(warState.clan1Name)}</span> (${clan1Roster.length}${c1Tag}) vs <span class="p2-color">${escapeHtml(warState.clan2Name)}</span> (${clan2Roster.length}${c2Tag})`;
        }

        const minWrInput = document.getElementById("bp_min_wr");
        if (minWrInput) minWrInput.value = battlePlanState.minWinRate;

        const bonusInput = document.getElementById("bp_day6_bonus");
        if (bonusInput) {
            bonusInput.max = String(maxBonusPct);
            bonusInput.value = String(Math.min(maxBonusPct, warState.day6BonusPct || 0));
        }

        window.reSolveBattlePlan(false);
    };

    window.closeBattlePlanModal = function () {
        battlePlanState.computeGeneration++;
        battlePlanState.isComputing = false;
        const modal = document.getElementById("war_battle_plan_modal");
        if (modal) modal.style.display = "none";
    };

    window.onBattlePlanWaveChange = function () {
        const waveSel = document.getElementById("bp_reset_wave");
        if (waveSel) {
            battlePlanState.selectedWaveIndex = Math.max(0, Math.floor(Number(waveSel.value) || 0));
        }
        if (battlePlanState.lastSolution) {
            renderBattlePlanUI(battlePlanState.lastSolution);
        }
    };

    window.onBattlePlanParamChange = function () {
        const { getState, saveState } = getBridge();
        const warState = getState();
        const maxBonusPct = getMaxDay6BonusPct();

        const minWrEl = document.getElementById("bp_min_wr");
        if (minWrEl) {
            battlePlanState.minWinRate = Math.max(15, Math.min(100, Math.round(Number(minWrEl.value) || DEFAULT_MIN_WIN_RATE)));
            minWrEl.value = battlePlanState.minWinRate;
        }

        const bonusEl = document.getElementById("bp_day6_bonus");
        if (bonusEl) {
            const parsedBonus = Math.max(0, Math.min(maxBonusPct, Math.round((Number(bonusEl.value) || 0) * 100) / 100));
            warState.day6BonusPct = parsedBonus;
            bonusEl.value = String(parsedBonus);
            saveState();
        }

        window.reSolveBattlePlan(false);
    };

    window.reSolveBattlePlan = function (forceFreshSims) {
        const { pairWinRateCache } = getBridge();
        const profiles = getSavedProfiles();
        const clan1Roster = getActiveClanRoster("clan1", profiles);
        const clan2Roster = getActiveClanRoster("clan2", profiles);
        if (clan1Roster.length === 0 || clan2Roster.length === 0) return;

        if (forceFreshSims) {
            pairWinRateCache.clear();
            battlePlanState.lastMatrixMeta = null;
        }

        const progressWrap = document.getElementById("bp_progress_wrap");
        const progressFill = document.getElementById("bp_progress_fill");
        const progressPct = document.getElementById("bp_progress_pct");
        const progressLabel = document.getElementById("bp_progress_label");
        const minWR = Math.max(15, Math.min(100, Number(battlePlanState.minWinRate) || DEFAULT_MIN_WIN_RATE));

        battlePlanState.isComputing = true;

        buildPrunedWinRateMatrixAsync(
            clan1Roster,
            clan2Roster,
            profiles,
            minWR,
            (pct, simmed, cached) => {
                if (simmed > 0 && progressWrap) {
                    progressWrap.style.display = "flex";
                    if (progressFill) progressFill.style.width = `${pct}%`;
                    if (progressPct) progressPct.textContent = `${pct}%`;
                    if (progressLabel) {
                        progressLabel.textContent = `Simulating matchups (${simmed} run)...`;
                    }
                }
            },
            (matrixMeta) => {
                battlePlanState.isComputing = false;
                battlePlanState.lastMatrixMeta = matrixMeta;
                if (progressWrap) progressWrap.style.display = "none";

                const solution = computeBattlePlanAssignments(clan1Roster, clan2Roster, matrixMeta);
                renderBattlePlanUI(solution);
            }
        );
    };

    function renderBattlePlanUI(solution) {
        const { formatPower, escapeHtml } = getBridge();
        setupBattlePlanModalLayout(solution.minWR);

        const waves = solution.waves || [];
        const maxWaveIdx = Math.max(0, waves.length - 1);
        battlePlanState.selectedWaveIndex = Math.max(0, Math.min(maxWaveIdx, battlePlanState.selectedWaveIndex));

        const waveSel = document.getElementById("bp_reset_wave");
        if (waveSel) {
            waveSel.innerHTML = waves.map((w, idx) => {
                return `<option value="${idx}">${w.waveNum}</option>`;
            }).join("");
            waveSel.value = String(battlePlanState.selectedWaveIndex);
        }

        const activeWave = waves[battlePlanState.selectedWaveIndex] || {
            waveNum: 0,
            isFullReset: false,
            shortfall: solution.resetThreshold,
            assignedCount: 0,
            projectedRawPoints: 0,
            leftoverTickets: solution.totalInitialTickets,
            reserveHitters: [],
            exhaustedHittersCount: 0,
            enemyBottlenecks: [],
            attackerPlans: []
        };

        // 1. Summary Metrics
        const ptsLabel = document.getElementById("bp_metric_pts_label");
        const ptsVal = document.getElementById("bp_metric_pts_val");
        const ptsSub = document.getElementById("bp_metric_pts_sub");
        const totalProjectedPoints = Number.isFinite(solution.totalProjectedPoints)
            ? solution.totalProjectedPoints
            : waves.reduce((sum, w) => sum + (w.projectedRawPoints || 0), 0);

        if (ptsLabel) ptsLabel.textContent = `Projected Points (Reset ${activeWave.waveNum})`;
        if (ptsVal) {
            ptsVal.innerHTML = `${activeWave.projectedRawPoints.toLocaleString()} pts <span style="font-size: 0.76rem; font-weight: 400; color: #94a3b8; margin-left: 4px;">(${activeWave.assignedCount}/${solution.resetThreshold} kills)</span>`;
        }
        if (ptsSub) {
            ptsSub.textContent = `Total (all resets): ${totalProjectedPoints.toLocaleString()} pts`;
        }

        const resetsVal = document.getElementById("bp_metric_resets_val");
        const resetsSub = document.getElementById("bp_metric_resets_sub");
        if (resetsVal) {
            resetsVal.textContent = `${solution.safeResetsPossible} reset${solution.safeResetsPossible === 1 ? "" : "s"}`;
            resetsVal.style.color = solution.safeResetsPossible === 0 ? "#fb923c" : "";
        }
        if (resetsSub) {
            if (!activeWave.isFullReset && activeWave.shortfall > 0) {
                resetsSub.textContent = `Reset ${activeWave.waveNum}: ${activeWave.assignedCount}/${solution.resetThreshold} kills (${activeWave.shortfall} short) • ${activeWave.leftoverTickets} tickets left`;
            } else {
                resetsSub.textContent = `${solution.totalInitialTickets} start tickets • ${activeWave.leftoverTickets} left after Reset ${activeWave.waveNum}`;
            }
        }

        const bnVal = document.getElementById("bp_metric_cleanup_val");
        const bnSub = document.getElementById("bp_metric_cleanup_sub");
        const bnCard = bnVal?.closest("div");
        const bnLabel = document.getElementById("bp_metric_cleanup_label")
            || (bnVal?.previousElementSibling?.tagName ? bnVal.previousElementSibling : null);

        if (bnLabel) bnLabel.textContent = "Enemy Bottlenecks";

        const bottlenecks = activeWave.enemyBottlenecks || [];
        const untouchableCount = bottlenecks.filter((b) => b.activeCounters === 0).length;
        const tightCount = bottlenecks.filter((b) => b.activeCounters > 0).length;

        if (bnVal) {
            if (bottlenecks.length === 0) {
                bnVal.textContent = "0 bottlenecks";
                bnVal.style.color = "#34d399";
                bnVal.style.fontSize = "";
            } else if (untouchableCount > 0 && tightCount > 0) {
                bnVal.textContent = `${untouchableCount} untouchable • ${tightCount} tight`;
                bnVal.style.color = "#f87171";
                bnVal.style.fontSize = "1.3rem";
            } else if (untouchableCount > 0) {
                bnVal.textContent = `${untouchableCount} untouchable`;
                bnVal.style.color = "#f87171";
                bnVal.style.fontSize = "";
            } else {
                bnVal.textContent = `${tightCount} tight`;
                bnVal.style.color = "#fb923c";
                bnVal.style.fontSize = "";
            }
        }

        if (bnSub) {
            if (bottlenecks.length === 0) {
                bnSub.textContent = "All enemies have 3+ active counters";
                if (bnCard) bnCard.removeAttribute("title");
            } else {
                const preview = bottlenecks
                    .slice(0, 5)
                    .map((b) => `#${b.rank} ${b.name} (${b.activeCounters})`)
                    .join(", ");
                const extra = bottlenecks.length > 5 ? ` +${bottlenecks.length - 5}` : "";
                bnSub.textContent = `${preview}${extra}`;

                const fullTooltip = bottlenecks
                    .map((b) => `#${b.rank} ${b.name} — ${b.activeCounters === 0 ? "0 counters (skip)" : `${b.activeCounters} counter${b.activeCounters === 1 ? "" : "s"}`}`)
                    .join("\n");
                if (bnCard) bnCard.title = fullTooltip;
            }
        }

        // 2. Assignment Table
        const tightChipStyle = ` style="color:#fb923c; border-color:rgba(251,146,60,0.45); background:rgba(249,115,22,0.12);"`;
        const formatOtherTargetTitle = (ot) => {
            const oWr = formatWinRate(ot.winRate, 0);
            const tightNote = ot.isTight
                ? ` — Tight: only ${ot.activeCounters} counter${ot.activeCounters === 1 ? "" : "s"} in clan`
                : "";
            return `#${ot.rank} ${ot.name} (${oWr}, +${ot.points} pts)${tightNote}`;
        };

        const tbody = document.getElementById("bp_assignment_tbody");
        if (tbody) {
            tbody.innerHTML = activeWave.attackerPlans.map((plan) => {
                const rowClass = plan.isReserve ? "bp-row-cleanup" : "";
                const ticketText = plan.outOfTickets
                    ? "0/5 tickets left"
                    : (plan.assignments.length > 0
                        ? `${plan.ticketsBefore} → ${plan.ticketsAfter} tickets`
                        : `${plan.ticketsBefore}/5 tickets`);
                const ticketColor = plan.outOfTickets
                    ? "#f87171"
                    : (plan.ticketsAfter === 0 ? "#fb923c" : "#94a3b8");

                let targetHtml = "";
                let wrPtsHtml = "—";

                if (plan.assignments.length > 0) {
                    const isMulti = plan.assignments.length > 1;
                    const ordinalLabel = (n) => (n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`);

                    targetHtml = `<div style="display:flex; flex-direction:column; gap:6px;">` +
                        plan.assignments.map((a) => {
                            const tierClass = a.winRate >= 85 ? "wr-high" : (a.winRate >= 70 ? "wr-mid" : "wr-low");
                            const hitTag = isMulti
                                ? `<span class="bp-flex-range" style="font-size:0.68rem; padding:1px 5px;" title="Hit #${a.hitNum} in Reset ${activeWave.waveNum}">${ordinalLabel(a.hitNum)}</span>`
                                : "";
                            return `
                                <div class="bp-target-cell">
                                    ${hitTag}
                                    <span class="bp-rank-tag enemy">#${a.target.rank}</span>
                                    <span class="bp-player-name" title="${escapeHtml(a.target.name)}">${escapeHtml(a.target.name)}</span>
                                    <span class="bp-mobile-hit-meta">
                                        <span class="war-wr-badge ${tierClass}">${formatWinRate(a.winRate, 1)}</span>
                                        <span class="bp-pts-pill">+${a.points} pts</span>
                                    </span>
                                </div>`;
                        }).join("") + `</div>`;

                    wrPtsHtml = `<div style="display:flex; flex-direction:column; gap:5px;">` +
                        plan.assignments.map((a) => {
                            const tierClass = a.winRate >= 85 ? "wr-high" : (a.winRate >= 70 ? "wr-mid" : "wr-low");
                            return `
                                <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                                    <span class="war-wr-badge ${tierClass}">${formatWinRate(a.winRate, 1)}</span>
                                    <span class="bp-pts-pill">+${a.points} pts</span>
                                </div>`;
                        }).join("") + `</div>`;
                } else if (plan.outOfTickets) {
                    targetHtml = `
                        <div style="display:flex; flex-direction:column; gap:2px;">
                            <span class="bp-cleanup-badge" style="color:#f87171; border-color:rgba(248,113,113,0.35);">Out of Tickets (0/5 left)</span>
                            ${plan.bestTarget ? `<span class="bp-bottleneck-note">Exhausted in earlier reset(s)</span>` : ""}
                        </div>`;
                } else if (plan.bestTarget) {
                    targetHtml = `
                        <div style="display:flex; flex-direction:column; gap:2px;">
                            <span class="bp-cleanup-badge">Reserve</span>
                            <span class="bp-bottleneck-note">Best: #${plan.bestTarget.rank} ${escapeHtml(plan.bestTarget.name)} (${formatWinRate(plan.bestTarget.winRate, 1)})</span>
                        </div>`;
                } else {
                    targetHtml = `<span class="bp-cleanup-badge">Reserve</span>`;
                }

                let otherTargetsHtml = "";
                if (plan.outOfTickets) {
                    otherTargetsHtml = `<span class="bp-bottleneck-note">No tickets remaining</span>`;
                } else if (plan.otherTargets.length === 0) {
                    otherTargetsHtml = `<span class="bp-bottleneck-note">None ≥${solution.minWR}%</span>`;
                } else {
                    const topChips = plan.otherTargets.slice(0, 3).map((ot) => {
                        const oWr = formatWinRate(ot.winRate, 0);
                        return `<span class="bp-flex-chip"${ot.isTight ? tightChipStyle : ""} title="${escapeHtml(formatOtherTargetTitle(ot))}">#${ot.rank} ${escapeHtml(ot.name)} (${oWr})</span>`;
                    }).join("");

                    const remaining = plan.otherTargets.slice(3);
                    const hasTightRemaining = remaining.some((ot) => ot.isTight);
                    const moreChip = remaining.length > 0
                        ? `<span class="bp-flex-chip"${hasTightRemaining ? tightChipStyle : ""} title="${escapeHtml(remaining.map(formatOtherTargetTitle).join("\n"))}">+${remaining.length} more</span>`
                        : "";

                    otherTargetsHtml = `
                        <div class="bp-flex-wrap">
                            ${topChips}
                            ${moreChip}
                        </div>`;
                }

                return `
                    <tr class="${rowClass}" style="${plan.outOfTickets ? "opacity: 0.62;" : ""}">
                        <td data-label="Attacker">
                            <div class="bp-attacker-cell">
                                <span class="bp-rank-tag">#${plan.rank}</span>
                                <div class="bp-name-stack">
                                    <span class="bp-player-name" title="${escapeHtml(plan.name)}">${escapeHtml(plan.name)}</span>
                                    <span class="bp-player-power">${formatPower(plan.power)} • <span style="color:${ticketColor};">${ticketText}</span></span>
                                </div>
                            </div>
                        </td>
                        <td data-label="Primary Target">${targetHtml}</td>
                        <td data-label="Win % & Pts">${wrPtsHtml}</td>
                        <td data-label="Other Targets">${otherTargetsHtml}</td>
                    </tr>`;
            }).join("");
        }

        const statsEl = document.getElementById("bp_solver_stats");
        if (statsEl) {
            statsEl.textContent = "";
            statsEl.style.display = "none";
        }
    }

    // ==========================================
    // 5. CACHE INVALIDATION & LISTENERS
    // ==========================================

    window.onWarCacheCleared = function () {
        battlePlanState.lastMatrixMeta = null;
    };

    window.addEventListener("resize", () => {
        const bpModal = document.getElementById("war_battle_plan_modal");
        if (bpModal && bpModal.style.display !== "none") {
            setupBattlePlanModalLayout(battlePlanState.minWinRate);
        }
    });
})();