'use client';
import { useEffect, useState } from 'react';

const SHAPES = ['Migdală', 'Pătrată', 'Ovală', 'Coffin', 'Stiletto', 'Rotundă'];
const LENGTHS = ['Scurte', 'Medii', 'Lungi'];
const FINISHES = ['Lucios', 'Mat', 'Glitter', 'Chrome', 'French', 'Ombre'];
const ART = ['Fără', 'Floricele', 'Stele', 'Marmură', 'Leopard', 'Minimalist'];
const COLORS = [
  '#e11d48', '#f472b6', '#fb7185', '#ffffff', '#000000',
  '#7c3aed', '#0ea5e9', '#22c55e', '#f59e0b', '#c0a080',
];

function compressImage(file, max = 512) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.9));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function buildPrompt(opts, text) {
  const parts = [
    'Edit the hand photo: apply nail polish on the fingernails only.',
    'Keep the hand, skin, background and lighting unchanged.',
  ];
  if (opts.shape) parts.push(`nail shape: ${opts.shape}`);
  if (opts.length) parts.push(`nail length: ${opts.length}`);
  if (opts.finish) parts.push(`finish: ${opts.finish}`);
  if (opts.art && opts.art !== 'Fără') parts.push(`nail art: ${opts.art}`);
  if (opts.color) parts.push(`color: ${opts.color}`);
  if (text.trim()) parts.push(`details: ${text.trim()}`);
  if (parts.length === 2) parts.push('elegant natural nails');
  return parts.join('. ');
}

