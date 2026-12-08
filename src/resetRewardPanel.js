import { loc } from './locale.js';
import { plasmidBonus } from './resources.js';
import {
    vBind,
    clearElement,
    buildResetDashboardModel,
    calc_mastery
} from './functions.js';
import { openCrisprPrivilegePanel } from './crisprPrivilege.js';
import {
    listRelicCarryCandidates,
    getResetCarryUid,
    setResetCarryUid
} from './equipment/system.js';

function productionBonusPercent(){
    return +(plasmidBonus() * 100).toFixed(1);
}

function masteryPercent(){
    let m = calc_mastery(true);
    return +(m * 100).toFixed(1);
}

function bindPanel(parentVue){
    let model = buildResetDashboardModel();
    model.prodBonus = productionBonusPercent();
    model.masteryPct = masteryPercent();
    model.relicCarryOptions = listRelicCarryCandidates();
    model.relicCarryUid = getResetCarryUid();

    let panel = $('<div id="resetRewardPanel" class="reset-reward-panel"></div>');
    $('#resetRewardRoot').append(panel);
    panel.append(`
        <div class="reset-dash-tabs">
            <button type="button" class="button is-small" :class="{'is-info': tab === 'now'}" @click="tab = 'now'">${loc('reset_dash_tab_now')}</button>
            <button type="button" class="button is-small" :class="{'is-info': tab === 'next'}" @click="tab = 'next'">${loc('reset_dash_tab_next')}</button>
            <button type="button" class="button is-small" :class="{'is-info': tab === 'challenge'}" @click="tab = 'challenge'">${loc('reset_dash_tab_challenge')}</button>
            <button type="button" class="button is-small" @click="openCrispr">${loc('reset_dash_tab_crispr')}</button>
        </div>
        <div class="reset-reward-inner">
            <div v-show="tab === 'now'" class="reset-dash-view">
                <div class="reset-dash-hero">
                    <div class="reset-dash-hero-title">{{ heroTitle }}</div>
                    <div class="reset-dash-hero-value">{{ focusPlasmids }} <span>{{ plasmidLabel }}</span></div>
                    <div class="reset-dash-hero-sub">{{ heroSub }}</div>
                    <div class="reset-dash-status" v-if="statusText">{{ statusText }}</div>
                    <div class="reset-dash-stats">
                        <span>${loc('reset_dash_pop')} {{ pop | locale }}</span>
                        <span>${loc('reset_dash_know')} {{ know | locale }}</span>
                        <span>{{ dayLabel }}</span>
                    </div>
                    <div class="reset-dash-progress" v-if="knowNext > 0 && focus === 'mad'">{{ knowNextLine }}</div>
                    <ul class="reset-dash-checklist" v-if="checklist.length">
                        <li v-for="c in checklist" :key="c.id" :class="{'is-done': c.ok}">
                            <span class="reset-dash-check">{{ c.ok ? '✓' : '○' }}</span>
                            <span>{{ c.label }}</span>
                        </li>
                    </ul>
                </div>
                <div class="reset-dash-card">
                    <div class="reset-dash-card-title">${loc('reset_dash_holding_title')}</div>
                    <div class="reset-dash-holding-main">
                        <span class="has-text-success">{{ heldPlasmids | locale }} {{ plasmidLabel }}</span>
                        <span>{{ heldPhages | locale }} ${loc('resource_Phage_name')}</span>
                    </div>
                    <div class="reset-dash-holding-meta">
                        <span>{{ prodBonus }}% ${loc('reset_dash_prod_bonus')}</span>
                        <span>{{ masteryPct }}% ${loc('reset_dash_mastery')}</span>
                    </div>
                    <p class="reset-dash-holding-note">{{ holdingNote }}</p>
                </div>
                <div class="reset-dash-card reset-dash-relic-carry">
                    <div class="reset-dash-card-title">${loc('reset_dash_relic_carry_title')}</div>
                    <p class="reset-dash-muted">${loc('reset_dash_relic_carry_note')}</p>
                    <p v-if="!relicCarryOptions.length" class="reset-dash-muted">${loc('reset_dash_relic_carry_none')}</p>
                    <div v-else class="reset-relic-carry-list">
                        <button type="button" v-for="opt in relicCarryOptions" :key="opt.uid"
                            class="button is-small"
                            :class="{'is-info': relicCarryUid === opt.uid}"
                            @click="setRelicCarry(opt.uid)">{{ opt.label }}</button>
                    </div>
                    <button v-if="relicCarryUid" type="button" class="button is-small is-light reset-relic-carry-clear"
                        @click="clearRelicCarry">${loc('reset_dash_relic_carry_clear')}</button>
                </div>
                <div class="reset-dash-card">
                    <div class="reset-dash-card-title">${loc('reset_dash_other_title')}</div>
                    <p class="reset-dash-muted">${loc('reset_dash_other_note')}</p>
                </div>
            </div>
            <div v-show="tab === 'next'" class="reset-dash-view">
                <div class="reset-dash-card">
                    <div class="reset-dash-card-title">{{ nextTitle }}</div>
                    <div class="reset-dash-gains-lg">{{ nextDetail }}</div>
                </div>
                <h3 class="reset-dash-subhead">${loc('reset_dash_all_resets')}</h3>
                <div class="reset-reward-list">
                    <div class="reset-reward-row" v-for="r in allRows" :key="r.type">
                        <div class="reset-reward-title">{{ r.title }}</div>
                        <div class="reset-reward-gains">{{ r.summary }}</div>
                    </div>
                </div>
            </div>
            <div v-show="tab === 'challenge'" class="reset-dash-view">
                <div class="reset-dash-card">
                    <div class="reset-dash-card-title">${loc('reset_dash_tab_challenge')}</div>
                    <div class="reset-dash-chips" v-if="challenges.length">
                        <span class="reset-dash-chip" v-for="(c, i) in challenges" :key="'ch-' + i">{{ c }}</span>
                    </div>
                    <p v-else class="reset-dash-muted">${loc('reset_dash_no_challenge')}</p>
                </div>
            </div>
        </div>
    `);

    let vm = vBind({
        el: '#resetRewardPanel',
        data: Object.assign(model, {
            allRows: model.otherRows.concat([
                { type: model.focus, title: model.focusTitle, summary: model.focusDetail },
                { type: model.nextType, title: model.nextTitle, summary: model.nextDetail }
            ])
        }),
        computed: {
            heroTitle(){
                let short = this.focus === 'mad' ? 'MAD' : this.focusTitle;
                return loc('reset_dash_hero_title', [short, this.mult]);
            },
            heroSub(){
                if (this.focus === 'mad'){
                    return loc('reset_dash_mad_phage_note', [this.focusPhages, this.mult]);
                }
                return this.focusDetail;
            },
            statusText(){
                if (this.focus === 'mad' && !this.madReady){
                    return loc('reset_dash_mad_not_ready');
                }
                if (this.focus === 'mad' && this.madReady){
                    return loc('reset_dash_mad_ready');
                }
                return '';
            },
            knowNextLine(){
                return loc('reset_dash_know_next', [Number(this.knowNext).toLocaleString()]);
            },
            holdingNote(){
                return loc('reset_dash_holding_note', [Number(this.phageCap).toLocaleString()]);
            },
            dayLabel(){
                return loc('reset_dash_day_fmt', [Number(this.day).toLocaleString()]);
            }
        },
        filters: {
            locale(n){
                if (n === undefined || n === null){
                    return '0';
                }
                return Number(n).toLocaleString();
            }
        },
        methods: {
            refresh(){
                let fresh = buildResetDashboardModel();
                Object.keys(fresh).forEach((k) => { this[k] = fresh[k]; });
                this.prodBonus = productionBonusPercent();
                this.masteryPct = masteryPercent();
                this.allRows = fresh.otherRows.concat([
                    { type: fresh.focus, title: fresh.focusTitle, summary: fresh.focusDetail },
                    { type: fresh.nextType, title: fresh.nextTitle, summary: fresh.nextDetail }
                ]);
                this.relicCarryOptions = listRelicCarryCandidates();
                this.relicCarryUid = getResetCarryUid();
            },
            setRelicCarry(uid){
                if (setResetCarryUid(uid)){
                    this.relicCarryUid = uid;
                }
            },
            clearRelicCarry(){
                setResetCarryUid(null);
                this.relicCarryUid = null;
            },
            openCrispr(){
                $('body').removeClass('reset-reward-panel-open');
                $('#resetRewardRoot').closest('.modal').find('.modal-background').trigger('click');
                setTimeout(function(){
                    openCrisprPrivilegePanel(parentVue);
                }, 120);
            }
        }
    });
    return vm;
}

