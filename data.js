// ==========================================
// data.js — Game Constants & WASM Loader
// ==========================================

let V = null;
const wasmImportObject = {
    env: {
        abort: function(m, f, l, c) { console.error("V_Err at: " + l); }
    }
};

// ==========================================
// 1. WEAPON DATABASE & TIERS
// ==========================================
const weaponTiers = {
    "skin_ranged": "Skin (Ranged)", "skin_melee": "Skin (Melee)",
    "divine": "Divine", "underworld": "Underworld", "quantum": "Quantum",
    "multiverse": "Multiverse", "interstellar": "Interstellar", "space": "Space", "modern": "Modern",
    "early_modern": "Early Modern", "medieval": "Medieval", "primitive": "Primitive"
};

const weaponsByTier = {
    "primitive": ["blowgun", "rock", "slinger", "axe", "bone", "branch", "club"],
    "medieval": ["bow", "tomahawk", "katana", "scythe", "spear_shield", "sword_shield", "war_hammer"],
    "early_modern": ["crossbow", "dual_pistols", "musket", "executioner", "pirate_sword", "rapier"],
    "modern": ["ak", "m4", "sniper", "uzi", "baton", "knuckle_duster", "riot_shield", "wrench"],
    "space": ["blaster", "space_gun", "space_pistol", "robot_sword", "saber"],
    "interstellar": ["ionic_blaster", "plasma_rifle", "ray_gun", "double_saber", "isobaric_cutter", "light_shield"],
    "multiverse": ["virtual_bow", "virtual_gun", "cutlass", "spearsh", "trident", "virtual_sword"],
    "quantum": ["quantum_bow", "quantum_gun", "quantum_staff", "quantum_hammer", "quantum_spear", "quantum_sword"],
    "underworld": ["abyssal_fork", "infernal_trident", "doom_mace", "scimitar", "soulpiercer"],
    "divine": ["divine_staff", "staff_of_wisdom", "angelic_pitchfork", "dragon_dagger", "serpent_sword", "siren_song"],

    "skin_ranged": [
        "druid_ranged", "clover_ranged", "flower_ranged", "clown_ranged", "millionaire_ranged",
        "baseball_ranged", "pipe_ranged", "eagle_ranged", "skateboard_ranged", "cat_ranged",
        "mushroom_ranged", "shark_ranged", "boxer_ranged", "anubis_ranged", "shadow_ranged",
        "magma_ranged", "chef_ranged", "cube_ranged", "demon_ranged", "king_ranged",
        "knight_ranged", "reaper_ranged", "skeleton_ranged", "mummy_ranged", "warden_ranged",
        "umbral_ranged", "faemoth_ranged", "snowboard_ranged", "snowman_ranged", "santa_ranged"
    ],
    "skin_melee": [
        "druid_melee", "clover_melee", "flower_melee", "clown_melee", "millionaire_melee",
        "baseball_melee", "pipe_melee", "eagle_melee", "skateboard_melee", "cat_melee",
        "mushroom_melee", "shark_melee", "boxer_melee", "anubis_melee", "shadow_melee",
        "magma_melee", "chef_melee", "cube_melee", "demon_melee", "king_melee",
        "knight_melee", "reaper_melee", "skeleton_melee", "mummy_melee", "warden_melee",
        "umbral_melee", "faemoth_melee", "snowboard_melee", "snowman_melee", "santa_melee"
    ]
};

