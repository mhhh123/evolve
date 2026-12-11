import { global, seededRandom } from '../vars.js';
import { loc } from '../locale.js';
import { messageQueue, modRes } from '../functions.js';
import {
    rollSpiritForTier,
    spiritLabel,
    spiritDescribe,
    spiritEffectStats,
    aggregateSpiritEffects,
    spiritCodexRows
} from './spirits.js';
import { aggregateRelicMods } from './relicMods.js';

export const EQUIP_TIERS = 6;
export const EQUIP_SYNTH_COUNT = 3;
export const EQUIP_SYNTH_TIER_UP_CHANCE = 0.15;
export const EQUIP_SLOT_COUNT = 6;

export const TIER_RESOURCE = {
    1: 'Stone',
    2: 'Iron',
    3: 'Steel',
    4: 'Titanium',
    5: 'Elerium',
    6: 'Infernite'
};

const TIER_RESOURCE_BASE = {
    1: 250,
    2: 800,
    3: 2500,
    4: 8000,
    5: 24000,
    6: 60000
};

/** 遗物栏位按时代逐个解锁（无武器/护甲等部位之分）。 */
const SLOT_UNLOCK_RULES = [
    { index: 0, test(){ return techLevel('primitive') >= 2; } },
    { index: 1, test(){ return techLevel('currency') >= 1; } },
    { index: 2, test(){ return techLevel('high_tech') >= 1; } },
    { index: 3, test(){ return techLevel('world_government') >= 1 || techLevel('space') >= 1; } },
    { index: 4, test(){ return techLevel('genetics') >= 1 || techLevel('marvel') >= 1; } },
    { index: 5, test(){ return techLevel('interstellar') >= 1 || techLevel('mausoleum') >= 1; } }
];

const LEGACY_SLOT_ORDER = ['weapon', 'armor', 'helm', 'boots', 'relic', 'charm'];

function techLevel(techId){
    return (global.tech && global.tech[techId]) || 0;
}

function safeQueue(msg, color, tags){
    try {
        messageQueue(msg, color || 'info', false, tags || ['progress']);
    }
    catch (err){
        try {
            messageQueue(msg, color || 'info', false, ['progress']);
        }
        catch (ignore){}
    }
}

/** 各等阶专属外形池（掉落在该等阶时只从本池随机，重铸同理）。 */
const TEMPLATES_BY_TIER = {
    1: ['bead', 'pouch', 'idol', 'ring', 'chime', 'glyph'],
    2: ['lamp', 'seal', 'shard', 'sandals', 'mask', 'spire'],
    3: ['codex', 'prism', 'mail', 'greaves', 'echo', 'obelisk'],
    4: ['star', 'core', 'plate', 'visor', 'sigil', 'comet'],
    5: ['crown', 'cannon', 'shell', 'treads', 'blade', 'nexus'],
    6: ['spear', 'rift', 'void_lens', 'asters', 'codex', 'prism']
};

const SET_PIECE_THRESHOLDS = [2, 3];

/** 魔改强度：对齐本服特质/特权档的体感倍率 */
const EQUIP_AFFIX_POWER = 3;
const EQUIP_SET_BONUS_MULT = 2;
const EQUIP_ENHANCE_PROD = 0.014;
const EQUIP_ENHANCE_LEVEL_SCALE = 0.15;

const AFFIX_CORE = ['prod', 'know', 'loot', 'survive'];
const AFFIX_EPIC = ['meld', 'rite', 'legion', 'haste'];
const AFFIX_TYPES = AFFIX_CORE.concat(AFFIX_EPIC);

const DUST_SHOP = {
    strengthen: { dust: 35, grant: 'strengthenStone', amount: 1 },
    reforge: { dust: 70, grant: 'reforgeStone', amount: 1 },
    bundle: { dust: 200, grant: 'strengthenStone', amount: 5, extra: { reforgeStone: 1 } },
    ward: { dust: 50, grant: 'wardCharm', amount: 1 }
};

/**
 * 套装按遗物等阶分 band，仅 2 / 3 件套（不设计 6 件套，避免栏位全解锁才毕业）。
 * 穿戴计数只看 setId；掉落时 setId 只会滚出与遗物等阶匹配的套装。
 */
export const RELIC_SETS = {
    clay: {
        itemTierMin: 1, itemTierMax: 2, thresholds: SET_PIECE_THRESHOLDS,
        tiers: { 2: { prod: 0.01 }, 3: { prod: 0.015, survive: 0.01 } }
    },
    moss: {
        itemTierMin: 1, itemTierMax: 2, thresholds: SET_PIECE_THRESHOLDS,
        tiers: { 2: { loot: 0.014 }, 3: { loot: 0.022, prod: 0.008 } }
    },
    hearth: {
        itemTierMin: 1, itemTierMax: 2, thresholds: SET_PIECE_THRESHOLDS,
        tiers: { 2: { know: 0.012 }, 3: { know: 0.018, prod: 0.008 } }
    },
    trail: {
        itemTierMin: 1, itemTierMax: 2, thresholds: SET_PIECE_THRESHOLDS,
        tiers: { 2: { survive: 0.012 }, 3: { survive: 0.018, loot: 0.01 } }
    },
    forge: {
        itemTierMin: 3, itemTierMax: 4, thresholds: SET_PIECE_THRESHOLDS,
        tiers: { 2: { prod: 0.014 }, 3: { prod: 0.02, know: 0.01 } }
    },
    cipher: {
        itemTierMin: 3, itemTierMax: 4, thresholds: SET_PIECE_THRESHOLDS,
        tiers: { 2: { know: 0.016 }, 3: { know: 0.024, loot: 0.012 } }
    },
    bastion: {
        itemTierMin: 3, itemTierMax: 4, thresholds: SET_PIECE_THRESHOLDS,
        tiers: { 2: { survive: 0.014 }, 3: { survive: 0.02, prod: 0.012 } }
    },
    harvest: {
        itemTierMin: 3, itemTierMax: 4, thresholds: SET_PIECE_THRESHOLDS,
        tiers: { 2: { loot: 0.02 }, 3: { loot: 0.028, survive: 0.01 } }
    },
    stellar: {
        itemTierMin: 5, itemTierMax: 6, thresholds: SET_PIECE_THRESHOLDS,
        tiers: { 2: { prod: 0.016, know: 0.01 }, 3: { prod: 0.024, know: 0.016, survive: 0.01 } }
    },
    void: {
        itemTierMin: 5, itemTierMax: 6, thresholds: SET_PIECE_THRESHOLDS,
        tiers: { 2: { know: 0.018, loot: 0.012 }, 3: { know: 0.028, loot: 0.02, prod: 0.01 } }
    },
    solar: {
        itemTierMin: 5, itemTierMax: 6, thresholds: SET_PIECE_THRESHOLDS,
        tiers: { 2: { prod: 0.018, know: 0.008 }, 3: { prod: 0.026, know: 0.015, survive: 0.012 } }
    },
    quantum: {
        itemTierMin: 5, itemTierMax: 6, thresholds: SET_PIECE_THRESHOLDS,
        tiers: { 2: { loot: 0.022, prod: 0.01 }, 3: { loot: 0.032, prod: 0.014, know: 0.012 } }
    }
};

const SET_IDS = Object.keys(RELIC_SETS);

function setValidForItemTier(setId, tier){
    let def = RELIC_SETS[setId];
    if (!def){
        return false;
    }
    return tier >= def.itemTierMin && tier <= def.itemTierMax;
}

export function setsForItemTier(tier){
    tier = Math.max(1, Math.min(EQUIP_TIERS, tier || 1));
    return SET_IDS.filter(function(id){
        return setValidForItemTier(id, tier);
    });
}

function normalizeItem(item){
    if (item && item.slot){
        delete item.slot;
    }
    if (item && (!item.setId || !setValidForItemTier(item.setId, item.tier || 1))){
        item.setId = rollSetId(item.tier || 1);
    }
    if (item && item.templateId){
        let pool = TEMPLATES_BY_TIER[item.tier || 1];
        if (pool && pool.indexOf(item.templateId) === -1){
            item.templateId = pickTemplateId(item.tier || 1);
        }
    }
    if (item && !item.templateId){
        item.templateId = pickTemplateId(item.tier || 1);
    }
    if (item && !item.affixes){
        item.affixes = rollAffixes(item.tier || 1);
    }
    if (item && !item.affixLock){
        item.affixLock = [];
    }
    if (item && !Array.isArray(item.engraving)){
        item.engraving = [];
    }
    if (item && typeof item.awakened !== 'boolean'){
        item.awakened = false;
    }
    if (item && item.spiritId){
        noteSpiritDiscovery(item.spiritId);
    }
    return item;
}

export function rollSetId(tier){
    let pool = setsForItemTier(tier);
    if (!pool.length){
        pool = SET_IDS.slice();
    }
    return pool[Math.floor(rand() * pool.length)];
}

export function setLabel(setId){
    return loc(`equip_set_${setId}`);
}

function affixPoolForTier(tier){
    if (tier >= 3){
        return AFFIX_TYPES;
    }
    return AFFIX_CORE;
}

export function rollAffixes(tier){
    let count = 2;
    if (tier <= 1){ count = 1; }
    if (tier >= 4){ count = 3; }
    if (tier >= 6 && rand() < 0.55){ count = 4; }
    let pool = affixPoolForTier(tier);
    let out = [];
    let used = {};
    let tries = 0;
    while (out.length < count && tries < 20){
        tries++;
        let key = pool[Math.floor(rand() * pool.length)];
        if (used[key]){
            continue;
        }
        used[key] = true;
        out.push({ key: key, val: affixRollValue(key, tier) });
    }
    return out;
}

function affixRollValue(key, tier){
    let scale = EQUIP_AFFIX_POWER;
    switch (key){
        case 'prod':
            return +(0.004 * tier * (0.85 + rand() * 0.35) * scale).toFixed(4);
        case 'know':
            return +(0.0035 * tier * (0.9 + rand() * 0.25) * scale).toFixed(4);
        case 'loot':
            return +(0.018 * tier * (0.85 + rand() * 0.3) * scale).toFixed(4);
        case 'survive':
            return +(0.012 * tier * (0.8 + rand() * 0.35) * scale).toFixed(4);
        case 'meld':
            return +(0.009 * tier * (0.85 + rand() * 0.3) * scale).toFixed(4);
        case 'rite':
            return +(0.007 * tier * (0.8 + rand() * 0.35) * scale).toFixed(4);
        case 'legion':
            return +(0.005 * tier * (0.85 + rand() * 0.25) * scale).toFixed(4);
        case 'haste':
            return +(0.011 * tier * (0.8 + rand() * 0.3) * scale).toFixed(4);
        default:
            return +(0.01 * scale).toFixed(4);
    }
}

