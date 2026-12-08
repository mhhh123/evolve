const fs = require('fs');
const s = fs.readFileSync('lib/vendor/buefy.min.js', 'utf8');
for (const key of ['tab-content', 'isActive', 'childActive']) {
  let idx = 0, n = 0;
  while (n < 2 && (idx = s.indexOf(key, idx)) >= 0) {
    console.log('\n===', key, n, '===');
    console.log(s.slice(idx - 80, idx + 200));
    idx++;
    n++;
  }
}