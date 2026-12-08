import { loc } from '../locale.js';
import { CUSTOM_RELIC_SPIRITS } from './customRelicEffects.js';

/**
 * 遗灵：独立于数值词缀的「特技」，每件遗物最多 1 个，穿戴后叠加触发不同系统。
 */
export const RELIC_SPIRIT_DEFS = {
    scavenger_core: {
        tierMin: 2, weight: 12,
        tags: ['expedition']
    },
    gene_spore: {
        tierMin: 3, weight: 10,
        tags: ['expedition', 'science']
    },
    war_banner: {
        tierMin: 2, weight: 11,
        tags: ['expedition', 'military']
    },
    lucky_anvil: {
        tierMin: 2, weight: 10,
        tags: ['forge']
    },
    mirror_shard: {
        tierMin: 3, weight: 9,
        tags: ['forge']
    },
    mutagen_vial: {
        tierMin: 3, weight: 8,
        tags: ['expedition', 'world']
    },
    rift_compass: {
        tierMin: 4, weight: 7,
        tags: ['expedition']
    },
    miner_lamp: {
        tierMin: 2, weight: 10,
        tags: ['expedition']
    },
    vault_rune: {
        tierMin: 3, weight: 9,
        tags: ['economy']
    },
    market_chit: {
        tierMin: 3, weight: 8,
        tags: ['economy']
    },
    midnight_coffer: {
        tierMin: 4, weight: 7,
        tags: ['world']
    },
    chaos_bead: {
        tierMin: 5, weight: 6,
        tags: ['expedition']
    },
    set_echo: {
        tierMin: 4, weight: 6,
        tags: ['gear']
    },
    plague_ward: {
        tierMin: 3, weight: 9,
        tags: ['expedition']
    },
    scholar_candle: {
        tierMin: 2, weight: 11,
        tags: ['science']
    },
    tax_seal: {
        tierMin: 4, weight: 7,
        tags: ['economy']
    }
};

const SPIRIT_IDS = Object.keys(RELIC_SPIRIT_DEFS);

export function spiritLabel(spiritId){
    if (!spiritId){
        return '';
    }
    let custom = CUSTOM_RELIC_SPIRITS[spiritId];
    if (custom && custom.name){
        return custom.name;
    }
    if (custom && custom.nameKey){
        return loc(custom.nameKey);
    }
    if (!RELIC_SPIRIT_DEFS[spiritId]){
        return '';
    }
    return loc(`equip_spirit_${spiritId}_name`);
}

export function spiritDescribe(spiritId){
    if (!spiritId){
        return '';
    }
    let custom = CUSTOM_RELIC_SPIRITS[spiritId];
    if (custom && custom.desc){
        return custom.desc;
    }
    if (custom && custom.descKey){
        return loc(custom.descKey);
    }
    if (!RELIC_SPIRIT_DEFS[spiritId]){
        return '';
    }
    return loc(`equip_spirit_${spiritId}_desc`);
}

function formatModPct(dec){
    return (dec * 100).toFixed(Math.abs(dec) >= 0.1 ? 0 : 1);
}

function powerStructLabel(id){
    let key = `struct_${id}_title`;
    let label = loc(key);
    return label && label !== key ? label : id;
}

function pushCustomSpiritMods(parts, mods){
    if (!mods){
        return;
    }
    if (typeof mods.craftsman === 'number'){
        parts.push(loc('equip_mod_craftsman', [formatModPct(mods.craftsman)]));
    }
    if (typeof mods.popGrowth === 'number'){
        parts.push(loc('equip_mod_pop_growth', [formatModPct(mods.popGrowth)]));
    }
    if (typeof mods.popCap === 'number'){
        parts.push(loc('equip_mod_pop_cap', [formatModPct(mods.popCap)]));
    }
    if (typeof mods.combatRating === 'number'){
        parts.push(loc('equip_mod_combat_rating', [formatModPct(mods.combatRating)]));
    }
    if (typeof mods.regionSecurity === 'number'){
        parts.push(loc('equip_mod_region_security', [mods.regionSecurity]));
    }
    if (mods.power && typeof mods.power === 'object'){
        Object.keys(mods.power).forEach(function(pid){
            parts.push(loc('equip_mod_power_plant', [powerStructLabel(pid), formatModPct(mods.power[pid])]));
        });
    }
}