const weaponIds = {
    // RANGED WEAPONS (IDs 0-99)
    "blowgun": 0, "rock": 1, "slinger": 2, "bow": 3, "tomahawk": 4,
    "crossbow": 5, "dual_pistols": 6, "musket": 7, "ak": 8, "m4": 9,
    "sniper": 10, "uzi": 11, "blaster": 12, "space_gun": 13, "space_pistol": 14,
    "ionic_blaster": 15, "plasma_rifle": 16, "ray_gun": 17, "virtual_bow": 18, "virtual_gun": 19,
    "quantum_bow": 20, "quantum_gun": 21, "quantum_staff": 22, "abyssal_fork": 23, "infernal_trident": 24,
    "divine_staff": 25, "staff_of_wisdom": 26,
    "druid_ranged": 51, "clover_ranged": 52, "flower_ranged": 53, "clown_ranged": 54, "millionaire_ranged": 55,
    "baseball_ranged": 56, "pipe_ranged": 57, "eagle_ranged": 58, "skateboard_ranged": 59, "cat_ranged": 60,
    "mushroom_ranged": 61, "shark_ranged": 62, "boxer_ranged": 63, "anubis_ranged": 64, "shadow_ranged": 65,
    "magma_ranged": 66, "chef_ranged": 67, "cube_ranged": 68, "demon_ranged": 69, "king_ranged": 70,
    "knight_ranged": 71, "reaper_ranged": 72, "skeleton_ranged": 73, "mummy_ranged": 74, "warden_ranged": 75,
    "umbral_ranged": 76, "faemoth_ranged": 77, "snowboard_ranged": 78, "snowman_ranged": 79, "santa_ranged": 80,

    // MELEE WEAPONS (IDs 100+)
    "axe": 100, "bone": 101, "branch": 102, "club": 103, "katana": 104,
    "scythe": 105, "spear_shield": 106, "sword_shield": 107, "war_hammer": 108, "executioner": 109,
    "pirate_sword": 110, "rapier": 111, "baton": 112, "knuckle_duster": 113, "riot_shield": 114,
    "wrench": 115, "robot_sword": 116, "saber": 117, "double_saber": 118, "isobaric_cutter": 119,
    "light_shield": 120, "cutlass": 121, "spearsh": 122, "trident": 123, "virtual_sword": 124,
    "quantum_hammer": 125, "quantum_spear": 126, "quantum_sword": 127, "doom_mace": 128, "scimitar": 129,
    "soulpiercer": 130, "angelic_pitchfork": 131, "dragon_dagger": 132, "serpent_sword": 133, "siren_song": 134,
    "druid_melee": 151, "clover_melee": 152, "flower_melee": 153, "clown_melee": 154, "millionaire_melee": 155,
    "baseball_melee": 156, "pipe_melee": 157, "eagle_melee": 158, "skateboard_melee": 159, "cat_melee": 160,
    "mushroom_melee": 161, "shark_melee": 162, "boxer_melee": 163, "anubis_melee": 164, "shadow_melee": 165,
    "magma_melee": 166, "chef_melee": 167, "cube_melee": 168, "demon_melee": 169, "king_melee": 170,
    "knight_melee": 171, "reaper_melee": 172, "skeleton_melee": 173, "mummy_melee": 174, "warden_melee": 175,
    "umbral_melee": 176, "faemoth_melee": 177, "snowboard_melee": 178, "snowman_melee": 179, "santa_melee": 180
};

// Auto-generates Melee/Ranged tags based on the ID numbers above
const weaponMetadata = {};
for (let k in weaponIds) {
    weaponMetadata[k] = { type: weaponIds[k] >= 100 ? "melee" : "ranged" };
}