function Chips({ options, value, onChange }) {
  return (
    <div className="chips">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          className={`chip ${value === o ? 'active' : ''}`}
          onClick={() => onChange(value === o ? '' : o)}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

export default function Page() {
  const [original, setOriginal] = useState(null);
  const [result, setResult] = useState(null);
  const [showOriginal, setShowOriginal] = useState(false);
  const [shape, setShape] = useState('');
  const [length, setLength] = useState('');
  const [finish, setFinish] = useState('');
  const [art, setArt] = useState('');
  const [color, setColor] = useState('');
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [needKey, setNeedKey] = useState(false);
  const [userToken, setUserToken] = useState('');
  const [userAccount, setUserAccount] = useState('');
  const [tokenInput, setTokenInput] = useState('');
  const [accountInput, setAccountInput] = useState('');
  const [hasSavedKey, setHasSavedKey] = useState(false);

  useEffect(() => {
    const t = localStorage.getItem('cf_token');
    const a = localStorage.getItem('cf_account');
    if (t && a) {
      setUserToken(t);
      setUserAccount(a);
      setHasSavedKey(true);
    }
  }, []);

  async function onFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setOriginal(await compressImage(file));
      setResult(null);
      setShowOriginal(false);
      setError('');
    } catch {
      setError('Nu am putut citi poza. Încearcă o altă imagine.');
    }
  }

  async function generate() {
    if (!original) {
      setError('Încarcă mai întâi o poză cu mâna.');
      return;
    }
    setLoading(true);
    setError('');
    setNeedKey(false);
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (userToken && userAccount) {
        headers['x-cf-token'] = userToken;
        headers['x-cf-account'] = userAccount;
      }
      const prompt = buildPrompt({ shape, length, finish, art, color }, text);
      const res = await fetch('/api/edit', {
        method: 'POST',
        headers,
        body: JSON.stringify({ image: original, prompt }),
      });
      const data = await res.json();
      if (data.quota) {
        setNeedKey(true);
        setError(data.error);
        return;
      }
      if (!res.ok || !data.image) throw new Error(data.error || 'Nu am reușit să generez imaginea.');
      setResult(data.image);
      setShowOriginal(false);
    } catch (err) {
      setError(err.message || 'Nu am reușit să generez imaginea.');
    } finally {
      setLoading(false);
    }
  }

  function saveKey() {
    const t = tokenInput.trim();
    const a = accountInput.trim();
    if (!t || !/^[a-f0-9]{32}$/i.test(a)) {
      setError('Introdu un token valid și un Account ID de 32 de caractere.');
      return;
    }
    localStorage.setItem('cf_token', t);
    localStorage.setItem('cf_account', a);
    setUserToken(t);
    setUserAccount(a);
    setTokenInput('');
    setAccountInput('');
    setHasSavedKey(true);
    setNeedKey(false);
    setError('');
  }

  function clearKey() {
    localStorage.removeItem('cf_token');
    localStorage.removeItem('cf_account');
    setUserToken('');
    setUserAccount('');
    setHasSavedKey(false);
  }

  const shownImage = showOriginal || !result ? original : result;

  return (
    <main className="container">
      <header className="header">
        <h1>HL Studio</h1>
        <p className="credit">by hhul.albertt</p>
      </header>

      <section className="panel">
        <h2>1. Încarcă poza cu mâna</h2>
        <label className="dropzone">
          <input type="file" accept="image/*" onChange={onFile} hidden />
          {original ? 'Schimbă poza' : 'Apasă pentru a alege o poză'}
        </label>

        {shownImage && (
          <div className="preview">
            <div className="watermark-wrap">
              <img src={shownImage} alt={showOriginal || !result ? 'Poza originală' : 'Rezultat'} />
              {!showOriginal && result && <span className="watermark">by hhul.albertt</span>}
            </div>
            {result && (
              <div className="result-actions">
                {showOriginal ? (
                  <button type="button" className="btn btn-ghost" onClick={() => setShowOriginal(false)}>
                    Vezi rezultatul
                  </button>
                ) : (
                  <button type="button" className="btn btn-ghost" onClick={() => setShowOriginal(true)}>
                    Revino la poza originală
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      <section className="panel">
        <h2>2. Alege stilul</h2>

        <h3>Forma</h3>
        <Chips options={SHAPES} value={shape} onChange={setShape} />

        <h3>Lungime</h3>
        <Chips options={LENGTHS} value={length} onChange={setLength} />

        <h3>Finisaj</h3>
        <Chips options={FINISHES} value={finish} onChange={setFinish} />

        <h3>Nail art</h3>
        <Chips options={ART} value={art} onChange={setArt} />

        <h3>Culoare</h3>
        <div className="swatches">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              className={`swatch ${color === c ? 'active' : ''}`}
              style={{ background: c }}
              onClick={() => setColor(color === c ? '' : c)}
              aria-label={`Culoare ${c}`}
            />
          ))}
          <label className="color-custom">
            <input
              type="color"
              value={color || '#e11d48'}
              onChange={(e) => setColor(e.target.value)}
            />
            <span>Alt culoare</span>
          </label>
        </div>
        {color && <p className="hint">Culoare selectată: {color}</p>}
      </section>

      <section className="panel">
        <h2>3. Descrie unghiile dorite (opțional)</h2>
        <textarea
          className="textarea"
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Ex: unghii albe cu fulgi de nea (opțional)"
        />
      </section>

      <button type="button" className="btn btn-primary" onClick={generate} disabled={loading || !original}>
        {loading ? 'Se generează...' : 'Generează'}
      </button>

      {error && <p className="error">{error}</p>}

      {needKey && (
        <section className="key-panel">
          <h2>Cheie Cloudflare proprie</h2>
          <p>
            Limita zilnică gratuită a site-ului s-a încheiat. Poți continua cu propriul cont Cloudflare:
            creează un token cu permisiunea <strong>Workers AI</strong> din My Profile → API Tokens și
            copiază Account ID-ul din pagina principală a contului.
          </p>
          <input
            className="input"
            type="password"
            placeholder="Token Cloudflare"
            value={tokenInput}
            onChange={(e) => setTokenInput(e.target.value)}
          />
          <input
            className="input"
            placeholder="Account ID (32 de caractere)"
            value={accountInput}
            onChange={(e) => setAccountInput(e.target.value)}
          />
          <button type="button" className="btn btn-primary" onClick={saveKey}>
            Salvează și continuă
          </button>
        </section>
      )}

      <footer className="footer">
        {hasSavedKey && (
          <button type="button" className="btn btn-ghost" onClick={clearKey}>
            Șterge cheia salvată
          </button>
        )}
      </footer>
    </main>
  );
}
