export const runtime = 'nodejs';
export const maxDuration = 60;

const MODEL = '@cf/black-forest-labs/flux-2-klein-9b';

export async function POST(req) {
  const token = process.env.CLOUDFLARE_API_TOKEN;
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  if (!token || !accountId) {
    return Response.json(
      { error: 'Lipsesc CLOUDFLARE_API_TOKEN sau CLOUDFLARE_ACCOUNT_ID în Vercel.' },
      { status: 500 }
    );
  }

  let imageB64, prompt;
  try {
    const ct = req.headers.get('content-type') || '';
    if (ct.includes('multipart/form-data')) {
      const form = await req.formData();
      const file = form.get('image');
      prompt = String(form.get('prompt') || '');
      if (!file || typeof file === 'string') {
        return Response.json({ error: 'Lipsește poza.' }, { status: 400 });
      }
      imageB64 = Buffer.from(await file.arrayBuffer()).toString('base64');
    } else {
      const body = await req.json();
      prompt = String(body.prompt || '');
      imageB64 = String(body.image || '').replace(/^data:image\/\w+;base64,/, '');
      if (!imageB64) {
        return Response.json({ error: 'Lipsește poza.' }, { status: 400 });
      }
    }
  } catch {
    return Response.json({ error: 'Cerere invalidă.' }, { status: 400 });
  }

  if (!prompt.trim()) {
    return Response.json({ error: 'Lipsește descrierea.' }, { status: 400 });
  }

  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${MODEL}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt: `${prompt}, realistic hand, detailed nail photography`,
        input_image_0: imageB64,
      }),
    }
  );

  const text = await res.text();
  if (!res.ok) {
    return Response.json({ error: `Cloudflare: ${text.slice(0, 300)}` }, { status: 502 });
  }

  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return Response.json({ error: 'Răspuns invalid de la Cloudflare.' }, { status: 502 });
  }

  const out = data?.result?.image ?? data?.image;
  if (!out) {
    return Response.json({ error: 'Cloudflare nu a returnat nicio imagine.' }, { status: 502 });
  }

  return Response.json({ image: `data:image/png;base64,${out}` });
}
