'use client';

import { useEffect, useState } from 'react';

const SHAPES = [['Migdală', 'almond'], ['Pătrată', 'square'], ['Ovală', 'oval'], ['Coffin', 'coffin'], ['Stiletto', 'stiletto'], ['Rotundă', 'round']];
const LENGTHS = [['Scurte', 'short'], ['Medii', 'medium'], ['Lungi', 'long']];
const FINISHES = [['Lucios', 'glossy'], ['Mat', 'matte'], ['Glitter', 'glitter'], ['Chrome', 'chrome'], ['French', 'french tip'], ['Ombre', 'ombre']];
const ART = [['Fără', ''], ['Floricele', 'flower'], ['Stele', 'star'], ['Marmură', 'marble'], ['Leopard', 'leopard print'], ['Minimalist', 'minimalist']];
const COLORS = ['#e11d48', '#f472b6', '#fb7185', '#ffffff', '#000000', '#7c3aed', '#0ea5e9', '#22c55e', '#f59e0b', '#c0a080'];

// Redimensionează imaginea la maximum 512px (limita modelului Cloudflare)
function compressImage(file, max = 512) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.9));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function buildPrompt(o, text) {
  const parts = ['realistic hand with beautifully manicured nails'];
  if (o.shape) parts.push(`${o.shape} nail shape`);
  if (o.length) parts.push(`${o.length} nails`);
  if (o.finish) parts.push(`${o.finish} finish`);
  if (o.art) parts.push(`${o.art} nail art`);
  if (o.color) parts.push(`nail color ${o.color}`);
  if (text.trim()) parts.push(text.trim());
  parts.push('keep the hand and skin unchanged, high quality photo');
  return parts.join(', ');
}

