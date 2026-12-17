export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req) {
  try {
    const { image, prompt } = await req.json();

    if (!image || !prompt) {
      return Response.json({ error: 'Lipsesc poza sau descrierea.' }, { status: 400 });
    }
    if (!process.env.OPENAI_API_KEY) {
      return Response.json({ error: 'Cheia OPENAI_API_KEY nu este configurată.' }, { status: 500 });
    }

    const base64 = image.split(',')[1];
    const buffer = Buffer.from(base64, 'base64');

    const form = new FormData();
    form.append('model', 'gpt-image-2.6-sunburst');
    form.append('prompt', prompt);
    form.append('size', 'auto');
    form.append('output_format', 'jpeg');
    form.append('image', new Blob([buffer], { type: 'image/jpeg' }), 'hand.jpg');

    const res = await fetch('https://api.openai.com/v1/images/edits', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: form,
    });

    const data = await res.json();
    if (!res.ok) {
      return Response.json(
        { error: data?.error?.message || 'Eroare de la furnizorul de imagini.' },
        { status: res.status }
      );
    }

    const b64 = data.data?.[0]?.b64_json;
    if (!b64) {
      return Response.json({ error: 'Nu am primit o imagine de la model.' }, { status: 502 });
    }

    return Response.json({ image: `data:image/jpeg;base64,${b64}` });
  } catch (err) {
    return Response.json({ error: err.message || 'Eroare internă.' }, { status: 500 });
  }
}
