/** fetch com o ID Token do Firebase. Sem login, segue sem cabeçalho e o servidor recusa. */
export async function authFetch(url: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (process.env.NEXT_PUBLIC_FIREBASE_API_KEY) {
    const { nexoraAuth } = await import('./firestore-client');
    const auth = nexoraAuth();
    await auth?.authStateReady();
    const token = await auth?.currentUser?.getIdToken();
    if (token) headers.set('Authorization', 'Bearer ' + token);
  }
  return fetch(url, { ...init, headers });
}

export async function signedIn() {
  if (!process.env.NEXT_PUBLIC_FIREBASE_API_KEY) return false;
  const { nexoraAuth } = await import('./firestore-client');
  const auth = nexoraAuth();
  await auth?.authStateReady();
  return !!auth?.currentUser;
}
