export interface PublicProfile {
  id: number
  username: string
  avatar: string | null
  bio: string | null
  createdAt: string
}

export async function fetchUserProfile(userId: number): Promise<PublicProfile> {
  const res = await fetch(`/api/auth/users/${userId}`)
  if (!res.ok)
    throw new Error("Could not load profile.")
  return res.json()
}

export interface SearchUser {
  id: number
  username: string
  avatar: string | null
}

export async function searchUsers(query: string): Promise<SearchUser[]> {
  const res = await fetch(`/api/auth/search?q=${encodeURIComponent(query)}`).catch(() => null)
  if (!res) throw new Error("Search failed")
  const body = await res.json().catch(() => null)
  const bodyError = (body && typeof body === "object" && typeof (body as { error?: unknown }).error === "string")
    ? (body as { error: string }).error
    : null
  if (!res.ok || bodyError) throw new Error(bodyError ?? "Search failed")
  return (Array.isArray(body) ? body : []) as SearchUser[]
}
