import { global } from './vars.js';
import { loc } from './locale.js';
import { vBind, clearElement, messageQueue, traitEffectDescription } from './functions.js';
import {
    races,
    traits,
    cleanAddTrait,
    combineTraits,
    traitSkin,
    traitRank,
    setTraitRank
} from './races.js';
import { arpa } from './arpa.js';

const CONFLICT_PAIRS = [
    ['dumb', 'smart'],
    ['herbivore', 'carnivore']
];

const SKIP_TRAITS = new Set(['evil', 'soul_eater', 'artifical', 'catnip', 'anise']);

const RACE_NON_TRAIT_KEYS = new Set([
    'species', 'fanatic', 'fanaticism', 'traitlist', 'inactiveTraits', 'ss_traits',
    'gtrait', 'srace', 'hrt', 'maintype', 'universe', 'cataclysm', 'lone_survivor',
    'orbit_decayed', 'unrestrained', 'warlord', 'empowered', 'rejuvenated', 'artifical',
    'pet', 'possess', 'ascended', 'technophobe', 'custom', 'name', 'entity', 'desc'
]);

const RANK_LADDER = [0.1, 0.25, 0.5, 1, 2, 3, 4];
const TRAIT_OFFER_SLOTS = 10;

let unlimitedTraitVarsInstalled = false;

export function ensureUnlimitedTraitVars(){
    if (unlimitedTraitVarsInstalled){
        return;
    }
    if (!traits || typeof traits !== 'object'){
        return;
    }
    unlimitedTraitVarsInstalled = true;
    Object.keys(traits).forEach(function(trait){
        let def = traits[trait];
        if (typeof def.vars !== 'function'){
            return;
        }
        let orig = def.vars;
        def.vars = function(r){
            r = r || traitRank(trait) || 1;
            if (typeof r === 'number' && r > 4){
                let v3 = orig.call(def, 3);
                let v4 = orig.call(def, 4);
                if (v4 === undefined){
                    return orig.call(def, 4);
                }
                if (Array.isArray(v4) && Array.isArray(v3)){
                    let out = [];
                    for (let i = 0; i < v4.length; i++){
                        let prev = v3[i] !== undefined ? v3[i] : v4[i];
                        let step = v4[i] - prev;
                        out.push(+(v4[i] + step * (r - 4)).toFixed(5));
                    }
                    return out;
                }
                if (typeof v4 === 'number' && typeof v3 === 'number'){
                    return +(v4 + (v4 - v3) * (r - 4)).toFixed(5);
                }
                return v4;
            }
            return orig.call(def, r);
        };
    });
}

function costMult(){
    let m = global.settings.knowledgeTraitCostMult;
    if (typeof m === 'number' && m > 0){
        return m;
    }
    return 1;
}

function playerGenusTypes(){
    let spec = races[global.race.species];
    if (!spec){
        return ['humanoid'];
    }
    if (spec.type === 'hybrid' && spec.hybrid){
        return spec.hybrid.slice();
    }
    return [spec.type];
}

export function traitShopOffspec(trait){
    let t = traits[trait];
    if (!t || !t.origin){
        return true;
    }
    if (t.origin === 'hybrid'){
        return false;
    }
    return !playerGenusTypes().includes(t.origin);
}

function traitMagnitude(trait){
    let v = traits[trait] ? Math.abs(traits[trait].val) : 1;
    return Math.max(1, v);
}

function creepStrength(){
    let c = global.settings.knowledgeTraitCreep;
    if (typeof c === 'number' && c >= 0){
        return c;
    }
    return 0.45;
}

/** 1-based step index for upgrade pricing (unbounded). */
export function rankToUpgradeLevel(rank){
    if (rank === undefined || rank === null){
        return 1;
    }
    let idx = RANK_LADDER.indexOf(rank);
    if (idx >= 0){
        return idx + 1;
    }
    if (typeof rank === 'number' && rank >= 5){
        return 7 + (rank - 5);
    }
    if (rank === 4){
        return 7;
    }
    return 1;
}

function upgradeCreepFactor(level){
    return 1 + Math.log1p(level) * creepStrength();
}

export function displayTraitRank(trait){
    let raw = global.race[trait];
    if (typeof raw === 'number' && raw >= 5){
        return raw;
    }
    return traitRank(trait);
}

export function knowledgeTraitBuyCost(trait){
    let base = 12000 * traitMagnitude(trait);
    if (traitShopOffspec(trait)){
        base *= 1.1;
    }
    if (traits[trait] && traits[trait].type === 'genus'){
        base *= 1.2;
    }
    return Math.floor(base * costMult());
}