const AFFIX_TAGS = {
    prod: '工业', know: '学识', loot: '探索', survive: '守护',
    meld: '锻造', rite: '合成', legion: '军团', haste: '远征'
};

const AFFIX_COMBOS = [
    { a: 'prod', b: 'know', target: 'prod', rate: 0.03, label: '工业 × 学识：生产词缀额外 +3%' },
    { a: 'loot', b: 'survive', target: 'loot', rate: 0.04, label: '探索 × 守护：寻获词缀额外 +4%' },
    { a: 'meld', b: 'rite', target: 'rite', rate: 0.05, label: '锻造 × 合成：合成词缀额外 +5%' },
    { a: 'haste', b: 'legion', target: 'haste', rate: 0.05, label: '远征 × 军团：远征词缀额外 +5%' }
];

export function affixTagLabel(key){
    return AFFIX_TAGS[key] || '通用';
}

export function formatAffixLine(affix){
    let pct = (affix.val * 100).toFixed(2);
    return loc(`equip_affix_${affix.key}`, [pct]);
}

export function itemAffixLines(item){
    if (!item || !item.affixes){
        return [];
    }
    return item.affixes.map(formatAffixLine);
}

/** 出征档位：扫荡 / 标准 / 攻坚（取代旧「深度探索」勾选）。 */
export const EXPEDITION_MODES = ['sweep', 'standard', 'assault'];

const MODE_PARAMS = {
    sweep: {
        soldierMult: 1,
        durationMult: 0.62,
        lossMult: 0.72,
        lootMult: 0.78,
        tierUpBonus: 0,
        extraRollChance: 0
    },
    standard: {
        soldierMult: 1,
        durationMult: 1,
        lossMult: 1,
        lootMult: 1,
        tierUpBonus: 0,
        extraRollChance: 0
    },
    assault: {
        soldierMult: 1.3,
        durationMult: 1.52,
        lossMult: 1.16,
        lootMult: 1.14,
        tierUpBonus: 0.12,
        extraRollChance: 0.24
    }
};

/** 每日轮换的副本「突变」（按游戏内 tdays）。 */
const DAILY_MUTATIONS = [
    { id: 'plunder', lootMult: 1.12, lossMult: 1 },
    { id: 'truce', lootMult: 0.92, lossMult: 0.82 },
    { id: 'haunted', lootMult: 1.05, lossMult: 1.08, eventBonus: 0.12 },
    { id: 'rich_vein', lootMult: 1.08, lossMult: 1.04, matBias: 0.15 },
    { id: 'stable_rift', lootMult: 1.1, lossMult: 1, extraRoll: 0.08 },
    { id: 'scout_moon', lootMult: 0.95, lossMult: 0.88 },
    { id: 'war_drum', lootMult: 1.06, lossMult: 1.14, assaultLoot: 0.06 }
];

const FAM_MILESTONES = [5, 15, 40];

/** 单次出征随机词缀（10）。 */
const RUN_AFFIX_POOL = [
    { id: 'wealthy', lootMult: 1.14, lossMult: 1.04 },
    { id: 'barren', lootMult: 0.87, lossMult: 0.88 },
    { id: 'brutal', lootMult: 1.1, lossMult: 1.2 },
    { id: 'fortuned', lootMult: 1.05, extraRoll: 0.22 },
    { id: 'shielded', lootMult: 0.94, lossMult: 0.84 },
    { id: 'volatile', lootMult: 1.08, lossMult: 1.1, eventBonus: 0.12 },
    { id: 'eerie', lootMult: 1.02, lossMult: 1.06, eventBonus: 0.18 },
    { id: 'stockpile', lootMult: 0.96, matBias: 0.16 },
    { id: 'relic_tune', lootMult: 1.02, relicSkew: 0.11 },
    { id: 'hollow', lootMult: 0.9, lossMult: 0.8 }
];

const STAGE_MARKS = [
    { key: 'mid', frac: 0.34 },
    { key: 'late', frac: 0.67 }
];

export const DUNGEONS = [
    {
        id: 'scout_ruins', tier: 1, soldiers: 5, durationSec: 45,
        tags: ['mat_heavy'],
        templateBias: ['bead', 'chime', 'glyph'],
        unlock(){ return techLevel('primitive') >= 2; }
    },
    {
        id: 'iron_catacomb', tier: 2, soldiers: 12, durationSec: 90,
        tags: ['relic_heavy'],
        templateBias: ['lamp', 'seal', 'shard'],
        unlock(){ return techLevel('mining') >= 2; }
    },
    {
        id: 'steel_vault', tier: 3, soldiers: 25, durationSec: 150,
        tags: ['mat_heavy', 'landmark'],
        templateBias: ['codex', 'prism', 'obelisk'],
        unlock(){ return techLevel('titanium') >= 1 || techLevel('steel') >= 3; }
    },
    {
        id: 'orbital_wreck', tier: 4, soldiers: 40, durationSec: 240,
        tags: ['mat_heavy', 'salvage'],
        templateBias: ['star', 'core', 'comet'],
        unlock(){ return techLevel('space') >= 2; }
    },
    {
        id: 'hell_cache', tier: 5, soldiers: 60, durationSec: 360,
        tags: ['relic_heavy', 'anomaly'],
        templateBias: ['crown', 'blade', 'nexus'],
        unlock(){ return techLevel('portal') >= 1; }
    },
    {
        id: 'void_rift', tier: 6, soldiers: 80, durationSec: 480,
        tags: ['relic_heavy', 'anomaly'],
        templateBias: ['void_lens', 'asters', 'rift'],
        unlock(){ return techLevel('science') >= 12 || techLevel('ai_core') >= 1; }
    },
    {
        id: 'crystal_hollow', tier: 2, soldiers: 15, durationSec: 75,
        tags: ['landmark'],
        templateBias: ['spire', 'mask', 'sandals'],
        unlock(){ return techLevel('mine_conveyor') >= 1 || techLevel('currency') >= 3; }
    },
    {
        id: 'gene_sanctum', tier: 3, soldiers: 28, durationSec: 165,
        tags: ['relic_heavy'],
        templateBias: ['mail', 'greaves', 'echo'],
        unlock(){ return techLevel('genetics') >= 1; }
    },
    {
        id: 'eden_shore', tier: 5, soldiers: 55, durationSec: 300,
        tags: ['landmark', 'anomaly'],
        templateBias: ['crown', 'shell', 'treads'],
        unlock(){ return techLevel('eden') >= 1 || techLevel('marvel') >= 2; }
    },
    {
        id: 'quantum_tomb', tier: 6, soldiers: 95, durationSec: 540,
        tags: ['relic_heavy', 'salvage'],
        templateBias: ['spear', 'prism', 'codex'],
        unlock(){ return techLevel('high_tech') >= 12 && techLevel('supercollider') >= 1; }
    }
];

function migrateRelicSlots(){
    let e = global.equipment;
    if (!e || e._relicSlotsMigrated){
        return;
    }
    let slots = new Array(EQUIP_SLOT_COUNT).fill(null);
    if (e.equipped && !Array.isArray(e.equipped)){
        let idx = 0;
        LEGACY_SLOT_ORDER.forEach(function(key){
            if (e.equipped[key] && idx < EQUIP_SLOT_COUNT){
                slots[idx] = e.equipped[key];
                idx++;
            }
        });
    }
    else if (Array.isArray(e.equipped)){
        for (let i = 0; i < Math.min(e.equipped.length, EQUIP_SLOT_COUNT); i++){
            slots[i] = e.equipped[i];
        }
    }
    e.equipped = slots;
    if (e.bag){
        e.bag.forEach(function(it){
            delete it.slot;
        });
    }
    if (e._equipCache && !Array.isArray(e._equipCache)){
        let cache = new Array(EQUIP_SLOT_COUNT).fill(null);
        LEGACY_SLOT_ORDER.forEach(function(key, i){
            if (e._equipCache[key] && i < EQUIP_SLOT_COUNT){
                cache[i] = e._equipCache[key];
                normalizeItem(cache[i]);
            }
        });
        e._equipCache = cache;
    }
    else if (!e._equipCache){
        e._equipCache = new Array(EQUIP_SLOT_COUNT).fill(null);
    }
    e._relicSlotsMigrated = true;
    if (e.bag){
        e.bag.forEach(normalizeItem);
    }
    for (let i = 0; i < EQUIP_SLOT_COUNT; i++){
        let it = findEquippedItem(i);
        if (it){
            normalizeItem(it);
        }
    }
}

export function ensureEquipmentState(){
    let raw = global.equipment;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)){
        global.equipment = {};
    }
    let e = global.equipment;
    if (!e){
        global.equipment = e = {};
    }
    if (!e.bag){ e.bag = []; }
    if (!e.materials){
        e.materials = { strengthenStone: 0, reforgeStone: 0, dust: 0, wardCharm: 0 };
    }
    if (!e.materials.wardCharm){ e.materials.wardCharm = 0; }
    if (!e.prefs){
        e.prefs = { autoWard: false };
    }
    if (!e.autoRepeat){
        e.autoRepeat = {};
    }
    if (!e.runs){ e.runs = []; }
    if (!e.nextUid){ e.nextUid = 1; }
    if (!e.synthSelection){ e.synthSelection = []; }
    if (!e.dungeonFamiliarity){ e.dungeonFamiliarity = {}; }
    if (!e.discoveredSpirits){ e.discoveredSpirits = {}; }
    if (!Array.isArray(e.relicOrders)){ e.relicOrders = []; }
    if (typeof e.relicOrderSerial !== 'number'){ e.relicOrderSerial = 0; }
    if (typeof e.relicResearch !== 'number'){ e.relicResearch = 0; }
    if (typeof e._spiritDayTick !== 'number'){ e._spiritDayTick = -1; }
    if (!Array.isArray(e.bag)){ e.bag = []; }
    if (!Array.isArray(e.runs)){ e.runs = []; }
    if (!Array.isArray(e.synthSelection)){ e.synthSelection = []; }
    sanitizeActiveRuns(e);
    migrateRelicSlots();
    initializeRelicOrders(e);
    if (e._pendingCarryMsg){
        let carryMsg = e._pendingCarryMsg;
        delete e._pendingCarryMsg;
        safeQueue(carryMsg, 'success', ['progress']);
    }
}

