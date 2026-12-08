const fs = require('fs');
const s = fs.readFileSync('lib/vendor/buefy.min.js', 'utf8');
const key = 'elementClass:"tab-item"';
const i = s.indexOf(key);
// find render before BTabItem
const start = s.lastIndexOf('render:function', i);
console.log(s.slice(start, start + 1500));