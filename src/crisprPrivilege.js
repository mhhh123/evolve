import { global } from './vars.js';
import { loc } from './locale.js';
import { vBind, clearElement, messageQueue } from './functions.js';
import {
    genePool,
    crisprGeneStatus,
    crisprCatalogStats,
    discountedCrisprCosts,
    purchaseCrisprCheat,
    buyAllAffordableCrisprDiscounted,
    unlockCrisprBackend,
    refreshCrisprShop,
    prepareCrisprPrivilegeCheat,
    syncArpaTabVisibility,
    canPayCrisprDiscounted,
    crisprMissingPrereqLabel,
    crisprGenePreviewLines,
    grantFixedCrisprPlasmids,
    CRISPR_FIXED_PLASMID_GRANT
} from './arpa.js';

function prestigeLabel(res){
    if (res === 'Plasmid'){
        return global.race.universe === 'antimatter' ? loc('resource_AntiPlasmid_name') : loc('resource_Plasmid_name');
    }
    if (loc(`resource_${res}_name`) !== `resource_${res}_name`){
        return loc(`resource_${res}_name`);
    }
    return res;
}

function formatDiscountedCost(gene){
    let costs = discountedCrisprCosts(gene);
    let parts = [];
    Object.keys(costs).forEach(function(res){
        if (costs[res] > 0){
            parts.push(`${costs[res]} ${prestigeLabel(res)}`);
        }
    });
    return parts.length ? parts.join(' + ') : loc('settings_crispr_cost_free');
}

function normalizeCrisprFilter(filter){
    if (!filter || filter === 'all'){
        return 'locked';
    }
    return filter;
}

function buildGeneRows(filter){
    filter = normalizeCrisprFilter(filter);
    let rows = [];
    Object.keys(genePool).forEach(function(key){
        let status = crisprGeneStatus(key);
        if (status === 'hidden'){
            return;
        }
        if (filter === 'all' || filter === 'locked'){
            if (status === 'unlocked'){
                return;
            }
        }
        else if (filter === 'unlocked' && status !== 'unlocked'){
            return;
        }
        else if (filter === 'buyable' && status !== 'buyable'){
            return;
        }
        else if (filter === 'missing_req' && status !== 'missing_req'){
            return;
        }
        let pool = genePool[key];
        let prereq = status === 'missing_req' ? crisprMissingPrereqLabel(key) : '';
        let preview = crisprGenePreviewLines(key);
        rows.push({
            key: key,
            title: typeof pool.title === 'string' ? pool.title : pool.title(),
            desc: preview.length ? preview[0] : '',
            effectTags: preview.length > 1 ? preview.slice(1) : [],
            prereq: prereq,
            status: status,
            canPay: canPayCrisprDiscounted(key),
            cost: formatDiscountedCost(key)
        });
    });
    return rows;
}