function Chips({ options, value, onChange }) {
  return (
    <div className="chips">
      {options.map(([label, en]) => (
        <button
          key={label}
          type="button"
          className={`chip ${value === en ? 'active' : ''}`}
          onClick={() => onChange(value === en ? '' : en)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export default function Page() {
  const [image, setImage] = useState('');
  const [result, setResult] = useState('');
  const [opts, setOpts] = useState({ shape: '', length: '', finish: '', art: '', color: '' });
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [needKey, setNeedKey] = useState(false);
  const [userToken, setUserToken] = useState('');
  const [userAccount, setUserAccount] = useState('');
  const [hasSavedKey, setHasSavedKey] = useState(false);

  useEffect(() => {
    const t = localStorage.getItem('cf_token') || '';
    const a = localStorage.getItem('cf_account') || '';
    setUserToken(t);
    setUserAccount(a);
    setHasSavedKey(Boolean(t && a));
  }, []);

  const setOpt = (k, v) => setOpts((o) => ({ ...o, [k]: v }));

  async function onFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setImage(await compressImage(file));
      setResult('');
      setError('');
    } catch {
      setError('Nu am putut citi imaginea.');
    }
  }

  async function generate(source) {
    const hasOption = Object.values(opts).some(Boolean);
    if (!source) {
      setError('Încarcă mai întâi o poză cu mâna.');
      return;
    }
    if (!hasOption && !text.trim()) {
      setError('Alege o opțiune sau descrie unghiile dorite.');
      return;
    }

    setLoading(true);
    setError('');
    setNeedKey(false);
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (userToken) headers['x-cf-token'] = userToken;
      if (userAccount) headers['x-cf-account'] = userAccount;

      const res = await fetch('/api/edit', {
        method: 'POST',
        headers,
        body: JSON.stringify({ image: source, prompt: buildPrompt(opts, text) }),
      });
      const data = await res.json();

      if (data.quota) {
        setNeedKey(true);
        setError(data.error);
        return;
      }
      if (!res.ok) throw new Error(data.error || 'Eroare necunoscută.');
      setResult(data.image);
    } catch (err) {
      setError(`Nu am reușit: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  function saveKey() {
    localStorage.setItem('cf_token', userToken.trim());
    localStorage.setItem('cf_account', userAccount.trim());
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

  function download() {
    const a = document.createElement('a');
    a.href = result;
    a.download = 'hl-studio.png';
    a.click();
  }

  return (
    <main className="layout">
      <header className="header">
        <h1>HL Studio</h1>
        <p className="credit">by hhul.albertt</p>
      </header>

      <section className="panel">
        <h2>1. Încarcă poza cu mâna</h2>
        <label className="dropzone">
          {image ? <img src={image} alt="Mâna ta" className="preview" /> : <span>Apasă aici pentru a alege o poză</span>}
          <input type="file" accept="image/*" onChange={onFile} hidden />
        </label>
      </section>

      <section className="panel">
        <h2>2. Alege stilul</h2>
        <h3>Forma</h3>
        <Chips options={SHAPES} value={opts.shape} onChange={(v) => setOpt('shape', v)} />
        <h3>Lungime</h3>
        <Chips options={LENGTHS} value={opts.length} onChange={(v) => setOpt('length', v)} />
        <h3>Finisaj</h3>
        <Chips options={FINISHES} value={opts.finish} onChange={(v) => setOpt('finish', v)} />
        <h3>Nail art</h3>
        <Chips options={ART} value={opts.art} onChange={(v) => setOpt('art', v)} />
        <h3>Culoare</h3>
        <div className="swatches">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              className={`swatch ${opts.color === c ? 'active' : ''}`}
              style={{ background: c }}
              onClick={() => setOpt('color', opts.color === c ? '' : c)}
              aria-label={`Culoare ${c}`}
            />
          ))}
        </div>
      </section>

      <section className="panel chat">
        <h2>3. Descrie unghiile dorite</h2>
        <textarea
          className="chat-input"
          rows={3}
          placeholder="Ex: unghii albe cu fulgi de nea și un gingerbread pe unghia din mijloc"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button className="btn primary" disabled={loading || !image} onClick={() => generate(image)}>
          {loading ? 'Se generează...' : 'Generează'}
        </button>
      </section>

      {error && (
        <div className="error">
          <p>{error}</p>
        </div>
      )}

      {needKey && (
        <section className="key-panel">
          <p>Adaugă propriul tău token Cloudflare ca să continui. Costurile sunt ale contului tău, iar cheia rămâne doar în browserul tău.</p>
          <input placeholder="Cloudflare API Token" value={userToken} onChange={(e) => setUserToken(e.target.value)} />
          <input placeholder="Cloudflare Account ID" value={userAccount} onChange={(e) => setUserAccount(e.target.value)} />
          <button className="btn primary" onClick={saveKey} disabled={!userToken.trim() || !userAccount.trim()}>
            Salvează și continuă
          </button>
          <details>
            <summary>De unde iau tokenul?</summary>
            <ol>
              <li>Creează un cont gratuit pe <a href="https://dash.cloudflare.com" target="_blank" rel="noreferrer">dash.cloudflare.com</a>.</li>
              <li><strong>Account ID</strong>: îl vezi pe pagina principală a dashboard-ului, în partea dreaptă.</li>
              <li><strong>Token</strong>: My Profile → API Tokens → Create Token → Create Custom Token. Adaugă permisiunea <em>Account → Workers AI → Edit</em>, apoi creează tokenul și copiază-l. Se afișează o singură dată.</li>
            </ol>
            <p>Nu trimite tokenul nimănui.</p>
          </details>
        </section>
      )}

      {result && (
        <section className="panel result-panel">
          <h2>Rezultat</h2>
          <div className="result">
            <img src={result} alt="Rezultat" />
            <span className="watermark">by hhul.albertt</span>
          </div>
          <div className="result-actions">
            <button className="btn" onClick={download}>Descarcă</button>
            <button className="btn primary" disabled={loading} onClick={() => generate(result)}>
              Modifică în continuare
            </button>
          </div>
        </section>
      )}

      {hasSavedKey && (
        <footer className="key-footer">
          <button className="btn small" onClick={clearKey}>Șterge cheia salvată</button>
        </footer>
      )}
    </main>
  );
}
