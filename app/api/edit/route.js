export const runtime = 'nodejs';
export const maxDuration = 60;

const MODEL = '@cf/black-forest-labs/flux-2-klein-9b';

export async function POST(req) {
  try {
    const body = await req.json();
    const imageB64 = body.imageBase64 || body.image;
    const prompt = body.prompt;

    if (!imageB64 || !prompt) {
      return Response.json({ error: 'Lipsesc poza sau descrierea.' }, { status: 400 });
    }

    // Cheia vizitatorului are prioritate; dacă lipsește, se folosește cheia site-ului din Vercel
    const token = req.headers.get('x-cf-token')?.trim() || process.env.CLOUDFLARE_API_TOKEN;
    const accountId = req.headers.get('x-cf-account')?.trim() || process.env.CLOUDFLARE_ACCOUNT_ID;

    if (!token || !accountId) {
      return Response.json(
        { error: 'Serviciul nu este configurat momentan. Adaugă un token Cloudflare mai jos.' },
        { status: 500 }
      );
    }

    const base64 = imageB64.includes(',') ? imageB64.split(',').pop() : imageB64;
    const imageBytes = Buffer.from(base64, 'base64');

    const form = new FormData();
    form.append('prompt', prompt);
    form.append('input_image_0', new Blob([imageBytes], { type: 'image/png' }), 'hand.png');

    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${MODEL}`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      }
    );

    const contentType = res.headers.get('content-type') || '';

    if (res.ok && contentType.startsWith('image/')) {
      const buf = Buffer.from(await res.arrayBuffer());
      return Response.json({ image: `data:${contentType};base64,${buf.toString('base64')}` });
    }

    const raw = await res.text();
    let json = null;
    try {
      json = JSON.parse(raw);
    } catch {
      json = null;
    }

    if (!res.ok || json?.success === false) {
      const firstError = json?.errors?.[0];

      // Cota gratuită zilnică epuizată (codul 3036)
      if (firstError?.code === 3036 || /3036|daily free allocation/i.test(raw)) {
        return Response.json(
          {
            quota: true,
            error:
              'Limita zilnică de generări a site-ului a fost atinsă. Poți continua adăugând propriul tău token Cloudflare. Costurile sunt ale contului tău, iar cheia rămâne doar în browserul tău.',
          },
          { status: 429 }
        );
      }

      const msg = firstError?.message || 'Eroare de la Cloudflare. Încearcă din nou.';
      return Response.json({ error: msg }, { status: 500 });
    }

    const b64 = json?.result?.image;
    if (!b64) {
      return Response.json({ error: 'Cloudflare nu a returnat o imagine.' }, { status: 500 });
    }

    return Response.json({ image: `data:image/png;base64,${b64}` });
  } catch (err) {
    return Response.json({ error: 'A apărut o eroare neașteptată.' }, { status: 500 });
  }
}
