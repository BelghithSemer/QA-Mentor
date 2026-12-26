import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hideSecrets, inspect, testEnvironment } from '../plugins/qa-mentor/scripts/lib/environment.mjs';
import { folder, remove } from './helpers.mjs';

function project(t, files) {
  const dir = folder(files);
  t.after(() => remove(dir));
  return dir;
}
const risky = (dir, ...allowed) => inspect(dir, allowed).filter((s) => s.risk).map((s) => `${s.name} ${s.place}`);

const cases = {
  'a remote database': ['DATABASE_URL=postgres://me:pw@db.example.com:5432/shop', ['DATABASE_URL remote']],
  'a remote cluster': ['MONGO=mongodb+srv://me:pw@cluster0.abc.mongodb.net/shop', ['MONGO remote']],
  'one remote host among several': ['DB_URL=postgres://localhost:1,db.example.com:2/shop_test', ['DB_URL remote']],
  'a remote service': ['API_URL="https://api.example.com/v1"', ['API_URL remote']],
  'a remote database host': ['PGHOST=db.example.com', ['PGHOST remote']],
  'a live payment key': ['STRIPE_SECRET_KEY=sk_live_abcdefgh', ['STRIPE_SECRET_KEY live']],
  'a database that cannot be read': ['DATABASE_URL=${SOMEWHERE}', ['DATABASE_URL unknown']],
  'a local database with normal data': ['DATABASE_URL=postgres://me:pw@localhost:5432/shop', ['DATABASE_URL local']],
  'a local SQLite file with normal data': ['DATABASE_URL="file:./dev.db"', ['DATABASE_URL local']],
};
for (const [name, [env, expected]] of Object.entries(cases)) {
  test(`stops for ${name}`, (t) => assert.deepEqual(risky(project(t, { '.env': env })), expected));
}

test('accepts local test databases, local services and ordinary settings', (t) => {
  const dir = project(t, {
    '.env': 'DATABASE_URL=postgres://me:pw@127.0.0.1/shop_test\nDB_URL=file:./test.db\nAPI_URL=http://localhost:4000\nNAME=Shop\nSTRIPE_KEY=sk_test_abcdefgh\nEMPTY=',
  });
  assert.deepEqual(risky(dir), []);
});

test('.env.test replaces the normal database and is given to the app', (t) => {
  const dir = project(t, { '.env.local': 'DATABASE_URL=postgres://db.example.com/shop', '.env.test': 'DATABASE_URL=postgres://localhost/shop_test' });
  assert.deepEqual(risky(dir), []);
  assert.deepEqual(testEnvironment(dir), { DATABASE_URL: 'postgres://localhost/shop_test' });
});

test('a setting is accepted only by its own name', (t) => {
  const dir = project(t, { '.env': 'DATABASE_URL=postgres://db.example.com/shop\nAPI_URL=https://api.example.com' });
  assert.deepEqual(risky(dir, 'DATABASE_URL'), ['API_URL remote']);
});

test('no value leaves the check, and values are hidden in texts', (t) => {
  const dir = project(t, { '.env': 'DATABASE_URL=postgres://me:hunter22@db.example.com/shop\nPORT=3000', '.env.production': 'TOKEN=abcdef123456' });
  assert.doesNotMatch(JSON.stringify(inspect(dir)), /hunter22|example\.com/);
  assert.equal(hideSecrets(dir)('port 3000, postgres://me:hunter22@db.example.com/shop, abcdef123456'), 'port 3000, [hidden], [hidden]');
});
