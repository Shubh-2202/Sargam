/**
 * One-way migration: local MongoDB → MongoDB Atlas.
 *
 * SAFETY RULES (deliberate):
 *  - NEVER writes to or deletes from the source database.
 *  - Refuses to run unless the target database is empty, unless --force.
 *  - Preserves _id, timestamps, and every field exactly as stored.
 *  - Dry-run by default: shows what would be copied. Pass --yes to write.
 *
 * Usage:
 *   node scripts/migrate-to-atlas.js                 # dry run (default)
 *   node scripts/migrate-to-atlas.js --yes           # actually copy
 *   node scripts/migrate-to-atlas.js --yes --force   # copy into a non-empty target
 *
 * Source comes from MONGODB_URI in backend/.env (the local database).
 * Target comes from ATLAS_URI, set as an environment variable — never commit it.
 */

import mongoose from 'mongoose'
import dotenv from 'dotenv'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(__dirname, '../.env'), override: false })

const SOURCE = process.env.MIGRATE_SOURCE_URI || process.env.MONGODB_URI
const TARGET = process.env.ATLAS_URI
const DB_NAME = process.env.MIGRATE_DB || 'sargam'

// Collections that make up real user data. Order matters: tracks are
// referenced by libraries/playlists, so copy them first.
const COLLECTIONS = ['tracks', 'users', 'libraries', 'playlists']

const args = new Set(process.argv.slice(2))
const CONFIRM = args.has('--yes')
const FORCE = args.has('--force')

function redact(uri) {
  if (!uri) return '(unset)'
  return uri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:***@')
}

async function main() {
  if (!SOURCE) throw new Error('MONGODB_URI (source) is not set in backend/.env')
  if (!TARGET) throw new Error('ATLAS_URI is not set. Set it in the environment for this run only.')

  console.log('SARGAM → Atlas migration')
  console.log('  source :', redact(SOURCE))
  console.log('  target :', redact(TARGET))
  console.log('  db     :', DB_NAME)
  console.log('  mode   :', CONFIRM ? (FORCE ? 'WRITE (force)' : 'WRITE') : 'DRY RUN')
  console.log('')

  const src = await mongoose.createConnection(SOURCE, {
    serverSelectionTimeoutMS: 15000,
  }).asPromise()
  const dst = await mongoose.createConnection(TARGET, {
    serverSelectionTimeoutMS: 15000,
  }).asPromise()

  const srcDb = src.useDb(DB_NAME)
  const dstDb = dst.useDb(DB_NAME)

  // --- Inspect source ------------------------------------------------
  console.log('Source contents:')
  const plan = []
  for (const name of COLLECTIONS) {
    const count = await srcDb.collection(name).countDocuments()
    plan.push({ name, count })
    console.log(`  ${name.padEnd(12)} ${count}`)
  }
  const totalSource = plan.reduce((sum, p) => sum + p.count, 0)
  console.log(`  ${'TOTAL'.padEnd(12)} ${totalSource}\n`)

  if (totalSource === 0) {
    console.log('Source is empty — nothing to migrate.')
    await src.close()
    await dst.close()
    return
  }

  // --- Inspect target ------------------------------------------------
  console.log('Target contents (existing):')
  let targetDocs = 0
  for (const name of COLLECTIONS) {
    const count = await dstDb.collection(name).countDocuments()
    targetDocs += count
    console.log(`  ${name.padEnd(12)} ${count}`)
  }
  console.log('')

  if (targetDocs > 0 && !FORCE) {
    console.log('✖ Target already contains data. Refusing to write.')
    console.log('  This script never merges or overwrites automatically.')
    console.log('  Re-run with --force only if you have verified that is what you want.')
    await src.close()
    await dst.close()
    process.exitCode = 1
    return
  }

  if (!CONFIRM) {
    console.log('DRY RUN complete — nothing was written.')
    console.log('Re-run with --yes to perform the copy.')
    await src.close()
    await dst.close()
    return
  }

  // --- Copy ----------------------------------------------------------
  console.log('Copying…')
  for (const { name, count } of plan) {
    if (count === 0) {
      console.log(`  ${name.padEnd(12)} skipped (empty)`)
      continue
    }
    const docs = await srcDb.collection(name).find({}).toArray()
    if (docs.length) {
      await dstDb.collection(name).insertMany(docs, { ordered: false })
    }
    const written = await dstDb.collection(name).countDocuments()
    console.log(`  ${name.padEnd(12)} copied ${docs.length} → target now has ${written}`)
  }

  // Indexes so production queries and unique constraints match local.
  console.log('\nEnsuring indexes…')
  for (const name of COLLECTIONS) {
    const indexes = await srcDb.collection(name).indexes().catch(() => [])
    for (const idx of indexes) {
      if (idx.name === '_id_') continue
      const { key, name: idxName, v, ns, background, ...options } = idx
      try {
        await dstDb.collection(name).createIndex(key, { name: idxName, ...options })
        console.log(`  ${name}.${idxName} ✔`)
      } catch (err) {
        console.log(`  ${name}.${idxName} ✖ ${err.message}`)
      }
    }
  }

  // --- Verify --------------------------------------------------------
  console.log('\nVerification:')
  let ok = true
  for (const { name, count } of plan) {
    const written = await dstDb.collection(name).countDocuments()
    const match = written === count
    if (!match) ok = false
    console.log(`  ${name.padEnd(12)} source=${count} target=${written} ${match ? '✔' : '✖'}`)
  }

  await src.close()
  await dst.close()
  console.log(ok ? '\n✔ Migration complete and verified.' : '\n✖ Count mismatch — review above.')
  if (!ok) process.exitCode = 1
}

main().catch(async (err) => {
  console.error('\n✖ Migration failed:', err.message)
  process.exitCode = 1
})
