// Server-rendered Open Graph metadata for social crawlers.
// The regular browser continues to receive index.html at the unchanged root URL.
const config = require('../config.js');

const FALLBACK_IMAGE = '/assets/og-wedding.png';
const SITE_ORIGIN = 'https://wedding-invitation-f-e.vercel.app';

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function safeImageUrl(value, origin) {
  const candidate = String(value || '').trim();
  if (!candidate) return `${origin}${FALLBACK_IMAGE}?v=fachri-syahrifah-preview-20261210-4`;
  try {
    const parsed = new URL(candidate, origin);
    if (parsed.protocol !== 'https:') return `${origin}${FALLBACK_IMAGE}?v=fachri-syahrifah-preview-20261210-4`;
    return parsed.href;
  } catch (_) {
    return `${origin}${FALLBACK_IMAGE}?v=fachri-syahrifah-preview-20261210-4`;
  }
}

module.exports = async (req, res) => {
  const requestUrl = new URL(req.url || '/', SITE_ORIGIN);
  const guest = (requestUrl.searchParams.get('to') || '').trim().slice(0, 120);
  const canonicalUrl = `${SITE_ORIGIN}/${guest ? `?to=${encodeURIComponent(guest)}` : ''}`;

  let invitation = {};
  try {
    const endpoint = new URL(
      `${String(config.supabaseUrl).replace(/\/$/, '')}/rest/v1/invitation_settings`
    );
    endpoint.searchParams.set('select', 'data');
    endpoint.searchParams.set('invitation_id', `eq.${config.invitationId}`);
    endpoint.searchParams.set('limit', '1');

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);
    try {
      const response = await fetch(endpoint.href, {
        method: 'GET',
        headers: {
          apikey: config.supabaseAnonKey,
          Accept: 'application/json'
        },
        cache: 'no-store',
        signal: controller.signal
      });
      if (response.ok) {
        const rows = await response.json();
        if (Array.isArray(rows) && rows[0]?.data && typeof rows[0].data === 'object') {
          invitation = rows[0].data;
        }
      } else {
        console.error('Preview metadata Supabase HTTP:', response.status);
      }
    } finally {
      clearTimeout(timeout);
    }
  } catch (error) {
    console.error('Preview metadata fallback:', error?.message || error);
  }

  const groom = String(invitation.groomFullName || invitation.groomName || config.groomFullName || 'Fachri Muhammad').trim();
  const bride = String(invitation.brideFullName || invitation.brideName || config.brideFullName || 'Syahrifah').trim();
  const title = `${groom} & ${bride} — Wedding Announcement`;
  const description = String(
    invitation.pageDescription ||
    `Informasi pernikahan ${groom} dan ${bride}.`
  ).trim().slice(0, 300);
  const image = safeImageUrl(invitation.ogImage, SITE_ORIGIN);
  const imagePath = new URL(image).pathname.toLowerCase();
  const imageType = imagePath.endsWith('.png') ? 'image/png'
    : imagePath.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
  const imageWidth = Number.isInteger(Number(invitation.ogImageWidth)) &&
    Number(invitation.ogImageWidth) > 0 && Number(invitation.ogImageWidth) <= 1200
      ? Number(invitation.ogImageWidth) : 1200;
  const imageHeight = Number.isInteger(Number(invitation.ogImageHeight)) &&
    Number(invitation.ogImageHeight) > 0 && Number(invitation.ogImageHeight) <= 1600
      ? Number(invitation.ogImageHeight) : (imagePath.endsWith('og-wedding.png') ? 630 : 843);

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
  res.setHeader('CDN-Cache-Control', 'no-store');
  res.setHeader('Vercel-CDN-Cache-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.end(`<!doctype html>
<html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:image:secure_url" content="${esc(image)}">
<meta property="og:image:type" content="${imageType}">
<meta property="og:image:width" content="${imageWidth}">
<meta property="og:image:height" content="${imageHeight}">
<meta property="og:image:alt" content="${esc(`Undangan pernikahan ${groom} dan ${bride}`)}">
<meta property="og:url" content="${esc(canonicalUrl)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(image)}">
</head><body></body></html>`);
};