export function knowledgeTraitUpgradeCost(trait){
    let rank = global.race[trait];
    if (!rank){
        return 0;
    }
    let level = rankToUpgradeLevel(rank);
    return Math.floor(6000 * traitMagnitude(trait) * upgradeCreepFactor(level) * costMult());
}

function knowledgeBalance(){
    return global.resource.Knowledge ? global.resource.Knowledge.amount : 0;
}

function traitConflictBlocked(trait){
    for (let i = 0; i < CONFLICT_PAIRS.length; i++){
        let pair = CONFLICT_PAIRS[i];
        if (pair.includes(trait)){
            let other = pair[0] === trait ? pair[1] : pair[0];
            if (global.race[other]){
                return other;
            }
        }
    }
    return false;
}

function ensureTraitOfferState(){
    if (!Array.isArray(global.settings.knowledgeTraitOffers)){
        global.settings.knowledgeTraitOffers = [];
    }
}

function purchasableTraitPool(){
    return traitCatalog().filter(function(trait){
        if (global.race[trait]){
            return false;
        }
        if (traitConflictBlocked(trait)){
            return false;
        }
        return true;
    });
}

function pickRandomTraits(pool, count){
    let copy = pool.slice();
    let out = [];
    while (out.length < count && copy.length){
        let i = Math.floor(Math.random() * copy.length);
        out.push(copy.splice(i, 1)[0]);
    }
    return out;
}

export function ensureKnowledgeTraitOffers(){
    ensureTraitOfferState();
    let offers = global.settings.knowledgeTraitOffers;
    offers = offers.filter(function(trait){
        return trait && traits[trait] && !global.race[trait] && !traitConflictBlocked(trait);
    });
    if (offers.length < TRAIT_OFFER_SLOTS){
        let pool = purchasableTraitPool().filter(function(t){
            return offers.indexOf(t) === -1;
        });
        let need = TRAIT_OFFER_SLOTS - offers.length;
        offers = offers.concat(pickRandomTraits(pool, need));
    }
    global.settings.knowledgeTraitOffers = offers.slice(0, TRAIT_OFFER_SLOTS);
    return global.settings.knowledgeTraitOffers;
}

export function knowledgeTraitRefreshCost(){
    return Math.floor(7500 * costMult());
}

export function refreshKnowledgeTraitOffers(){
    ensureTraitOfferState();
    let cost = knowledgeTraitRefreshCost();
    if (knowledgeBalance() < cost){
        return 'funds';
    }
    global.resource.Knowledge.amount -= cost;
    let pool = purchasableTraitPool();
    global.settings.knowledgeTraitOffers = pickRandomTraits(pool, Math.min(TRAIT_OFFER_SLOTS, pool.length));
    return 'ok';
}

function isDisplayableTrait(trait){
    if (!trait || RACE_NON_TRAIT_KEYS.has(trait)){
        return false;
    }
    if (!traits[trait]){
        return false;
    }
    if (SKIP_TRAITS.has(trait)){
        return false;
    }
    return true;
}

function traitRankOnRace(trait){
    if (global.race[trait]){
        return global.race[trait];
    }
    if (global.race.inactiveTraits && global.race.inactiveTraits[trait]){
        return global.race.inactiveTraits[trait];
    }
    return null;
}

function isKnowledgeShopTraitType(trait){
    let type = traits[trait] ? traits[trait].type : '';
    return type === 'major' || type === 'genus';
}

export function playerOwnedTraitIds(){
    let ids = {};
    function scan(obj){
        if (!obj){
            return;
        }
        Object.keys(obj).forEach(function(key){
            if (!isDisplayableTrait(key)){
                return;
            }
            if (obj[key]){
                ids[key] = true;
            }
        });
    }
    scan(global.race);
    scan(global.race.inactiveTraits);
    return Object.keys(ids).sort(function(a, b){
        let ta = traits[a].type;
        let tb = traits[b].type;
        if (ta !== tb){
            return ta > tb ? 1 : -1;
        }
        return traitSkin('name', a).localeCompare(traitSkin('name', b));
    });
}

export function playerOwnedTraitCount(){
    return playerOwnedTraitIds().length;
}

