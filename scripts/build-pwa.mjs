import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'

const { version } = JSON.parse(readFileSync('dist/version.json','utf8'))
const paths = ['index.html','manifest.webmanifest','icon-192.png','icon-512.png',
  ...readdirSync('dist/assets').map(name=>'assets/'+name)]
const files = paths.map(path=>[path,'sha256-'+createHash('sha256').update(readFileSync('dist/'+path)).digest('base64')])
writeFileSync('dist/sw.js', 'const build='+JSON.stringify(version)+', files='+JSON.stringify(files)+';\n'+readFileSync('scripts/worker.js','utf8'))
