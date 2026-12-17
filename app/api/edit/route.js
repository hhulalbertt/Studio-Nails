export const runtime = 'nodejs';
export const maxDuration = 60;

const MODEL = '@cf/black-forest-labs/flux-2-klein-9b';

function dataUrlToBlob(dataUrl) {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUrl || '');
  if (!match) return null;
  return new Blob([Buffer.from(match[2], 'base64')], { type: match[1] });
}

function isValidAccountId(id) {
  return typeof id === 'string' && /^[a-f0-9]{32}$/i.test(id.trim());
}

function isQuotaError(text) {
  const t = (text || '').toLowerCase();
  return t.includes('3036') || t.includes('daily free allocation');
}

function isSafetyError(text) {
  return (text || '').toLowerCase().includes('flagged');
}

async function callCloudflare(token, accountId, prompt, imageBlob) {
  const form = new FormData();
  form.append('prompt', prompt);
  form.append('input_image_0', imageBlob, 'hand.jpg');

  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${MODEL}`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    }
  );

  const contentType = res.headers.get('content-type') || '';

  if (contentType.startsWith('image/')) {
    if (!res.ok) return { ok: false, error: 'Nu am reușit să generez imaginea.' };
    const buf = Buffer.from(await res.arrayBuffer());
    return { ok: true, image: `data:${contentType};base64,${buf.toString('base64')}` };
  }

  const json = await res.json().catch(() => null);
  const raw = JSON.stringify(json?.errors || json || '');

  if (!res.ok || json?.success === false) {
    console.error('Cloudflare error:', raw);
    if (isQuotaError(raw)) return { ok: false, quota: true };
    if (isSafetyError(raw)) {
      return {
        ok: false,
        error: 'Imaginea sau descrierea a fost marcată de filtrul de siguranță. Încearcă altă poză sau altă descriere.',
      };
    }
    return { ok: false, error: 'Nu am reușit să generez imaginea. Încearcă din nou.' };
  }

  const b64 = json?.result?.image;
  if (!b64) return { ok: false, error: 'Modelul nu a returnat nicio imagine. Încearcă din nou.' };

  return {
    ok: true,
    image: b64.startsWith('data:') ? b64 : `data:image/png;base64,${b64}`,
  };
}

function json(data, status = 200) {
  return Response.json(data, { status });
}

const KEY_PANEL_MESSAGE =
  'Limita zilnică gratuită a site-ului a fost atinsă. Poți continua adăugând propria cheie Cloudflare.';

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Cerere invalidă.' }, 400);
  }

  const { image, prompt } = body || {};
  if (!image || !prompt) {
    return json({ error: 'Lipsește poza sau descrierea.' }, 400);
  }

  const imageBlob = dataUrlToBlob(image);
  if (!imageBlob) {
    return json({ error: 'Poza nu are un format valid.' }, 400);
  }

  const siteToken = process.env.CLOUDFLARE_API_TOKEN;
  const siteAccount = process.env.CLOUDFLARE_ACCOUNT_ID;
  const userToken = request.headers.get('x-cf-token');
  const userAccount = request.headers.get('x-cf-account');

  // 1. Cheia site-ului (din Vercel)
  if (siteToken && isValidAccountId(siteAccount)) {
    const attempt = await callCloudflare(siteToken, siteAccount.trim(), prompt, imageBlob);
    if (attempt.ok) return json({ image: attempt.image });
    if (!attempt.quota) return json({ error: attempt.error }, 502);
  }

  // 2. Limita site-ului a fost atinsă sau lipsește: încercăm cu cheia vizitatorului
  if (userToken && isValidAccountId(userAccount)) {
    const attempt = await callCloudflare(userToken, userAccount.trim(), prompt, imageBlob);
    if (attempt.ok) return json({ image: attempt.image, usingOwnKey: true });
    if (attempt.quota) {
      return json(
        { error: 'Și cheia ta a atins limita gratuită zilnică. Încearcă mâine.', quota: true },
        429
      );
    }
    return json({ error: attempt.error }, 502);
  }

  // 3. Nu există cheie disponibilă: cerem vizitatorului să adauge una
  return json({ error: KEY_PANEL_MESSAGE, quota: true }, 429);
}
