const path = require('path')
const { spawnSync } = require('child_process')

require('dotenv').config({ path: path.resolve(__dirname, '../../.env'), quiet: true })

if (!process.env.DATABASE_URL) {
	console.error('DATABASE_URL est absent du .env à la racine du projet.')
	process.exit(1)
}

const url = new URL(process.env.DATABASE_URL)
url.hostname = '127.0.0.1'
url.port     = '5433'

const result = spawnSync(path.resolve(__dirname, '../node_modules/.bin/prisma'), ['studio'], {
	stdio: 'inherit',
	env:   { ...process.env, DATABASE_URL: url.toString() },
})
process.exit(result.status ?? 1)
