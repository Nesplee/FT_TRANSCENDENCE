import { MailtrapClient } from 'mailtrap'

// Un seul client pour toute l'application.
const client = new MailtrapClient({ token: process.env.MAILTRAP_TOKEN! })
const sender = {
	email: process.env.MAIL_FROM_EMAIL!,
	name:  process.env.MAIL_FROM_NAME ?? 'ft_transcendence',
}

// Service de mail injoignable : 503, avec un message montré tel quel au joueur
// index.ts
export class MailUnavailableError extends Error {
	status = 503
	constructor() {
		super('Email service is unavailable. Please try again in a few minutes.')
	}
}

//Unique endroit d'envoi de mail via le client mailtrap
export async function sendMail(to: string, subject: string, html: string): Promise<void> {
	try {
		await client.send({ from: sender, to: [{ email: to }], subject, html })
	} catch {
		throw new MailUnavailableError()
	}
}

function escapeHtml(text: string): string {
	const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
	return text.replace(/[&<>"']/g, c => entities[c])
}

export function verificationEmail(username: string, code: string): string {
	return `
		<p>Welcome ${escapeHtml(username)},</p>
		<p>Your verification code:</p>
		<p style="font-size:28px;letter-spacing:6px;font-weight:bold">${code}</p>
		<p>It expires in 15 minutes.</p>`
}

export function loginCodeEmail(username: string, code: string): string {
	return `
		<p>Hello ${escapeHtml(username)},</p>
		<p>Your login code:</p>
		<p style="font-size:28px;letter-spacing:6px;font-weight:bold">${code}</p>
		<p>It expires in 10 minutes.</p>
		<p>If you did not try to log in, change your password.</p>`
}

export function passwordResetEmail(username: string, code: string): string {
	return `
		<p>Hello ${escapeHtml(username)},</p>
		<p>Your password reset code:</p>
		<p style="font-size:28px;letter-spacing:6px;font-weight:bold">${code}</p>
		<p>It expires in 15 minutes.</p>
		<p>If you did not ask for the reset code, ignore this email.</p>`
}
