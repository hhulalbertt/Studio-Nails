'use client';

import { useEffect, useState } from 'react';

const SHAPES = ['Migdală', 'Pătrată', 'Ovală', 'Coffin', 'Stiletto', 'Rotundă'];
const LENGTHS = ['Scurte', 'Medii', 'Lungi'];
const FINISHES = ['Lucios', 'Mat', 'Glitter', 'Chrome', 'French', 'Ombre'];
const ART = ['Fără', 'Floricele', 'Stele', 'Marmură', 'Leopard', 'Minimalist'];
const COLORS = ['#e11d48', '#f472b6', '#fb7185', '#ffffff', '#000000', '#7c3aed', '#0ea5e9', '#22c55e', '#f59e0b', '#c0a080'];

function compressImage(file, maxSide = 512) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const w = Math.round(img.width * scale);
      const h = Math.round(img.height * scale);
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.9));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Nu am putut citi poza.'));
    };
    img.src = url;
  });
}

function buildPrompt({ shape, length, finish, art, color }, text) {
  let p = `Realistic manicure on the fingernails of the hand in the photo, keep the hand and skin unchanged. `;
  p += `Nail shape: ${shape}. Nail length: ${length}. Finish: ${finish}. `;
  if (art !== 'Fără') p += `Nail art: ${art}. `;
  if (color) p += `Main color: ${color}. `;
  p += `User request: ${text}. Detailed nail photography.`;
  return p;
}

