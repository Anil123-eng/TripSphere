const { Pool } = require('pg');
(async () => {
  const p = new Pool({ connectionString: 'postgresql://tripsphere:tripsphere_dev_password@localhost:5434/tripsphere' });
  const r = await p.query("SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename");
  console.log('Tables:', r.rows.map(x => x.tablename).join(', '));
  const roles = await p.query("SELECT * FROM roles");
  console.log('Roles:', JSON.stringify(roles.rows));
  process.exit(0);
})();