function cloneCarryItem(item){
    return normalizeItem(JSON.parse(JSON.stringify(item)));
}

export function getResetCarryUid(){
    ensureEquipmentState();
    let uid = global.equipment.resetCarryUid;
    return typeof uid === 'number' && uid > 0 ? uid : null;
}

export function setResetCarryUid(uid){
    ensureEquipmentState();
    if (uid === null || uid === undefined || uid === false){
        global.equipment.resetCarryUid = null;
        return true;
    }
    if (!getItemByUid(uid)){
        return false;
    }
    global.equipment.resetCarryUid = uid;
    return true;
}

export function listRelicCarryCandidates(){
    ensureEquipmentState();
    let e = global.equipment;
    let out = [];
    let seen = new Set();
    function pushItem(it, worn){
        if (!it || seen.has(it.uid)){
            return;
        }
        seen.add(it.uid);
        normalizeItem(it);
        let label = itemDisplayName(it) + ' +' + (it.enhance || 0);
        if (worn){
            label += ' (' + loc('equip_carry_worn_tag') + ')';
        }
        out.push({ uid: it.uid, label: label });
    }
    for (let i = 0; i < EQUIP_SLOT_COUNT; i++){
        let ref = e.equipped[i];
        if (ref){
            let it = typeof ref === 'object' ? ref : getItemByUid(ref);
            pushItem(it, true);
        }
    }
    e.bag.forEach(function(it){
        pushItem(it, false);
    });
    return out;
}

/** 威望重置后只保留玩家预选的一件遗物（背包），其余装备进度清零。 */
export function pruneEquipmentAfterReset(){
    ensureEquipmentState();
    let carryUid = getResetCarryUid();
    let kept = null;
    if (carryUid){
        let src = getItemByUid(carryUid);
        if (src){
            kept = cloneCarryItem(src);
        }
    }
    let prefs = global.equipment.prefs ? Object.assign({}, global.equipment.prefs) : { autoWard: false };
    let discoveredSpirits = global.equipment.discoveredSpirits
        ? Object.assign({}, global.equipment.discoveredSpirits) : {};
    let carryMsg = null;
    if (kept){
        kept.uid = 1;
        carryMsg = loc('equip_reset_carry_done', [itemDisplayName(kept) + ' +' + (kept.enhance || 0)]);
    }
    global.equipment = {
        bag: kept ? [kept] : [],
        equipped: new Array(EQUIP_SLOT_COUNT).fill(null),
        _equipCache: new Array(EQUIP_SLOT_COUNT).fill(null),
        materials: { strengthenStone: 0, reforgeStone: 0, dust: 0, wardCharm: 0 },
        prefs: prefs,
        autoRepeat: {},
        runs: [],
        nextUid: kept ? 2 : 1,
        synthSelection: [],
        dungeonFamiliarity: {},
        discoveredSpirits: discoveredSpirits,
        resetCarryUid: null,
        _relicSlotsMigrated: true,
        _spiritDayTick: -1,
        _pendingCarryMsg: carryMsg
    };
}

function sanitizeActiveRuns(e){
    let now = Date.now();
    e.runs = e.runs.filter(function(r){
        return r && typeof r === 'object' && r.dungeonId && r.endAt;
    });
    e.runs.forEach(function(r){
        if (!r.startAt || r.startAt > r.endAt){
            let dungeon = DUNGEONS.find(function(d){ return d.id === r.dungeonId; });
            let dur = dungeon ? dungeon.durationSec * 1000 : 60000;
            r.startAt = Math.max(0, r.endAt - dur);
        }
        if (!r.stageSent || typeof r.stageSent !== 'object'){
            r.stageSent = {};
        }
        if (r.stageCasualties === undefined){
            r.stageCasualties = 0;
        }
        if (!r.soldiers || !Number.isFinite(r.soldiers)){
            r.soldiers = 1;
        }
        if (r.done === undefined || r.done === null){
            r.done = false;
        }
    });
}

export function normalizeExpeditionMode(mode, legacyDeep){
    if (mode && MODE_PARAMS[mode]){
        return mode;
    }
    if (legacyDeep){
        return 'assault';
    }
    return 'standard';
}

export function expeditionModeParams(mode){
    return MODE_PARAMS[normalizeExpeditionMode(mode)] || MODE_PARAMS.standard;
}

export function getActiveDailyMutation(){
    let day = Math.floor((global.stats && global.stats.tdays) || (global.stats && global.stats.days) || 0);
    let idx = ((day % DAILY_MUTATIONS.length) + DAILY_MUTATIONS.length) % DAILY_MUTATIONS.length;
    let mut = DAILY_MUTATIONS[idx];
    let lootMult = (mut.lootMult || 1) * wornSpiritEffects().dailyMutationLootMult;
    return {
        id: mut.id,
        title: loc(`equip_mut_${mut.id}`),
        desc: loc(`equip_mut_${mut.id}_desc`),
        lootMult: lootMult,
        lossMult: mut.lossMult || 1,
        eventBonus: mut.eventBonus || 0,
        matBias: mut.matBias || 0,
        extraRoll: mut.extraRoll || 0,
        assaultLoot: mut.assaultLoot || 0
    };
}

function familiarityClears(dungeonId){
    ensureEquipmentState();
    return global.equipment.dungeonFamiliarity[dungeonId] || 0;
}

export function familiarityLevelForDungeon(dungeonId){
    return Math.min(8, Math.floor(familiarityClears(dungeonId) / 5));
}

function familiarityLossCut(dungeonId){
    return familiarityLevelForDungeon(dungeonId) * 0.008;
}

function familiarityLootMult(dungeonId){
    return 1 + familiarityLevelForDungeon(dungeonId) * 0.026;
}

function bumpFamiliarity(dungeonId){
    ensureEquipmentState();
    let clears = familiarityClears(dungeonId) + 1 + wornSpiritEffects().familiarityBonus;
    global.equipment.dungeonFamiliarity[dungeonId] = clears;
    if (FAM_MILESTONES.indexOf(clears) !== -1){
        safeQueue(loc('equip_fam_milestone', [
            clears,
            loc(`equip_dungeon_${dungeonId}`)
        ]), 'success', ['progress', 'major_events']);
    }
}

function dungeonHasTag(dungeon, tag){
    return dungeon.tags && dungeon.tags.indexOf(tag) !== -1;
}

function dungeonTagLabels(dungeon){
    if (!dungeon.tags){
        return [];
    }
    return dungeon.tags.map(function(tag){
        return loc(`equip_tag_${tag}`);
    });
}

function affixById(affixId){
    if (!affixId){
        return {};
    }
    for (let i = 0; i < RUN_AFFIX_POOL.length; i++){
        if (RUN_AFFIX_POOL[i].id === affixId){
            return RUN_AFFIX_POOL[i];
        }
    }
    return {};
}

export function runAffixLabel(affixId){
    if (!affixId){
        return '';
    }
    return loc(`equip_run_affix_${affixId}`);
}

function rollRunAffix(mode){
    if (wornSpiritEffects().forceRunAffix){
        return RUN_AFFIX_POOL[Math.floor(rand() * RUN_AFFIX_POOL.length)].id;
    }
    if (mode === 'sweep' && rand() < 0.5){
        return null;
    }
    return RUN_AFFIX_POOL[Math.floor(rand() * RUN_AFFIX_POOL.length)].id;
}

/** 种族 / 质粒 / 知识与副本的轻量挂钩。 */
export function computeExpeditionWorldHooks(dungeon){
    let hooks = {
        lootMult: 1,
        lossCut: 0,
        stageLootMult: 1,
        eventBonus: 0,
        summaryLines: []
    };
    let plasmid = 0;
    if (global.prestige){
        if (global.race && global.race.universe === 'antimatter' && global.prestige.AntiPlasmid){
            plasmid = global.prestige.AntiPlasmid.count || 0;
        }
        else if (global.prestige.Plasmid){
            plasmid = global.prestige.Plasmid.count || 0;
        }
    }
    if (plasmid > 0){
        let bonus = Math.min(0.09, plasmid * 0.0035);
        hooks.lootMult += bonus;
        hooks.summaryLines.push(loc('equip_hook_plasmid', [+(bonus * 100).toFixed(1)]));
    }
    let knowAmt = global.resource && global.resource.Knowledge ? global.resource.Knowledge.amount : 0;
    if (knowAmt >= 20000){
        let kBonus = Math.min(0.07, Math.log10(Math.max(10, knowAmt)) * 0.01 - 0.015);
        hooks.lootMult += kBonus;
        if (dungeon && dungeon.id === 'gene_sanctum'){
            hooks.stageLootMult *= 1.35;
            hooks.lootMult += kBonus;
            hooks.summaryLines.push(loc('equip_hook_know_gene'));
        }
        else if (kBonus >= 0.02){
            hooks.summaryLines.push(loc('equip_hook_know', [+(kBonus * 100).toFixed(1)]));
        }
    }
    if (global.race){
        let scav = global.race.scavenger || 0;
        if (scav > 0 && dungeon && (dungeonHasTag(dungeon, 'salvage') || dungeonHasTag(dungeon, 'mat_heavy'))){
            hooks.lootMult += 0.05 + scav * 0.02;
            hooks.summaryLines.push(loc('equip_hook_scavenger'));
        }
        let tough = global.race.tough || 0;
        if (tough > 0 && dungeon && (dungeon.id === 'hell_cache' || dungeon.id === 'void_rift' || dungeon.id === 'quantum_tomb')){
            hooks.lossCut += 0.01 + tough * 0.004;
            hooks.summaryLines.push(loc('equip_hook_tough'));
        }
        if ((global.race.smart || global.race.curious) && dungeon && dungeon.id === 'gene_sanctum'){
            hooks.eventBonus += 0.1;
            hooks.stageLootMult += 0.2;
            hooks.summaryLines.push(loc('equip_hook_curious'));
        }
        if (global.race.creative && dungeon && dungeon.id === 'orbital_wreck'){
            hooks.lootMult += 0.04;
            hooks.summaryLines.push(loc('equip_hook_creative'));
        }
    }
    return hooks;
}

