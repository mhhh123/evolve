import { loc } from '../locale.js';
import { global } from '../vars.js';
import { vBind, clearElement, messageQueue } from '../functions.js';
import {
    buildEquipmentViewModel,
    equipItem,
    unequipSlot,
    strengthenItem,
    reforgeItem,
    dismantleItem,
    dismantleItems,
    toggleSynth,
    synthesizeSelected,
    dispatchDungeon,
    strengthenCost,
    getItemByUid,
    EQUIP_SYNTH_COUNT,
    equipmentPowerBonus,
    equipmentKnowledgeBonus,
    equipmentLootBonus,
    equipmentSurviveBonus,
    equipmentForgeMeldBonus,
    equipmentSynthRiteBonus,
    equipmentExpeditionHasteBonus,
    equipmentLegionExtraRuns,
    equipmentCombatRatingMult,
    equipmentRegionSecurityFlat,
    buyDustShop,
    toggleAffixLock,
    toggleDungeonAutoRepeat,
    packItemView,
    ensureEquipmentState,
    previewExpeditionTiming,
    setResetCarryUid,
    getResetCarryUid,
    imbueSpirit,
    engraveAffix,
    awakenRelic,
    claimRelicOrder,
    researchRelicLore
} from './system.js';

function equipHubLog(msg, color){
    color = color || 'info';
    let line = '[装备] ' + msg;
    try {
        messageQueue(line, color, false, ['progress', 'all']);
    }
    catch (e){
        console.warn(line, e);
    }
}

function refreshModel(vm){
    let m = buildEquipmentViewModel();
    Object.keys(m).forEach(function(k){ vm[k] = m[k]; });
    vm.powerPct = +(equipmentPowerBonus() * 100).toFixed(2);
    vm.knowPct = +(equipmentKnowledgeBonus() * 100).toFixed(2);
    vm.lootPct = +(equipmentLootBonus() * 100).toFixed(2);
    vm.survivePct = +(equipmentSurviveBonus() * 100).toFixed(2);
    vm.meldPct = +(equipmentForgeMeldBonus() * 100).toFixed(2);
    vm.ritePct = +(equipmentSynthRiteBonus() * 100).toFixed(2);
    vm.hastePct = +(equipmentExpeditionHasteBonus() * 100).toFixed(2);
    vm.legionExtra = equipmentLegionExtraRuns();
    vm.combatPct = +((equipmentCombatRatingMult() - 1) * 100).toFixed(2);
    vm.securityFlat = equipmentRegionSecurityFlat();
    vm.resetCarryUid = getResetCarryUid();
    vm.resetCarryLabel = resetCarryLabelFor(vm.resetCarryUid);
}

function resetCarryLabelFor(uid){
    if (!uid){
        return '';
    }
    let it = getItemByUid(uid);
    if (!it){
        return '';
    }
    return packItemView(it).name + ' +' + (it.enhance || 0);
}

function equipmentMountRoot(){
    let docked = $('#mobileEquipDock #equipmentRoot');
    if (docked.length){
        return docked;
    }
    return $('#equipmentRoot').first();
}

function equipmentRootElement(){
    let $root = equipmentMountRoot();
    return $root.length ? $root[0] : null;
}

function removeStrayEquipmentPanels(keepRoot){
    document.querySelectorAll('#equipmentPanel').forEach(function(el){
        if (keepRoot && keepRoot.contains(el)){
            return;
        }
        if (el.__vue__){
            try {
                el.__vue__.$destroy();
            }
            catch (e){ /* ignore */ }
        }
        el.remove();
    });
}

