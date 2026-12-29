import type { IncomingMessage } from 'node:http';

export function extractClientIp(req?: IncomingMessage): string {
  if (!req) return 'inconnue';
  for (const header of ['cf-connecting-ip', 'x-real-ip', 'x-forwarded-for']) {
    const val = req.headers[header];
    const str = Array.isArray(val) ? val[0] : val;
    if (str) {
      const first = str.split(',')[0]?.trim();
      if (first) return first;
    }
  }
  return req.socket?.remoteAddress || 'inconnue';
}

export function notifySuperadminEvent(
  actor: string,
  ipAddress: string,
  action: string,
  details = '',
  priority: 'low' | 'normal' | 'high' | 'urgent' = 'normal',
): void {
  const apiKey = process.env.NOTIFY_API_KEY?.trim();
  if (!apiKey) return;
  const apiUrl =
    process.env.NOTIFY_API_URL?.trim() || 'https://notif.oussamma.tn/api/v1/notify';

  const appSlug = 'chkobba.oussamma.tn';
  const label = action.includes('failed')
    ? 'Échec de connexion'
    : action.includes('login') || action.includes('sso')
      ? 'Connexion'
      : action.includes('opened')
        ? 'Jeu ouvert'
        : action.includes('room_created')
          ? 'Salon créé'
          : action.includes('rematch')
            ? 'Revanche lancée'
            : action.includes('started') || action.includes('room_joined')
              ? 'Partie commencée'
              : action.includes('finished')
                ? 'Fin de partie'
                : 'Activité';

  const ip = ipAddress?.trim() || 'inconnue';
  const email = actor?.trim() || 'Joueur';
  const bodyLines = [`Joueur : ${email}`, `IP : ${ip}`];
  if (details.trim()) bodyLines.push(details.trim());

  void fetch(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-API-Key': apiKey },
    body: JSON.stringify({
      title: `[${appSlug}] ${label}`,
      body: bodyLines.join('\n'),
      priority,
      source: appSlug,
      event_type: action,
      tags: ['game', 'chkobba'],
      metadata: { ip, email, app: appSlug, action, details: details.trim() },
    }),
  }).catch(() => {});
}
