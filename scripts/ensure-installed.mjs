/**
 * Installs packages for any app that has not been installed yet (no node_modules folder),
 * so `npm run dev` works on a fresh copy. Apps that are already installed are left alone;
 * use `npm run setup` to reinstall everything.
 */
import { execSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

for (const folder of ['.', 'Portfolio', 'admin', 'Server']) {
  const dir = join(root, folder)
  if (existsSync(join(dir, 'node_modules'))) continue
  console.log(`Installing packages in ${folder === '.' ? 'the main folder' : folder}…`)
  execSync('npm install', { cwd: dir, stdio: 'inherit', shell: true })
}
