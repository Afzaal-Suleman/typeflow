import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Activity, ArrowUpRight, AudioLines, Check, Clock3, Command, Keyboard, Moon, RotateCcw, Sun, Trophy, Volume2, VolumeX, Zap } from 'lucide-react';
import { SENTENCES } from './passages.js';
import './styles.css';

const DURATIONS = [{ label: '15s', value: 15 }, { label: '30s', value: 30 }, { label: '60s', value: 60 }, { label: '2m', value: 120 }, { label: '∞', value: 0 }];
const readStore = (key, fallback) => { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; } };

function StatCard({ label, value, suffix, icon: Icon, accent = false }) {
  return <div className={`stat-card ${accent ? 'stat-accent' : ''}`}><div className="stat-label">{Icon && <Icon size={14} />}{label}</div><div className="stat-value">{value}<span>{suffix}</span></div></div>;
}

function App() {
  const [theme, setTheme] = useState(() => readStore('typeflow-theme', 'dark'));
  const [sound, setSound] = useState(() => readStore('typeflow-sound', false));
  const [duration, setDuration] = useState(30);
  const [difficulty, setDifficulty] = useState('Beginner');
  const [sentenceIndex, setSentenceIndex] = useState(0);
  const [typed, setTyped] = useState('');
  const [startedAt, setStartedAt] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [finished, setFinished] = useState(false);
  const [best, setBest] = useState(() => readStore('typeflow-best', 0));
  const [records, setRecords] = useState(() => readStore('typeflow-records', []));
  const [focus, setFocus] = useState(false);
  const inputRef = useRef(null);
  const promptRef = useRef(null);
  const audioRef = useRef(null);
  const sentence = SENTENCES[difficulty][sentenceIndex % SENTENCES[difficulty].length];
  const elapsed = startedAt ? Math.max(0, Math.min(duration || Infinity, (now - startedAt) / 1000)) : 0;
  const remaining = duration ? Math.max(0, duration - elapsed) : null;
  const correct = useMemo(() => [...typed].reduce((n, ch, i) => n + (ch === sentence[i] ? 1 : 0), 0), [typed, sentence]);
  const errors = typed.length - correct;
  const accuracy = typed.length ? (correct / typed.length) * 100 : 100;
  const minutes = elapsed / 60;
  const wpm = minutes > 0 ? Math.round((correct / 5) / minutes) : 0;
  const cpm = minutes > 0 ? Math.round(correct / minutes) : 0;
  const progress = Math.min(100, (typed.length / sentence.length) * 100);
  const isRunning = !!startedAt && !finished;

  useEffect(() => { localStorage.setItem('typeflow-theme', JSON.stringify(theme)); }, [theme]);
  useEffect(() => { localStorage.setItem('typeflow-sound', JSON.stringify(sound)); }, [sound]);
  useEffect(() => { localStorage.setItem('typeflow-best', JSON.stringify(best)); }, [best]);
  useEffect(() => { localStorage.setItem('typeflow-records', JSON.stringify(records.slice(0, 10))); }, [records]);

  useEffect(() => {
    const container = promptRef.current;
    const cursor = container?.querySelector('.char-current, .complete-caret');
    if (!container || !cursor) return;

    const containerBounds = container.getBoundingClientRect();
    const cursorBounds = cursor.getBoundingClientRect();
    if (cursorBounds.top < containerBounds.top) {
      container.scrollTop -= containerBounds.top - cursorBounds.top;
    } else if (cursorBounds.bottom > containerBounds.bottom) {
      container.scrollTop += cursorBounds.bottom - containerBounds.bottom;
    }
  }, [typed.length, sentence]);

  const finishTest = useCallback(() => {
    setFinished(true);
    const durationUsed = startedAt ? Math.max(1, Math.min(duration || Infinity, (Date.now() - startedAt) / 1000)) : 0;
    const finalCorrect = [...typed].reduce((n, ch, i) => n + (ch === sentence[i] ? 1 : 0), 0);
    const finalWpm = durationUsed ? Math.round((finalCorrect / 5) / (durationUsed / 60)) : 0;
    if (finalWpm > best) setBest(finalWpm);
    if (typed.length) setRecords(prev => [{ wpm: finalWpm, accuracy: Math.round((finalCorrect / typed.length) * 100), date: new Date().toISOString(), duration: durationUsed, difficulty }, ...prev].slice(0, 10));
  }, [startedAt, duration, typed, sentence, best, difficulty]);

  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(id);
  }, [isRunning]);

  useEffect(() => {
    if (duration && startedAt && !finished && (Date.now() - startedAt) / 1000 >= duration) finishTest();
  }, [now, duration, startedAt, finished, finishTest]);

  useEffect(() => {
    if (!finished && typed.length >= sentence.length) finishTest();
  }, [typed, sentence, finished, finishTest]);

  const playTone = useCallback((bad = false) => {
    if (!sound) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!audioRef.current) audioRef.current = new AudioContext();
      const ctx = audioRef.current;
      if (ctx.state === 'suspended') ctx.resume();
      const oscillator = ctx.createOscillator(); const gain = ctx.createGain();
      oscillator.type = 'sine'; oscillator.frequency.value = bad ? 180 : 520;
      gain.gain.setValueAtTime(0.035, ctx.currentTime); gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.055);
      oscillator.connect(gain); gain.connect(ctx.destination); oscillator.start(); oscillator.stop(ctx.currentTime + 0.06);
    } catch { /* Audio is an optional enhancement. */ }
  }, [sound]);

  const reset = useCallback((nextSentence = false) => {
    setTyped(''); setStartedAt(null); setNow(Date.now()); setFinished(false); setFocus(false);
    if (nextSentence) setSentenceIndex(i => (i + 1) % SENTENCES[difficulty].length);
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [difficulty]);

  const handleChange = (event) => {
    const value = event.target.value;
    if (finished || value.length > sentence.length) return;
    if (value.length < typed.length) { setTyped(value); return; }
    if (value.length > typed.length) {
      if (!startedAt) { setStartedAt(Date.now()); setNow(Date.now()); }
      const added = value.slice(typed.length);
      playTone([...added].some((ch, i) => ch !== sentence[typed.length + i]));
      setTyped(value);
    }
  };

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'r') { e.preventDefault(); reset(); }
      if (e.key === 'Escape') inputRef.current?.blur();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [reset]);

  const chooseDifficulty = (level) => { setDifficulty(level); setSentenceIndex(0); setTyped(''); setStartedAt(null); setFinished(false); };
  const formatTime = (seconds) => { const s = Math.max(0, Math.floor(seconds)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
  const performance = wpm >= 70 ? 'Lightning fast. Excellent work!' : wpm >= 45 ? 'Great rhythm. You’re getting faster!' : wpm >= 25 ? 'Solid progress. Keep the momentum!' : 'Every expert starts with practice. Keep going!';

  return <main className={`app ${theme}`}>
    <div className="ambient ambient-one"/><div className="ambient ambient-two"/>
    <div className="shell">
      <header className="topbar">
        <a className="brand" href="#home" aria-label="Typeflow home"><span className="brand-mark"><Keyboard size={19}/></span><span>typeflow<span className="brand-dot">.</span></span></a>
        <div className="top-actions"><div className="live-pill"><span className="live-dot"/> YOUR PERSONAL TYPING STUDIO</div><button className="icon-button" onClick={() => setSound(v => !v)} title={sound ? 'Mute typing sounds' : 'Enable typing sounds'}>{sound ? <Volume2 size={17}/> : <VolumeX size={17}/>}</button><button className="icon-button" onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')} title="Toggle theme">{theme === 'dark' ? <Sun size={17}/> : <Moon size={17}/>}</button></div>
      </header>

      <section className="control-row">
        <div className="control-group"><span className="control-label">DURATION</span><div className="segmented">{DURATIONS.map(d => <button key={d.value} className={duration === d.value ? 'selected' : ''} onClick={() => { setDuration(d.value); reset(); }}>{d.label}</button>)}</div></div>
        <div className="control-group difficulty-control"><span className="control-label">DIFFICULTY</span><div className="segmented">{Object.keys(SENTENCES).map(level => <button key={level} className={difficulty === level ? 'selected' : ''} onClick={() => chooseDifficulty(level)}>{level}</button>)}</div></div>
      </section>

      <section className="test-card">
        <div className="test-card-head"><div className="session-label"><span className="session-icon"><Activity size={15}/></span><span>LIVE SESSION</span><span className={`status-tag ${finished ? 'done' : isRunning ? 'active' : ''}`}>{finished ? 'COMPLETED' : isRunning ? 'IN PROGRESS' : 'READY'}</span></div><button className="subtle-button" onClick={() => reset()}><RotateCcw size={14}/> Restart <kbd>⌘ R</kbd></button></div>
        <div className="timer-wrap"><div className="timer-caption"><Clock3 size={14}/>{finished ? 'TIME COMPLETE' : duration === 0 ? 'OPEN PRACTICE' : 'TIME REMAINING'}</div><div className="timer">{duration === 0 ? formatTime(elapsed) : formatTime(remaining ?? duration)}</div><div className="timer-track"><div className="timer-fill" style={{ width: `${duration ? (remaining / duration) * 100 : progress}%` }}/></div></div>
        <div className="typing-area" onClick={() => inputRef.current?.focus()}>
          <div className="typing-hint"><span>TYPE THE TEXT BELOW</span><span className="hint-right"><span className="key-indicator"/> {finished ? 'SESSION COMPLETE' : 'CLICK HERE TO FOCUS'}</span></div>
          <div ref={promptRef} className={`prompt-text ${focus ? 'focused' : ''}`} aria-label="Practice sentence">{[...sentence].map((char, i) => <span key={i} className={i < typed.length ? (typed[i] === char ? 'char-correct' : 'char-wrong') : i === typed.length ? 'char-current' : 'char-pending'}>{char === ' ' ? '\u00a0' : char}</span>)}{typed.length >= sentence.length && <span className="complete-caret"/>}</div>
          <textarea ref={inputRef} className="typing-input" value={typed} onChange={handleChange} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} onPaste={e => e.preventDefault()} onCopy={e => e.preventDefault()} onCut={e => e.preventDefault()} onContextMenu={e => e.preventDefault()} disabled={finished} spellCheck="false" autoCapitalize="off" autoCorrect="off" aria-label="Type the practice sentence here" placeholder="Start typing to begin the timer…" />
          <div className="typing-footer"><span><span className="footer-dot green"/> Correct <span className="footer-dot red"/> Incorrect <span className="footer-dot muted"/> Remaining</span><span>{typed.length} <span className="slash">/</span> {sentence.length} characters</span></div>
        </div>
        <div className="progress-row"><div className="progress-meta"><span>SESSION PROGRESS</span><strong>{Math.round(progress)}%</strong></div><div className="progress-track"><div className="progress-fill" style={{ width: `${progress}%` }}/></div></div>
        <div className="stats-grid"><StatCard label="WORDS / MIN" value={wpm} icon={Zap} accent/><StatCard label="CHARS / MIN" value={cpm}/><StatCard label="ACCURACY" value={Math.round(accuracy)} suffix="%" icon={Check}/><StatCard label="ERRORS" value={errors}/><StatCard label="CORRECT" value={correct}/><StatCard label="TIME ELAPSED" value={formatTime(elapsed)} icon={Clock3}/></div>
        <div className="test-card-bottom"><span><AudioLines size={14}/> {sound ? 'Sound feedback on' : 'Sound feedback off'}</span><span>Tip: accuracy first, speed follows.</span></div>
      </section>

      {finished && <section className="results-card"><div className="results-top"><div><div className="eyebrow"><span className="eyebrow-line"/> SESSION RECAP</div><h2>That’s a wrap<span>.</span></h2><p>{performance}</p></div><div className="trophy-mark"><Trophy size={26}/></div></div><div className="result-metrics"><div><span>FINAL WPM</span><strong>{wpm}</strong></div><div><span>ACCURACY</span><strong>{Math.round(accuracy)}<small>%</small></strong></div><div><span>MISTAKES</span><strong>{errors}</strong></div><div><span>CHARACTERS</span><strong>{typed.length}</strong></div><div><span>TIME SPENT</span><strong>{formatTime(elapsed)}</strong></div></div><button className="primary-button" onClick={() => reset(true)}>Try another round <ArrowUpRight size={16}/></button></section>}

      <section className="bottom-grid"><div className="best-card"><div className="mini-card-heading"><span className="mini-icon"><Trophy size={15}/></span><span>PERSONAL BEST</span></div><div className="best-number">{best}<span> WPM</span></div><p>Your fastest session. Keep raising the bar.</p></div><div className="guide-card"><div className="mini-card-heading"><span className="mini-icon"><Command size={15}/></span><span>QUICK GUIDE</span></div><div className="guide-line"><kbd>⌘</kbd><kbd>R</kbd><span>Restart test</span></div><div className="guide-line"><kbd>ESC</kbd><span>Unfocus editor</span></div><div className="guide-line"><kbd>⏎</kbd><span>Start typing</span></div></div></section>
      <footer><span>TYPEFLOW<span className="brand-dot">.</span> <span className="footer-muted">BUILT FOR BETTER FLOW</span></span><span>NO PRESSURE. JUST PROGRESS.</span></footer>
    </div>
  </main>;
}

createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>);
