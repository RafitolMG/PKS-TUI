import { login, upkeep } from '@pkmn/login';
import type { Action } from '@pkmn/login';

function toHeaders(action: Action): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const [k, v] of Object.entries(action.headers)) {
    // fetch calcula Content-Length; enviarlo a mano rompe la petición
    if (k.toLowerCase() === 'content-length') continue;
    headers[k] = String(v);
  }
  return headers;
}

// @pkmn/login construye el comando completo "|/trn nombre,0,ASSERTION" en su
// onResponse. Nosotros mandamos el /trn por nuestra cuenta, así que extraemos
// solo la ASSERTION (reenvolverla en otro /trn genera un comando inválido y el
// servidor te deja como invitado).
function assertionFromTrn(trn: string | undefined): string | undefined {
  if (!trn) return undefined;
  const m = /^\|\/trn [^,]*,0,(.+)$/.exec(trn);
  return m?.[1];
}

function extractSid(res: Response): string | undefined {
  const cookies: string[] =
    typeof (res.headers as { getSetCookie?: () => string[] }).getSetCookie === 'function'
      ? (res.headers as { getSetCookie: () => string[] }).getSetCookie()
      : [res.headers.get('set-cookie') ?? ''];
  for (const c of cookies) {
    const m = /sid=([^;]+)/.exec(c);
    if (m) return m[1];
  }
  return undefined;
}

// Login con contraseña: devuelve el assertion (para /trn) y el sid (cookie de
// sesión, que persistimos para poder renovar sin volver a pedir la contraseña).
export async function passwordLogin(
  challstr: string,
  username: string,
  password: string,
): Promise<{ assertion?: string; sid?: string }> {
  const action = login({ username, challstr, password });
  const res = await fetch(action.url, {
    method: action.method,
    headers: toHeaders(action),
    body: action.data,
  });
  const assertion = assertionFromTrn(action.onResponse(await res.text()));
  return { assertion, sid: extractSid(res) };
}

// Renueva la sesión usando la cookie sid (sin contraseña).
export async function sessionUpkeep(
  challstr: string,
  username: string,
  sid: string,
): Promise<string | undefined> {
  const action = upkeep({ username, challstr });
  const headers = toHeaders(action);
  headers['Cookie'] = `sid=${sid}`;
  const res = await fetch(action.url, {
    method: action.method,
    headers,
    body: action.data,
  });
  // onResponse devuelve undefined si la sesión ya no es válida.
  return assertionFromTrn(action.onResponse(await res.text()));
}
