const fs = require('fs');
const s = fs.readFileSync('lib/vendor/buefy.min.js', 'utf8');
const key = 'name:"BTabs"';
const i = s.indexOf(key);
console.log(s.slice(i, i + 4000));