function bindPanel(){
    let rootEl = equipmentRootElement();
    if (!rootEl){
        equipHubLog('挂载失败：找不到装备容器（#equipmentRoot）', 'danger');
        return;
    }
    let existing = rootEl.querySelector('#equipmentPanel');
    if (existing && existing.__vue__){
        refreshModel(existing.__vue__);
        equipHubLog('装备界面已刷新', 'info');
        return;
    }
    if (existing){
        existing.remove();
    }
    removeStrayEquipmentPanels(rootEl);
    let model = buildEquipmentViewModel();
    model.tab = 'gear';
    model.powerPct = +(equipmentPowerBonus() * 100).toFixed(2);
    model.knowPct = +(equipmentKnowledgeBonus() * 100).toFixed(2);
    model.lootPct = +(equipmentLootBonus() * 100).toFixed(2);
    model.survivePct = +(equipmentSurviveBonus() * 100).toFixed(2);
    model.meldPct = +(equipmentForgeMeldBonus() * 100).toFixed(2);
    model.ritePct = +(equipmentSynthRiteBonus() * 100).toFixed(2);
    model.hastePct = +(equipmentExpeditionHasteBonus() * 100).toFixed(2);
    model.legionExtra = equipmentLegionExtraRuns();
    model.combatPct = +((equipmentCombatRatingMult() - 1) * 100).toFixed(2);
    model.securityFlat = equipmentRegionSecurityFlat();
    model.dungeonMode = 'standard';
    model.forgeUid = null;
    model.bagSearch = '';
    model.bagSort = 'tier_desc';
    model.dismantleSelection = [];
    model.pendingEquipUid = null;
    model.dispatchDungeonId = model.dungeons[0] ? model.dungeons[0].id : '';
    model.dispatchSoldiers = model.dungeons[0] ? model.dungeons[0].soldiers : 5;
    model.resetCarryUid = getResetCarryUid();
    model.resetCarryLabel = resetCarryLabelFor(model.resetCarryUid);

    let panel = $('<div id="equipmentPanel" class="crispr-privilege equip-hub"></div>');
    $(rootEl).append(panel);
    panel.append(`
        <div class="crispr-privilege-inner">
            <div class="equip-hub-tabs">
                <button type="button" class="button is-small" :class="{'is-info': tab === 'gear'}" @click="tab = 'gear'">${loc('equip_tab_gear')}</button>
                <button type="button" class="button is-small" :class="{'is-info': tab === 'forge'}" @click="tab = 'forge'">${loc('equip_tab_forge')}</button>
                <button type="button" class="button is-small" :class="{'is-info': tab === 'dungeon'}" @click="tab = 'dungeon'">${loc('equip_tab_dungeon')}</button>
                <button type="button" class="button is-small" :class="{'is-info': tab === 'spirits'}" @click="tab = 'spirits'">${loc('equip_tab_spirits')}</button>
                <button type="button" class="button is-small" :class="{'is-info': tab === 'legacy'}" @click="tab = 'legacy'">文明遗产</button>
            </div>
            <p class="equip-power-note">${loc('equip_bonus_summary')} <span class="has-text-success">{{ powerPct }}%</span> · ${loc('equip_affix_know_short')} {{ knowPct }}% · ${loc('equip_affix_loot_short')} {{ lootPct }}% · ${loc('equip_affix_survive_short')} {{ survivePct }}%</p>
            <p class="equip-muted equip-combat-note">{{ combatNote }}</p>
            <p class="equip-muted equip-forge-note">{{ forgeNote }}</p>
            <p v-if="resetCarryUid" class="equip-muted equip-carry-note">{{ resetCarryNote }}</p>
            <div class="crispr-privilege-balances equip-mats">
                <span>${loc('equip_mat_strengthen_stone')} {{ materials.strengthenStone }}</span>
                <span>${loc('equip_mat_reforge_stone')} {{ materials.reforgeStone }}</span>
                <span>${loc('equip_mat_dust')} {{ materials.dust }}</span>
                <span>${loc('equip_mat_ward_charm')} {{ materials.wardCharm }}</span>
            </div>

            <div v-show="tab === 'gear'" class="equip-tab">
                <p class="equip-muted">${loc('equip_relic_slot_hint')}</p>
                <p v-if="pendingEquipUid" class="has-text-warning equip-muted">${loc('equip_pick_slot')}</p>
                <div v-if="setBonusLines.length" class="equip-set-panel">
                    <h4 class="equip-subhead">${loc('equip_set_title')}</h4>
                    <p v-for="(line, si) in setBonusLines" :key="'set-' + si" class="equip-set-line">{{ line }}</p>
                </div>
                <div v-if="affixResonanceLines.length || affixComboLines.length" class="equip-resonance-panel">
                    <h4 class="equip-subhead">词缀共鸣与组合技</h4>
                    <p v-for="(line, ri) in affixResonanceLines" :key="'resonance-' + ri" class="equip-resonance-line">{{ line }}</p>
                    <p v-for="(line, ci) in affixComboLines" :key="'combo-' + ci" class="equip-combo-line">{{ line }}</p>
                </div>
                <h4 class="equip-subhead">${loc('equip_slots_title')}</h4>
                <div class="equip-slot-grid">
                    <div class="equip-slot-card" v-for="s in slots" :key="'slot-' + s.index"
                         :class="{'is-pending-target': pendingEquipUid && s.unlocked}"
                         @click="pendingEquipUid && s.unlocked ? mountToSlot(s.index) : null">
                        <div class="equip-slot-label">{{ s.label }}<span v-if="!s.unlocked" class="has-text-danger"> (${loc('equip_locked')})</span></div>
                        <div v-if="s.item" class="equip-item-line">{{ s.item.name }} +{{ s.item.enhance }}</div>
                        <p v-if="s.item" class="equip-item-meta equip-muted">{{ s.item.tierName }} · {{ s.item.setName }}</p>
                        <p v-if="s.item && s.item.affixSummary" class="equip-item-stat has-text-success">{{ s.item.affixSummary }}</p>
                        <p v-if="s.item && s.item.enhancePowerPct > 0" class="equip-item-stat equip-muted">{{ enhancePowerLine(s.item) }}</p>
                        <p v-if="s.item && s.item.spiritName" class="equip-spirit-line has-text-warning">✦ {{ s.item.spiritName }}</p>
                        <p v-if="s.item && s.item.spiritDesc" class="equip-muted equip-spirit-desc">{{ s.item.spiritDesc }}</p>
                        <p v-if="s.item && s.item.spiritStats" class="equip-spirit-stats has-text-info">{{ s.item.spiritStats }}</p>
                        <div v-if="!s.item" class="equip-item-empty">—</div>
                        <button v-if="s.item" type="button" class="button is-small" @click.stop="unequip(s.index)">${loc('equip_unequip')}</button>
                        <button v-if="s.item" type="button" class="button is-small" :class="{'is-info': resetCarryUid === s.item.uid}" @click.stop="markResetCarry(s.item.uid)">${loc('equip_set_reset_carry')}</button>
                    </div>
                </div>
                <h4 class="equip-subhead">${loc('equip_bag_title')}</h4>
                <div class="equip-bag-tools">
                    <input class="input is-small" type="search" v-model="bagSearch" placeholder="搜索名称、套装、词缀或遗灵" />
                    <select class="select is-small" v-model="bagSort">
                        <option value="tier_desc">等阶从高到低</option>
                        <option value="tier_asc">等阶从低到高</option>
                        <option value="enhance">强化等级</option>
                        <option value="name">名称</option>
                    </select>
                    <button type="button" class="button is-danger is-small" :disabled="!dismantleSelection.length" @click="doBatchDismantle">分解所选 ({{ dismantleSelection.length }})</button>
                </div>
                <div class="equip-bag-list">
                    <div class="equip-bag-row" v-for="it in filteredBag" :key="it.uid" :class="{'is-selected': pendingEquipUid === it.uid}">
                        <span class="equip-bag-text">
                            {{ it.name }} +{{ it.enhance }}
                            <small v-if="it.tierName"><br>{{ it.tierName }} · {{ it.setName }}</small>
                            <small v-if="it.affixSummary" class="has-text-success"><br>{{ it.affixSummary }}</small>
                            <small v-if="it.affixTagSummary" class="equip-affix-tag"><br>标签：{{ it.affixTagSummary }}</small>
                            <small v-if="it.awakened" class="has-text-warning"><br>✦ 已觉醒</small>
                            <small v-if="it.engravingLabel" class="has-text-info"><br>{{ it.engravingLabel }}</small>
                            <small v-if="it.enhancePowerPct > 0"><br>{{ enhancePowerLine(it) }}</small>
                            <small v-if="it.spiritName"><br>✦ {{ it.spiritName }}</small>
                            <small v-if="it.spiritStats" class="has-text-info"><br>{{ it.spiritStats }}</small>
                        </span>
                        <label class="equip-bag-select"><input type="checkbox" :value="it.uid" v-model="dismantleSelection" /> 分解</label>
                        <button type="button" class="button is-success is-small" @click="pickEquip(it.uid)">${loc('equip_equip')}</button>
                        <button type="button" class="button is-small" :class="{'is-info': resetCarryUid === it.uid}" @click="markResetCarry(it.uid)">${loc('equip_set_reset_carry')}</button>
                    </div>
                    <p v-if="!bag.length" class="equip-muted">${loc('equip_bag_empty')}</p>
                </div>
            </div>

            <div v-show="tab === 'forge'" class="equip-tab">
                <p class="equip-muted">${loc('equip_forge_pick')}</p>
                <div class="equip-bag-list">
                    <div class="equip-bag-row" v-for="it in allForgeItems" :key="'f-' + it.uid" :class="{'is-selected': forgeUid === it.uid}">
                        <span @click="forgeUid = it.uid">{{ it.name }} +{{ it.enhance }}</span>
                        <button type="button" class="button is-small" :class="{'is-info': forgeUid === it.uid}" @click="forgeUid = it.uid">${loc('equip_select')}</button>
                    </div>
                </div>
                <div v-if="forgeUid && forgeItem" class="equip-forge-actions">
                    <p v-if="forgeItem.affixSummary" class="has-text-success equip-item-stat">{{ forgeItem.affixSummary }}</p>
                    <p v-if="forgeItem.enhancePowerPct > 0" class="equip-muted equip-item-stat">{{ enhancePowerLine(forgeItem) }}</p>
                    <p v-if="forgeItem.spiritName" class="has-text-warning">✦ {{ forgeItem.spiritName }}</p>
                    <p v-if="forgeItem.spiritStats" class="has-text-info equip-spirit-stats">{{ forgeItem.spiritStats }}</p>
                    <p v-if="forgeItem.awakened" class="has-text-success equip-muted">✦ 已觉醒：词缀效果提升 6%</p>
                    <button v-else type="button" class="button is-warning is-small" @click="doAwaken">遗物觉醒</button>
                    <div v-if="equippedCompareItems.length" class="equip-compare-panel">
                        <h5 class="equip-subhead">已装备遗物对比</h5>
                        <div v-for="s in equippedCompareItems" :key="'compare-' + s.index" class="equip-compare-row">
                            <strong>{{ s.label }} · {{ s.item.name }} +{{ s.item.enhance }}</strong>
                            <span>{{ s.item.tierName }} · {{ s.item.setName }}</span>
                            <small v-if="s.item.affixSummary">{{ s.item.affixSummary }}</small>
                            <small v-if="s.item.spiritName">✦ {{ s.item.spiritName }}</small>
                        </div>
                    </div>
                    <p class="equip-cost">{{ forgeCostLine }}</p>
                    <p class="equip-muted">${loc('equip_strengthen_fail_chance')} {{ forgeItem.failPct }}%</p>
                    <label class="equip-deep-toggle"><input type="checkbox" v-model="prefs.autoWard" @change="syncPrefs" /> ${loc('equip_auto_ward')}</label>
                    <div class="equip-affix-lock-list" v-if="forgeItem.affixRows && forgeItem.affixRows.length">
                        <div v-for="row in forgeItem.affixRows" :key="'lock-' + row.index" class="equip-affix-lock-row">
                            <span :class="{'has-text-warning': row.locked}">{{ row.text }} <small class="equip-affix-tag">[{{ row.tag }}]</small><small v-if="row.engraved" class="has-text-success"> · 已铭刻</small></span>
                            <button type="button" class="button is-small" @click="toggleLock(row.index)">{{ row.locked ? '${loc('equip_affix_unlock')}' : '${loc('equip_affix_lock')}' }}</button>
                            <button v-if="!forgeItem.engravingLabel" type="button" class="button is-small is-info" @click="doEngrave(row.index)">铭刻此词缀</button>
                        </div>
                    </div>
                    <button type="button" class="button is-info is-small" @click="doStrengthen">${loc('equip_strengthen')}</button>
                    <button type="button" class="button is-warning is-small" @click="doReforge">${loc('equip_reforge')}</button>
                    <button type="button" class="button is-danger is-small" @click="doDismantle">${loc('equip_dismantle')}</button>
                    <button type="button" class="button is-warning is-small" :disabled="!forgeUid" @click="doImbue">${loc('equip_spirit_imbue')}</button>
                </div>
                <h4 class="equip-subhead">${loc('equip_synth_title', [EQUIP_SYNTH_COUNT])}</h4>
                <p class="equip-muted">${loc('equip_synth_hint')}</p>
                <div class="equip-bag-list">
                    <div class="equip-bag-row" v-for="it in bag" :key="'s-' + it.uid">
                        <span>{{ it.name }}</span>
                        <button v-if="it.synthSelected" type="button" class="button is-primary is-small" @click="toggleSynthPick(it.uid)">${loc('equip_synth_selected')}</button>
                        <button v-else type="button" class="button is-small" @click="toggleSynthPick(it.uid)">${loc('equip_synth_pick')}</button>
                    </div>
                </div>
                <button type="button" class="button is-primary" @click="doSynth">${loc('equip_synth_go')}</button>
                <h4 class="equip-subhead">${loc('equip_dust_shop_title')}</h4>
                <div class="equip-dust-shop">
                    <button type="button" class="button is-small" @click="dustBuy('strengthen')">${loc('equip_dust_buy_strengthen')}</button>
                    <button type="button" class="button is-small" @click="dustBuy('reforge')">${loc('equip_dust_buy_reforge')}</button>
                    <button type="button" class="button is-small" @click="dustBuy('bundle')">${loc('equip_dust_buy_bundle')}</button>
                    <button type="button" class="button is-small" @click="dustBuy('ward')">${loc('equip_dust_buy_ward')}</button>
                </div>
            </div>

            <div v-show="tab === 'spirits'" class="equip-tab">
                <p class="equip-muted">${loc('equip_spirit_tab_intro')}</p>
                <h4 class="equip-subhead">${loc('equip_spirit_worn_title')}</h4>
                <div v-if="wornSpiritLines.length" class="equip-spirit-list">
                    <div class="equip-spirit-card" v-for="(row, si) in wornSpiritLines" :key="'ws-' + si">
                        <div class="equip-spirit-card-title">{{ row.spirit }} · {{ row.name }}</div>
                        <p class="equip-muted">{{ row.desc }}</p>
                        <p v-if="row.stats" class="equip-spirit-stats has-text-info">{{ row.stats }}</p>
                    </div>
                </div>
                <p v-else class="equip-muted">${loc('equip_spirit_worn_empty')}</p>
                <h4 class="equip-subhead">${loc('equip_spirit_codex_title')}</h4>
                <div v-if="spiritCodex.length" class="equip-spirit-list">
                    <div class="equip-spirit-card" v-for="c in spiritCodex" :key="'cx-' + c.id">
                        <div class="equip-spirit-card-title">{{ c.name }}</div>
                        <p class="equip-spirit-tags">{{ c.tags.join(' · ') }}</p>
                        <p class="equip-muted">{{ c.desc }}</p>
                        <p v-if="c.stats" class="equip-spirit-stats has-text-info">{{ c.stats }}</p>
                    </div>
                </div>
                <p v-else class="equip-muted">${loc('equip_spirit_codex_empty')}</p>
            </div>

            <div v-show="tab === 'legacy'" class="equip-tab">
                <h4 class="equip-subhead">遗物订单</h4>
                <p class="equip-muted">完成指定遗迹出征即可推进订单；奖励需要手动领取。</p>
                <p v-if="!relicOrders.length" class="equip-muted">暂无可接取订单；解锁遗迹后会自动生成。</p>
                <div v-for="o in relicOrders" :key="o.id" class="equip-order-card">
                    <strong>{{ o.dungeonName }}</strong>
                    <span>进度 {{ o.progress }}/{{ o.target }}</span>
                    <small>奖励：{{ o.rewardDust }} 遗物尘 · {{ o.rewardStone }} 强化石</small>
                    <button type="button" class="button is-small is-success" :disabled="!o.complete" @click="claimOrder(o.id)">领取奖励</button>
                </div>
                <h4 class="equip-subhead">文明遗产研究</h4>
                <p class="equip-muted">通过知识与货币解读遗物铭文，提升穿戴词缀效果。每级 +2%，最高 5 级。</p>
                <p v-if="!relicResearchUnlocked" class="equip-muted">需要高科技 1 级或奇观 1 级解锁。</p>
                <p>研究等级：{{ relicResearch }}/5 · 下一阶成本：{{ relicResearchCost.knowledge }} 知识、{{ relicResearchCost.money }} 货币</p>
                <button type="button" class="button is-info is-small" :disabled="!relicResearchUnlocked || relicResearch >= 5" @click="doRelicResearch">研究遗产</button>
            </div>

            <div v-show="tab === 'dungeon'" class="equip-tab">
                <p>${loc('equip_garrison')} <span class="has-text-warning">{{ garrison }}</span> · ${loc('equip_runs_cap')} {{ activeRuns }}/{{ maxRuns }}</p>
                <div class="equip-mutation-banner" v-if="dailyMutation.title">
                    <span class="has-text-warning">{{ dailyMutation.title }}</span>
                    <span class="equip-muted"> — {{ dailyMutation.desc }}</span>
                </div>
                <div class="equip-hook-panel" v-if="expeditionHookLines && expeditionHookLines.length">
                    <h4 class="equip-subhead">${loc('equip_hook_title')}</h4>
                    <p v-for="(hl, hi) in expeditionHookLines" :key="'hook-' + hi" class="equip-muted equip-hook-line">{{ hl }}</p>
                </div>
                <h4 class="equip-subhead">${loc('equip_mode_title')}</h4>
                <div class="equip-mode-row">
                    <button type="button" class="button is-small" :class="{'is-info': dungeonMode === 'sweep'}" @click="dungeonMode = 'sweep'">${loc('equip_mode_sweep')}</button>
                    <button type="button" class="button is-small" :class="{'is-info': dungeonMode === 'standard'}" @click="dungeonMode = 'standard'">${loc('equip_mode_standard')}</button>
                    <button type="button" class="button is-small" :class="{'is-info': dungeonMode === 'assault'}" @click="dungeonMode = 'assault'">${loc('equip_mode_assault')}</button>
                </div>
                <p class="equip-muted equip-mode-hint">{{ modeHint }}</p>
                <div class="equip-dungeon-list">
                    <div class="equip-dungeon-card" v-for="d in dungeons" :key="d.id">
                        <div class="has-text-warning">{{ d.name }} <span :class="d.unlocked ? 'has-text-success' : 'has-text-danger'">{{ d.unlocked ? '· 已解锁' : '· 未解锁' }}</span></div>
                        <div v-if="!d.unlocked" class="equip-muted equip-dungeon-unlock-hint">解锁条件：{{ d.unlockHint }}</div>
                        <div class="equip-dungeon-tags" v-if="d.tagLabels && d.tagLabels.length">
                            <span v-for="(t, ti) in d.tagLabels" :key="d.id + '-tag-' + ti" class="equip-tag-chip">{{ t }}</span>
                        </div>
                        <div class="equip-muted">${loc('equip_fam_label')} {{ d.familiarityClears }} · Lv{{ d.familiarityLevel }}</div>
                        <div class="equip-muted">{{ expeditionSoldiers(d.soldiers) }} ${loc('equip_soldiers_unit')} · {{ expeditionDuration(d.durationSec) }}s</div>
                        <div class="equip-dungeon-actions">
                            <button type="button" class="button is-success is-small" :disabled="!d.unlocked || activeRuns >= maxRuns" @click="startRun(d.id, d.soldiers)">${loc('equip_dispatch')}</button>
                            <button type="button" class="button is-small" :class="{'is-warning': d.autoRepeat}" :disabled="!d.unlocked" @click="toggleRepeat(d.id, d.soldiers)">{{ d.autoRepeat ? '${loc('equip_auto_repeat_off')}' : '${loc('equip_auto_repeat_on')}' }}</button>
                        </div>
                    </div>
                </div>
                <h4 class="equip-subhead">${loc('equip_runs_title')}</h4>
                <div v-for="r in runs" :key="r.id" class="equip-run-row">
                    {{ r.dungeon }} · {{ r.phaseLabel }} · {{ r.modeLabel }}<span v-if="r.affixLabel"> · {{ r.affixLabel }}</span> · {{ r.soldiers }} · {{ r.leftSec }}s
                </div>
            </div>
        </div>
    `.replace(/<Server /g, '<div ').replace(/<motion\.div/g, '<div').replace(/<\/motion\.div>/g, '</div>'));

    vBind({
        el: '#equipmentPanel',
        data: model,
        computed: {
            allForgeItems(){
                let list = this.bag.slice();
                this.slots.forEach(function(s){
                    if (s.item){
                        list.push({
                            uid: s.item.uid,
                            name: s.item.name,
                            enhance: s.item.enhance,
                            tier: s.item.tier,
                            synthSelected: false
                        });
                    }
                });
                return list;
            },
            filteredBag(){
                let query = (this.bagSearch || '').trim().toLowerCase();
                let list = this.bag.filter(function(it){
                    if (!query){ return true; }
                    return [it.name, it.tierName, it.setName, it.affixSummary, it.spiritName]
                        .filter(Boolean).join(' ').toLowerCase().indexOf(query) !== -1;
                });
                let sorters = {
                    tier_desc: function(a,b){ return (b.tier-a.tier) || (b.enhance-a.enhance) || (a.uid-b.uid); },
                    tier_asc: function(a,b){ return (a.tier-b.tier) || (a.enhance-b.enhance) || (a.uid-b.uid); },
                    enhance: function(a,b){ return (b.enhance-a.enhance) || (b.tier-a.tier) || (a.uid-b.uid); },
                    name: function(a,b){ return String(a.name).localeCompare(String(b.name)); }
                };
                return list.slice().sort(sorters[this.bagSort] || sorters.tier_desc);
            },
            equippedCompareItems(){
                return this.slots.filter(function(s){ return !!s.item; });
            },
            forgeCostLine(){
                if (!this.forgeUid){
                    return '';
                }
                let item = getItemByUid(this.forgeUid);
                if (!item){
                    return '';
                }
                let c = strengthenCost(item);
                return loc('equip_strengthen_cost', [c.strengthenStone, c.resourceAmt, loc(`resource_${c.resource}_name`)]);
            },
            forgeItem(){
                if (!this.forgeUid){
                    return null;
                }
                let item = getItemByUid(this.forgeUid);
                return item ? packItemView(item) : null;
            },
            modeHint(){
                return loc(`equip_mode_${this.dungeonMode}_hint`);
            },
            combatNote(){
                return loc('equip_bonus_combat_line', [this.combatPct, this.securityFlat]);
            },
            forgeNote(){
                return loc('equip_bonus_forge_line', [this.meldPct, this.ritePct, this.hastePct, this.legionExtra]);
            },
            resetCarryNote(){
                return loc('equip_reset_carry_selected', [this.resetCarryLabel]);
            }
        },
        methods: {
            expeditionSoldiers(base){
                return previewExpeditionTiming({ soldiers: base, durationSec: 1 }, this.dungeonMode).soldiers;
            },
            expeditionDuration(base){
                return previewExpeditionTiming({ soldiers: 1, durationSec: base }, this.dungeonMode).durationSec;
            },
            dispatchCount(base){
                return this.expeditionSoldiers(base);
            },
            syncPrefs(){
                ensureEquipmentState();
                global.equipment.prefs.autoWard = !!this.prefs.autoWard;
            },
            refresh(){
                refreshModel(this);
            },
            enhancePowerLine(it){
                if (!it || !(it.enhancePowerPct > 0)){
                    return '';
                }
                return loc('equip_relic_enhance_power', [it.enhancePowerPct]);
            },
            pickEquip(uid){
                this.pendingEquipUid = uid;
                messageQueue(loc('equip_pick_slot'), 'info', false, ['progress']);
            },
            mountToSlot(index){
                if (!this.pendingEquipUid){
                    return;
                }
                let r = equipItem(this.pendingEquipUid, index);
                this.pendingEquipUid = null;
                if (r === 'ok'){
                    messageQueue(loc('equip_msg_equipped'), 'success', false, ['progress']);
                }
                else if (r === 'blocked'){
                    messageQueue(loc('equip_locked'), 'warning', false, ['progress']);
                }
                this.refresh();
            },
            unequip(index){
                unequipSlot(index);
                this.refresh();
            },
            toggleLock(index){
                toggleAffixLock(this.forgeUid, index);
                this.refresh();
            },
            doStrengthen(){
                this.syncPrefs();
                let r = strengthenItem(this.forgeUid, { useWard: this.prefs.autoWard });
                if (r === 'ok'){
                    messageQueue(loc('equip_msg_strengthen'), 'success', false, ['progress']);
                }
                else if (r === 'fail'){
                    messageQueue(loc('equip_msg_strengthen_fail'), 'warning', false, ['progress']);
                }
                else if (r === 'fail_down'){
                    messageQueue(loc('equip_msg_strengthen_fail_down'), 'warning', false, ['progress']);
                }
                else if (r === 'funds'){
                    messageQueue(loc('equip_msg_no_mat'), 'warning', false, ['progress']);
                }
                this.refresh();
            },
            claimOrder(id){
                let r = claimRelicOrder(id);
                if (r === 'ok'){
                    messageQueue('遗物订单奖励已领取', 'success', false, ['progress']);
                }
                this.refresh();
            },
            doRelicResearch(){
                let r = researchRelicLore();
                if (r === 'ok'){
                    messageQueue('文明遗产研究完成', 'success', false, ['progress']);
                }
                else if (r === 'funds'){
                    messageQueue('知识或货币不足', 'warning', false, ['progress']);
                }
                else if (r === 'locked'){
                    messageQueue('需要高科技或奇观研究解锁', 'warning', false, ['progress']);
                }
                else if (r === 'max'){
                    messageQueue('文明遗产研究已达最高级', 'info', false, ['progress']);
                }
                this.refresh();
            },
            doEngrave(index){
                let r = engraveAffix(this.forgeUid, index);
                if (r === 'ok'){
                    messageQueue('铭刻完成：该词缀效果提升 12%', 'success', false, ['progress']);
                }
                else if (r === 'funds'){
                    messageQueue('铭刻材料不足：需要遗物尘与重铸石', 'warning', false, ['progress']);
                }
                else if (r === 'used'){
                    messageQueue('每件遗物只能铭刻一条词缀', 'warning', false, ['progress']);
                }
                this.refresh();
            },
            doAwaken(){
                let r = awakenRelic(this.forgeUid);
                if (r === 'ok'){
                    messageQueue('遗物觉醒成功：全部词缀效果提升 6%', 'success', false, ['progress']);
                }
                else if (r === 'funds'){
                    messageQueue('觉醒材料不足：需要遗物尘与强化石', 'warning', false, ['progress']);
                }
                else if (r === 'used'){
                    messageQueue('这件遗物已经觉醒', 'warning', false, ['progress']);
                }
                this.refresh();
            },
            doImbue(){
                if (!this.forgeUid){
                    return;
                }
                let r = imbueSpirit(this.forgeUid);
                if (r === 'funds'){
                    messageQueue(loc('equip_msg_dust_funds'), 'warning', false, ['progress']);
                }
                else if (r === 'tier'){
                    messageQueue(loc('equip_spirit_imbue_tier'), 'warning', false, ['progress']);
                }
                this.refresh();
            },
            doReforge(){
                let r = reforgeItem(this.forgeUid);
                if (r === 'ok'){
                    messageQueue(loc('equip_msg_reforge'), 'success', false, ['progress']);
                }
                else if (r === 'funds'){
                    messageQueue(loc('equip_msg_no_mat'), 'warning', false, ['progress']);
                }
                this.refresh();
            },
            doBatchDismantle(){
                let ids = this.dismantleSelection.slice();
                if (!ids.length){ return; }
                let count = dismantleItems(ids);
                this.dismantleSelection = [];
                if (this.forgeUid && ids.indexOf(this.forgeUid) !== -1){ this.forgeUid = null; }
                messageQueue('已分解 ' + count + ' 件遗物', 'info', false, ['progress']);
                this.refresh();
            },
            doDismantle(){
                dismantleItem(this.forgeUid);
                this.forgeUid = null;
                messageQueue(loc('equip_msg_dismantle'), 'info', false, ['progress']);
                this.refresh();
            },
            toggleSynthPick(uid){
                let r = toggleSynth(uid);
                if (r === 'tier'){
                    messageQueue(loc('equip_msg_synth_tier'), 'warning', false, ['progress']);
                }
                else if (r === 'full'){
                    messageQueue(loc('equip_msg_synth_full'), 'warning', false, ['progress']);
                }
                this.refresh();
            },
            doSynth(){
                let r = synthesizeSelected();
                if (r === 'up'){
                    messageQueue(loc('equip_msg_synth_up'), 'success', false, ['progress']);
                }
                else if (r === 'ok'){
                    messageQueue(loc('equip_msg_synth_ok'), 'success', false, ['progress']);
                }
                else {
                    messageQueue(loc('equip_msg_synth_fail'), 'warning', false, ['progress']);
                }
                this.refresh();
            },
            dustBuy(key){
                let r = buyDustShop(key);
                if (r === 'ok'){
                    messageQueue(loc('equip_msg_dust_buy'), 'success', false, ['progress']);
                }
                else {
                    messageQueue(loc('equip_msg_dust_funds'), 'warning', false, ['progress']);
                }
                this.refresh();
            },
            toggleRepeat(id, soldiers){
                let count = this.dispatchCount(soldiers);
                let r = toggleDungeonAutoRepeat(id, count, this.dungeonMode);
                messageQueue(r === 'on' ? loc('equip_msg_auto_on') : loc('equip_msg_auto_off'), 'info', false, ['progress']);
                this.refresh();
            },
            markResetCarry(uid){
                if (setResetCarryUid(uid)){
                    this.resetCarryUid = uid;
                    this.resetCarryLabel = resetCarryLabelFor(uid);
                    messageQueue(loc('equip_reset_carry_marked'), 'info', false, ['progress']);
                }
            },
            startRun(id, soldiers){
                let count = this.dispatchCount(soldiers);
                let r = dispatchDungeon(id, count, { mode: this.dungeonMode });
                if (r === 'ok'){
                    messageQueue(loc('equip_msg_dispatch'), 'info', false, ['progress']);
                }
                else if (r === 'soldiers'){
                    messageQueue(loc('equip_msg_no_soldiers'), 'warning', false, ['progress']);
                }
                else if (r === 'busy'){
                    messageQueue(loc('equip_msg_runs_busy'), 'warning', false, ['progress']);
                }
                this.refresh();
            }
        }
    });

    let panelEl = document.getElementById('equipmentPanel');
    let vue = panelEl && panelEl.__vue__;
    if (vue){
        equipHubLog('装备中心界面已挂载', 'success');
        vue._equipRefreshTimer = setInterval(function(){
            if (!panelEl.parentNode || !document.body.contains(panelEl)){
                clearInterval(vue._equipRefreshTimer);
                return;
            }
            refreshModel(vue);
        }, 1000);
    }
    else {
        let detail = window.__vbErrors && window.__vbErrors.length ? window.__vbErrors[window.__vbErrors.length - 1].message : '未知';
        equipHubLog('Vue 挂载失败（面板无 __vue__）: ' + detail, 'danger');
    }
}

