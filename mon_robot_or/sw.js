/* Gold_finger — petit script d'appli (exigé par Chrome pour « Installer l'application »).
   Ne garde rien en cache : les prix, le code et tes données viennent toujours du site, à jour.
   Seule exception : sans connexion, on affiche une page « hors ligne » au lieu d'une erreur. */
const OFFLINE = `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Gold_finger — hors ligne</title><body style="margin:0;height:100vh;display:grid;place-items:center;background:#0e1116;color:#e6edf3;font:16px -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;text-align:center">
<div><div style="font-size:48px">📡</div><h2>Pas de connexion</h2><p style="opacity:.7">Gold_finger a besoin d'Internet pour les prix.<br>Reconnecte-toi puis réessaie.</p>
<button onclick="location.reload()" style="border:0;border-radius:10px;padding:10px 18px;background:#f5b81c;font-weight:700">Réessayer</button></div></body></html>`;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate') return;   // tout le reste passe normalement par le réseau
  e.respondWith(fetch(e.request).catch(() => new Response(OFFLINE, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
});