export function buildGlobalExpeditionHookLines(){
    let lines = [];
    let plasmid = 0;
    if (global.prestige){
        if (global.race && global.race.universe === 'antimatter' && global.prestige.AntiPlasmid){
            plasmid = global.prestige.AntiPlasmid.count || 0;
        }
        else if (global.prestige.Plasmid){
            plasmid = global.prestige.Plasmid.count || 0;
        }
    }
    if (plasmid > 0){
        lines.push(loc('equip_hook_plasmid', [+Math.min(9, plasmid * 0.35).toFixed(1)]));
    }
    let knowAmt = global.resource && global.resource.Knowledge ? global.resource.Knowledge.amount : 0;
    if (knowAmt >= 20000){
        lines.push(loc('equip_hook_know_generic'));
    }
    if (global.race){
        if (global.race.scavenger){
            lines.push(loc('equip_hook_scavenger_hint'));
        }
        if (global.race.tough){
            lines.push(loc('equip_hook_tough_hint'));
        }
        if (global.race.smart || global.race.curious){
            lines.push(loc('equip_hook_curious_hint'));
        }
        if (global.race.creative){
            lines.push(loc('equip_hook_creative_hint'));
        }
    }
    return lines;
}

function grantPhaseLoot(run, dungeon, phase){
    let hooks = computeExpeditionWorldHooks(dungeon);
    let tier = dungeon.tier;
    let m = global.equipment.materials;
    let mult = hooks.stageLootMult * (phase === 'late' ? 1.3 : 1);
    let parts = [];
    if (phase === 'mid'){
        let dust = Math.max(1, Math.floor(2 * tier * mult));
        m.dust += dust;
        m.strengthenStone += Math.max(1, Math.floor(tier / 2));
        parts.push(loc('equip_stage_loot_mid', [dust]));
    }
    else {
        m.dust += Math.max(1, Math.floor(3 * tier * mult));
        if (rand() < 0.24 * Math.min(1.6, mult)){
            if (tier >= 3){
                m.reforgeStone += 1;
            }
            parts.push(loc('equip_stage_loot_reforge'));
        }
        if (rand() < 0.14 * Math.min(1.5, mult)){
            let item = createItemForDungeon(tier, dungeon);
            global.equipment.bag.push(item);
            parts.push(loc('equip_stage_loot_relic', [itemDisplayName(item)]));
        }
        else {
            m.strengthenStone += 2 + Math.floor(tier / 2);
            parts.push(loc('equip_stage_loot_late'));
        }
        if (rand() < 0.28){
            let pinch = Math.max(1, Math.floor(run.soldiers * (0.02 + dungeon.tier * 0.002)));
            let cut = wornSpiritEffects().stageCasualtyCut;
            pinch = Math.max(0, Math.floor(pinch * (1 - cut)));
            run.stageCasualties = (run.stageCasualties || 0) + pinch;
            parts.push(loc('equip_stage_snag', [pinch]));
        }
    }
    if (!run.stagedLootLines){
        run.stagedLootLines = [];
    }
    run.stagedLootLines = run.stagedLootLines.concat(parts);
    safeQueue(loc('equip_stage_bundle', [parts.join(loc('uni_comma') || '、')]), 'info', ['progress', 'minor_events']);
}

function createItemForDungeon(dropTier, dungeon){
    let templateId;
    if (dungeon.templateBias && dungeon.templateBias.length && rand() < 0.52){
        templateId = dungeon.templateBias[Math.floor(rand() * dungeon.templateBias.length)];
    }
    else {
        templateId = pickTemplateId(dropTier);
    }
    return createItem(dropTier, templateId);
}

function nextItemUid(){
    ensureEquipmentState();
    return global.equipment.nextUid++;
}

function rand(){
    return seededRandom(0, 1, false);
}

export function tierLabel(tier){
    return loc(`equip_tier_${tier}`);
}

export function relicSlotLabel(index){
    return loc('equip_relic_slot', [index + 1]);
}

export function pickTemplateId(tier){
    tier = Math.max(1, Math.min(EQUIP_TIERS, tier || 1));
    let pool = TEMPLATES_BY_TIER[tier] || TEMPLATES_BY_TIER[1];
    return pool[Math.floor(rand() * pool.length)];
}

export function itemDisplayName(item){
    return loc('equip_relic_name', [
        tierLabel(item.tier),
        setLabel(item.setId || SET_IDS[0]),
        loc(`equip_tpl_${item.templateId}`)
    ]);
}

function noteSpiritDiscovery(spiritId){
    if (!spiritId){
        return;
    }
    ensureEquipmentState();
    global.equipment.discoveredSpirits[spiritId] = true;
}

export function listWornItems(){
    ensureEquipmentState();
    let out = [];
    for (let i = 0; i < EQUIP_SLOT_COUNT; i++){
        if (!slotUnlocked(i)){
            continue;
        }
        let item = findEquippedItem(i);
        if (item){
            out.push(item);
        }
    }
    return out;
}

export function wornSpiritEffects(){
    return aggregateSpiritEffects(listWornItems());
}

export function equipmentSpiritCraftMult(){
    return wornSpiritEffects().craftMult * (1 + relicMods().craftsman);
}

export function equipmentSpiritTradeMult(){
    return wornSpiritEffects().tradeSellMult;
}

export function equipmentSpiritKnowMult(){
    return wornSpiritEffects().scholarKnowMult;
}

export function imbueSpirit(itemUid){
    ensureEquipmentState();
    let item = getItemByUid(itemUid);
    if (!item){
        return 'missing';
    }
    if (item.tier < 3){
        return 'tier';
    }
    let cost = 35 + item.tier * 30;
    if (global.equipment.materials.dust < cost){
        return 'funds';
    }
    global.equipment.materials.dust -= cost;
    item.spiritId = rollSpiritForTier(item.tier, rand);
    if (!item.spiritId){
        item.spiritId = rollSpiritForTier(item.tier, rand);
    }
    noteSpiritDiscovery(item.spiritId);
    safeQueue(loc('equip_spirit_imbue_ok', [spiritLabel(item.spiritId)]), 'success', ['progress']);
    return 'ok';
}

export function createItem(tier, templateId){
    ensureEquipmentState();
    tier = Math.max(1, Math.min(EQUIP_TIERS, tier));
    let spiritId = rollSpiritForTier(tier, rand);
    noteSpiritDiscovery(spiritId);
    return normalizeItem({
        uid: nextItemUid(),
        tier: tier,
        templateId: templateId || pickTemplateId(tier),
        enhance: 0,
        affixes: rollAffixes(tier),
        spiritId: spiritId
    });
}

export function getItemByUid(itemUid){
    ensureEquipmentState();
    let fromBag = global.equipment.bag.find(function(it){ return it.uid === itemUid; });
    if (fromBag){
        return fromBag;
    }
    for (let i = 0; i < EQUIP_SLOT_COUNT; i++){
        if (global.equipment.equipped[i] === itemUid){
            return findEquippedItem(i);
        }
    }
    return null;
}

export function findBagItem(itemUid){
    ensureEquipmentState();
    return global.equipment.bag.find(function(it){ return it.uid === itemUid; });
}

function findEquippedItem(slotIndex){
    let equip = global.equipment;
    if (!equip || !Array.isArray(equip.equipped)){
        return null;
    }
    let ref = equip.equipped[slotIndex];
    if (!ref){
        return null;
    }
    if (typeof ref === 'object'){
        return normalizeItem(ref);
    }
    let cache = global.equipment._equipCache && global.equipment._equipCache[slotIndex];
    if (cache && cache.uid === ref){
        return normalizeItem(cache);
    }
    return null;
}

function cacheEquippedItem(slotIndex, item){
    if (!global.equipment._equipCache){
        global.equipment._equipCache = new Array(EQUIP_SLOT_COUNT).fill(null);
    }
    global.equipment._equipCache[slotIndex] = normalizeItem(Object.assign({}, item));
}

export function unlockedSlotCount(){
    return SLOT_UNLOCK_RULES.filter(function(r){ return r.test(); }).length;
}

export function slotUnlocked(slotIndex){
    let rule = SLOT_UNLOCK_RULES.find(function(r){ return r.index === slotIndex; });
    return rule ? rule.test() : false;
}

export function equipItem(itemUid, slotIndex){
    ensureEquipmentState();
    if (slotIndex === undefined || slotIndex === null){
        for (let i = 0; i < EQUIP_SLOT_COUNT; i++){
            if (slotUnlocked(i) && !global.equipment.equipped[i]){
                slotIndex = i;
                break;
            }
        }
    }
    if (slotIndex === undefined || !slotUnlocked(slotIndex)){
        return 'blocked';
    }
    let item = findBagItem(itemUid);
    if (!item){
        return 'missing';
    }
    normalizeItem(item);
    let prev = findEquippedItem(slotIndex);
    if (prev){
        global.equipment.bag.push(prev);
    }
    global.equipment.equipped[slotIndex] = item.uid;
    cacheEquippedItem(slotIndex, item);
    global.equipment.bag = global.equipment.bag.filter(function(it){ return it.uid !== item.uid; });
    return 'ok';
}

export function unequipSlot(slotIndex){
    if (!slotUnlocked(slotIndex)){
        return 'blocked';
    }
    ensureEquipmentState();
    let item = findEquippedItem(slotIndex);
    if (!item){
        return 'empty';
    }
    global.equipment.bag.push(item);
    global.equipment.equipped[slotIndex] = null;
    if (global.equipment._equipCache){
        global.equipment._equipCache[slotIndex] = null;
    }
    return 'ok';
}

export function tierResourceName(tier){
    return TIER_RESOURCE[tier] || 'Stone';
}

export function strengthenCost(item){
    let enh = item.enhance || 0;
    let tier = item.tier;
    let res = tierResourceName(tier);
    let resAmt = Math.floor(TIER_RESOURCE_BASE[tier] * (1 + enh * 0.35));
    return {
        strengthenStone: 1 + Math.floor(enh / 2),
        resource: res,
        resourceAmt: resAmt
    };
}

