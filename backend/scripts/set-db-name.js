// Rewrites MONGODB_URI so it targets a dedicated database on the same cluster.
// Preserves credentials/host/options exactly; only the db path changes.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const envPath = path.resolve(__dirname, '../.env')
const targetDb = process.argv[2] || 'sargam'

const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/)
let changed = false

const out = lines.map((line) => {
  const m = line.match(/^\s*MONGODB_URI\s*=\s*(.*)$/)
  if (!m) return line

  const raw = m[1].trim()
  // split into prefix (scheme://user:pass@host), path, query
  const qIndex = raw.indexOf('?')
  const query = qIndex >= 0 ? raw.slice(qIndex) : ''
  const noQuery = qIndex >= 0 ? raw.slice(0, qIndex) : raw

  const schemeEnd = noQuery.indexOf('://')
  if (schemeEnd < 0) throw new Error('Malformed URI: no scheme')
  const afterScheme = noQuery.slice(schemeEnd + 3)

  const slashIndex = afterScheme.indexOf('/')
  const authority = slashIndex >= 0 ? afterScheme.slice(0, slashIndex) : afterScheme

  const rebuilt = `${noQuery.slice(0, schemeEnd + 3)}${authority}/${targetDb}${query}`
  changed = true

  const masked = rebuilt.replace(/\/\/[^@]*@/, '//***@')
  console.log('new URI (masked):', masked)
  return `MONGODB_URI=${rebuilt}`
})

if (!changed) throw new Error('MONGODB_URI line not found in .env')

fs.writeFileSync(envPath, out.join('\n'), 'utf8')
console.log('written to', envPath)
