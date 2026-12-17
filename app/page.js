'use client';
import { useState } from 'react';

const SHAPES = ['Migdală', 'Pătrată', 'Ovală', 'Coffin', 'Stiletto', 'Rotundă'];
const LENGTHS = ['Scurte', 'Medii', 'Lungi'];
const FINISHES = ['Lucios', 'Mat', 'Glitter', 'Chrome', 'French', 'Ombre'];
const ART = ['Fără', 'Floricele', 'Stele', 'Marmură', 'Leopard', 'Minimalist'];
const COLORS = ['#e11d48', '#f472b6', '#fb7185', '#ffffff', '#000000', '#7c3aed', '#0ea5e9', '#22c55e', '#f59e0b', '#c0a080'];

function compressImage(file, max = 512) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * s);
        c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.9));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function Chips({ label, items, value, onChange }) {
  return (
    <div className="group">
      <h3>{label}</h3>
      <div className="chips">
        {items.map((i) => (
          <button key={i} className={`chip ${value === i ? 'on' : ''}`} onClick={() => onChange(i)}>
            {i}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function Home() {
  const [photo, setPhoto] = useState(null);
  const [result, setResult] = useState(null);
  const [shape, setShape] = useState('Ovală');
  const [length, setLength] = useState('Medii');
  const [finish, setFinish] = useState('Lucios');
  const [art, setArt] = useState('Fără');
  const [color, setColor] = useState('#f5f0e6');
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function onFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhoto(await compressImage(file));
    setResult(null);
  }

  function buildPrompt() {
    const parts = [
      `nail shape ${shape}`,
      `length ${length}`,
      `finish ${finish}`,
      `color ${color}`,
      art !== 'Fără' ? `nail art ${art}` : '',
      text,
      'keep the hand exactly the same, realistic, luxury nail photography',
    ];
    return parts.filter(Boolean).join(', ');
  }

  async function generate() {
    const source = result || photo; // continues from the last result for step-by-step changes
    if (!source) return setError('Încarcă o poză întâi.');
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: source, prompt: buildPrompt() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Eroare necunoscută');
      setResult(data.image);
    } catch (err) {
      setError('Nu am reușit: ' + err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="wrap">
      <header className="hero">
        <p className="eyebrow">Atelier de unghii</p>
        <h1>HL Studio</h1>
        <p className="credit">by hhul.albertt</p>
      </header>

      <section className="grid">
        <div className="panel">
          <label className="drop">
            {photo ? <img src={photo} alt="Mâna ta" /> : <span>Încarcă o poză cu mâna ta</span>}
            <input type="file" accept="image/*" hidden onChange={onFile} />
          </label>

          <Chips label="Forma" items={SHAPES} value={shape} onChange={setShape} />
          <Chips label="Lungimea" items={LENGTHS} value={length} onChange={setLength} />
          <Chips label="Finisaj" items={FINISHES} value={finish} onChange={setFinish} />
          <Chips label="Nail art" items={ART} value={art} onChange={setArt} />

          <div className="group">
            <h3>Culoare</h3>
            <div className="chips">
              {COLORS.map((c) => (
                <button
                  key={c}
                  aria-label={c}
                  onClick={() => setColor(c)}
                  style={{ width: 32, height: 32, borderRadius: '50%', background: c, border: color === c ? '2px solid #d4af37' : '1px solid #444', cursor: 'pointer' }}
                />
              ))}
            </div>
          </div>

          <textarea
            placeholder="Descrie unghiile dorite…"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button className="btn gold" onClick={generate} disabled={loading}>
            {loading ? 'Se generează…' : result ? 'Aplică modificarea' : 'Generează'}
          </button>
          {error && <p className="error">{error}</p>}
        </div>

        <div className="panel result">
          {result ? (
            <>
              <div className="frame">
                <img src={result} alt="Rezultat" />
                <span className="wm">by hhul.albertt</span>
              </div>
              <a className="btn ghost" href={result} download="hl-studio.jpg">Descarcă</a>
            </>
          ) : (
            <p className="muted">Rezultatul apare aici</p>
          )}
        </div>
      </section>
    </main>
  );
}
