const fs = require('fs');
const path = require('path');

const targetRuntime = process.argv[2]; // 'edge' or 'nodejs'

if (!['edge', 'nodejs'].includes(targetRuntime)) {
  console.error("Usage: node scripts/set-runtime.js <edge|nodejs>");
  process.exit(1);
}

const TARGET_FILES = new Set(['route.ts', 'route.js', 'page.tsx', 'page.js', 'layout.tsx', 'layout.js', 'sitemap.ts', 'sitemap.js']);

function walk(dir) {
  let results = [];
  if (!fs.existsSync(dir)) return results;
  const list = fs.readdirSync(dir);
  list.forEach(file => {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat && stat.isDirectory()) {
      results = results.concat(walk(fullPath));
    } else if (TARGET_FILES.has(file)) {
      results.push(fullPath);
    }
  });
  return results;
}

const appDir = path.join(__dirname, '..', 'src', 'app');
const routeFiles = walk(appDir);
let changed = 0;

routeFiles.forEach(file => {
  if (file.includes(path.join('api', 'dev'))) return; // Keep dev routes as nodejs
  let content = fs.readFileSync(file, 'utf8');
  const regex = /export const runtime = ['"](edge|nodejs)['"];/g;
  if (regex.test(content)) {
    const updated = content.replace(regex, `export const runtime = '${targetRuntime}';`);
    if (updated !== content) {
      fs.writeFileSync(file, updated, 'utf8');
      changed++;
    }
  }
});

console.log(`Successfully updated ${changed} route/page file(s) to runtime = '${targetRuntime}'.`);
