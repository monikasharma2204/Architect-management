/**
 * Rebuilds src/data/indiaLocations.json (Indian states, union territories and their cities)
 * from the countries-states-cities database by dr5hn (ODbL-1.0).
 *
 * Only needed to refresh the list. Run from the admin folder:
 *   npm install --no-save @countrystatecity/countries
 *   node scripts/build-india-locations.mjs
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

const require = createRequire(import.meta.url)
// The package does not export package.json, so find its folder from the main entry (dist/index.cjs).
const pkgDir = join(dirname(require.resolve('@countrystatecity/countries')), '..')
const dir = join(pkgDir, 'dist/data/India-IN')
const version = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8')).version

const states = JSON.parse(readFileSync(join(dir, 'states.json'), 'utf8'))
const folders = readdirSync(dir)
const byName = (a, b) => a.localeCompare(b, 'en')

const result = states
  .map((state) => {
    const folder = folders.find((f) => f.endsWith(`-${state.iso2}`))
    const cities = folder ? JSON.parse(readFileSync(join(dir, folder, 'cities.json'), 'utf8')) : []
    return {
      code: state.iso2,
      name: state.name,
      type: state.type === 'union territory' ? 'Union Territory' : 'State',
      cities: [...new Set(cities.map((c) => c.name.trim()))].sort(byName),
    }
  })
  .sort((a, b) => byName(a.name, b.name))

const out = { source: `countries-states-cities-database by dr5hn (@countrystatecity/countries ${version}), ODbL-1.0`, states: result }
writeFileSync(new URL('../src/data/indiaLocations.json', import.meta.url), JSON.stringify(out))
console.log(`${result.length} states/UTs, ${result.reduce((n, s) => n + s.cities.length, 0)} cities`)
