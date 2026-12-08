// READ-ONLY inspection of the Atlas cluster. Never writes or deletes.
import 'dotenv/config'
import mongoose from 'mongoose'

const uri = process.env.MONGODB_URI
if (!uri) {
  console.log('no MONGODB_URI')
  process.exit(1)
}

const targetDb = process.argv[2] || 'avie_db'

async function main() {
  const conn = await mongoose
    .createConnection(uri, { serverSelectionTimeoutMS: 20000, dbName: targetDb })
    .asPromise()
  console.log('connected. db =', conn.name)
  const admin = conn.db.admin()
  const dbs = await admin.listDatabases()
  console.log('\nDatabases on this cluster:')
  for (const d of dbs.databases) {
    console.log(`  ${d.name.padEnd(20)} ${(d.sizeOnDisk / 1024 / 1024).toFixed(2)} MB`)
  }

  const cols = await conn.db.listCollections().toArray()
  console.log(`\nCollections in "${targetDb}":`)
  if (!cols.length) console.log('  (empty)')
  for (const c of cols) {
    const n = await conn.db.collection(c.name).countDocuments()
    console.log(`  ${c.name.padEnd(20)} ${n}`)
  }
  await conn.close()
}

main().catch((e) => {
  console.log('ERR:', e.message)
  process.exit(1)
})
