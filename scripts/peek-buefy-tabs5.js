const fs = require('fs');
const s = fs.readFileSync('lib/vendor/buefy.min.js', 'utf8');
const idx = s.indexOf('"tab-item"');
let n = 0;
let pos = idx;
while (n < 5 && (pos = s.indexOf('"tab-item"', pos)) >= 0) {
  console.log('\n---', n, '---');
  console.log(s.slice(pos - 100, pos + 350));
  pos++;
  n++;
}