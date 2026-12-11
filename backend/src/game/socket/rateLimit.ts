
export function socketRateLimiter(windowMs: number, max: number) {
	const hits = new Map<number, number[]>()

	return (key: number): boolean => {
		const now    = Date.now()
		const recent = (hits.get(key) ?? []).filter(t => now - t < windowMs)
		if (recent.length >= max) {
			hits.set(key, recent)
			return false
		}
		recent.push(now)
		hits.set(key, recent)

		for (const [k, times] of hits)
			if (now - times[times.length - 1] >= windowMs) hits.delete(k)

		return true
	}
}
