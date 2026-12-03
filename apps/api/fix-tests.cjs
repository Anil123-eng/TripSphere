const fs = require('fs');
function glob(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = dir + '/' + e.name;
    if (e.isDirectory()) glob(p, out);
    else if (e.name.endsWith('.test.ts')) out.push(p);
  }
  return out;
}
const files = glob('tests');
for (const f of files) {
  let s = fs.readFileSync(f, 'utf8');
  const before = s;
  s = s.replace('let server: http.Server;', 'let server: http.Server | undefined;');
  s = s.replace('await server.close();', 'if (server) { await server.close().catch(() => {}); }');
  if (s !== before) fs.writeFileSync(f, s);
}
console.log('patched', files.length, 'files');
