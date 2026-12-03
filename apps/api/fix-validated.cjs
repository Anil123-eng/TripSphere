const fs = require('fs');
function glob(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = dir + '/' + e.name;
    if (e.isDirectory()) glob(p, out);
    else if (e.name.endsWith('.ts')) out.push(p);
  }
  return out;
}
const files = glob('src/modules');
for (const f of files) {
  let s = fs.readFileSync(f, 'utf8');
  const before = s;
  s = s.replace(/req\.validated_(body|query|params)/g, '(req as any).validated_$1');
  if (s !== before) fs.writeFileSync(f, s);
}
console.log('done');