function traitRowForId(trait){
    if (!traits[trait]){
        return null;
    }
    let owned = !!traitRankOnRace(trait);
    let fx = traitEffectLines(trait, owned);
    let conflict = traitConflictBlocked(trait);
    let shopType = isKnowledgeShopTraitType(trait);
    return {
        id: trait,
        name: traitSkin('name', trait),
        desc: traitSkin('desc', trait),
        effectNow: fx.effectNow,
        effectNext: shopType ? fx.effectNext : '',
        previewRank: fx.nextRank,
        type: traits[trait].type,
        offspec: traitShopOffspec(trait),
        owned: owned,
        viewOnly: owned && !shopType,
        rank: fx.rank,
        rankRaw: traitRankOnRace(trait),
        buyCost: knowledgeTraitBuyCost(trait),
        upgradeCost: owned && shopType ? knowledgeTraitUpgradeCost(trait) : 0,
        canBuy: !owned && !conflict && shopType,
        canUpgrade: owned && canUpgradeTrait(trait) && shopType,
        conflict: conflict ? traitSkin('name', conflict) : '',
        origin: traits[trait].origin || ''
    };
}

function traitCatalog(){
    let keys = {};
    Object.keys(races).forEach(function(race){
        if (['junker', 'sludge', 'ultra_sludge'].includes(race)){
            return;
        }
        Object.keys(races[race].traits || {}).forEach(function(trait){
            keys[trait] = true;
        });
    });
    return Object.keys(keys).filter(function(trait){
        if (!traits[trait]){
            return false;
        }
        if (SKIP_TRAITS.has(trait)){
            return false;
        }
        let type = traits[trait].type;
        return type === 'major' || type === 'genus';
    }).sort();
}

function startRankForTrait(trait){
    return traitShopOffspec(trait) ? 0.5 : 1;
}

function previewNextTraitRank(trait, current){
    if (current === undefined || current === null || current === false){
        return startRankForTrait(trait);
    }
    if (typeof current === 'number' && current >= 4 && Math.floor(current) === current){
        return current >= 5 ? current + 1 : 5;
    }
    let idx = RANK_LADDER.indexOf(current);
    if (idx >= 0 && idx < RANK_LADDER.length - 1){
        return RANK_LADDER[idx + 1];
    }
    if (current === 4){
        return 5;
    }
    return current;
}

function traitEffectLines(trait, owned){
    ensureUnlimitedTraitVars();
    let rank = owned ? (displayTraitRank(trait) || traitRankOnRace(trait)) : startRankForTrait(trait);
    let effectNow = traitEffectDescription(trait, rank);
    let nextRank = previewNextTraitRank(trait, owned ? traitRankOnRace(trait) : rank);
    let effectNext = '';
    if (!owned || (owned && nextRank !== rank)){
        effectNext = traitEffectDescription(trait, nextRank);
    }
    return { rank: rank, nextRank: nextRank, effectNow: effectNow, effectNext: effectNext };
}

function canUpgradeTrait(trait){
    return !!global.race[trait];
}

function bumpTraitRank(trait){
    let r = global.race[trait];
    if (!r){
        return false;
    }
    if (typeof r === 'number' && r >= 4 && Math.floor(r) === r){
        global.race[trait] = r >= 5 ? r + 1 : 5;
        return true;
    }
    if (setTraitRank(trait)){
        return true;
    }
    if (r === 4){
        global.race[trait] = 5;
        return true;
    }
    return false;
}

export function buildKnowledgeTraitRows(filter){
    let rows = [];
    if (filter === 'buy'){
        ensureKnowledgeTraitOffers().forEach(function(trait){
            let row = traitRowForId(trait);
            if (row && !row.owned){
                rows.push(row);
            }
        });
        return rows;
    }
    if (filter === 'owned'){
        playerOwnedTraitIds().forEach(function(trait){
            let row = traitRowForId(trait);
            if (row){
                rows.push(row);
            }
        });
        return rows;
    }
    traitCatalog().forEach(function(trait){
        let row = traitRowForId(trait);
        if (row){
            rows.push(row);
        }
    });
    return rows;
}

function refreshGameplay(){
    combineTraits();
    if (typeof drawTech === 'function'){
        drawTech();
    }
    if (typeof drawCity === 'function'){
        drawCity();
    }
    arpa('Genetics');
}

export function purchaseTraitWithKnowledge(trait){
    if (global.race[trait] || !traits[trait]){
        return 'owned';
    }
    let blocked = traitConflictBlocked(trait);
    if (blocked){
        return 'conflict';
    }
    let cost = knowledgeTraitBuyCost(trait);
    if (knowledgeBalance() < cost){
        return 'funds';
    }
    global.resource.Knowledge.amount -= cost;
    global.race[trait] = startRankForTrait(trait);
    cleanAddTrait(trait);
    ensureTraitOfferState();
    let offers = global.settings.knowledgeTraitOffers;
    let pos = offers.indexOf(trait);
    if (pos !== -1){
        offers.splice(pos, 1);
    }
    refreshGameplay();
    return 'ok';
}