export function openResetRewardPanel(parentVue){
    let modal = {
        template: '<div id="resetRewardRoot" class="reset-reward-modal modalBody"></div>'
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
            $('body').removeClass('reset-reward-panel-open');
        }
    });

    let wait = setInterval(function(){
        if ($('#resetRewardRoot').length > 0){
            clearInterval(wait);
            clearElement($('#resetRewardRoot'));
            let $modal = $('#resetRewardRoot').closest('.modal');
            $modal.appendTo(document.body);
            $modal.addClass('reset-reward-overlay crispr-privilege-overlay');
            $('body').addClass('reset-reward-panel-open');
            if (fullScreen){
                $modal.addClass('crispr-privilege-fs is-full-screen');
                $modal.find('.animation-content, .modal-content').addClass('is-full-screen');
            }
            $('#resetRewardRoot').append(`
                <div class="crispr-privilege-toolbar reset-dash-toolbar">
                    <p class="modalTitle reset-dash-brand"><span class="reset-dash-brand-en">RESET</span> ${loc('reset_dash_title')}</p>
                    <button type="button" class="crispr-privilege-close reset-reward-close" aria-label="Close">×</button>
                </div>
            `);
            $modal.find('.modal-background').on('click.resetReward', function(){
                $('body').removeClass('reset-reward-panel-open');
            });
            $('#resetRewardRoot').on('click', '.reset-reward-close', function(){
                $('body').removeClass('reset-reward-panel-open');
                $modal.find('.modal-background').trigger('click');
            });
            bindPanel(parentVue);
        }
    }, 40);
}