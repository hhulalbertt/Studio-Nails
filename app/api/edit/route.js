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

    const token = process.env.CLOUDFLARE_API_TOKEN;
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    if (!token || !accountId) {
      return Response.json(
        { error: 'Lipsesc CLOUDFLARE_API_TOKEN sau CLOUDFLARE_ACCOUNT_ID în Vercel.' },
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

    if (contentType.startsWith('image/')) {
      const buf = Buffer.from(await res.arrayBuffer());
      return Response.json({ image: `data:${contentType};base64,${buf.toString('base64')}` });
    }

    const json = await res.json();

    if (!res.ok || json.success === false) {
      const msg = json?.errors?.[0]?.message || 'Eroare de la Cloudflare.';
      return Response.json({ error: msg }, { status: 500 });
    }

    const b64 = json?.result?.image;
    if (!b64) {
      return Response.json({ error: 'Cloudflare nu a returnat o imagine.' }, { status: 500 });
    }

    return Response.json({ image: `data:image/png;base64,${b64}` });
  } catch (err) {
    return Response.json({ error: String(err?.message || err) }, { status: 500 });
  }
}