export function upgradeTraitWithKnowledge(trait){
    if (!global.race[trait]){
        return 'missing';
    }
    if (!canUpgradeTrait(trait)){
        return 'missing';
    }
    let cost = knowledgeTraitUpgradeCost(trait);
    if (knowledgeBalance() < cost){
        return 'funds';
    }
    global.resource.Knowledge.amount -= cost;
    if (!bumpTraitRank(trait)){
        return 'missing';
    }
    refreshGameplay();
    return 'ok';
}

function bindShopPanel(initialFilter){
    initialFilter = initialFilter === 'owned' ? 'owned' : 'buy';
    let panel = $('<div id="knowledgeTraitPanel" class="crispr-privilege know-trait-shop"></div>');
    $('#knowledgeTraitRoot').append(panel);
    panel.append(`
        <div class="crispr-privilege-inner">
            <p class="crispr-privilege-sub">${loc('know_trait_shop_sub')}</p>
            <div class="crispr-privilege-balances">
                <span>${loc('know_trait_balance')}<span class="has-text-success">{{ knowledge | locale }}</span> ${loc('resource_Knowledge_name')}</span>
            </div>
            <div class="crispr-privilege-filters know-trait-filters">
                <button type="button" class="button is-small" :class="{'is-info': filter === 'buy'}" @click="setFilter('buy')">${loc('know_trait_filter_buy')}</button>
                <button type="button" class="button is-small" :class="{'is-info': filter === 'owned'}" @click="setFilter('owned')">${loc('know_trait_filter_owned')} ({{ ownedCount }})</button>
            </div>
            <div v-if="filter === 'buy'" class="know-trait-refresh-row">
                <p class="know-trait-offer-note">${loc('know_trait_offer_note', [10])}</p>
                <button type="button" class="button is-warning is-small" @click="refreshOffers">${loc('know_trait_refresh_offers')} ({{ refreshCost | locale }} ${loc('resource_Knowledge_name')})</button>
            </div>
            <p v-if="filter === 'owned' && !rows.length" class="know-trait-empty equip-muted">${loc('know_trait_owned_empty')}</p>
            <div class="crispr-privilege-list know-trait-list">
                <motion.card v-for="g in rows" :key="g.id" class="crispr-privilege-card know-trait-card">
                    <div class="crispr-card-head">
                        <span class="crispr-card-title">{{ g.name }}</span>
                        <span class="know-trait-tag tag is-dark">{{ g.type }}</span>
                    </div>
                    <p class="crispr-card-desc">{{ g.desc }}</p>
                    <p v-if="g.effectNow" class="know-trait-effect has-text-success">{{ g.effectNow }}</p>
                    <p v-if="g.effectNext" class="know-trait-effect-next has-text-info">{{ effectNextLabel(g) }}</p>
                    <p class="know-trait-meta">
                        <span v-if="g.offspec" class="has-text-warning">${loc('know_trait_offspec')}</span>
                        <span>{{ 'know_trait_rank' | label }} {{ g.rank }}</span>
                    </p>
                    <p v-if="g.conflict && !g.owned" class="has-text-danger know-trait-conflict">{{ conflictText(g.conflict) }}</p>
                    <div class="crispr-card-foot">
                        <span class="know-trait-cost" v-if="!g.owned">{{ 'know_trait_buy' | label }} {{ g.buyCost | locale }}</span>
                        <span class="know-trait-cost" v-else>{{ 'know_trait_upgrade' | label }} {{ g.upgradeCost | locale }}</span>
                        <button v-if="!g.owned && g.canBuy" type="button" class="crispr-card-btn button is-success is-small" @click="buy(g.id)">${loc('know_trait_btn_buy')}</button>
                        <button v-else-if="!g.owned" type="button" class="crispr-card-btn button is-small" disabled>${loc('know_trait_btn_blocked')}</button>
                        <button v-else-if="g.canUpgrade" type="button" class="crispr-card-btn button is-info is-small" @click="upgrade(g.id)">${loc('know_trait_btn_upgrade')}</button>
                        <span v-else-if="g.viewOnly" class="know-trait-readonly has-text-warning">${loc('know_trait_owned_readonly')}</span>
                    </div>
                </motion.card>
            </div>
        </div>
    `.replace(/<motion\.card/g, '<div').replace(/<\/motion\.card>/g, '</div>'));

    vBind({
        el: '#knowledgeTraitPanel',
        data: {
            filter: initialFilter,
            rows: buildKnowledgeTraitRows(initialFilter),
            knowledge: knowledgeBalance(),
            refreshCost: knowledgeTraitRefreshCost(),
            ownedCount: playerOwnedTraitCount()
        },
        filters: {
            locale(n){
                return Number(n).toLocaleString();
            },
            label(key){
                return loc(key);
            }
        },
        methods: {
            setFilter(f){
                this.filter = f;
                this.refreshView();
            },
            refreshView(){
                this.knowledge = knowledgeBalance();
                this.refreshCost = knowledgeTraitRefreshCost();
                this.ownedCount = playerOwnedTraitCount();
                this.rows = buildKnowledgeTraitRows(this.filter);
            },
            refreshOffers(){
                let r = refreshKnowledgeTraitOffers();
                if (r === 'ok'){
                    messageQueue(loc('know_trait_refresh_ok'), 'success', false, ['progress']);
                }
                else if (r === 'funds'){
                    messageQueue(loc('know_trait_no_funds'), 'warning', false, ['progress']);
                }
                this.refreshView();
            },
            buy(trait){
                let r = purchaseTraitWithKnowledge(trait);
                if (r === 'ok'){
                    messageQueue(loc('know_trait_bought', [traitSkin('name', trait)]), 'success', false, ['progress']);
                }
                else if (r === 'funds'){
                    messageQueue(loc('know_trait_no_funds'), 'warning', false, ['progress']);
                }
                else if (r === 'conflict'){
                    messageQueue(loc('know_trait_conflict_buy'), 'warning', false, ['progress']);
                }
                this.refreshView();
            },
            conflictText(name){
                return loc('know_trait_conflict', [name]);
            },
            effectNextLabel(g){
                if (!g || !g.effectNext){
                    return '';
                }
                return loc('know_trait_effect_next', [g.effectNext, g.previewRank]);
            },
            upgrade(trait){
                let r = upgradeTraitWithKnowledge(trait);
                if (r === 'ok'){
                    messageQueue(loc('know_trait_upgraded', [traitSkin('name', trait)]), 'success', false, ['progress']);
                }
                else if (r === 'funds'){
                    messageQueue(loc('know_trait_no_funds'), 'warning', false, ['progress']);
                }
                this.refreshView();
            }
        }
    });
}

