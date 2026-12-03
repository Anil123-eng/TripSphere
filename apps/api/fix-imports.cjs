const fs = require('fs');

function glob(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = dir + '/' + e.name;
    if (e.isDirectory()) glob(p, out);
    else if (e.name.endsWith('.ts')) out.push(p);
  }
  return out;
}

const files = glob('src');
let count = 0;
for (const f of files) {
  let s = fs.readFileSync(f, 'utf8');
  const before = s;
  // static: import ... from './foo'  / export ... from './foo'
  s = s.replace(
    /^(import|export)(\s[\w*\s{},.'"]*from\s['"])(\.\.?\/[^'"]+)(['"])/gm,
    (m, a, b, p, c) => {
      if (p.endsWith('.js')) return m;
      count++;
      return a + b + p + '.js' + c;
    }
  );
  // dynamic: import('./foo')
  s = s.replace(/import\((['"])(\.\.?\/[^'"]+)\1\)/g, (m, q, p) => {
    if (p.endsWith('.js')) return m;
    count++;
    return `import('${p}.js')`;
  });
  if (s !== before) fs.writeFileSync(f, s);
}
console.log('fixed imports in', count, 'places');