/** Concrete numbers for tooltips / relic list (tier scales a few built-in spirits). */
export function spiritEffectStats(spiritId, tier){
    if (!spiritId){
        return '';
    }
    tier = Math.max(1, Math.min(6, tier || 1));
    let parts = [];
    switch (spiritId){
        case 'scavenger_core':
            parts.push(loc('equip_spirit_stat_extra_roll', [22]));
            parts.push(loc('equip_spirit_stat_loot_chance', [12]));
            break;
        case 'gene_spore':
            parts.push(loc('equip_spirit_stat_know_per_run', [8 + tier * 14]));
            break;
        case 'war_banner':
            parts.push(loc('equip_spirit_stat_survivor', [5.5]));
            break;
        case 'lucky_anvil':
            parts.push(loc('equip_spirit_stat_forge_dust', [4 + tier * 2]));
            break;
        case 'mirror_shard':
            parts.push(loc('equip_spirit_stat_reforge_free', [18]));
            break;
        case 'mutagen_vial':
            parts.push(loc('equip_spirit_stat_daily_loot', [10]));
            break;
        case 'rift_compass':
            parts.push(loc('equip_spirit_stat_force_affix', []));
            break;
        case 'miner_lamp':
            parts.push(loc('equip_spirit_stat_familiarity', [1]));
            break;
        case 'vault_rune':
            parts.push(loc('equip_spirit_stat_craft', [formatModPct(0.025 + tier * 0.004)]));
            break;
        case 'market_chit':
            parts.push(loc('equip_spirit_stat_trade', [formatModPct(0.035 + tier * 0.005)]));
            break;
        case 'midnight_coffer':
            parts.push(loc('equip_spirit_stat_midnight', [12 + tier * 8, tier >= 4 ? 1 : 0]));
            break;
        case 'chaos_bead':
            parts.push(loc('equip_spirit_stat_dup_loot', [10]));
            break;
        case 'set_echo':
            parts.push(loc('equip_spirit_stat_set_echo', []));
            break;
        case 'plague_ward':
            parts.push(loc('equip_spirit_stat_casualty_cut', [18]));
            break;
        case 'scholar_candle':
            parts.push(loc('equip_spirit_stat_scholar_know', [formatModPct(0.02 + tier * 0.006)]));
            break;
        case 'tax_seal':
            parts.push(loc('equip_spirit_stat_tax', [formatModPct(0.015 + tier * 0.003)]));
            break;
        default:
            break;
    }
    let custom = CUSTOM_RELIC_SPIRITS[spiritId];
    if (custom && custom.mods){
        pushCustomSpiritMods(parts, custom.mods);
    }
    return parts.join(' · ');
}

export function spiritRollChance(tier){
    if (tier <= 1){ return 0.08; }
    if (tier === 2){ return 0.18; }
    if (tier === 3){ return 0.3; }
    if (tier === 4){ return 0.45; }
    if (tier === 5){ return 0.58; }
    return 0.72;
}

export function rollSpiritForTier(tier, randFn){
    tier = Math.max(1, Math.min(6, tier || 1));
    if ((randFn() || Math.random()) > spiritRollChance(tier)){
        return null;
    }
    let pool = SPIRIT_IDS.filter(function(id){
        return RELIC_SPIRIT_DEFS[id].tierMin <= tier;
    });
    Object.keys(CUSTOM_RELIC_SPIRITS).forEach(function(id){
        if (CUSTOM_RELIC_SPIRITS[id].tierMin <= tier){
            pool.push(id);
        }
    });
    if (!pool.length){
        return null;
    }
    let total = 0;
    pool.forEach(function(id){
        if (RELIC_SPIRIT_DEFS[id]){
            total += RELIC_SPIRIT_DEFS[id].weight;
        }
        else if (CUSTOM_RELIC_SPIRITS[id]){
            total += CUSTOM_RELIC_SPIRITS[id].weight || 8;
        }
    });
    let roll = (randFn() || Math.random()) * total;
    for (let i = 0; i < pool.length; i++){
        let id = pool[i];
        let w = RELIC_SPIRIT_DEFS[id] ? RELIC_SPIRIT_DEFS[id].weight : (CUSTOM_RELIC_SPIRITS[id].weight || 8);
        roll -= w;
        if (roll <= 0){
            return id;
        }
    }
    return pool[pool.length - 1];
}

