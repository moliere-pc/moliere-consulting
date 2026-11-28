/**
 * Soumet les URLs du site à IndexNow (Bing, Yandex, Seznam, Naver).
 * Usage : node scripts/indexnow-submit.mjs
 *
 * Récupère le sitemap en ligne, en extrait les <loc>, puis notifie
 * l'API IndexNow. À relancer après chaque ajout de contenu important.
 */
const HOST = "www.moliereconsulting.com";
const KEY = "f5ebe19e2944350c9c4c57e510258837";
const BASE = `https://${HOST}`;

async function main() {
  const res = await fetch(`${BASE}/sitemap.xml`);
  if (!res.ok) throw new Error(`sitemap ${res.status}`);
  const xml = await res.text();
  const urls = [...xml.matchAll(/<loc>(https:\/\/www\.moliereconsulting\.com[^<]+)<\/loc>/g)].map(
    (m) => m[1]
  );
  console.log(`${urls.length} URLs trouvées dans le sitemap`);

  const body = JSON.stringify({
    host: HOST,
    key: KEY,
    keyLocation: `${BASE}/${KEY}.txt`,
    urlList: urls,
  });

  const r = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body,
  });
  console.log(`IndexNow => HTTP ${r.status}`);
  if (!r.ok) console.log(await r.text());
  else console.log("URLs soumises à Bing / Yandex / Seznam / Naver");
}

main().catch((e) => {
  console.error("ERREUR:", e.message);
  process.exit(1);
});