export function openKnowledgeTraitShop(parentVue, initialFilter){
    initialFilter = initialFilter === 'owned' ? 'owned' : 'buy';
    ensureUnlimitedTraitVars();
    let modal = {
        template: '<div id="knowledgeTraitRoot" class="crispr-privilege-modal modalBody"></div>'
    };
    let fullScreen = document.documentElement.classList.contains('mobile-app');
    let modalInstance = parentVue.$buefy.modal.open({
        parent: parentVue,
        component: modal,
        hasModalCard: false,
        trapFocus: true,
        fullScreen: fullScreen,
        width: fullScreen ? '100%' : 720,
        canCancel: ['escape', 'outside'],
        onCancel: function(){
            $('body').removeClass('know-trait-panel-open');
        }
    });

    function closeKnowTraitModal(){
        $('body').removeClass('know-trait-panel-open');
        if (modalInstance && typeof modalInstance.close === 'function'){
            modalInstance.close();
        }
    }

    let wait = setInterval(function(){
        if ($('#knowledgeTraitRoot').length > 0){
            clearInterval(wait);
            clearElement($('#knowledgeTraitRoot'));
            let $modal = $('#knowledgeTraitRoot').closest('.modal');
            $modal.appendTo(document.body);
            $modal.addClass('crispr-privilege-overlay know-trait-overlay');
            $('body').addClass('know-trait-panel-open');
            if (fullScreen){
                $modal.addClass('crispr-privilege-fs is-full-screen');
                $modal.find('.animation-content, .modal-content').addClass('is-full-screen');
            }
            $('#knowledgeTraitRoot').append(`
                <div class="crispr-privilege-toolbar">
                    <p class="modalTitle has-text-warning">${loc('know_trait_shop_title')}</p>
                    <button type="button" class="crispr-privilege-close know-trait-close" aria-label="Close">×</button>
                </div>
            `);
            $modal.find('.modal-background').on('click.knowTrait', function(){
                closeKnowTraitModal();
            });
            $('#knowledgeTraitRoot').on('click', '.know-trait-close', function(){
                closeKnowTraitModal();
            });
            bindShopPanel(initialFilter);
        }
    }, 40);
}