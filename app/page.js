'use client';
import { useEffect, useState } from 'react';

const SHAPES = ['Migdală', 'Pătrată', 'Ovală', 'Coffin', 'Stiletto', 'Rotundă'];
const LENGTHS = ['Scurte', 'Medii', 'Lungi'];
const FINISHES = ['Lucios', 'Mat', 'Glitter', 'Chrome', 'French', 'Ombre'];
const ART = ['Fără', 'Floricele', 'Stele', 'Marmură', 'Leopard', 'Minimalist'];
const COLORS = ['#e11d48', '#f472b6', '#fb7185', '#ffffff', '#000000', '#7c3aed', '#0ea5e9', '#22c55e', '#f59e0b', '#c0a080'];

function compressImage(file, max = 512) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.9));
    };
    img.onerror = (e) => { URL.revokeObjectURL(url); reject(e); };
    img.src = url;
  });
}

function buildPrompt(text, shape, length, finish, art, color) {
  const parts = [];
  if (shape) parts.push(`${shape} nail shape`);
  if (length) parts.push(`${length} length`);
  if (finish) parts.push(`${finish} finish`);
  if (art && art !== 'Fără') parts.push(`${art} nail art`);
  if (color) parts.push(`color ${color}`);
  if (text && text.trim()) parts.push(text.trim());
  if (parts.length === 0) parts.push('elegant natural nails');
  return `Edit only the fingernails in this photo: ${parts.join(', ')}. Keep the hand, skin and background unchanged.`;
}

function Chips({ options, value, onChange }) {
  return (
    <div className="chips">
      {options.map((o) => (
        <button key={o} type="button" className={`chip${value === o ? ' on' : ''}`} onClick={() => onChange(o)}>
          {o}
        </button>
      ))}
    </div>
  );
}

export default function Page() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [shape, setShape] = useState('Ovală');
  const [length, setLength] = useState('Medii');
  const [finish, setFinish] = useState('Lucios');
  const [art, setArt] = useState('Fără');
  const [color, setColor] = useState('#ffffff');
  const [text, setText] = useState('');
  const [result, setResult] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [needKey, setNeedKey] = useState(false);
  const [userToken, setUserToken] = useState('');
  const [userAccount, setUserAccount] = useState('');
  const [tokenInput, setTokenInput] = useState('');
  const [accountInput, setAccountInput] = useState('');
  const [hasSavedKey, setHasSavedKey] = useState(false);

  useEffect(() => {
    const t = localStorage.getItem('cf_token') || '';
    const a = localStorage.getItem('cf_account') || '';
    setUserToken(t);
    setUserAccount(a);
    setHasSavedKey(!!(t && a));
  }, []);

  function onFile(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setResult('');
    setErr('');
  }

  function saveKey() {
    const t = tokenInput.trim();
    const a = accountInput.trim();
    if (!t || !a) {
      setErr('Completează atât API Token, cât și Account ID.');
      return;
    }
    localStorage.setItem('cf_token', t);
    localStorage.setItem('cf_account', a);
    setUserToken(t);
    setUserAccount(a);
    setHasSavedKey(true);
    setTokenInput('');
    setAccountInput('');
    setNeedKey(false);
    setErr('Cheia a fost salvată. Poți apăsa din nou „Generează”.');
  }

  function clearKey() {
    localStorage.removeItem('cf_token');
    localStorage.removeItem('cf_account');
    setUserToken('');
    setUserAccount('');
    setHasSavedKey(false);
  }

  async function generate() {
    if (!file) {
      setErr('Încarcă mai întâi o poză cu mâna.');
      return;
    }
    setLoading(true);
    setErr('');
    setResult('');
    try {
      const image = await compressImage(file, 512);
      const prompt = buildPrompt(text, shape, length, finish, art, color);
      const headers = { 'Content-Type': 'application/json' };
      if (userToken && userAccount) {
        headers['x-cf-token'] = userToken;
        headers['x-cf-account'] = userAccount;
      }
      const res = await fetch('/api/edit', {
        method: 'POST',
        headers,
        body: JSON.stringify({ image, prompt }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        if (data.quota) {
          setNeedKey(true);
          setErr(data.error || 'Limita zilnică gratuită a site-ului a fost atinsă.');
        } else {
          setErr(data.error || 'A apărut o eroare. Încearcă din nou.');
        }
        return;
      }
      setResult(data.image);
    } catch {
      setErr('Conexiunea a eșuat. Încearcă din nou.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="app">
      <header className="brand">
        <h1>HL Studio</h1>
        <p className="credit">by hhul.albertt</p>
      </header>

      <section className="panel">
        <h2>1. Încarcă poza cu mâna</h2>
        <label className="dropzone">
          {preview ? <img src={preview} alt="Mâna ta" className="preview" /> : <span>Apasă pentru a alege o poză</span>}
          <input type="file" accept="image/*" onChange={onFile} hidden />
        </label>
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
              className={`swatch${color === c ? ' on' : ''}`}
              style={{ background: c }}
              onClick={() => setColor(c)}
              aria-label={`Culoare ${c}`}
            />
          ))}
        </div>
      </section>

      <section className="panel">
        <h2>3. Descrie unghiile dorite (opțional)</h2>
        <textarea
          className="textarea"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Ex: unghii albe cu fulgi de nea (opțional)"
          rows={3}
        />
        <button type="button" className="btn primary" onClick={generate} disabled={loading}>
          {loading ? 'Se generează…' : 'Generează'}
        </button>
        {err && <p className="error">{err}</p>}
      </section>

      {needKey && (
        <section className="panel key-panel">
          <h2>Limita zilnică a fost atinsă</h2>
          <p>
            Poți folosi propria cheie Cloudflare. Creează un API Token cu permisiunea „Workers AI” din dashboard-ul
            Cloudflare (dash.cloudflare.com → My Profile → API Tokens) și copiază Account ID din pagina principală a contului.
            Cheia rămâne salvată doar în browserul tău.
          </p>
          <input
            className="input"
            type="password"
            placeholder="Cloudflare API Token"
            value={tokenInput}
            onChange={(e) => setTokenInput(e.target.value)}
          />
          <input
            className="input"
            placeholder="Cloudflare Account ID"
            value={accountInput}
            onChange={(e) => setAccountInput(e.target.value)}
          />
          <button type="button" className="btn primary" onClick={saveKey}>
            Salvează și continuă
          </button>
        </section>
      )}

      {result && (
        <section className="panel result">
          <h2>Rezultat</h2>
          <div className="watermark-wrap">
            <img src={result} alt="Rezultat" className="result-img" />
            <span className="watermark">by hhul.albertt</span>
          </div>
        </section>
      )}

      <footer className="footer">
        {hasSavedKey && (
          <button type="button" className="btn ghost" onClick={clearKey}>
            Șterge cheia salvată
          </button>
        )}
      </footer>
    </main>
  );
}
