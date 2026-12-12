const path = require('node:path')
const fs = require('node:fs')

/**
 * electron-builder is run with `signAndEditExecutable: false` (the signing
 * toolchain needs symlink privileges we don't have in this environment), which
 * means the app exe keeps Electron's default icon. Set our icon directly with
 * rcedit here — editing the exe's resources needs no special privileges.
 */
module.exports = async function afterPack(context) {
  try {
    const exeName = `${context.packager.appInfo.productFilename}.exe`
    const exe = path.join(context.appOutDir, exeName)
    const icoCandidates = [
      path.join(context.appOutDir, '..', '.icon-ico', 'icon.ico'),
      path.join(context.packager.projectDir, 'icon.ico'),
    ]
    const ico = icoCandidates.find((p) => fs.existsSync(p))
    if (!ico || !fs.existsSync(exe)) {
      console.warn('[afterPack] icon or exe missing; skipping icon embed')
      return
    }
    // Lazy require so a missing dev dep never breaks a build.
    // rcedit v5 is ESM and exports a named `rcedit` function.
    const rceditMod = require('rcedit')
    const rcedit = rceditMod.rcedit || rceditMod.default || rceditMod
    await rcedit(exe, { icon: ico })
    console.log(`[afterPack] icon embedded into ${exe}`)
  } catch (err) {
    console.warn(`[afterPack] icon embed failed: ${err && err.message}`)
  }
}
