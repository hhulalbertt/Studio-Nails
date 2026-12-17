export const runtime = 'nodejs';
export const maxDuration = 60;

const MODEL = '@cf/stabilityai/stable-diffusion-xl-base-1.0';

export async function POST(req) {
  const token = process.env.CLOUDFLARE_API_TOKEN;
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  if (!token || !accountId) {
    return Response.json(
      { error: 'Lipsesc CLOUDFLARE_API_TOKEN sau CLOUDFLARE_ACCOUNT_ID în Vercel.' },
      { status: 500 }
    );
  }

  let imageBuf, prompt;
  try {
    const ct = req.headers.get('content-type') || '';
    if (ct.includes('multipart/form-data')) {
      const form = await req.formData();
      const file = form.get('image');
      prompt = String(form.get('prompt') || '');
      if (!file || typeof file === 'string') {
        return Response.json({ error: 'Lipsește poza.' }, { status: 400 });
      }
      imageBuf = Buffer.from(await file.arrayBuffer());
    } else {
      const body = await req.json();
      prompt = String(body.prompt || '');
      const b64 = String(body.image || '').replace(/^data:image\/\w+;base64,/, '');
      if (!b64) {
        return Response.json({ error: 'Lipsește poza.' }, { status: 400 });
      }
      imageBuf = Buffer.from(b64, 'base64');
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
        image: Array.from(imageBuf),
        strength: 0.6,
        num_steps: 25,
      }),
    }
  );

  if (!res.ok) {
    const t = await res.text();
    return Response.json({ error: `Cloudflare: ${t.slice(0, 300)}` }, { status: 502 });
  }

  const png = Buffer.from(await res.arrayBuffer());
  return Response.json({
    image: `data:image/png;base64,${png.toString('base64')}`,
  });
}