function payMaterials(cost){
    let m = global.equipment.materials;
    if (m.strengthenStone < cost.strengthenStone){
        return false;
    }
    m.strengthenStone -= cost.strengthenStone;
    if (global.resource && global.resource[cost.resource] && global.resource[cost.resource].amount >= cost.resourceAmt){
        global.resource[cost.resource].amount -= cost.resourceAmt;
        return true;
    }
    m.strengthenStone += cost.strengthenStone;
    return false;
}

export function strengthenFailChance(item){
    let e = item.enhance || 0;
    let base = 0.05 + e * 0.011 + item.tier * 0.007;
    base -= sumEquippedAffix('meld');
    return Math.max(0.035, Math.min(0.52, base));
}

export function strengthenItem(itemUid, opts){
    opts = opts || {};
    ensureEquipmentState();
    let item = getItemByUid(itemUid);
    if (!item){
        return 'missing';
    }
    let cost = strengthenCost(item);
    if (!payMaterials(cost)){
        return 'funds';
    }
    let m = global.equipment.materials;
    let useWard = opts.useWard || global.equipment.prefs.autoWard;
    if (useWard && m.wardCharm > 0){
        m.wardCharm--;
    }
    else if (rand() < strengthenFailChance(item)){
        if ((item.enhance || 0) > 0){
            item.enhance--;
            return 'fail_down';
        }
        return 'fail';
    }
    item.enhance = (item.enhance || 0) + 1;
    let dustBonus = wornSpiritEffects().strengthenDustBonus;
    if (dustBonus > 0){
        global.equipment.materials.dust += dustBonus;
    }
    noteSpiritDiscovery(item.spiritId);
    return 'ok';
}

function reforgeAffixesKeepingLocks(item){
    let locks = item.affixLock || [];
    let kept = [];
    locks.forEach(function(idx){
        if (item.affixes[idx]){
            kept.push(item.affixes[idx]);
        }
    });
    let target = Math.max(kept.length, item.affixes.length, item.tier >= 3 ? 2 : 1);
    if (item.tier >= 6){ target = Math.max(target, 3); }
    let guard = 0;
    while (kept.length < target && guard < 24){
        guard++;
        let batch = rollAffixes(item.tier);
        batch.forEach(function(a){
            if (kept.length >= target){
                return;
            }
            if (!kept.find(function(x){ return x.key === a.key; })){
                kept.push(a);
            }
        });
    }
    item.affixes = kept;
}

export function toggleAffixLock(itemUid, affixIndex){
    let item = getItemByUid(itemUid);
    if (!item || !item.affixes || !item.affixes[affixIndex]){
        return 'missing';
    }
    if (!item.affixLock){
        item.affixLock = [];
    }
    let pos = item.affixLock.indexOf(affixIndex);
    if (pos >= 0){
        item.affixLock.splice(pos, 1);
        return 'off';
    }
    item.affixLock.push(affixIndex);
    return 'on';
}

export function reforgeItem(itemUid){
    let item = getItemByUid(itemUid);
    if (!item){
        return 'missing';
    }
    let m = global.equipment.materials;
    let lockExtra = (item.affixLock && item.affixLock.length) ? item.affixLock.length : 0;
    let stoneCost = 1 + Math.floor(item.tier / 2) + lockExtra;
    if (m.reforgeStone < stoneCost){
        return 'funds';
    }
    let spiritFx = wornSpiritEffects();
    let charged = true;
    if (spiritFx.reforgeFreeChance > 0 && rand() < spiritFx.reforgeFreeChance){
        charged = false;
    }
    if (charged){
        m.reforgeStone -= stoneCost;
    }
    item.templateId = pickTemplateId(item.tier);
    reforgeAffixesKeepingLocks(item);
    if (rand() < 0.22){
        item.spiritId = rollSpiritForTier(item.tier, rand);
        noteSpiritDiscovery(item.spiritId);
    }
    return 'ok';
}

export function dismantleItem(itemUid){
    ensureEquipmentState();
    let item = findBagItem(itemUid);
    let equippedSlot = null;
    if (!item){
        for (let i = 0; i < EQUIP_SLOT_COUNT; i++){
            if (global.equipment.equipped[i] === itemUid){
                equippedSlot = i;
                item = findEquippedItem(i);
                break;
            }
        }
    }
    if (!item){
        return 'missing';
    }
    let m = global.equipment.materials;
    let enh = item.enhance || 0;
    m.dust += 5 * item.tier + enh * 2;
    m.strengthenStone += Math.floor(item.tier / 2) + Math.floor(enh / 3);
    m.reforgeStone += item.tier >= 4 ? 1 : 0;
    if (equippedSlot !== null){
        global.equipment.equipped[equippedSlot] = null;
        if (global.equipment._equipCache){
            global.equipment._equipCache[equippedSlot] = null;
        }
    }
    else {
        global.equipment.bag = global.equipment.bag.filter(function(it){ return it.uid !== itemUid; });
    }
    return 'ok';
}

/** 批量分解仅处理背包遗物；不会触碰已穿戴遗物。 */
export function dismantleItems(itemUids){
    ensureEquipmentState();
    let ids = Array.isArray(itemUids) ? itemUids : [];
    let count = 0;
    ids.forEach(function(uid){
        if (findBagItem(uid) && dismantleItem(uid) === 'ok'){
            count++;
        }
    });
    return count;
}

export function toggleSynth(uid){
    ensureEquipmentState();
    let sel = global.equipment.synthSelection;
    let idx = sel.indexOf(uid);
    if (idx >= 0){
        sel.splice(idx, 1);
        return 'removed';
    }
    if (sel.length >= EQUIP_SYNTH_COUNT){
        return 'full';
    }
    let item = findBagItem(uid);
    if (!item){
        return 'missing';
    }
    if (sel.length > 0){
        let first = findBagItem(sel[0]);
        if (first && first.tier !== item.tier){
            return 'tier';
        }
    }
    sel.push(uid);
    return 'added';
}

export function synthesizeSelected(){
    ensureEquipmentState();
    let sel = global.equipment.synthSelection;
    if (sel.length !== EQUIP_SYNTH_COUNT){
        return 'count';
    }
    let items = sel.map(function(id){ return findBagItem(id); });
    if (items.some(function(it){ return !it; })){
        return 'missing';
    }
    let tier = items[0].tier;
    if (!items.every(function(it){ return it.tier === tier; })){
        global.equipment.synthSelection = [];
        return 'tier';
    }
    let sameSet = items[0].setId && items.every(function(it){ return it.setId === items[0].setId; });
    let newTier = tier;
    let upChance = EQUIP_SYNTH_TIER_UP_CHANCE;
    if (sameSet){
        upChance += 0.1;
    }
    upChance += sumEquippedAffix('rite');
    upChance = Math.min(0.72, upChance);
    if (tier < EQUIP_TIERS && rand() < upChance){
        newTier = tier + 1;
    }
    global.equipment.bag = global.equipment.bag.filter(function(it){ return !sel.includes(it.uid); });
    let created = createItem(newTier);
    if (sameSet){
        created.setId = items[0].setId;
    }
    global.equipment.bag.push(created);
    global.equipment.synthSelection = [];
    return newTier > tier ? 'up' : 'ok';
}

export function listDungeons(){
    // Keep locked expeditions visible so players can see the progression path.
    return DUNGEONS;
}

export function maxConcurrentExpeditions(){
    let n = 1;
    if (techLevel('high_tech') >= 5){ n = 2; }
    if (techLevel('space') >= 3){ n = 3; }
    if (techLevel('portal') >= 2){ n = 4; }
    let legion = sumEquippedAffix('legion');
    n += Math.min(2, Math.floor(legion / 0.1));
    return n;
}

function expeditionHasteMult(){
    return Math.max(0.55, 1 - Math.min(0.42, sumEquippedAffix('haste')));
}

export function activeExpeditionCount(){
    ensureEquipmentState();
    return global.equipment.runs.filter(function(r){ return !r.done; }).length;
}

export function buyDustShop(offerKey){
    ensureEquipmentState();
    let offer = DUST_SHOP[offerKey];
    if (!offer){
        return 'missing';
    }
    let m = global.equipment.materials;
    if (m.dust < offer.dust){
        return 'funds';
    }
    m.dust -= offer.dust;
    m[offer.grant] = (m[offer.grant] || 0) + offer.amount;
    if (offer.extra){
        Object.keys(offer.extra).forEach(function(k){
            m[k] = (m[k] || 0) + offer.extra[k];
        });
    }
    return 'ok';
}

export function dispatchDungeon(dungeonId, soldierCount, opts){
    ensureEquipmentState();
    let dungeon = DUNGEONS.find(function(d){ return d.id === dungeonId; });
    opts = opts || {};
    if (!dungeon || !dungeon.unlock()){
        return 'locked';
    }
    if (activeExpeditionCount() >= maxConcurrentExpeditions()){
        return 'busy';
    }
    if (!global.civic.garrison){
        return 'nogarrison';
    }
    let mode = normalizeExpeditionMode(opts.mode, opts.deep);
    let mp = expeditionModeParams(mode);
    soldierCount = Math.floor(soldierCount || 0);
    let minSoldiers = Math.ceil(dungeon.soldiers * mp.soldierMult);
    if (soldierCount < minSoldiers){
        return 'soldiers';
    }
    if (global.civic.garrison.workers < soldierCount){
        return 'soldiers';
    }
    let durationSec = Math.max(8, Math.floor(dungeon.durationSec * mp.durationMult * expeditionHasteMult()));
    let now = Date.now();
    global.civic.garrison.workers -= soldierCount;
    let affixId = rollRunAffix(mode);
    global.equipment.runs.push({
        id: `${dungeonId}-${now}`,
        dungeonId: dungeonId,
        tier: dungeon.tier,
        soldiers: soldierCount,
        mode: mode,
        affixId: affixId,
        startAt: now,
        endAt: now + durationSec * 1000,
        stageSent: {},
        stageCasualties: 0,
        stagedLootLines: [],
        done: false
    });
    if (affixId){
        safeQueue(loc('equip_run_affix_roll', [
            loc(`equip_dungeon_${dungeonId}`),
            runAffixLabel(affixId)
        ]), 'info', ['progress', 'minor_events']);
    }
    return 'ok';
}

