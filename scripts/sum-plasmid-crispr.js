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
  const grant = (slice.match(/grant: \['(\w+)',\d+\]/) || [])[1];
  let costSection = '';
  const costIdx = slice.indexOf('cost:');
  if (costIdx >= 0) {
    let i = slice.indexOf('{', costIdx) + 1;
    let depth = 1;
    const start = i;
    while (i < slice.length && depth > 0) {
      if (slice[i] === '{') depth++;
      else if (slice[i] === '}') depth--;
      i++;
    }
    costSection = slice.slice(start, i - 1);
  }
  const costs = {};
  for (const cm of costSection.matchAll(/(\w+)\(\)\{ return ([^;]+); \}/g)) {
    const val = Number(cm[2].trim());
    costs[cm[1]] = Number.isFinite(val) ? val : cm[2].trim();
  }
  genes.push({ id, titleKey, grant, costs });
}

const pure = [];
const mixed = [];
const noPlasmid = [];

for (const g of genes) {
  const title = strings[g.titleKey] || g.titleKey || g.id;
  const keys = Object.keys(g.costs);
  const plasmid = g.costs.Plasmid || 0;
  if (!plasmid) {
    noPlasmid.push({ id: g.id, title, costs: g.costs, grant: g.grant });
    continue;
  }
  const row = { id: g.id, title, plasmid, grant: g.grant, costs: g.costs };
  if (keys.length === 1) pure.push(row);
  else mixed.push(row);
}

pure.sort((a, b) => a.plasmid - b.plasmid);
const totalPure = pure.reduce((s, x) => s + x.plasmid, 0);
const plasmidInMixed = mixed.reduce((s, x) => s + x.costs.Plasmid, 0);

const groups = {};
for (const g of pure) {
  const cat = g.grant || 'other';
  if (!groups[cat]) groups[cat] = { plasmid: 0, items: [] };
  groups[cat].plasmid += g.plasmid;
  groups[cat].items.push({ title: g.title, plasmid: g.plasmid });
}

const perkLines = {
  creep: '遗传记忆（creep）',
  store: '仓储（store）',
  evolve: '进化速度（evolve）',
  synthesis: '质粒滴注（synthesis）',
  plasma: '质粒上限（plasma）',
  enhance: '军队强化（enhance）',
  birth: '繁殖（birth）',
  crafty: '制作（crafty）',
  queue: '建造队列（queue）',
  governor: '总督（governor）',
  challenge: '挑战/精通（challenge）',
  trader: '贸易（trader）',
  ancients: '先祖信仰（ancients）',
  mutation: '遗传学实验室（mutation）',
  transcendence: '超越（transcendence）',
  bleed: '反物质流血（bleed）',
  blood: '鲜血基因（blood）',
};

const groupsSorted = Object.entries(groups)
  .sort((a, b) => b[1].plasmid - a[1].plasmid)
  .map(([k, v]) => ({
    line: k,
    label: perkLines[k] || k,
    plasmid: v.plasmid,
    count: v.items.length,
    items: v.items,
  }));

// output compact for user
console.log('=== 纯质粒 CRISPR（仅消耗质粒） ===');
console.log(`条目: ${pure.length}，合计: ${totalPure} 质粒\n`);
for (const g of groupsSorted) {
  console.log(`【${g.label}】小计 ${g.plasmid}`);
  for (const it of g.items) console.log(`  - ${it.title}: ${it.plasmid}`);
}
console.log('\n=== 需混合货币（含质粒部分） ===');
console.log(`条目: ${mixed.length}，质粒部分合计: ${plasmidInMixed}\n`);
for (const g of mixed) {
  const extra = Object.entries(g.costs)
    .filter(([k]) => k !== 'Plasmid')
    .map(([k, v]) => `${k}×${v}`)
    .join(' + ');
  console.log(`  - ${g.title}: ${g.costs.Plasmid} 质粒 + ${extra}`);
}
console.log(`\n=== 汇总 ===`);
console.log(`纯质粒解锁全部点满: ${totalPure} 质粒`);
console.log(`若连混合项的质粒也算上: ${totalPure + plasmidInMixed} 质粒`);
console.log(`不占质粒的 CRISPR: ${noPlasmid.length} 项（超螺旋等）`);