function bindPrivilegePanel(){
    let stats = crisprCatalogStats();
    let plasmidRes = global.race.universe === 'antimatter' ? 'AntiPlasmid' : 'Plasmid';
    let plasmids = global.prestige[plasmidRes] ? global.prestige[plasmidRes].count : 0;
    let phages = global.prestige.Phage ? global.prestige.Phage.count : 0;

    let panel = $('<div id="crisprPrivilegePanel" class="crispr-privilege"></div>');
    $('#crisprPrivilegeRoot').append(panel);
    panel.append(`
        <div class="crispr-privilege-inner">
            <div class="crispr-privilege-meta">
                <p class="crispr-privilege-sub">${loc('settings_crispr_panel_sub')}</p>
                <div class="crispr-privilege-balances">
                    <span>${loc('settings_crispr_holding')}<span class="has-text-success">{{ plasmids }}</span> ${loc('resource_Plasmid_plural_name')}</span>
                    <span>{{ phages }} ${loc('resource_Phage_name')}</span>
                </div>
                <div class="crispr-privilege-stats has-text-info">
                    ${loc('settings_crispr_tab_genes', [stats.unlocked, stats.total])}
                </div>
                <div class="crispr-privilege-actions">
                    <button class="button is-warning is-small" @click="topUpPlasmids">${loc('settings_crispr_grant_buyable')}</button>
                    <button class="button is-success is-small" @click="buyAll">${loc('settings_crispr_buy_affordable')}</button>
                    <button class="button is-primary is-small" @click="unlockAll">${loc('settings_crispr_unlock')}</button>
                </div>
                <p class="crispr-privilege-hint">${loc('settings_crispr_panel_hint')}</p>
                <div class="crispr-privilege-filters hscroll">
                    <button type="button" class="button is-small" :class="{'is-info': filter === 'locked'}" @click="setFilter('locked')">${loc('settings_crispr_filter_locked')} {{ counts.locked }}</button>
                    <button type="button" class="button is-small" :class="{'is-info': filter === 'buyable'}" @click="setFilter('buyable')">${loc('settings_crispr_filter_buyable')} {{ counts.buyable }}</button>
                    <button type="button" class="button is-small" :class="{'is-info': filter === 'missing_req'}" @click="setFilter('missing_req')">${loc('settings_crispr_filter_missing')} {{ counts.missing_req }}</button>
                    <button type="button" class="button is-small" :class="{'is-info': filter === 'unlocked'}" @click="setFilter('unlocked')">${loc('settings_crispr_filter_unlocked')} {{ counts.unlocked }}</button>
                </div>
            </div>
            <div class="crispr-privilege-list">
                <div class="crispr-card" v-for="g in genes" :key="g.key" :class="'status-' + g.status">
                    <div class="crispr-card-head">
                        <span class="crispr-card-title">{{ g.title }}</span>
                        <span v-if="g.status === 'unlocked'" class="crispr-card-tag tag is-success">${loc('settings_crispr_owned')}</span>
                        <span v-else-if="g.status !== 'buyable'" class="crispr-card-tag tag" :class="statusClass(g.status)">{{ statusLabel(g.status) }}</span>
                    </div>
                    <p v-if="g.desc" class="crispr-card-desc">{{ g.desc }}</p>
                    <div v-if="g.effectTags.length" class="crispr-card-effects">
                        <span v-for="(tag, idx) in g.effectTags" :key="g.key + '-fx-' + idx" class="crispr-effect-tag">{{ tag }}</span>
                    </div>
                    <p v-if="g.prereq" class="crispr-card-req"><span class="crispr-req-dot" aria-hidden="true"></span><span>${loc('settings_crispr_prereq')} {{ g.prereq }}</span></p>
                    <div class="crispr-card-foot">
                        <span class="crispr-card-cost">{{ g.cost }}</span>
                        <button v-if="g.status === 'buyable'" type="button" class="crispr-card-btn button is-success is-small" @click.stop="buy(g.key)">${loc('settings_crispr_buy')}</button>
                        <button v-else-if="g.status === 'unaffordable' || (g.status === 'missing_req' && !g.canPay)" type="button" class="crispr-card-btn button is-dark is-small" disabled>${loc('settings_crispr_no_funds')}</button>
                        <button v-else-if="g.status === 'missing_req' && g.canPay" type="button" class="crispr-card-btn button is-warning is-small" @click.stop="advance(g.key)">${loc('settings_crispr_advance')}</button>
                        <button v-else-if="g.status === 'unlocked'" type="button" class="crispr-card-btn button is-small" disabled>${loc('settings_crispr_owned')}</button>
                    </div>
                </div>
            </div>
        </div>
    `);

    function countsForFilter(){
        let s = crisprCatalogStats();
        return {
            all: s.total - s.unlocked,
            locked: s.total - s.unlocked,
            buyable: s.buyable,
            missing_req: s.missing_req,
            unaffordable: s.unaffordable,
            unlocked: s.unlocked
        };
    }

    function mountPanelVue(){
        vBind({
        el: '#crisprPrivilegePanel',
        data: {
            filter: normalizeCrisprFilter(global.settings.crisprPrivilegeFilter),
            plasmids: plasmids,
            phages: phages,
            genes: buildGeneRows(normalizeCrisprFilter(global.settings.crisprPrivilegeFilter)),
            counts: countsForFilter()
        },
        methods: {
            refreshView(){
                let plasmidRes = global.race.universe === 'antimatter' ? 'AntiPlasmid' : 'Plasmid';
                this.plasmids = global.prestige[plasmidRes] ? global.prestige[plasmidRes].count : 0;
                this.phages = global.prestige.Phage ? global.prestige.Phage.count : 0;
                this.counts = countsForFilter();
                this.genes = buildGeneRows(this.filter);
            },
            setFilter(f){
                this.filter = f;
                global.settings.crisprPrivilegeFilter = f;
                this.refreshView();
            },
            statusLabel(status){
                switch (status){
                    case 'unlocked': return loc('settings_crispr_filter_unlocked');
                    case 'buyable': return loc('settings_crispr_filter_buyable');
                    case 'missing_req': return loc('settings_crispr_filter_missing');
                    case 'unaffordable': return loc('settings_crispr_tag_unaffordable');
                    default: return status;
                }
            },
            statusClass(status){
                switch (status){
                    case 'unlocked': return 'is-success';
                    case 'buyable': return 'is-info';
                    case 'missing_req': return 'is-warning';
                    case 'unaffordable': return 'is-danger';
                    default: return '';
                }
            },
            buy(key){
                let result = purchaseCrisprCheat(key, false);
                if (result === 'ok'){
                    messageQueue(loc('settings_crispr_bought_one', [genePool[key].title]), 'success', false, ['progress']);
                }
                else if (result === 'funds'){
                    messageQueue(loc('settings_crispr_no_funds'), 'warning', false, ['progress']);
                }
                this.refreshView();
            },
            advance(key){
                let result = purchaseCrisprCheat(key, true);
                if (result === 'ok'){
                    messageQueue(loc('settings_crispr_advance_ok', [genePool[key].title]), 'success', false, ['progress']);
                }
                else if (result === 'funds'){
                    messageQueue(loc('settings_crispr_no_funds'), 'warning', false, ['progress']);
                }
                this.refreshView();
            },
            topUpPlasmids(){
                let result = grantFixedCrisprPlasmids(CRISPR_FIXED_PLASMID_GRANT);
                messageQueue(loc('msg_crispr_grant_fixed', [result.granted]), 'success', false, ['progress']);
                this.refreshView();
            },
            buyAll(){
                let n = buyAllAffordableCrisprDiscounted();
                messageQueue(loc('msg_crispr_bought', [n, loc('resource_Plasmid_plural_name')]), n ? 'success' : 'info', false, ['progress']);
                this.refreshView();
            },
            unlockAll(){
                unlockCrisprBackend();
                syncArpaTabVisibility();
                this.refreshView();
            }
        }
    });
    }
    mountPanelVue();
    let mountTry = 0;
    let mountWait = setInterval(function(){
        let root = document.getElementById('crisprPrivilegePanel');
        if (root && root.__vue__){
            clearInterval(mountWait);
            return;
        }
        if (++mountTry > 8){
            clearInterval(mountWait);
            if (root && !root.__vue__){
                messageQueue(loc('msg_vue_mount_fail'), 'danger', false, ['progress']);
            }
            return;
        }
        messageQueue(loc('msg_vue_mount_retry'), 'warning', false, ['progress']);
        mountPanelVue();
    }, 60);
}