// fix getItemByUid export - used in panel computed for forge on equipped items
// export getItemByUid from system - need to export function
function removeStrayEquipmentDom(){
    $('.modal.equip-overlay').remove();
    $('.modal').has('#equipmentRoot').each(function(){
        if (!$(this).find('#mobileEquipDock').length){
            $(this).remove();
        }
    });
    $('#equipmentRoot').each(function(){
        let $el = $(this);
        if (!$el.closest('#mobileEquipDock').length){
            $el.closest('.modal').remove();
            if (!$el.closest('#mobileEquipDock').length){
                $el.remove();
            }
        }
    });
    let keepRoot = document.querySelector('#mobileEquipDock #equipmentRoot');
    removeStrayEquipmentPanels(keepRoot);
    $('body').removeClass('equip-panel-open');
}

function closeEquipmentModalIfOpen(){
    let $modal = $('.equip-overlay.modal');
    if (!$modal.length){
        return;
    }
    $modal.find('.modal-background').trigger('click');
    $('body').removeClass('equip-panel-open');
    setTimeout(removeStrayEquipmentDom, 50);
}

/** Mobile bottom nav: full-height tab, not Buefy modal */
export function mountEquipmentMobileTab(){
    try {
        equipHubLog('正在加载装备中心…', 'info');
        ensureEquipmentState();
        removeStrayEquipmentDom();
        closeEquipmentModalIfOpen();
        if (!$('#mobileEquipDock').length){
            $('body').append(`
                <motion.section id="mobileEquipDock" class="mobile-equip-dock" aria-label="equipment">
                    <p class="mobile-equip-head">${loc('equip_hub_title')}</p>
                    <div id="equipmentRoot" class="mobile-equip-root"></div>
                </motion.section>
            `.replace(/<motion\.section/g, '<section').replace(/<\/motion\.section>/g, '</section>'));
            equipHubLog('已创建移动端装备底栏', 'info');
        }
        let $dockRoot = $('#mobileEquipDock #equipmentRoot');
        if (!$dockRoot.length){
            equipHubLog('装备底栏 DOM 异常（#mobileEquipDock 无子节点）', 'danger');
            return;
        }
        clearElement($dockRoot);
        bindPanel();
        if ($dockRoot.find('#equipmentPanel').length){
            equipHubLog('装备中心就绪（底栏「遗物」或设置内打开）', 'success');
        }
    }
    catch (err){
        equipHubLog('加载异常: ' + (err && err.message ? err.message : String(err)), 'danger');
        console.error('mountEquipmentMobileTab', err);
    }
}