function rollDungeonLoot(dungeon, soldiers, mode, lootCtx){
    ensureEquipmentState();
    lootCtx = lootCtx || {};
    let tier = dungeon.tier;
    let m = global.equipment.materials;
    let mp = expeditionModeParams(mode);
    let daily = getActiveDailyMutation();
    let affix = affixById(lootCtx.affixId);
    let hooks = lootCtx.worldHooks || computeExpeditionWorldHooks(dungeon);
    let lootMult = (1 + equipmentLootBonus()) * mp.lootMult * daily.lootMult * familiarityLootMult(dungeon.id);
    lootMult *= hooks.lootMult * (affix.lootMult || 1);
    if (mode === 'assault' && daily.assaultLoot){
        lootMult *= (1 + daily.assaultLoot);
    }
    let spiritFx = lootCtx.spiritFx || wornSpiritEffects();
    let rolls = 1 + Math.floor(soldiers / 20);
    if (rand() < mp.extraRollChance + daily.extraRoll + (affix.extraRoll || 0) + spiritFx.extraLootRollChance){
        rolls++;
    }
    if (spiritFx.scavengerExtraRoll > 0 && rand() < spiritFx.scavengerExtraRoll){
        rolls++;
    }
    if (familiarityClears(dungeon.id) >= 40 && rand() < 0.35){
        rolls++;
    }
    let matSkew = (dungeonHasTag(dungeon, 'mat_heavy') || dungeonHasTag(dungeon, 'salvage') ? 0.14 : 0)
        + (daily.matBias || 0) + (affix.matBias || 0);
    let relicSkew = (dungeonHasTag(dungeon, 'relic_heavy') ? 0.12 : 0) + (affix.relicSkew || 0);
    let gained = [];
    for (let i = 0; i < rolls; i++){
        let roll = rand();
        let relicChance = Math.min(0.68, 0.45 * lootMult + relicSkew - matSkew);
        relicChance = Math.max(0.08, relicChance);
        if (roll < relicChance){
            let tierUpChance = 0.1 + mp.tierUpBonus;
            let dropTier = tier + (rand() < tierUpChance ? 1 : 0);
            dropTier = Math.max(1, Math.min(EQUIP_TIERS, dropTier));
            let item = createItemForDungeon(dropTier, dungeon);
            global.equipment.bag.push(item);
            gained.push(itemDisplayName(item));
        }
        else if (roll < 0.75 + matSkew){
            m.strengthenStone += 1 + Math.floor(tier / 2);
            gained.push(loc('equip_mat_strengthen_stone'));
        }
        else if (roll < 0.88){
            m.reforgeStone += tier >= 3 ? 1 : 0;
            m.dust += 3 * tier;
            gained.push(loc('equip_mat_reforge_stone'));
        }
        else if (roll < 0.95){
            m.wardCharm = (m.wardCharm || 0) + (tier >= 2 ? 1 : 0);
            gained.push(loc('equip_mat_ward_charm'));
        }
        else {
            m.dust += 5 * tier;
            gained.push(loc('equip_mat_dust'));
        }
    }
    return gained;
}

function rollExpeditionEvent(dungeon, mode, survivorsRef, lootCtx){
    lootCtx = lootCtx || {};
    let mp = expeditionModeParams(mode);
    let daily = getActiveDailyMutation();
    let affix = affixById(lootCtx.affixId);
    let hooks = lootCtx.worldHooks || computeExpeditionWorldHooks(dungeon);
    let chance = 0.28 + (dungeonHasTag(dungeon, 'anomaly') ? 0.1 : 0) + (daily.eventBonus || 0)
        + (affix.eventBonus || 0) + (hooks.eventBonus || 0);
    if (mode === 'assault'){
        chance += 0.06;
    }
    if (rand() > chance){
        return null;
    }
    let tier = dungeon.tier;
    let m = global.equipment.materials;
    let roll = rand();
    if (roll < 0.28){
        let dustGain = 4 * tier + Math.floor(rand() * tier * 2);
        m.dust += dustGain;
        return loc('equip_event_dust', [dustGain]);
    }
    if (roll < 0.48){
        let extra = 1 + Math.floor(rand() * Math.max(2, Math.ceil(tier / 2)));
        survivorsRef.extraTroops = (survivorsRef.extraTroops || 0) + extra;
        return loc('equip_event_stragglers', [extra]);
    }
    if (roll < 0.68){
        m.strengthenStone += 2 + Math.floor(tier / 2);
        return loc('equip_event_crate');
    }
    if (roll < 0.82){
        let dropTier = Math.min(EQUIP_TIERS, tier + (rand() < 0.15 ? 1 : 0));
        let item = createItemForDungeon(dropTier, dungeon);
        global.equipment.bag.push(item);
        return loc('equip_event_relic_find', [itemDisplayName(item)]);
    }
    if (roll < 0.92){
        return loc('equip_event_map', [loc(`equip_dungeon_${dungeon.id}`)]);
    }
    m.wardCharm = (m.wardCharm || 0) + 1;
    return loc('equip_event_charm');
}

function completeRun(run){
    run.done = true;
    let dungeon = DUNGEONS.find(function(d){ return d.id === run.dungeonId; });
    if (!dungeon){
        if (global.civic && global.civic.garrison && run.soldiers){
            global.civic.garrison.workers += Math.max(0, Math.floor(run.soldiers));
        }
        return;
    }
    let mode = normalizeExpeditionMode(run.mode, run.deep);
    let mp = expeditionModeParams(mode);
    let daily = getActiveDailyMutation();
    let affix = affixById(run.affixId);
    let hooks = computeExpeditionWorldHooks(dungeon);
    let lootCtx = { affixId: run.affixId, worldHooks: hooks };
    let spiritFx = wornSpiritEffects();
    let lossRate = (0.05 + dungeon.tier * 0.02) * mp.lossMult * daily.lossMult * (affix.lossMult || 1);
    lossRate = Math.max(0.02, lossRate - equipmentSurviveBonus() - familiarityLossCut(dungeon.id) - hooks.lossCut);
    let effectiveTroops = Math.max(1, run.soldiers - (run.stageCasualties || 0));
    let survivors = Math.max(1, Math.floor(effectiveTroops * (1 - lossRate * rand())));
    survivors += Math.floor(run.soldiers * spiritFx.survivorBonusRate);
    let survBag = { count: survivors, extraTroops: 0 };
    let eventLine = rollExpeditionEvent(dungeon, mode, survBag, lootCtx);
    survivors = survBag.count + (survBag.extraTroops || 0);
    if (global.civic.garrison){
        global.civic.garrison.workers += survivors;
    }
    lootCtx.spiritFx = spiritFx;
    let loot = rollDungeonLoot(dungeon, run.soldiers, mode, lootCtx);
    if (spiritFx.duplicateLootChance > 0 && rand() < spiritFx.duplicateLootChance){
        let bonusLoot = rollDungeonLoot(dungeon, Math.max(5, Math.floor(run.soldiers / 3)), mode, lootCtx);
        if (bonusLoot.length){
            loot = loot.concat(bonusLoot.slice(0, 2));
            safeQueue(loc('equip_spirit_chaos_extra'), 'info', ['progress', 'minor_events']);
        }
    }
    if (spiritFx.knowPerExpedition > 0 && global.resource && global.resource.Knowledge){
        let kGain = Math.floor(spiritFx.knowPerExpedition * (1 + dungeon.tier * 0.12));
        modRes('Knowledge', kGain);
        safeQueue(loc('equip_spirit_gene_spore_msg', [kGain]), 'info', ['progress']);
    }
    if (spiritFx.taxBonus > 0 && global.resource && global.resource.Money){
        let money = Math.floor(40 * dungeon.tier * (1 + spiritFx.taxBonus * 10));
        modRes('Money', money);
    }
    bumpFamiliarity(dungeon.id);
    ensureEquipmentState();
    global.equipment.relicOrders.forEach(function(order){
        if (order.dungeonId === dungeon.id && order.progress < order.target){
            order.progress++;
        }
    });
    // Expedition-only discovery event: rewards are granted only when an active run completes.
    if (rand() < 0.12){
        let archiveDust = 8 * dungeon.tier;
        global.equipment.materials.dust += archiveDust;
        safeQueue('遗迹自动事件：发现封存档案，获得 ' + archiveDust + ' 遗物尘。', 'success', ['progress', 'minor_events']);
    }
    let modeLabel = loc(`equip_mode_${mode}_short`);
    let msg = loc('equip_expedition_done', [
        loc(`equip_dungeon_${dungeon.id}`),
        survivors,
        loot.slice(0, 3).join(loc('uni_comma') || '、') || loc('equip_loot_none')
    ]);
    if (run.affixId){
        msg += ` · ${runAffixLabel(run.affixId)}`;
    }
    msg += ` (${modeLabel})`;
    safeQueue(msg, 'success', ['progress', 'major_events']);
    if (eventLine){
        safeQueue(eventLine, 'info', ['progress', 'minor_events']);
    }
    maybeAutoRepeatDungeon(dungeon.id);
}

export function toggleDungeonAutoRepeat(dungeonId, soldiers, mode, legacyDeep){
    ensureEquipmentState();
    let cur = global.equipment.autoRepeat[dungeonId];
    if (cur && cur.enabled){
        delete global.equipment.autoRepeat[dungeonId];
        return 'off';
    }
    global.equipment.autoRepeat[dungeonId] = {
        enabled: true,
        soldiers: soldiers,
        mode: normalizeExpeditionMode(mode, legacyDeep)
    };
    return 'on';
}

function maybeAutoRepeatDungeon(dungeonId){
    ensureEquipmentState();
    let rep = global.equipment.autoRepeat[dungeonId];
    if (!rep || !rep.enabled){
        return;
    }
    if (activeExpeditionCount() >= maxConcurrentExpeditions()){
        return;
    }
    if (!global.civic.garrison || global.civic.garrison.workers < rep.soldiers){
        return;
    }
    let mode = normalizeExpeditionMode(rep.mode, rep.deep);
    let r = dispatchDungeon(dungeonId, rep.soldiers, { mode: mode });
    if (r === 'ok'){
        safeQueue(loc('equip_msg_auto_repeat', [loc(`equip_dungeon_${dungeonId}`)]), 'info', ['progress']);
    }
}

