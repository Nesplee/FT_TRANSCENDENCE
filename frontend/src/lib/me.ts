export type Me = {
  id:           number
  username:     string
  email:        string
  avatar:       string | null
  bio:          string | null
  createdAt:    string
  tutorialDone: boolean
  welcomeDone:  boolean
}

export async function requestMe(tries = 5): Promise<Response> {
  const res = await fetch("/api/auth/session")
  if (!res.ok) return res
  const { user, status } = await res.json() as { user?: Me | null; status?: number }
  // Trop de requêtes (nginx, voir https.conf) : ce n'est PAS une déconnexion, on réessaie dans 1 s.
  if (status === 429) {
    if (tries <= 1) return new Response(null, { status: 429 })
    await new Promise(resolve => setTimeout(resolve, 1000))
    return requestMe(tries - 1)
  }
  if (!user) return new Response(null, { status: 401 })
  return new Response(JSON.stringify(user), { status: 200, headers: { "Content-Type": "application/json" } })
}

export async function fetchMe(): Promise<Me | null> {
  try {
    const res = await requestMe()
    return res.ok ? await res.json() as Me : null
  } catch {
    return null
  }
}

export function markTutorialDone(): void {
  fetch("/api/auth/tutorial/done", { method: "POST" }).catch(() => null)
}

export function markWelcomeDone(): void {
  fetch("/api/auth/welcome/done", { method: "POST" }).catch(() => null)
}

export function logout(): void {
  fetch("/api/auth/logout", { method: "POST" }).catch(() => {})
}

export async function saveAvatar(url: string): Promise<void> {
  const res = await fetch("/api/auth/avatar", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ avatar: url }),
  }).catch(() => null)
  const body = res?.ok ? await res.json().catch(() => null) : null
  if (!body || body.error) throw new Error(body?.error ?? "Could not save the avatar.")
}

export async function uploadAvatar(file: File): Promise<string> {
  const form = new FormData()
  form.append("avatar", file)

  const res = await fetch("/api/auth/avatar/upload", {
    method: "POST",
    body: form,
  }).catch(() => null)

  if (!res)               throw new Error("Upload failed.")
  if (res.status === 413) throw new Error("Image too large (max. 5 MB).")
  if (res.status === 400) throw new Error("This file is not a valid image.")
  if (!res.ok)            throw new Error("Upload failed.")

  const user = await res.json()
  if (user.status === 429) throw new Error("Too many uploads, try again later.")
  if (user.error) throw new Error("This file is not a valid image.")
  return user.avatar
}

export async function saveBio(bio: string): Promise<void> {
  const res = await fetch("/api/auth/bio", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ bio }),
  }).catch(() => null)
  const body = res?.ok ? await res.json().catch(() => null) : null
  if (!body || body.error) throw new Error(body?.error ?? "Could not save the bio.")
}

export async function deleteAccount(): Promise<void> {
  const res = await fetch("/api/auth/account", {
    method: "DELETE",
  }).catch(() => null)
  if (!res?.ok) throw new Error("Could not delete the account.")
}
