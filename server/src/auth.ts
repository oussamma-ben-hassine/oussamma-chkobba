import crypto from 'node:crypto';
import type { Express, Request, Response } from 'express';
import { extractClientIp, notifySuperadminEvent } from './notify.ts';

export interface SsoUser {
  sub: string;
  email: string;
  name: string;
  avatar: string;
}

interface PendingState {
  verifier: string;
  redirectUri: string;
  createdAt: number;
}

interface OidcDiscovery {
  authorization_endpoint: string;
  token_endpoint: string;
  userinfo_endpoint: string;
}

const pendingStates = new Map<string, PendingState>();
let cachedDiscovery: { data: OidcDiscovery; fetchedAt: number } | null = null;

const OUSSAMMA_BASE_URL = (process.env.OUSSAMMA_BASE_URL || 'https://oussamma.tn').replace(/\/+$/, '');
const PUBLIC_BASE_URL = (process.env.PUBLIC_BASE_URL || 'https://chkoba.oussamma.tn').replace(/\/+$/, '');
const CLIENT_ID = (process.env.OUSSAMMA_SSO_CLIENT_ID || '').trim();
const CLIENT_SECRET = (process.env.OUSSAMMA_SSO_CLIENT_SECRET || '').trim();
const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  process.env.JWT_SECRET ||
  crypto.randomBytes(32).toString('hex');

function base64Url(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function getOidcEndpoints(): Promise<OidcDiscovery> {
  if (cachedDiscovery && Date.now() - cachedDiscovery.fetchedAt < 3600_000) {
    return cachedDiscovery.data;
  }
  const res = await fetch(`${OUSSAMMA_BASE_URL}/.well-known/openid-configuration`);
  if (!res.ok) {
    throw new Error(`OIDC discovery failed (${res.status})`);
  }
  const data = (await res.json()) as OidcDiscovery;
  cachedDiscovery = { data, fetchedAt: Date.now() };
  return data;
}

function signSessionToken(user: SsoUser): string {
  const payload = {
    ...user,
    exp: Date.now() + 7 * 24 * 3600 * 1000,
  };
  const encoded = base64Url(Buffer.from(JSON.stringify(payload), 'utf8'));
  const sig = base64Url(crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest());
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SsoUser | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = base64Url(
    crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest()
  );
  if (sig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload.exp || Date.now() > payload.exp) return null;
    return {
      sub: String(payload.sub || ''),
      email: String(payload.email || ''),
      name: String(payload.name || ''),
      avatar: String(payload.avatar || ''),
    };
  } catch {
    return null;
  }
}

export function registerAuthRoutes(app: Express) {
  app.get('/api/auth/config', (_req: Request, res: Response) => {
    res.json({
      ssoEnabled: Boolean(CLIENT_ID && CLIENT_SECRET),
      providerName: 'oussamma.tn',
    });
  });

  app.get('/api/auth/me', (req: Request, res: Response) => {
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
    const user = token ? verifySessionToken(token) : null;
    if (!user) {
      res.status(401).json({ error: 'Non authentifié' });
      return;
    }
    res.json({ user });
  });

  app.get('/api/auth/login', async (_req: Request, res: Response) => {
    if (!CLIENT_ID || !CLIENT_SECRET) {
      res.status(503).send('SSO non configuré sur le serveur.');
      return;
    }
    try {
      const endpoints = await getOidcEndpoints();
      const state = base64Url(crypto.randomBytes(24));
      const verifier = base64Url(crypto.randomBytes(32));
      const challenge = base64Url(crypto.createHash('sha256').update(verifier).digest());
      const redirectUri = `${PUBLIC_BASE_URL}/callback`;

      const now = Date.now();
      for (const [k, v] of pendingStates.entries()) {
        if (now - v.createdAt > 15 * 60 * 1000) pendingStates.delete(k);
      }
      pendingStates.set(state, { verifier, redirectUri, createdAt: now });

      const url = new URL(endpoints.authorization_endpoint);
      url.searchParams.set('response_type', 'code');
      url.searchParams.set('client_id', CLIENT_ID);
      url.searchParams.set('redirect_uri', redirectUri);
      url.searchParams.set('scope', 'openid profile email');
      url.searchParams.set('state', state);
      url.searchParams.set('code_challenge', challenge);
      url.searchParams.set('code_challenge_method', 'S256');

      res.redirect(url.toString());
    } catch (err) {
      res
        .status(500)
        .send(err instanceof Error ? err.message : 'Erreur lors de la redirection SSO.');
    }
  });

  app.get('/callback', async (req: Request, res: Response) => {
    const code = String(req.query.code || '');
    const state = String(req.query.state || '');
    const error = String(req.query.error || '');

    if (error) {
      notifySuperadminEvent('anonyme', extractClientIp(req), 'auth.login_failed', `Erreur SSO: ${error}`, 'high');
      res.status(400).send(`Erreur SSO : ${error}`);
      return;
    }

    const pending = pendingStates.get(state);
    pendingStates.delete(state);
    if (!pending || !code) {
      res.status(400).send('Session OIDC expirée ou invalide.');
      return;
    }

    try {
      const endpoints = await getOidcEndpoints();
      const body = new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: pending.redirectUri,
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
        code_verifier: pending.verifier,
      });

      const tokRes = await fetch(endpoints.token_endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      });

      if (!tokRes.ok) {
        const txt = await tokRes.text();
        res.status(400).send(`Échange token OIDC échoué : ${txt}`);
        return;
      }

      const tokJson = (await tokRes.json()) as { access_token?: string };
      if (!tokJson.access_token) {
        res.status(400).send('Aucun access_token retourné par le SSO.');
        return;
      }

      const uiRes = await fetch(endpoints.userinfo_endpoint, {
        headers: { Authorization: `Bearer ${tokJson.access_token}` },
      });
      if (!uiRes.ok) {
        res.status(400).send('Impossible de récupérer le profil utilisateur.');
        return;
      }

      const ui = (await uiRes.json()) as {
        sub?: string;
        email?: string;
        name?: string;
        preferred_username?: string;
        picture?: string;
      };

      const name =
        ui.name || ui.preferred_username || (ui.email ? ui.email.split('@')[0] : 'Joueur');
      const token = signSessionToken({
        sub: ui.sub || ui.email || name,
        email: ui.email || '',
        name,
        avatar: ui.picture || '',
      });

      notifySuperadminEvent(ui.email || name, extractClientIp(req), 'auth.sso_login', `Joueur: ${name}`, 'normal');
      res.redirect(`/#token=${encodeURIComponent(token)}`);
    } catch (err) {
      notifySuperadminEvent('anonyme', extractClientIp(req), 'auth.login_failed', err instanceof Error ? err.message : 'Erreur SSO', 'high');
      res
        .status(500)
        .send(err instanceof Error ? err.message : 'Erreur callback SSO.');
    }
  });
}