/** @param {Array<{spiritId?: string}>} wornItems */
export function aggregateSpiritEffects(wornItems){
    let fx = {
        extraLootRollChance: 0,
        survivorBonusRate: 0,
        strengthenDustBonus: 0,
        reforgeFreeChance: 0,
        dailyMutationLootMult: 1,
        forceRunAffix: false,
        familiarityBonus: 0,
        craftMult: 1,
        tradeSellMult: 1,
        taxBonus: 0,
        knowPerExpedition: 0,
        midnightDust: 0,
        midnightStone: 0,
        duplicateLootChance: 0,
        setEcho: false,
        stageCasualtyCut: 0,
        scholarKnowMult: 1,
        scavengerExtraRoll: 0
    };
    if (!wornItems || !wornItems.length){
        return fx;
    }
    wornItems.forEach(function(it){
        if (!it || !it.spiritId){
            return;
        }
        switch (it.spiritId){
            case 'scavenger_core':
                fx.scavengerExtraRoll += 0.22;
                fx.extraLootRollChance += 0.12;
                break;
            case 'gene_spore':
                fx.knowPerExpedition += 8 + it.tier * 14;
                break;
            case 'war_banner':
                fx.survivorBonusRate += 0.055;
                break;
            case 'lucky_anvil':
                fx.strengthenDustBonus += 4 + it.tier * 2;
                break;
            case 'mirror_shard':
                fx.reforgeFreeChance += 0.18;
                break;
            case 'mutagen_vial':
                fx.dailyMutationLootMult *= 1.1;
                break;
            case 'rift_compass':
                fx.forceRunAffix = true;
                break;
            case 'miner_lamp':
                fx.familiarityBonus += 1;
                break;
            case 'vault_rune':
                fx.craftMult *= 1 + 0.025 + it.tier * 0.004;
                break;
            case 'market_chit':
                fx.tradeSellMult *= 1 + 0.035 + it.tier * 0.005;
                break;
            case 'midnight_coffer':
                fx.midnightDust += 12 + it.tier * 8;
                fx.midnightStone += it.tier >= 4 ? 1 : 0;
                break;
            case 'chaos_bead':
                fx.duplicateLootChance += 0.1;
                break;
            case 'set_echo':
                fx.setEcho = true;
                break;
            case 'plague_ward':
                fx.stageCasualtyCut += 0.18;
                break;
            case 'scholar_candle':
                fx.scholarKnowMult *= 1 + 0.02 + it.tier * 0.006;
                break;
            case 'tax_seal':
                fx.taxBonus += 0.015 + it.tier * 0.003;
                break;
            default:
                break;
        }
    });
  fx.reforgeFreeChance = Math.min(0.65, fx.reforgeFreeChance);
    fx.duplicateLootChance = Math.min(0.35, fx.duplicateLootChance);
    fx.survivorBonusRate = Math.min(0.25, fx.survivorBonusRate);
    fx.stageCasualtyCut = Math.min(0.55, fx.stageCasualtyCut);
    return fx;
}

export function spiritCodexRows(discovered){
    discovered = discovered || {};
    let allIds = SPIRIT_IDS.concat(Object.keys(CUSTOM_RELIC_SPIRITS));
    return allIds.filter(function(id, idx, arr){
        return discovered[id] && arr.indexOf(id) === idx;
    }).map(function(id){
        let def = RELIC_SPIRIT_DEFS[id] || CUSTOM_RELIC_SPIRITS[id] || {};
        return {
            id: id,
            name: spiritLabel(id),
            desc: spiritDescribe(id),
            stats: spiritEffectStats(id, Math.max(def.tierMin || 3, 3)),
            tags: (def.tags || []).map(function(t){
                return loc(`equip_spirit_tag_${t}`);
            })
        };
    });
}