function tickExpeditionStages(now){
    global.equipment.runs.forEach(function(run){
        if (run.done || !run.startAt || !run.endAt){
            return;
        }
        let total = run.endAt - run.startAt;
        if (total <= 0){
            return;
        }
        if (!run.stageSent){
            run.stageSent = {};
        }
        let elapsed = now - run.startAt;
        let dungeon = DUNGEONS.find(function(d){ return d.id === run.dungeonId; });
        let name = dungeon ? loc(`equip_dungeon_${dungeon.id}`) : run.dungeonId;
        for (let si = 0; si < STAGE_MARKS.length; si++){
            let mark = STAGE_MARKS[si];
            if (elapsed >= total * mark.frac && !run.stageSent[mark.key]){
                run.stageSent[mark.key] = true;
                safeQueue(loc(`equip_run_stage_${mark.key}`, [name]), 'info', ['progress', 'minor_events']);
                if (dungeon){
                    grantPhaseLoot(run, dungeon, mark.key);
                }
            }
        }
    });
}

function tickSpiritMidnightCoffer(){
    ensureEquipmentState();
    let day = Math.floor((global.stats && global.stats.tdays) || (global.stats && global.stats.days) || 0);
    if (global.equipment._spiritDayTick === day){
        return;
    }
    global.equipment._spiritDayTick = day;
    let fx = wornSpiritEffects();
    if (fx.midnightDust <= 0 && fx.midnightStone <= 0){
        return;
    }
    if (fx.midnightDust > 0){
        global.equipment.materials.dust += fx.midnightDust;
    }
    if (fx.midnightStone > 0){
        global.equipment.materials.strengthenStone += fx.midnightStone;
    }
    safeQueue(loc('equip_spirit_midnight_msg', [fx.midnightDust, fx.midnightStone]), 'info', ['progress']);
}

export function equipmentLoopTick(){
    try {
        ensureEquipmentState();
        let now = Date.now();
        tickSpiritMidnightCoffer();
        tickExpeditionStages(now);
        let pending = global.equipment.runs.filter(function(r){ return !r.done && now >= r.endAt; });
        pending.forEach(completeRun);
        global.equipment.runs = global.equipment.runs.filter(function(r){ return !r.done; });
    }
    catch (err){
        console.error('equipmentLoopTick', err);
    }
}

export function previewExpeditionTiming(dungeon, mode){
    let mp = expeditionModeParams(mode);
    return {
        soldiers: Math.ceil(dungeon.soldiers * mp.soldierMult),
        durationSec: Math.max(8, Math.floor(dungeon.durationSec * mp.durationMult * expeditionHasteMult()))
    };
}

function initializeRelicOrders(e){
    if (e.relicOrders.length){ return; }
    let unlocked = DUNGEONS.filter(function(d){ return d.unlock(); });
    if (!unlocked.length){ return; }
    for (let i = 0; i < Math.min(3, unlocked.length); i++){
        let d = unlocked[(e.relicOrderSerial + i) % unlocked.length];
        e.relicOrders.push({
            id: 'relic-order-' + (++e.relicOrderSerial),
            dungeonId: d.id,
            target: 1 + (i % 2),
            progress: 0,
            claimed: false,
            rewardDust: 18 * d.tier * (1 + (i % 2)),
            rewardStone: Math.max(1, Math.ceil(d.tier / 2))
        });
    }
}

export function claimRelicOrder(orderId){
    ensureEquipmentState();
    let e = global.equipment;
    let order = e.relicOrders.find(function(o){ return o.id === orderId; });
    if (!order || order.progress < order.target || order.claimed){ return 'blocked'; }
    order.claimed = true;
    e.materials.dust += order.rewardDust;
    e.materials.strengthenStone += order.rewardStone;
    e.relicOrders = e.relicOrders.filter(function(o){ return o.id !== orderId; });
    let unlocked = DUNGEONS.filter(function(d){ return d.unlock(); });
    if (unlocked.length){
        let d = unlocked[e.relicOrderSerial % unlocked.length];
        e.relicOrders.push({
            id: 'relic-order-' + (++e.relicOrderSerial),
            dungeonId: d.id,
            target: 1 + (e.relicOrderSerial % 2),
            progress: 0,
            claimed: false,
            rewardDust: 18 * d.tier * (1 + (e.relicOrderSerial % 2)),
            rewardStone: Math.max(1, Math.ceil(d.tier / 2))
        });
    }
    return 'ok';
}

export function researchRelicLore(){
    ensureEquipmentState();
    let e = global.equipment;
    if (e.relicResearch >= 5){ return 'max'; }
    if (techLevel('high_tech') < 1 && techLevel('marvel') < 1){ return 'locked'; }
    let level = e.relicResearch + 1;
    let knowledge = 500 * level;
    let money = 250 * level;
    let k = global.resource && global.resource.Knowledge;
    let m = global.resource && global.resource.Money;
    if (!k || !m || k.amount < knowledge || m.amount < money){ return 'funds'; }
    modRes('Knowledge', -knowledge);
    modRes('Money', -money);
    e.relicResearch = level;
    return 'ok';
}

export function buildEquipmentViewModel(){
    ensureEquipmentState();
    let e = global.equipment;
    let slotRows = [];
    for (let i = 0; i < EQUIP_SLOT_COUNT; i++){
        let item = findEquippedItem(i);
        slotRows.push({
            index: i,
            label: relicSlotLabel(i),
            unlocked: slotUnlocked(i),
            item: item ? packItemView(item) : null
        });
    }
    let bag = e.bag.map(function(it){
        normalizeItem(it);
        let view = packItemView(it);
        view.synthSelected = e.synthSelection.includes(it.uid);
        return view;
    });
    let setState = computeWornSetBonus();
    let affixResonance = computeAffixResonance();
    let mut = getActiveDailyMutation();
    let dungeons = listDungeons().map(function(d){
        let clears = familiarityClears(d.id);
        return {
            id: d.id,
            name: loc(`equip_dungeon_${d.id}`),
            tier: d.tier,
            soldiers: d.soldiers,
            durationSec: d.durationSec,
            tagLabels: dungeonTagLabels(d),
            unlocked: !!d.unlock(),
            unlockHint: ({
                scout_ruins: '原始科技等级达到 2',
                iron_catacomb: '采矿科技等级达到 2',
                steel_vault: '钛科技达到 1，或炼钢科技达到 3',
                orbital_wreck: '太空科技等级达到 2',
                hell_cache: '传送门科技达到 1',
                void_rift: '科学科技达到 12，或 AI 核心达到 1',
                crystal_hollow: '矿井传送带达到 1，或货币科技达到 3',
                gene_sanctum: '基因科技达到 1',
                eden_shore: '伊甸科技达到 1，或奇观科技达到 2',
                quantum_tomb: '高科技达到 12，且超级对撞机达到 1'
            })[d.id] || '',
            familiarityClears: clears,
            familiarityLevel: familiarityLevelForDungeon(d.id),
            active: e.runs.some(function(r){ return r.dungeonId === d.id && !r.done; }),
            autoRepeat: !!(e.autoRepeat[d.id] && e.autoRepeat[d.id].enabled)
        };
    });
    let runs = e.runs.map(function(r){
        let left = Math.max(0, Math.ceil((r.endAt - Date.now()) / 1000));
        let mode = normalizeExpeditionMode(r.mode, r.deep);
        let total = r.endAt - (r.startAt || r.endAt);
        let phase = 1;
        if (total > 0 && r.startAt){
            let p = (Date.now() - r.startAt) / total;
            if (p >= 0.67){ phase = 3; }
            else if (p >= 0.34){ phase = 2; }
        }
        return {
            id: r.id,
            dungeon: loc(`equip_dungeon_${r.dungeonId}`),
            soldiers: r.soldiers,
            leftSec: left,
            modeLabel: loc(`equip_mode_${mode}_short`),
            affixLabel: r.affixId ? runAffixLabel(r.affixId) : '',
            phaseLabel: loc('equip_run_phase', [phase]),
            done: r.done
        };
    });
    return {
        materials: Object.assign({}, e.materials),
        slots: slotRows,
        bag: bag,
        dungeons: dungeons,
        runs: runs,
        dailyMutation: { title: mut.title, desc: mut.desc },
        expeditionHookLines: buildGlobalExpeditionHookLines(),
        synthSelection: e.synthSelection.slice(),
        garrison: global.civic.garrison ? global.civic.garrison.workers : 0,
        unlockedSlots: unlockedSlotCount(),
        maxRuns: maxConcurrentExpeditions(),
        activeRuns: activeExpeditionCount(),
        setBonusLines: setState.lines,
        affixResonanceLines: affixResonance.lines,
        affixComboLines: computeAffixComboBonus().lines,
        relicOrders: e.relicOrders.map(function(o){
            let d = DUNGEONS.find(function(x){ return x.id === o.dungeonId; });
            return {
                id: o.id,
                dungeonId: o.dungeonId,
                dungeonName: d ? loc('equip_dungeon_' + d.id) : o.dungeonId,
                target: o.target,
                progress: o.progress,
                complete: o.progress >= o.target,
                rewardDust: o.rewardDust,
                rewardStone: o.rewardStone
            };
        }),
        relicResearch: e.relicResearch,
        relicResearchCost: { knowledge: 500 * (e.relicResearch + 1), money: 250 * (e.relicResearch + 1) },
        relicResearchUnlocked: techLevel('high_tech') >= 1 || techLevel('marvel') >= 1,
        prefs: Object.assign({}, e.prefs),
        wornSpiritLines: listWornItems().filter(function(it){
            return it.spiritId;
        }).map(function(it){
            return {
                name: itemDisplayName(it),
                spirit: spiritLabel(it.spiritId),
                desc: spiritDescribe(it.spiritId),
                stats: spiritEffectStats(it.spiritId, it.tier)
            };
        }),
        spiritCodex: spiritCodexRows(e.discoveredSpirits)
    };
}