const weaponIcons = {
    // Primitive
    blowgun: "PrimitiveBlowgun.png",
    rock: "PrimitiveRock.png",
    slinger: "PrimitiveSlinger.png",
    axe: "PrimitiveAxe.png",
    bone: "PrimitiveBone.png",
    branch: "PrimitiveBranch.png",
    club: "PrimitiveClub.png",

    // Medieval
    bow: "MedievalBow.png",
    tomahawk: "MedievalTomahawk.png",
    katana: "MedievalKatana.png",
    scythe: "MedievalScythe.png",
    spear_shield: "MedievalSpearShd.png",
    sword_shield: "MedievalSwdShd.png",
    war_hammer: "MedievalWarHammer.png",

    // Early Modern
    crossbow: "EarlyModernCrossbow.png",
    dual_pistols: "EarlyModernDualPistols.png",
    musket: "EarlyModernMusket.png",
    executioner: "EarlyModernExecutioner.png",
    pirate_sword: "EarlyModernPirateSwd.png",
    rapier: "EarlyModernRapier.png",

    // Modern
    ak: "ModernAK.png",
    m4: "ModernM4.png",
    sniper: "ModernSniper.png",
    uzi: "ModernUzi.png",
    baton: "ModernBaton.png",
    knuckle_duster: "ModernKnuckle.png",
    riot_shield: "ModernRiot.png",
    wrench: "ModernWrench.png",

    // Space
    blaster: "SpaceBlaster.png",
    space_gun: "SpaceGun.png",
    space_pistol: "SpacePistol.png",
    robot_sword: "SpaceRobot.png",
    saber: "SpaceSaber.png",

    // Interstellar
    ionic_blaster: "InterstellarIonic.png",
    plasma_rifle: "InterstellarPlasma.png",
    ray_gun: "InterstellarRaygun.png",
    double_saber: "InterstellarDouble.png",
    isobaric_cutter: "InterstellarIsobaric.png",
    light_shield: "InterstellarLightShield.png",

    // Multiverse
    virtual_bow: "MultiverseBow.png",
    virtual_gun: "MultiverseGun.png",
    cutlass: "MultiverseCutlass.png",
    spearsh: "MultiverseSpearsh.png",
    trident: "MultiverseTrident.png",
    virtual_sword: "MultiverseSword.png",

    // Quantum
    quantum_bow: "QuantumBow.png",
    quantum_gun: "QuantumGun.png",
    quantum_staff: "QuantumStaff.png",
    quantum_hammer: "QuantumHammer.png",
    quantum_spear: "QuantumSpear.png",
    quantum_sword: "QuantumSwdShield.png",

    // Underworld
    abyssal_fork: "UWAbyssal.png",
    infernal_trident: "UWInfernal.png",
    doom_mace: "UWDoom.png",
    scimitar: "UWScimitar.png",
    soulpiercer: "UWSoulpiercer.png",

    // Divine
    divine_staff: "DivineStaff.png",
    staff_of_wisdom: "DivineSoW.png",
    angelic_pitchfork: "DivineAngelic.png",
    dragon_dagger: "DivineDragon.png",
    serpent_sword: "DivineSerpent.png",
    siren_song: "DivineSiren.png",

    // Skins (Ranged & Melee share the same skin icon)
    druid_ranged: "SkinDruid.png",             druid_melee: "SkinDruid.png",
    clover_ranged: "SkinClover.png",           clover_melee: "SkinClover.png",
    flower_ranged: "SkinFlower.png",           flower_melee: "SkinFlower.png",
    clown_ranged: "SkinClown.png",             clown_melee: "SkinClown.png",
    millionaire_ranged: "SkinMillionaire.png", millionaire_melee: "SkinMillionaire.png",
    baseball_ranged: "SkinBaseball.png",       baseball_melee: "SkinBaseball.png",
    pipe_ranged: "SkinPipe.png",               pipe_melee: "SkinPipe.png",
    eagle_ranged: "SkinEagle.png",             eagle_melee: "SkinEagle.png",
    skateboard_ranged: "SkinSkateboard.png",   skateboard_melee: "SkinSkateboard.png",
    cat_ranged: "SkinCat.png",                 cat_melee: "SkinCat.png",
    mushroom_ranged: "SkinMushroom.png",       mushroom_melee: "SkinMushroom.png",
    shark_ranged: "SkinShark.png",             shark_melee: "SkinShark.png",
    boxer_ranged: "SkinBoxer.png",             boxer_melee: "SkinBoxer.png",
    anubis_ranged: "SkinAnubis.png",           anubis_melee: "SkinAnubis.png",
    shadow_ranged: "SkinShadow.png",           shadow_melee: "SkinShadow.png",
    magma_ranged: "SkinMagma.png",             magma_melee: "SkinMagma.png",
    chef_ranged: "SkinChef.png",               chef_melee: "SkinChef.png",
    cube_ranged: "SkinCube.png",               cube_melee: "SkinCube.png",
    demon_ranged: "SkinDemon.png",             demon_melee: "SkinDemon.png",
    king_ranged: "SkinKing.png",               king_melee: "SkinKing.png",
    knight_ranged: "SkinKnight.png",           knight_melee: "SkinKnight.png",
    reaper_ranged: "SkinReaper.png",           reaper_melee: "SkinReaper.png",
    skeleton_ranged: "SkinSkeleton.png",       skeleton_melee: "SkinSkeleton.png",
    mummy_ranged: "SkinMummy.png",             mummy_melee: "SkinMummy.png",
    warden_ranged: "SkinWarden.png",           warden_melee: "SkinWarden.png",
    umbral_ranged: "SkinUmbral.png",           umbral_melee: "SkinUmbral.png",
    faemoth_ranged: "SkinFaemoth.png",         faemoth_melee: "SkinFaemoth.png",
    snowboard_ranged: "SkinSnowboard.png",     snowboard_melee: "SkinSnowboard.png",
    snowman_ranged: "SkinSnowman.png",          snowman_melee: "SkinSnowman.png",
    santa_ranged: "SkinSanta.png",             santa_melee: "SkinSanta.png",
};