export function openCrisprPrivilegePanel(parentVue){
    prepareCrisprPrivilegeCheat();
    syncArpaTabVisibility();

    let modal = {
        template: '<div id="crisprPrivilegeRoot" class="crispr-privilege-modal modalBody"></div>'
    };
    let fullScreen = document.documentElement.classList.contains('mobile-app');
    parentVue.$buefy.modal.open({
        parent: parentVue,
        component: modal,
        hasModalCard: false,
        trapFocus: true,
        fullScreen: fullScreen,
        width: fullScreen ? '100%' : 720,
        canCancel: ['escape', 'outside'],
        onCancel: function(){
            $('body').removeClass('crispr-panel-open');
        }
    });

    let wait = setInterval(function(){
        if ($('#crisprPrivilegeRoot').length > 0){
            clearInterval(wait);
            clearElement($('#crisprPrivilegeRoot'));
            let $modal = $('#crisprPrivilegeRoot').closest('.modal');
            $modal.appendTo(document.body);
            $modal.addClass('crispr-privilege-overlay');
            $('body').addClass('crispr-panel-open');
            if (fullScreen){
                $modal.addClass('crispr-privilege-fs is-full-screen');
                $modal.find('.animation-content, .modal-content').addClass('is-full-screen');
            }
            $('#crisprPrivilegeRoot').append(`
                <div class="crispr-privilege-toolbar">
                    <p id="crisprPrivilegeTitle" class="has-text-warning modalTitle">${loc('settings_crispr_panel_title')}</p>
                    <button type="button" class="crispr-privilege-close" aria-label="Close">×</button>
                </div>
            `);
            $modal.find('.modal-background').on('click.crisprPanel', function(){
                $('body').removeClass('crispr-panel-open');
            });
            $('#crisprPrivilegeRoot').on('click', '.crispr-privilege-close', function(){
                $('body').removeClass('crispr-panel-open');
                $modal.find('.modal-background').trigger('click');
            });
            bindPrivilegePanel();
        }
    }, 40);
}