export function packItemView(item){
    normalizeItem(item);
    let affixRows = (item.affixes || []).map(function(a, idx){
        return {
            index: idx,
            text: formatAffixLine(a),
            tag: affixTagLabel(a.key),
            locked: (item.affixLock || []).includes(idx),
            engraved: (item.engraving || []).includes(idx)
        };
    });
    return {
        uid: item.uid,
        name: itemDisplayName(item),
        enhance: item.enhance || 0,
        tier: item.tier,
        tierName: tierLabel(item.tier),
        setId: item.setId,
        setName: setLabel(item.setId),
        affixes: itemAffixLines(item),
        affixSummary: itemAffixSummary(item),
        affixTagSummary: Array.from(new Set((item.affixes || []).map(function(a){ return affixTagLabel(a.key); }))).join(' · '),
        affixRows: affixRows,
        failPct: +(strengthenFailChance(item) * 100).toFixed(1),
        enhancePowerPct: itemEnhancePowerPct(item),
        spiritId: item.spiritId || null,
        spiritName: item.spiritId ? spiritLabel(item.spiritId) : '',
        spiritDesc: item.spiritId ? spiritDescribe(item.spiritId) : '',
        spiritStats: item.spiritId ? spiritEffectStats(item.spiritId, item.tier) : '',
        awakened: !!item.awakened,
        engravingLabel: item.engraving && item.engraving.length ? '已铭刻' : ''
    };
}

export function computeWornSetBonus(){
    ensureEquipmentState();
    let counts = {};
    for (let i = 0; i < EQUIP_SLOT_COUNT; i++){
        if (!slotUnlocked(i)){
            continue;
        }
        let item = findEquippedItem(i);
        if (item && item.setId){
            counts[item.setId] = (counts[item.setId] || 0) + 1;
        }
    }
    let bonus = { prod: 0, know: 0, loot: 0, survive: 0 };
    let lines = [];
    if (wornSpiritEffects().setEcho){
        let bestId = null;
        let bestN = 0;
        Object.keys(counts).forEach(function(setId){
            if (counts[setId] > bestN){
                bestN = counts[setId];
                bestId = setId;
            }
        });
        if (bestId && bestN > 0){
            counts[bestId] = bestN + 1;
        }
    }
    Object.keys(counts).forEach(function(setId){
        let def = RELIC_SETS[setId];
        if (!def){
            return;
        }
        let worn = counts[setId];
        def.thresholds.forEach(function(th){
            if (worn >= th && def.tiers[th]){
                Object.keys(def.tiers[th]).forEach(function(k){
                    bonus[k] = (bonus[k] || 0) + def.tiers[th][k] * EQUIP_SET_BONUS_MULT;
                });
                let scaledTier = {};
                Object.keys(def.tiers[th]).forEach(function(affKey){
                    scaledTier[affKey] = def.tiers[th][affKey] * EQUIP_SET_BONUS_MULT;
                });
                lines.push(loc('equip_set_bonus_line', [setLabel(setId), th, formatSetBonusLine(scaledTier)]));
            }
        });
    });
    return { counts: counts, bonus: bonus, lines: lines };
}

function formatSetBonusLine(tierBonus){
    let parts = [];
    Object.keys(tierBonus).forEach(function(k){
        parts.push(loc(`equip_affix_${k}`, [(tierBonus[k] * 100).toFixed(2)]));
    });
    return parts.join(loc('uni_comma') || '、');
}

/**
 * 同词缀共鸣：穿戴区内同类词缀达到 2 条后生效。
 * 每多 1 条同类词缀，共鸣提升该类词缀总值的 6%，最多提升 24%。
 * 只统计已解锁栏位中的穿戴遗物，不影响背包、离线收益或副本跨 Band 机制。
 */
export function computeAffixResonance(){
    ensureEquipmentState();
    let totals = {};
    let counts = {};
    for (let i = 0; i < EQUIP_SLOT_COUNT; i++){
        if (!slotUnlocked(i)){
            continue;
        }
        let item = findEquippedItem(i);
        if (!item || !item.affixes){
            continue;
        }
        item.affixes.forEach(function(a){
            if (!a || !a.key || typeof a.val !== 'number'){
                return;
            }
            totals[a.key] = (totals[a.key] || 0) + a.val;
            counts[a.key] = (counts[a.key] || 0) + 1;
        });
    }
    let bonus = {};
    let lines = [];
    Object.keys(counts).forEach(function(key){
        if (counts[key] < 2){
            return;
        }
        let rate = Math.min(0.24, (counts[key] - 1) * 0.06);
        bonus[key] = totals[key] * rate;
        lines.push(loc('equip_affix_' + key, [(totals[key] * 100).toFixed(2)]) +
            ' ×' + counts[key] + ' · 共鸣 +' + (bonus[key] * 100).toFixed(2) + '%');
    });
    return { counts: counts, bonus: bonus, lines: lines };
}

function computeAffixComboBonus(){
    let keys = {};
    let totals = {};
    listWornItems().forEach(function(item){
        (item.affixes || []).forEach(function(a){
            keys[a.key] = (keys[a.key] || 0) + 1;
            totals[a.key] = (totals[a.key] || 0) + a.val;
        });
    });
    let bonus = {};
    let lines = [];
    AFFIX_COMBOS.forEach(function(combo){
        if (keys[combo.a] && keys[combo.b]){
            bonus[combo.target] = (bonus[combo.target] || 0) + (totals[combo.target] || 0) * combo.rate;
            lines.push(combo.label);
        }
    });
    return { bonus: bonus, lines: lines };
}

function sumEquippedAffix(key){
    ensureEquipmentState();
    let sum = 0;
    for (let i = 0; i < EQUIP_SLOT_COUNT; i++){
        if (!slotUnlocked(i)){
            continue;
        }
        let item = findEquippedItem(i);
        if (!item || !item.affixes){
            continue;
        }
        item.affixes.forEach(function(a){
            if (a.key === key){
                sum += a.val;
            }
        });
    }
    let resonance = computeAffixResonance();
    let combos = computeAffixComboBonus();
    let loreMult = 1 + (global.equipment.relicResearch || 0) * 0.02;
    return (sum + (resonance.bonus[key] || 0) + (combos.bonus[key] || 0)) * loreMult;
}

function setBonusValue(key){
    let b = computeWornSetBonus().bonus;
    return b[key] || 0;
}

export function itemEnhancePowerPct(item){
    if (!item){
        return 0;
    }
    let mult = EQUIP_ENHANCE_PROD * item.tier * (1 + (item.enhance || 0) * EQUIP_ENHANCE_LEVEL_SCALE);
    return +(mult * 100).toFixed(2);
}

export function itemAffixSummary(item){
    if (!item || !item.affixes || !item.affixes.length){
        return '';
    }
    return itemAffixLines(item).join(' · ');
}

export function engraveAffix(itemUid, affixIndex){
    ensureEquipmentState();
    let item = getItemByUid(itemUid);
    if (!item || !item.affixes || !item.affixes[affixIndex]){
        return 'missing';
    }
    if (item.engraving && item.engraving.length){
        return 'used';
    }
    let cost = 35 * item.tier;
    let stone = Math.max(1, Math.ceil(item.tier / 2));
    let m = global.equipment.materials;
    if (m.dust < cost || m.reforgeStone < stone){
        return 'funds';
    }
    m.dust -= cost;
    m.reforgeStone -= stone;
    let affix = item.affixes[affixIndex];
    affix.val = +(affix.val * 1.12).toFixed(4);
    item.engraving = [affixIndex];
    return 'ok';
}

export function awakenRelic(itemUid){
    ensureEquipmentState();
    let item = getItemByUid(itemUid);
    if (!item){
        return 'missing';
    }
    if (item.awakened){
        return 'used';
    }
    let dust = 65 * item.tier;
    let stones = Math.max(2, item.tier);
    let m = global.equipment.materials;
    if (m.dust < dust || m.strengthenStone < stones){
        return 'funds';
    }
    m.dust -= dust;
    m.strengthenStone -= stones;
    (item.affixes || []).forEach(function(a){
        a.val = +(a.val * 1.06).toFixed(4);
    });
    item.awakened = true;
    return 'ok';
}

export function equipmentPowerBonus(){
    ensureEquipmentState();
    let mult = sumEquippedAffix('prod') + setBonusValue('prod');
    for (let i = 0; i < EQUIP_SLOT_COUNT; i++){
        if (!slotUnlocked(i)){
            continue;
        }
        let item = findEquippedItem(i);
        if (item){
            mult += EQUIP_ENHANCE_PROD * item.tier * (1 + (item.enhance || 0) * EQUIP_ENHANCE_LEVEL_SCALE);
        }
    }
    return mult;
}

export function equipmentKnowledgeBonus(){
    return sumEquippedAffix('know') + setBonusValue('know');
}

export function equipmentLootBonus(){
    return sumEquippedAffix('loot') + setBonusValue('loot');
}

export function equipmentSurviveBonus(){
    return sumEquippedAffix('survive') + setBonusValue('survive');
}

export function equipmentForgeMeldBonus(){
    return sumEquippedAffix('meld');
}

export function equipmentSynthRiteBonus(){
    return sumEquippedAffix('rite');
}

export function equipmentExpeditionHasteBonus(){
    return Math.min(0.42, sumEquippedAffix('haste'));
}

export function equipmentLegionExtraRuns(){
    return Math.min(2, Math.floor(sumEquippedAffix('legion') / 0.1));
}

function relicMods(){
    return aggregateRelicMods(listWornItems());
}

/** 发电机 struct ID → 出力倍率（1.12 = +12%） */
export function equipmentGeneratorPowerMult(generatorId){
    let bonus = relicMods().power[generatorId] || 0;
    return Math.max(0.5, 1 + bonus);
}

export function equipmentCraftsmanModBonus(){
    return relicMods().craftsman;
}

export function equipmentPopGrowthBonus(){
    return relicMods().popGrowth;
}

export function equipmentPopCapMult(){
    return 1 + relicMods().popCap;
}

export function equipmentJobOutputMult(jobId){
    return 1 + (relicMods().job[jobId] || 0);
}

/** 士兵 / 地狱军 / 伊甸部队战力评级倍率 */
export function equipmentCombatRatingMult(){
    return Math.max(0.25, 1 + relicMods().combatRating);
}

/** 真航星系巡逻战力评级（平加在舰船火力合计上，仍受传感器折算） */
export function equipmentRegionSecurityFlat(){
    return Math.max(0, Math.floor(relicMods().regionSecurity));
}