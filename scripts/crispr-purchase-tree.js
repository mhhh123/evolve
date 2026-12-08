const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const arpa = fs.readFileSync(path.join(root, 'src/arpa.js'), 'utf8');
const strings = JSON.parse(fs.readFileSync(path.join(root, 'strings/strings.zh-CN.json'), 'utf8'));

const start = arpa.indexOf('export const genePool = {');
const end = arpa.indexOf('export const bloodPool = {');
const block = arpa.slice(start, end);

const ids = [...block.matchAll(/\n    (\w+): \{/g)].map((m) => m.index);
const genes = [];
for (let i = 0; i < ids.length; i++) {
  const slice = block.slice(ids[i], ids[i + 1]);
  const id = slice.match(/\n    (\w+): \{/)[1];
  const titleKey = (slice.match(/title: loc\('(arpa_genepool_[\w]+_title)'\)/) || [])[1];
  const grantMatch = slice.match(/grant: \['(\w+)',\s*(\d+)\]/);
  const grantKey = grantMatch[1];
  const grantLevel = Number(grantMatch[2]);
  const reqs = {};
  const reqsMatch = slice.match(/reqs:\s*\{([^}]*)\}/);
  if (reqsMatch && reqsMatch[1].trim()) {
    for (const rm of reqsMatch[1].matchAll(/(\w+):\s*(\d+)/g)) {
      reqs[rm[1]] = Number(rm[2]);
    }
  }
  let costSection = '';
  const costIdx = slice.indexOf('cost:');
  if (costIdx >= 0) {
    let j = slice.indexOf('{', costIdx) + 1;
    let depth = 1;
    const cstart = j;
    while (j < slice.length && depth > 0) {
      if (slice[j] === '{') depth++;
      else if (slice[j] === '}') depth--;
      j++;
    }
    costSection = slice.slice(cstart, j - 1);
  }
  const costs = {};
  for (const cm of costSection.matchAll(/(\w+)\(\)\{ return ([^;]+); \}/g)) {
    const val = Number(cm[2].trim());
    costs[cm[1]] = Number.isFinite(val) ? val : cm[2].trim();
  }
  let condition = null;
  const condMatch = slice.match(/condition\(\)\{([\s\S]*?)\n        \},/);
  if (condMatch) condition = condMatch[1].replace(/\s+/g, ' ').trim();
  genes.push({ id, titleKey, grantKey, grantLevel, reqs, costs, condition });
}

function universeOk(gene, uni) {
  if (!gene.condition) return true;
  if (uni === 'standard') {
    if (gene.condition.includes("universe !== 'standard'")) return false;
    if (gene.condition.includes("universe === 'antimatter'")) return false;
  }
  if (uni !== 'antimatter' && gene.condition.includes("universe === 'antimatter'")) return false;
  if (gene.condition.includes('old_gods')) return false;
  if (gene.condition.includes('aiappoc')) return false;
  if (gene.condition.includes('godslayer')) return false;
  if (gene.condition.includes('Blood_Stone')) return false;
  return true;
}

function isPurePlasmid(costs) {
  const keys = Object.keys(costs);
  return keys.length === 1 && keys[0] === 'Plasmid';
}

function reqsMet(reqs, owned) {
  for (const [k, v] of Object.entries(reqs)) {
    if ((owned[k] || 0) < v) return false;
  }
  return true;
}

function reachableFromStarters(uni, starterIds) {
  const pool = genes.filter((g) => isPurePlasmid(g.costs) && universeOk(g, uni));
  const owned = {};
  for (const sid of starterIds) {
    const sg = pool.find((x) => x.id === sid);
    if (sg) owned[sg.grantKey] = Math.max(owned[sg.grantKey] || 0, sg.grantLevel);
  }
  const reachable = new Set(starterIds);
  let progress = true;
  while (progress) {
    progress = false;
    for (const g of pool) {
      if (reachable.has(g.id)) continue;
      if (!reqsMet(g.reqs, owned)) continue;
      reachable.add(g.id);
      owned[g.grantKey] = Math.max(owned[g.grantKey] || 0, g.grantLevel);
      progress = true;
    }
  }
  return pool.filter((g) => reachable.has(g.id));
}

const five = new Set([
  'genetic_memory',
  'spatial_reasoning',
  'enhanced_muscle_fiber',
  'morphogenesis',
  'hardened_genes',
]);

const CHAIN_ORDER = ['creep', 'store', 'enhance', 'evolve', 'synthesis', 'plasma', 'mutation', 'birth', 'crafty', 'queue', 'challenge', 'trader', 'ancients', 'transcendence', 'bleed'];

function report(label, list) {
  const total = list.reduce((s, g) => s + g.costs.Plasmid, 0);
  console.log(`\n======== ${label} ========`);
  console.log(`共 ${list.length} 项 | 纯质粒合计 ${total}\n`);
  for (const key of CHAIN_ORDER) {
    const chain = list.filter((g) => g.grantKey === key).sort((a, b) => a.grantLevel - b.grantLevel);
    if (!chain.length) continue;
    const sub = chain.reduce((s, g) => s + g.costs.Plasmid, 0);
    console.log(`【${key}】小计 ${sub}`);
    for (const g of chain) {
      const title = strings[g.titleKey] || g.id;
      const req = Object.keys(g.reqs).length
        ? ` ← 需 ${Object.entries(g.reqs).map(([k, v]) => `${k}≥${v}`).join(', ')}`
        : ' ← 开局可点';
      console.log(`  ${g.grantLevel}. ${title} ${g.costs.Plasmid}${req}`);
    }
  }
}

report('开局 5 项 + 一路升级（标准宇宙，纯质粒）', reachableFromStarters('standard', five));
report('开局 5 项 + 一路升级（反物质宇宙，纯质粒）', reachableFromStarters('antimatter', five));