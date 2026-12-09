// Production-mode end-to-end check against a running server.
// Uses raw http(s) so the Cookie header is sent (PowerShell drops it as restricted).
//
//   node scripts/verify-prod-api.js                          # local prod build
//   node scripts/verify-prod-api.js https://api.onrender.com # deployed API
//
// ORIGIN should match CLIENT_ORIGIN on the server for the CORS assertions.
import http from 'node:http'
import https from 'node:https'

const BASE = (process.argv[2] || 'http://127.0.0.1:5099').replace(/\/+$/, '')
const ORIGIN = process.argv[3] || 'http://localhost:5173'
const transport = BASE.startsWith('https') ? https : http

function req(path, { method = 'GET', body, cookie } = {}) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null
    const headers = { Origin: ORIGIN }
    if (data) {
      headers['Content-Type'] = 'application/json'
      headers['Content-Length'] = Buffer.byteLength(data)
    }
    if (cookie) headers.Cookie = cookie

    const r = transport.request(BASE + path, { method, headers }, (res) => {
      let chunks = ''
      res.on('data', (c) => (chunks += c))
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: chunks }))
    })
    r.on('error', reject)
    if (data) r.write(data)
    r.end()
  })
}

const results = []
function check(name, ok, detail = '') {
  results.push({ name, ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`)
}

async function main() {
  // Fail fast with a clear message rather than a stack trace. Render's free
  // tier sleeps, so a cold start may need a retry before this succeeds.
  try {
    const probe = await req('/api/health')
    console.log(`health: ${probe.body}\n`)
  } catch (err) {
    console.error(`✖ Cannot reach ${BASE}: ${err.code || err.message}`)
    console.error('  On Render free tier the service may be waking up — retry in ~30s.')
    process.exit(2)
  }

  const login = await req('/api/auth/login', {
    method: 'POST',
    body: { identifier: 'shubh@sargam.audio', password: 'sargam123' },
  })
  const setCookie = login.headers['set-cookie']?.[0] || ''
  const cookie = setCookie.split(';')[0]
  const user = login.body ? JSON.parse(login.body).user : null

  check('login (username) returns 200', login.status === 200, `status=${login.status}`)
  check('premium flag preserved', user?.isPremium === true, `isPremium=${user?.isPremium}`)
  check('cookie is HttpOnly', /HttpOnly/i.test(setCookie))
  check('cookie is Secure', /Secure/i.test(setCookie))
  check('cookie is SameSite=None', /SameSite=None/i.test(setCookie))
  check('CORS echoes allowed origin', login.headers['access-control-allow-origin'] === ORIGIN)
  check('CORS allows credentials', login.headers['access-control-allow-credentials'] === 'true')

  const me = await req('/api/auth/me', { cookie })
  check('authenticated /me works', me.status === 200 && JSON.parse(me.body || '{}').user?.username === 'shubh', `status=${me.status}`)

  const lib = await req('/api/library', { cookie })
  const libJson = JSON.parse(lib.body || '{}')
  check('library read works', lib.status === 200, `status=${lib.status} liked=${libJson.likedSongs?.length} recent=${libJson.recentlyPlayed?.length}`)

  const pls = await req('/api/playlists', { cookie })
  const plJson = JSON.parse(pls.body || '{}')
  check('playlists read works', pls.status === 200 && (plJson.playlists?.length || 0) > 0, `count=${plJson.playlists?.length}`)

  const bad = await req('/api/auth/login', { method: 'POST', body: { identifier: 'shubh@sargam.audio', password: 'wrong' } })
  check('wrong password rejected', bad.status === 401, `status=${bad.status}`)

  const unauth = await req('/api/library')
  check('no cookie is rejected', unauth.status === 401, `status=${unauth.status}`)

  const passed = results.filter((r) => r.ok).length
  console.log(`\n${passed}/${results.length} checks passed`)
  process.exit(passed === results.length ? 0 : 1)
}

main().catch((err) => {
  console.error('\n✖ Verification aborted:', err.message)
  process.exit(2)
})
