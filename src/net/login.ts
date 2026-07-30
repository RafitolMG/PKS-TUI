import { login } from '@pkmn/login';

// Pide un "assertion" al servidor de login de Showdown para un usuario
// registrado, a partir del challstr recibido al conectar. Devuelve undefined
// si las credenciales no son válidas.
export async function getAssertion(
  challstr: string,
  username: string,
  password: string,
): Promise<string | undefined> {
  const action = login({ username, challstr, password });
  const headers: Record<string, string> = {};
  for (const [k, v] of Object.entries(action.headers)) headers[k] = String(v);

  const res = await fetch(action.url, {
    method: action.method,
    headers,
    body: action.method === 'POST' ? action.data : undefined,
  });
  const text = await res.text();
  return action.onResponse(text);
}