if (typeof window !== 'undefined'){
    window.mountEquipmentFromMobile = mountEquipmentMobileTab;
    window.__equipHubLog = equipHubLog;
}

export function openEquipmentPanel(parentVue){
    if (document.documentElement.classList.contains('mobile-app')){
        mountEquipmentMobileTab();
        showMobileEquipPanel();
        return;
    }
    let modal = {
        template: '<div id="equipmentRoot" class="crispr-privilege-modal modalBody"></div>'
    };
    let fullScreen = document.documentElement.classList.contains('mobile-app');
    parentVue.$buefy.modal.open({
        parent: parentVue,
        component: modal,
        hasModalCard: false,
        trapFocus: true,
        fullScreen: fullScreen,
        width: fullScreen ? '100%' : 760,
        canCancel: ['escape', 'outside'],
        onCancel: function(){
            $('body').removeClass('equip-panel-open');
        }
    });

    let wait = setInterval(function(){
        if ($('#equipmentRoot').length > 0){
            clearInterval(wait);
            clearElement($('#equipmentRoot'));
            let $modal = $('#equipmentRoot').closest('.modal');
            $modal.appendTo(document.body);
            $modal.addClass('crispr-privilege-overlay equip-overlay');
            $('body').addClass('equip-panel-open');
            if (fullScreen){
                $modal.addClass('crispr-privilege-fs is-full-screen');
                $modal.find('.animation-content, .modal-content').addClass('is-full-screen');
            }
            $('#equipmentRoot').append(`
                <div class="crispr-privilege-toolbar">
                    <p class="modalTitle has-text-warning">${loc('equip_hub_title')}</p>
                    <button type="button" class="crispr-privilege-close equip-close" aria-label="Close">×</button>
                </div>
            `);
            $modal.find('.modal-background').on('click.equip', function(){
                $('body').removeClass('equip-panel-open');
            });
            $('#equipmentRoot').on('click', '.equip-close', function(){
                $('body').removeClass('equip-panel-open');
                $modal.find('.modal-background').trigger('click');
            });
            bindPanel();
        }
    }, 40);
}

export function showMobileEquipPanel(){
    document.body.classList.remove('m-panel-game', 'm-panel-log', 'm-panel-settings');
    document.body.classList.add('m-panel-equip');
    document.body.dataset.mobilePanel = 'equip';
    if (!$('#mobileEquipDock').length){
        equipHubLog('显示装备页时未找到 #mobileEquipDock，将尝试重新挂载', 'warning');
        mountEquipmentMobileTab();
    }
    if (typeof window.__mobileSyncNav === 'function'){
        window.__mobileSyncNav('equip');
    }
}

if (typeof window !== 'undefined'){
    window.showMobileEquipPanel = showMobileEquipPanel;
}