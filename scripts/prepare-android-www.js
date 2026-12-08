const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');

function rmrf(dir) {
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(from, to);
    } else {
      fs.copyFileSync(from, to);
    }
  }
}

function copyIfExists(src, dest) {
  if (!fs.existsSync(src)) {
    console.warn('skip missing:', src);
    return;
  }
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    copyDir(src, dest);
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

function transformIndexForMobile(html) {
  html = html
    .replace(
      '<meta name="viewport" content="width=device-width, initial-scale=1" />',
      '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" />'
    )
    .replace(
      '<link rel="stylesheet" href="https://fonts.googleapis.com/css?family=Lato&display=swap">',
      [
        '<style>body,button,input,select,textarea{font-family:Lato,system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif}</style>',
        '<link rel="stylesheet" type="text/css" href="evolve/mobile.css">',
        '<script>',
        'document.documentElement.classList.add("mobile-app");',
        'document.addEventListener("DOMContentLoaded",function(){',
        'if(!document.body.classList.contains("m-panel-log")&&!document.body.classList.contains("m-panel-settings")){',
        'document.body.classList.add("m-panel-game");',
        '}});',
        '</script>',
      ].join('\n    ')
    )
    .replace(
      '<script src="https://unpkg.com/jquery@3.6.3/dist/jquery.min.js" integrity="sha384-Ft/vb48LwsAEtgltj7o+6vtS2esTU9PCpDqcXs4OCVQFZu5BqprHtUCZ4kjK+bpE" crossorigin="anonymous"></script>',
      '<script src="lib/vendor/jquery.min.js"></script>'
    )
    .replace(
      '<script src="https://unpkg.com/vue@2.7.14/dist/vue.min.js" integrity="sha384-05dHfbm/L0COkFLQ5ghEDllrtj0kD1/46h3bAPxuPjWq9/IDglEo6RtZefYkYfpk" crossorigin="anonymous"></script>',
      '<script src="lib/vendor/vue.min.js"></script>'
    )
    .replace(
      '<script src="https://unpkg.com/buefy@0.9.22/dist/buefy.min.js" integrity="sha384-SsYfCnxxJJlTFm+xZU2q9KLeF0LureHv8EYGBhKyFNiAGP5ufOhhryh1fKVdq6N7" crossorigin="anonymous"></script>',
      '<script src="lib/vendor/buefy.min.js"></script>'
    )
    .replace(
      '<script src="https://unpkg.com/@popperjs/core@2.9.2/dist/umd/popper.min.js" integrity="sha384-IQsoLXl5PILFhosVNubq5LC7Qb9DXgDA9i+tQ8Zj3iwWAwPtgFTxbJ8NT4GN1R8p" crossorigin="anonymous"></script>',
      '<script src="lib/vendor/popper.min.js"></script>'
    )
    .replace(
      '<script src="https://unpkg.com/sortablejs@1.10.2/Sortable.min.js" integrity="sha384-6qM1TfKo1alBw3Uw9AWXnaY5h0G3ScEjxtUm4TwRJm7HRmDX8UfiDleTAEEg5vIe" crossorigin="anonymous"></script>',
      '<script src="lib/vendor/Sortable.min.js"></script>'
    )
    .replace(
      '<script src="https://unpkg.com/chart.js@3.8.2/dist/chart.min.js" integrity="sha384-z7c1KnSCkMpfoib43Lq1v2pokQC8cdqBWmH2qiyH2KkmNv60hACtZUjoCEkp1Y08" crossorigin="anonymous"></script>',
      '<script src="lib/vendor/chart.min.js"></script>'
    )
    .replace(
      /\n\s*<script async src="https:\/\/www\.googletagmanager\.com\/gtag\/js\?id=G-CPC46V71CB"><\/script>\s*<script>[\s\S]*?<\/script>\s*/,
      '\n'
    );

  if (html.includes('evolve/mobile.js')) {
    return html;
  }
  html = html.replace(
    '<script src="evolve/main.js" type="module"></script>',
    '<script src="evolve/main.js" type="module"></script>\n    <script src="evolve/mobile.js" defer></script>'
  );

  if (!html.includes('lib/vendor/jquery.min.js')) {
    throw new Error('Failed to rewrite CDN scripts in index.html');
  }
  if (!html.includes('evolve/mobile.css') || !html.includes('evolve/mobile.js')) {
    throw new Error('Failed to inject mobile adaptation assets');
  }
  return html;
}

function syncBundleFiles(destRoot) {
  fs.mkdirSync(destRoot, { recursive: true });
  ['evolve', 'lib', 'font', 'strings', 'wiki'].forEach((dir) => {
    copyIfExists(path.join(root, dir), path.join(destRoot, dir));
  });
  [
    'index.html',
    'wiki.html',
    'save.html',
    'evolved.ico',
    'evolved-light.ico',
    'LICENSE',
  ].forEach((file) => {
    copyIfExists(path.join(root, file), path.join(destRoot, file));
  });

  const indexPath = path.join(destRoot, 'index.html');
  const html = transformIndexForMobile(fs.readFileSync(indexPath, 'utf8'));
  fs.writeFileSync(indexPath, html);
}

const destArg = process.argv[2];
const destRoot = destArg
  ? path.resolve(destArg)
  : path.join(root, 'www');

if (!destArg) {
  try {
    rmrf(destRoot);
  } catch (err) {
    console.warn('Could not clear www/, syncing in place:', err.message);
  }
}

syncBundleFiles(destRoot);
console.log('Prepared mobile web assets at', destRoot);