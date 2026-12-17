'use client';

import { useState, useRef, useEffect } from 'react';

const SHAPES = ['Migdală', 'Pătrată', 'Ovală', 'Coffin', 'Stiletto', 'Rotundă'];
const LENGTHS = ['Scurte', 'Medii', 'Lungi'];
const FINISHES = ['Lucios', 'Mat', 'Glitter', 'Chrome', 'French', 'Ombre'];
const ART = ['Fără', 'Floricele', 'Stele', 'Marmură', 'Leopard', 'Minimalist'];
const COLORS = ['#e11d48', '#f472b6', '#fb7185', '#ffffff', '#000000', '#7c3aed', '#0ea5e9', '#22c55e', '#f59e0b', '#c0a080'];

const DEFAULT_OPTS = {
  shape: 'Migdală',
  length: 'Medii',
  finish: 'Lucios',
  art: 'Fără',
  color: '#e11d48',
};

// Redimensionează imaginea ca să rămână sub limita de upload a Vercel
function compressImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1536 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.92));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Nu am putut citi imaginea.'));
    };
    img.src = url;
  });
}

function buildPrompt(opts, userText) {
  const lines = [
    'Edit this photo of a human hand. Change ONLY the fingernails.',
    'Keep the skin, fingers, hand pose, jewelry, lighting, shadows, background and photo realism exactly the same.',
    `Nails shape: ${opts.shape}. Length: ${opts.length}. Base color: ${opts.color}. Finish: ${opts.finish}.`,
  ];
  if (opts.art !== 'Fără') lines.push(`Nail art design: ${opts.art}.`);
  if (userText) lines.push(`Extra request from the user (in Romanian): ${userText}`);
  lines.push('Make the nails look natural, realistic and professionally manicured, with clean cuticle edges.');
  return lines.join('\n');
}

function Chips({ label, items, value, onChange }) {
  return (
    <div className="opt-group">
      <label>{label}</label>
      <div className="chips">
        {items.map((item) => (
          <button
            key={item}
            type="button"
            className={`chip ${value === item ? 'active' : ''}`}
            onClick={() => onChange(item)}
          >
            {item}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function Home() {
  const [original, setOriginal] = useState(null);
  const [current, setCurrent] = useState(null);
  const [messages, setMessages] = useState([
    {
      role: 'bot',
      text: 'Salut! Încarcă o poză cu mâna ta (de preferat cu unghiile bine vizibile), alege opțiunile și scrie-mi ce unghii vrei.',
    },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [opts, setOpts] = useState(DEFAULT_OPTS);
  const fileRef = useRef(null);
  const chatEndRef = useRef(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, busy]);

  const setOpt = (key) => (value) => setOpts((o) => ({ ...o, [key]: value }));

  async function handleFile(file) {
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const dataUrl = await compressImage(file);
      setOriginal(dataUrl);
      setCurrent(dataUrl);
      setMessages((m) => [
        ...m,
        { role: 'bot', text: 'Poza este încărcată. Acum descrie unghiile dorite sau alege opțiunile din stânga.' },
      ]);
    } catch (e) {
      setMessages((m) => [...m, { role: 'bot', text: e.message, error: true }]);
    }
  }

  async function send() {
    const text = input.trim();
    if (busy) return;
    if (!current) {
      setMessages((m) => [...m, { role: 'bot', text: 'Încarcă mai întâi o poză cu mâna ta.', error: true }]);
      return;
    }

    setMessages((m) => [...m, { role: 'user', text: text || 'Aplică opțiunile selectate.' }]);
    setInput('');
    setBusy(true);

    try {
      const res = await fetch('/api/edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: current, prompt: buildPrompt(opts, text) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Eroare necunoscută.');

      setCurrent(data.image);
      setMessages((m) => [
        ...m,
        { role: 'bot', text: 'Gata! Iată rezultatul. Poți cere modificări în continuare.', image: data.image },
      ]);
    } catch (e) {
      setMessages((m) => [...m, { role: 'bot', text: `Nu am reușit: ${e.message}`, error: true }]);
    } finally {
      setBusy(false);
    }
  }

  function resetToOriginal() {
    setCurrent(original);
    setMessages((m) => [...m, { role: 'bot', text: 'Am revenit la poza originală.' }]);
  }

  return (
    <main className="wrap">
      <header>
        <h1>Nail Studio</h1>
        <p>Vezi cum ți-ar sta manichiura înainte să mergi la salon</p>
      </header>

      <div className="grid">
        <section className="panel">
          <div
            className="dropzone"
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFile(e.dataTransfer.files?.[0]);
            }}
          >
            {current ? (
              <img src={current} alt="Mâna ta" />
            ) : (
              <div className="hint">
                <strong>Trage poza aici</strong>
                sau apasă pentru a alege o fotografie cu mâna ta
              </div>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => handleFile(e.target.files?.[0])}
          />

          <div className="actions">
            <button className="btn" type="button" onClick={() => fileRef.current?.click()}>
              {current ? 'Schimbă poza' : 'Încarcă poza'}
            </button>
            {original && current !== original && (
              <button className="btn" type="button" onClick={resetToOriginal}>
                Revino la original
              </button>
            )}
            {current && (
              <a className="btn primary" href={current} download="unghii.png">
                Descarcă
              </a>
            )}
          </div>

          <Chips label="Formă" items={SHAPES} value={opts.shape} onChange={setOpt('shape')} />
          <Chips label="Lungime" items={LENGTHS} value={opts.length} onChange={setOpt('length')} />
          <Chips label="Finisaj" items={FINISHES} value={opts.finish} onChange={setOpt('finish')} />
          <Chips label="Nail art" items={ART} value={opts.art} onChange={setOpt('art')} />

          <div className="opt-group">
            <label>Culoare</label>
            <div className="swatches">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`swatch ${opts.color === c ? 'active' : ''}`}
                  style={{ background: c }}
                  onClick={() => setOpt('color')(c)}
                  aria-label={`Culoare ${c}`}
                />
              ))}
              <input
                type="color"
                value={opts.color}
                onChange={(e) => setOpt('color')(e.target.value)}
              />
            </div>
          </div>
        </section>

        <section className="panel chat">
          <div className="messages">
            {messages.map((m, i) => (
              <div key={i} className={`msg ${m.role} ${m.error ? 'error' : ''}`}>
                <p>{m.text}</p>
                {m.image && <img src={m.image} alt="Rezultat" />}
              </div>
            ))}
            {busy && (
              <div className="msg bot">
                <div className="typing">
                  <span /><span /><span />
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          <form
            className="composer"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <textarea
              rows={2}
              value={input}
              placeholder="Ex: unghii lungi ovale roșu-vișiniu cu un pic de sclipici pe degetul inelar"
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
            />
            <button className="btn primary" type="submit" disabled={busy}>
              Trimite
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
