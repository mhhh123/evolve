/**
 * ========== 自定义遗物 / 遗灵效果（主要改这个文件）==========
 *
 * 每条目 = 一种可随机 roll 到、或用尘觉醒的「遗灵」。
 *
 * mods 字段：
 *   power       — 设施发电出力，按发电机 ID 写小数（0.12 = +12%）
 *                 常用 ID：coal_power, oil_power, fission_power, geothermal,
 *                 e_reactor, fusion, fusion_generator, alien_space_station, sun_swarm
 *   craftsman   — 全局制造成品倍率加成（小数）
 *   popGrowth   — 人口自然增长：提高繁殖掷骰下限（小数，可叠加）
 *   popCap      — 有效人口上限倍率（小数）
 *   combatRating — 士兵 / 地狱军 / 伊甸部队「战力评级」倍率加成（小数，0.1 = +10%）
 *   regionSecurity — 真航巡逻「区域战力评级」平加（整数，与舰船火力同量纲，如 50）
 *
 * 不做石头 / 木头 / 食物相关（勿写 lumberjack、quarry_worker、farmer 等基础采集职业）。
 *
 * 复制一条改 id / name / desc / mods 即可新增。
 */
export const CUSTOM_RELIC_SPIRITS = {
    /** 示例：电厂类遗物 */
    user_coil_blessing: {
        tierMin: 2,
        weight: 12,
        tags: ['industry'],
        name: '线圈赐福',
        desc: '燃煤 / 油 / 核能 / 地热 / 反应堆等出力提升。',
        mods: {
            power: {
                coal_power: 0.14,
                oil_power: 0.14,
                fission_power: 0.12,
                geothermal: 0.1,
                e_reactor: 0.1,
                fusion: 0.12,
                fusion_generator: 0.12
            }
        }
    },
    /** 示例：工匠 efficiency */
    user_artisan_oath: {
        tierMin: 3,
        weight: 10,
        tags: ['economy'],
        name: '工匠誓约',
        desc: '全类型制造成品效率提升。',
        mods: {
            craftsman: 0.12
        }
    },
    /** 示例：人口增长与上限 */
    user_nursery_charm: {
        tierMin: 2,
        weight: 11,
        tags: ['civic'],
        name: '育婴护符',
        desc: '人口更容易增长，有效人口上限提高。',
        mods: {
            popGrowth: 0.18,
            popCap: 0.06
        }
    },
    /** 示例：太阳能专精（可再复制改数值） */
    user_solar_crown: {
        tierMin: 4,
        weight: 8,
        tags: ['industry'],
        name: '日冕残片',
        desc: '太阳卫星阵发电量提升。',
        mods: {
            power: {
                sun_swarm: 0.22
            }
        }
    },
    /** 示例：战力评级（地面出征 + 真航巡逻） */
    user_war_echo: {
        tierMin: 3,
        weight: 9,
        tags: ['military'],
        name: '战团遗响',
        desc: '士兵战力评级提高；真航巡逻区域战力小幅上升。',
        mods: {
            combatRating: 0.1,
            regionSecurity: 35
        }
    }
};

/** 自定义遗灵不作用于这些职业（石头 / 木头 / 食物链） */
export const RELIC_JOB_BLOCKLIST = [
    'lumberjack', 'quarry_worker', 'farmer', 'farmhand', 'forager', 'hunter'
];

/** 发电机 ID 说明（写 power 时用） */
export const RELIC_POWER_STRUCT_HINTS = [
    'coal_power', 'oil_power', 'fission_power', 'geothermal', 'e_reactor',
    'fusion', 'fusion_generator', 'alien_space_station', 'sun_swarm'
];