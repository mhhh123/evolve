const fs = require('fs');
const s = fs.readFileSync('lib/vendor/buefy.min.js', 'utf8');
const i = s.indexOf('mixins:[Ri("tab")]');
const start = s.lastIndexOf('render:function', i);
console.log(s.slice(start, start + 1200));