// ==========================================
// 2. SKILL DATABASE & DEFAULTS
// ==========================================
const skillData = {
    none:             { wasmId: 0,  nm: 'None',             type: 'none' },
    death_laser:      { wasmId: 26, nm: 'Death Laser',      type: 'dmg',  cd: 12.2, hasDmg: true, hitDmg: (dmg) => dmg * 0.125 },
    giant_forge:      { wasmId: 25, nm: 'Giant Forge',      type: 'dmg',  cd: 10.2, hasDmg: true },
    eternal_leaves:   { wasmId: 27, nm: 'Eternal Leaves',   type: 'dmg',  cd: 8.2,  hasDmg: true },
    stomp:            { wasmId: 24, nm: 'Stomp',            type: 'dmg',  cd: 10.2, hasDmg: true, hitDmg: (dmg, k) => k === 0 ? dmg * 0.4 : dmg * 0.2 },
    firing_squad:     { wasmId: 23, nm: 'Firing Squad',     type: 'dmg',  cd: 7.2,  hasDmg: true },
    infinite_renewal: { wasmId: 22, nm: 'Infinite Renewal', type: 'buff', cd: 10.1, hasDmg: true,  hasHp: true },
    falling_blades:   { wasmId: 19, nm: 'Falling Blades',   type: 'dmg',  cd: 10.2, hasDmg: true },
    barrel_roll:      { wasmId: 21, nm: 'Barrel Roll',      type: 'dmg',  cd: 6.2,  hasDmg: true },
    ghost_rush:       { wasmId: 20, nm: 'Ghost Rush',       type: 'dmg',  cd: 7.2,  hasDmg: true },
    hm:               { wasmId: 1,  nm: 'Higher Morale',    type: 'buff', cd: 8.1,  hasDmg: true,  hasHp: true },
    strafe:           { wasmId: 2,  nm: 'Strafe Run',       type: 'dmg',  cd: 10.2, hasDmg: true },
    drone:            { wasmId: 3,  nm: 'Drone',            type: 'dmg',  cd: 8.1,  hasDmg: true, customPhysics: true },
    stampede:         { wasmId: 4,  nm: 'Stampede',         type: 'dmg',  cd: 20.2, hasDmg: true },
    worm:             { wasmId: 5,  nm: 'Worm',             type: 'dmg',  cd: 8.2,  hasDmg: true },
    lightning:        { wasmId: 6,  nm: 'Lightning',        type: 'dmg',  cd: 3.2,  hasDmg: true },
    morale:           { wasmId: 7,  nm: 'Morale',           type: 'buff', cd: 8.1,  hasDmg: true,  hasHp: true },
    bomb:             { wasmId: 9,  nm: 'Bomb',             type: 'dmg',  cd: 6.2,  hasDmg: true },
    meteor:           { wasmId: 8,  nm: 'Meteor',           type: 'dmg',  cd: 9.2,  hasDmg: true },
    buff:             { wasmId: 11, nm: 'Buff',             type: 'buff', cd: 8.1,  hasDmg: true,  hasHp: true },
    arrow_rain:       { wasmId: 12, nm: 'Arrow Rain',       type: 'dmg',  cd: 10.2, hasDmg: true, hitDmg: (dmg) => dmg / 15 },
    thorns:           { wasmId: 10, nm: 'Thorns',           type: 'dmg',  cd: 5.2,  hasDmg: true },
    berserk:          { wasmId: 14, nm: 'Berserk',          type: 'buff', cd: 8.1,  hasDmg: true,  hasHp: false },
    shuriken:         { wasmId: 13, nm: 'Shuriken',         type: 'dmg',  cd: 4.2,  hasDmg: true },
    cannon:           { wasmId: 15, nm: 'Cannon',           type: 'dmg',  cd: 5.2,  hasDmg: true, hitLabel: 'Bomb' },
    meat:             { wasmId: 16, nm: 'Meat',             type: 'buff', cd: 8.1,  hasDmg: false, hasHp: true },
    arrow:            { wasmId: 17, nm: 'Arrow',            type: 'dmg',  cd: 7.2,  hasDmg: true },
    shout:            { wasmId: 18, nm: 'Shout',            type: 'dmg',  cd: 6.2,  hasDmg: true }
};

const SKILL_HIT_COUNTS = {
    strafe: 3, drone: 10, stampede: 2, worm: 1, lightning: 5, meteor: 5,
    bomb: 1, thorns: 3, arrow_rain: 10, shuriken: 5, cannon: 3, arrow: 3,
    shout: 8, falling_blades: 3, ghost_rush: 3, barrel_roll: 3, firing_squad: 12,
    stomp: 4, giant_forge: 1, death_laser: 8, eternal_leaves: 8
};

const SKILL_BUFF_DURATIONS = {
    hm: 8.1, infinite_renewal: 8.1, buff: 10.1, morale: 10.1, meat: 10.1
};

// Derived views for backward compatibility with util.js, profiles.js, sim.js, and war.js
const skillDefinitions = Object.entries(skillData).map(([id, s]) => ({ id, nm: s.nm }));
const skillIds = Object.fromEntries(Object.entries(skillData).map(([id, s]) => [id, s.wasmId]));
const defaultSkillCooldowns = Object.fromEntries(
    Object.entries(skillData).filter(([, s]) => s.cd !== undefined).map(([id, s]) => [id, s.cd])
);

// ==========================================
// 3. WEBASSEMBLY INITIALIZATION
// ==========================================
fetch('vault.wasm')
    .then(res => { if (!res.ok) throw new Error("V_404"); return res.arrayBuffer(); })
    .then(b => WebAssembly.instantiate(b, wasmImportObject))
    .then(r => {
        V = r.instance.exports;
        if (typeof V.iV === 'function') V.iV(4.0, 7.77, 2.5);
        console.log("V_Secured");
        if (typeof updateAttackTimings === 'function') updateAttackTimings();
        if (typeof window.refreshWarView === 'function') window.refreshWarView();
    })
    .catch(err => { console.error("V_Fail:", err); });