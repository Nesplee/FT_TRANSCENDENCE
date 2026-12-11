// Crée (ou met à jour) le rôle SQL restreint utilisé par l'appli : il ne peut que lire
// et écrire des lignes. Le super-utilisateur POSTGRES_USER ne sert qu'aux migrations,
// pour qu'une éventuelle injection SQL n'ait pas les pleins pouvoirs.
// Lancé par docker-entrypoint.sh après les migrations ; APP_DB_PASSWORD est tiré au
// hasard à chaque démarrage. Idempotent. Seule sortie sur stdout : l'URL du rôle.
const { Client } = require('pg')

const APP_USER = process.env.APP_DB_USER || 'transcendance_app'
const APP_PASSWORD = process.env.APP_DB_PASSWORD
const OWNER_URL = process.env.DATABASE_URL

async function main() {
	if (!OWNER_URL || !APP_PASSWORD)
		throw new Error('DATABASE_URL et APP_DB_PASSWORD sont requis')

	const client = new Client({ connectionString: OWNER_URL })
	await client.connect()
	try {
		const { rows: [{ owner, db }] } = await client.query(
			'select current_user as owner, current_database() as db')
		const u = client.escapeIdentifier(APP_USER)
		const o = client.escapeIdentifier(owner)
		const d = client.escapeIdentifier(db)
		const exists = (await client.query('select 1 from pg_roles where rolname = $1', [APP_USER])).rowCount > 0

		await client.query('BEGIN')
		await client.query(
			`${exists ? 'ALTER' : 'CREATE'} ROLE ${u} LOGIN PASSWORD ${client.escapeLiteral(APP_PASSWORD)} ` +
			'NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS')
		await client.query(`GRANT CONNECT ON DATABASE ${d} TO ${u}`)
		await client.query(`GRANT USAGE ON SCHEMA public TO ${u}`)
		// Lire et écrire des lignes, rien d'autre (pas de DROP/ALTER/CREATE/TRUNCATE).
		await client.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ${u}`)
		await client.query(`GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ${u}`)
		// L'historique des migrations n'est pas l'affaire de l'appli.
		await client.query(`REVOKE ALL ON TABLE "_prisma_migrations" FROM ${u}`)
		// Droits appliqués aussi aux tables que les futures migrations créeront.
		await client.query(
			`ALTER DEFAULT PRIVILEGES FOR ROLE ${o} IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ${u}`)
		await client.query(
			`ALTER DEFAULT PRIVILEGES FOR ROLE ${o} IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO ${u}`)
		await client.query('COMMIT')
		console.error(`[db] rôle restreint "${APP_USER}" prêt (propriétaire des tables : "${owner}")`)

		const url = new URL(OWNER_URL)
		url.username = APP_USER
		url.password = APP_PASSWORD
		process.stdout.write(url.toString())
	} catch (err) {
		await client.query('ROLLBACK').catch(() => {})
		throw err
	} finally {
		await client.end()
	}
}

main().catch(err => {
	console.error('[db] échec de la création du rôle restreint :', err.message)
	process.exit(1)
})
