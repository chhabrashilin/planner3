import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import console from 'node:console';
import process from 'node:process';
const base = 'http://127.0.0.1:5101';
async function call(path, method = 'GET', body, cookie = '') {
  return fetch(base + '/api' + path, {
    method,
    headers: {
      Origin: 'https://review.example.test',
      'X-Requested-With': 'FounderMatch',
      'Content-Type': 'application/json',
      Cookie: cookie,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
if (process.argv[2] === 'create') {
  const health = await call('/ready');
  assert.equal(health.status, 200);
  const home = await fetch(base + '/profile');
  assert.equal(home.status, 200);
  assert.match(await home.text(), /FounderMatch/);
  const register = await call('/auth/register', 'POST', {
    name: 'Container Founder',
    email: 'container@example.test',
    password: 'isolated-smoke-password',
  });
  assert.equal(register.status, 201, await register.clone().text());
  const cookie = register.headers.get('set-cookie');
  assert.match(cookie, /__Host-foundermatch=/);
  assert.match(cookie, /Secure/);
  assert.match(cookie, /HttpOnly/);
  const user = await register.json();
  user.profile.companyName = 'Persistent Container Company';
  const update = await call(
    '/founders/profile',
    'PUT',
    { name: user.name, profile: user.profile, preferences: user.preferences },
    cookie.split(';')[0],
  );
  assert.equal(update.status, 200);
  writeFileSync('.local/container-session.txt', cookie.split(';')[0]);
  console.log(
    'Production container: registration, secure cookie, profile update, readiness and SPA fallback passed.',
  );
} else {
  const cookie = readFileSync('.local/container-session.txt', 'utf8');
  const response = await call('/auth/me', 'GET', undefined, cookie);
  assert.equal(response.status, 200);
  const user = await response.json();
  assert.equal(user.profile.companyName, 'Persistent Container Company');
  assert.equal((await call('/auth/logout', 'POST', {}, cookie)).status, 204);
  assert.equal(
    (await call('/founders/discover', 'GET', undefined, cookie)).status,
    401,
  );
  console.log(
    'Database/app restart: persisted profile and session verified; logout revocation passed.',
  );
}