export default function Home() {
  const [image, setImage] = useState(null);
  const [shape, setShape] = useState('Ovală');
  const [length, setLength] = useState('Medii');
  const [finish, setFinish] = useState('Lucios');
  const [art, setArt] = useState('Fără');
  const [color, setColor] = useState(null);
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [needKey, setNeedKey] = useState(false);

  const [savedToken, setSavedToken] = useState('');
  const [savedAccount, setSavedAccount] = useState('');
  const [tokenInput, setTokenInput] = useState('');
  const [accountInput, setAccountInput] = useState('');

  useEffect(() => {
    setSavedToken(localStorage.getItem('cf_token') || '');
    setSavedAccount(localStorage.getItem('cf_account') || '');
  }, []);

  async function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setImage(await compressImage(file));
      setResult(null);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }

  function saveKey() {
    const t = tokenInput.trim();
    const a = accountInput.trim();
    if (!t || !a) {
      setError('Completează atât token-ul, cât și Account ID-ul.');
      return;
    }
    localStorage.setItem('cf_token', t);
    localStorage.setItem('cf_account', a);
    setSavedToken(t);
    setSavedAccount(a);
    setTokenInput('');
    setAccountInput('');
    setNeedKey(false);
    setError('Cheia a fost salvată. Apasă din nou Generează.');
  }

  function clearKey() {
    localStorage.removeItem('cf_token');
    localStorage.removeItem('cf_account');
    setSavedToken('');
    setSavedAccount('');
  }

  async function generate() {
    if (!image) return setError('Încarcă mai întâi o poză cu mâna.');
    if (!text.trim()) return setError('Descrie unghiile dorite.');

    setLoading(true);
    setError('');
    setNeedKey(false);

    const headers = { 'Content-Type': 'application/json' };
    if (savedToken && savedAccount) {
      headers['x-cf-token'] = savedToken;
      headers['x-cf-account'] = savedAccount;
    }

    try {
      const res = await fetch('/api/edit', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          image,
          prompt: buildPrompt({ shape, length, finish, art, color }, text.trim()),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.quota) setNeedKey(true);
        setError(data.error || 'A apărut o eroare. Încearcă din nou.');
        return;
      }
      setResult(data.image);
    } catch {
      setError('Conexiunea a eșuat. Încearcă din nou.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="page">
      <header className="header">
        <p className="eyebrow">Atelier de unghii</p>
        <h1 className="title">HL Studio</h1>
        <p className="credit">by hhul.albertt</p>
      </header>

      <section className="card">
        <h2>1. Încarcă poza cu mâna</h2>
        <label className="dropzone">
          <input type="file" accept="image/*" hidden onChange={handleFile} />
          {image ? <img src={image} alt="Mâna ta" /> : <span>Apasă aici pentru a alege o poză</span>}
        </label>
      </section>

      <section className="card">
        <h2>2. Alege stilul</h2>

        <h3>Forma</h3>
        <div className="chips">
          {SHAPES.map((s) => (
            <button key={s} type="button" className={`chip ${shape === s ? 'active' : ''}`} onClick={() => setShape(s)}>
              {s}
            </button>
          ))}
        </div>

        <h3>Lungime</h3>
        <div className="chips">
          {LENGTHS.map((l) => (
            <button key={l} type="button" className={`chip ${length === l ? 'active' : ''}`} onClick={() => setLength(l)}>
              {l}
            </button>
          ))}
        </div>

        <h3>Finisaj</h3>
        <div className="chips">
          {FINISHES.map((f) => (
            <button key={f} type="button" className={`chip ${finish === f ? 'active' : ''}`} onClick={() => setFinish(f)}>
              {f}
            </button>
          ))}
        </div>

        <h3>Nail art</h3>
        <div className="chips">
          {ART.map((a) => (
            <button key={a} type="button" className={`chip ${art === a ? 'active' : ''}`} onClick={() => setArt(a)}>
              {a}
            </button>
          ))}
        </div>

        <h3>Culoare (opțional)</h3>
        <div className="swatches">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              className={`swatch ${color === c ? 'active' : ''}`}
              style={{ background: c }}
              onClick={() => setColor(color === c ? null : c)}
              aria-label={`Culoare ${c}`}
            />
          ))}
        </div>
      </section>

      <section className="card">
        <h2>3. Descrie unghiile dorite</h2>
        <textarea
          className="input"
          placeholder="Ex: unghii albe cu fulgi de nea și un gingerbread pe unghia din mijloc"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button className="btn-primary" onClick={generate} disabled={loading}>
          {loading ? 'Se generează...' : 'Generează'}
        </button>

        {error && <p className="error">{error}</p>}

        {result && (
          <div className="result-wrap">
            <img src={result} alt="Rezultat" />
            <span className="watermark">by hhul.albertt</span>
          </div>
        )}
      </section>

      {needKey && (
        <section className="key-panel">
          <h2>Limita zilnică a site-ului a fost atinsă</h2>
          <p>
            Poți continua folosind propria cheie Cloudflare. Costurile sunt suportate de tine, iar cheia rămâne
            salvată doar în acest browser.
          </p>
          <p>
            Cum o obții: deschide{' '}
            <a href="https://dash.cloudflare.com/profile/api-tokens" target="_blank" rel="noopener noreferrer">
              API Tokens
            </a>
            , apasă Create Token și alege șablonul „Workers AI”. Account ID-ul îl găsești în dashboard-ul Cloudflare,
            în partea dreaptă.
          </p>
          <input
            className="input"
            placeholder="API Token Cloudflare"
            value={tokenInput}
            onChange={(e) => setTokenInput(e.target.value)}
          />
          <input
            className="input"
            placeholder="Account ID Cloudflare"
            value={accountInput}
            onChange={(e) => setAccountInput(e.target.value)}
          />
          <button className="btn-primary" onClick={saveKey}>
            Salvează și continuă
          </button>
        </section>
      )}

      <footer className="footer">
        {savedToken ? (
          <>
            <p className="muted">Folosești cheia ta salvată în acest browser.</p>
            <button className="btn-ghost" onClick={clearKey}>
              Șterge cheia salvată
            </button>
          </>
        ) : (
          <p className="muted">HL Studio · by hhul.albertt</p>
        )}
      </footer>
    </main>
  );
}
