import { loc } from '../locale.js';
import { CUSTOM_RELIC_SPIRITS, RELIC_JOB_BLOCKLIST } from './customRelicEffects.js';
import { RELIC_SPIRIT_DEFS } from './spirits.js';

export function mergedSpiritDef(spiritId){
    if (!spiritId){
        return null;
    }
    if (CUSTOM_RELIC_SPIRITS[spiritId]){
        return CUSTOM_RELIC_SPIRITS[spiritId];
    }
    if (RELIC_SPIRIT_DEFS[spiritId]){
        return RELIC_SPIRIT_DEFS[spiritId];
    }
    return null;
}

export function customSpiritLabel(spiritId){
    let def = CUSTOM_RELIC_SPIRITS[spiritId];
    if (def && def.name){
        return def.name;
    }
    if (def && def.nameKey){
        return loc(def.nameKey);
    }
    if (RELIC_SPIRIT_DEFS[spiritId]){
        return loc(`equip_spirit_${spiritId}_name`);
    }
    return spiritId;
}

export function customSpiritDescribe(spiritId){
    let def = CUSTOM_RELIC_SPIRITS[spiritId];
    if (def && def.desc){
        return def.desc;
    }
    if (def && def.descKey){
        return loc(def.descKey);
    }
    if (RELIC_SPIRIT_DEFS[spiritId]){
        return loc(`equip_spirit_${spiritId}_desc`);
    }
    return '';
}

export function isCustomSpirit(spiritId){
    return !!(spiritId && CUSTOM_RELIC_SPIRITS[spiritId]);
}

/** @param {Array<{spiritId?: string}>} wornItems */
export function aggregateRelicMods(wornItems){
    let mods = {
        power: {},
        craftsman: 0,
        popGrowth: 0,
        popCap: 0,
        combatRating: 0,
        regionSecurity: 0,
        job: {}
    };
    if (!wornItems){
        return mods;
    }
    wornItems.forEach(function(it){
        if (!it || !it.spiritId){
            return;
        }
        let def = CUSTOM_RELIC_SPIRITS[it.spiritId];
        if (!def || !def.mods){
            return;
        }
        let m = def.mods;
        if (m.power){
            Object.keys(m.power).forEach(function(key){
                mods.power[key] = (mods.power[key] || 0) + m.power[key];
            });
        }
        if (typeof m.craftsman === 'number'){
            mods.craftsman += m.craftsman;
        }
        if (typeof m.popGrowth === 'number'){
            mods.popGrowth += m.popGrowth;
        }
        if (typeof m.popCap === 'number'){
            mods.popCap += m.popCap;
        }
        if (typeof m.combatRating === 'number'){
            mods.combatRating += m.combatRating;
        }
        if (typeof m.regionSecurity === 'number'){
            mods.regionSecurity += m.regionSecurity;
        }
        if (m.job){
            Object.keys(m.job).forEach(function(jobId){
                if (RELIC_JOB_BLOCKLIST.indexOf(jobId) !== -1){
                    return;
                }
                mods.job[jobId] = (mods.job[jobId] || 0) + m.job[jobId];
            });
        }
    });
    return mods;
}

export function customSpiritRollPool(tier){
    return Object.keys(CUSTOM_RELIC_SPIRITS).filter(function(id){
        return CUSTOM_RELIC_SPIRITS[id].tierMin <= tier;
    });
}

export function customSpiritWeight(id){
    let def = CUSTOM_RELIC_SPIRITS[id];
    return def && def.weight ? def.weight : 8;
}