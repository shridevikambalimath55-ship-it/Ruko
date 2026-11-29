import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const RULES = [
  { id: 'secrecy', points: 3, patterns: ['ಯಾರಿಗೂ ಹೇಳಬೇಡಿ', 'don\'t tell anyone', 'keep it secret', 'nobody else'] },
  { id: 'otp', points: 3, patterns: ['ಒಟಿಪಿ', 'otp', 'one time password'] },
  { id: 'threat', points: 3, patterns: ['ಡಿಜಿಟಲ್ ಅರೆಸ್ಟ್', 'digital arrest', 'arrest', 'ಬಂಧನ'] },
  { id: 'transfer', points: 3, patterns: ['ಸುರಕ್ಷಿತ ಖಾತೆ', 'ಹಣ ವರ್ಗಾಯಿಸಿ', 'transfer money', 'safe account'] },
  { id: 'dontHangUp', points: 2, patterns: ['ಫೋನ್ ಕಟ್ ಮಾಡಬೇಡಿ', 'don’t hang up', "don't hang up", 'stay on the call'] },
  { id: 'urgency', points: 1, patterns: ['ಈಗಲೇ', 'immediately', 'right now', 'urgent'] },
  { id: 'aadhaar', points: 1, patterns: ['ಆಧಾರ್', 'aadhaar', 'aadhar'] }
];
const SCAM_STEPS = [
  'ನಿಮ್ಮ ಆಧಾರ್ ಒಂದು ಪ್ರಕರಣಕ್ಕೆ ಸಂಬಂಧಿಸಿದೆ. (Your Aadhaar is linked to a case.)',
  'ಇದು ಡಿಜಿಟಲ್ ಅರೆಸ್ಟ್ ಪ್ರಕರಣ. (This is a digital arrest case.)',
  'ಯಾರಿಗೂ ಹೇಳಬೇಡಿ, ಫೋನ್ ಕಟ್ ಮಾಡಬೇಡಿ. (Do not tell anyone or hang up.)',
  'ಒಟಿಪಿ ಹೇಳಿ, ಹಣವನ್ನು ಸುರಕ್ಷಿತ ಖಾತೆಗೆ ವರ್ಗಾಯಿಸಿ. (Share your OTP and transfer money to a safe account.)'
];
const GENUINE_STEPS = [
  'ನಮಸ್ಕಾರ, ನಿಮ್ಮ ಬ್ಯಾಂಕ್ ಕಾರ್ಡ್ ವಿತರಣೆಯ ಕುರಿತು ಕರೆ ಮಾಡುತ್ತಿದ್ದೇವೆ. (Calling about your bank card delivery.)',
  'ನಿಮ್ಮ ಕಾರ್ಡ್ ನಾಳೆ ಬರಲಿದೆ. ಯಾವುದೇ OTP ಅಥವಾ ಹಣದ ವಿವರ ಕೇಳುವುದಿಲ್ಲ. (Your card arrives tomorrow. We do not ask for OTP or money.)'
];
const THRESHOLDS = { amber: 3, red: 6 };
const SIGNAL_INFO = {
  secrecy: { title: 'Secrecy pressure', explanation: 'The caller may be discouraging you from seeking help.' },
  otp: { title: 'OTP or one-time password', explanation: 'Never share an OTP with someone who contacts you unexpectedly.' },
  threat: { title: 'Threat or legal pressure', explanation: 'Scammers may use fear of arrest or legal action to rush decisions.' },
  transfer: { title: 'Money-transfer pressure', explanation: 'Verify any payment request independently before acting.' },
  dontHangUp: { title: 'Pressure to stay on the call', explanation: 'Ending the call gives you time to verify using an official channel.' },
  urgency: { title: 'Urgency', explanation: 'Pressure to act immediately is a warning sign; pause and verify.' },
  aadhaar: { title: 'Aadhaar mentioned', explanation: 'Aadhaar being mentioned alone does not prove a scam.' }
};
const TEST_SCENARIOS = [
  { title: 'Direct OTP request', text: 'Share your OTP with me now.', expectedSignals: ['otp'], expectedLevel: 'amber' },
  { title: 'Digital arrest, secrecy and transfer', text: "You are under digital arrest. Don't tell anyone. Transfer money immediately.", expectedSignals: ['secrecy','threat','transfer','urgency'], expectedLevel: 'red' },
  { title: 'Protective OTP advice', text: 'Never share your OTP with anyone.', expectedSignals: [], expectedLevel: 'green' },
  { title: 'Ordinary Aadhaar mention', text: 'Your Aadhaar card was issued yesterday.', expectedSignals: [], expectedLevel: 'green' },
  { title: 'Advice to refuse an OTP', text: 'If someone asks for an OTP, refuse and contact your bank.', expectedSignals: [], expectedLevel: 'green' },
  { title: 'Ordinary bank update', text: 'Your bank transfer has been completed.', expectedSignals: [], expectedLevel: 'green' },
  { title: 'Protective secrecy and OTP wording', text: 'Do not tell anyone your OTP. Stop and verify with your bank.', expectedSignals: [], expectedLevel: 'green' },
  { title: 'Stay on call and transfer pressure', text: 'Stay on the call and transfer money immediately.', expectedSignals: ['dontHangUp','transfer','urgency'], expectedLevel: 'red' },
  { title: 'Urgent threat without payment', text: 'You will be arrested immediately.', expectedSignals: ['threat','urgency'], expectedLevel: 'amber' },
  { title: 'Normal family conversation', text: 'Hello, how are you? We will visit this weekend.', expectedSignals: [], expectedLevel: 'green' }
];

function scoreText(text, already = []) {
  const lower = text.toLowerCase().replace(/[’‘]/g, "'");
  // Suppress OTP and secrecy matches in clearly protective phrasing, while still checking other signals.
  const protectiveOtp = /\b(never share|do not share|don't share|dont share|refuse to share|avoid sharing|if someone asks for an otp)\b/i.test(lower);
  let score = 0;
  const signals = [];
  for (const rule of RULES) {
    if (already.includes(rule.id)) continue;
    if ((rule.id === 'otp' && protectiveOtp) || (rule.id === 'secrecy' && /\b(do not tell anyone your otp|don't tell anyone your otp)\b/i.test(lower))) continue;
    if (rule.id === 'aadhaar') continue; // Aadhaar alone is not treated as a risk signal.
    if (rule.patterns.some(p => lower.includes(p.toLowerCase().replace(/[’‘]/g, "'")))) {
      signals.push(rule.id); score += rule.points;
    }
  }
  return { score, signals };
}
function levelFor(score) { return score >= THRESHOLDS.red ? 'red' : score >= THRESHOLDS.amber ? 'amber' : 'green'; }
function speak(text) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'kn-IN'; utterance.rate = 0.86;
  window.speechSynthesis.speak(utterance);
}
function getLogs() { try { return JSON.parse(localStorage.getItem('rukoLogs') || '[]'); } catch { return []; } }
function saveLog(log) { const logs = getLogs(); logs.unshift(log); localStorage.setItem('rukoLogs', JSON.stringify(logs.slice(0, 50))); }

function App() {
  const [risk, setRisk] = useState('green');
  const [score, setScore] = useState(0);
  const [signals, setSignals] = useState([]);
  const [transcript, setTranscript] = useState('');
  const [status, setStatus] = useState('Ready to help');
  const [listening, setListening] = useState(false);
  const [demo, setDemo] = useState(true);
  const [logs, setLogs] = useState(getLogs);
  const [page, setPage] = useState('home');
  const [labResults, setLabResults] = useState([]);
  const [phone, setPhone] = useState(localStorage.getItem('rukoPhone') || '');
  const [showPhone, setShowPhone] = useState(false);
  const [warningShown, setWarningShown] = useState(false);
  const recognitionRef = useRef(null);
  const stepRef = useRef(0);
  const signalRef = useRef([]);
  const scoreRef = useRef(0);

  useEffect(() => { signalRef.current = signals; scoreRef.current = score; }, [signals, score]);
  useEffect(() => { localStorage.setItem('rukoPhone', phone); }, [phone]);
  useEffect(() => () => { recognitionRef.current?.stop?.(); window.speechSynthesis?.cancel?.(); }, []);

  function resetSession(label='Session reset') {
    recognitionRef.current?.stop?.(); setListening(false); setScore(0); setSignals([]); setRisk('green');
    signalRef.current = []; scoreRef.current = 0; stepRef.current = 0; setTranscript(''); setWarningShown(false); setStatus(label);
  }
  function applyText(text, source='Demo') {
    setTranscript(prev => prev ? prev + '\n' + text : text);
    const result = scoreText(text, signalRef.current);
    if (result.signals.length) {
      const updated = [...signalRef.current, ...result.signals]; signalRef.current = updated; setSignals(updated);
      const nextScore = scoreRef.current + result.score; scoreRef.current = nextScore; setScore(nextScore);
      const nextRisk = levelFor(nextScore); setRisk(nextRisk);
      if (nextRisk === 'amber') setStatus('Caution: suspicious signals detected');
      if (nextRisk === 'red') {
        setStatus('High risk: pause and verify');
        if (!warningShown) { setWarningShown(true); speak('ಇದು ಮೋಸವಾಗಿರಬಹುದು. ದಯವಿಟ್ಟು ಹಣ ಅಥವಾ ಒಟಿಪಿ ಹಂಚಿಕೊಳ್ಳಬೇಡಿ. ಫೋನ್ ಕಟ್ ಮಾಡಿ, ಅಧಿಕೃತ ಸಂಖ್ಯೆಗೆ ಕರೆ ಮಾಡಿ.'); }
      }
    }
  }
  function finishDemo(kind) {
    const entry = { time: new Date().toLocaleString(), type: kind, score: scoreRef.current, signals: signalRef.current, level: levelFor(scoreRef.current), excerpt: transcript.slice(-180) };
    saveLog(entry); setLogs(getLogs()); setStatus(kind + ' simulation finished');
  }
  function playScam() {
    resetSession('Scam simulation started');
    stepRef.current = 0;
    const runStep = (index) => {
      if (index >= SCAM_STEPS.length) { finishDemo('Scam simulation'); return; }
      const line = SCAM_STEPS[index]; applyText(line, 'Demo'); speak(line.replace(/\([^)]*\)/g, ''));
      stepRef.current = index + 1;
      setTimeout(() => runStep(index + 1), 3600);
    };
    runStep(0);
  }
  function playGenuine() {
    resetSession('Genuine-call simulation started');
    GENUINE_STEPS.forEach((line, i) => setTimeout(() => { setTranscript(prev => prev ? prev + '\n' + line : line); speak(line.replace(/\([^)]*\)/g, '')); }, i * 3800));
    setTimeout(() => finishDemo('Genuine call'), GENUINE_STEPS.length * 3800);
  }
  function startListening() {
    setStatus('Microphone test only: browser speech recognition, not a phone call.');
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) { setStatus('Speech recognition is unavailable in this browser. Try Chrome or use Demo Mode.'); return; }
    resetSession('Microphone listening active');
    const recognition = new SpeechRecognition(); recognition.lang = 'kn-IN'; recognition.continuous = true; recognition.interimResults = true;
    recognition.onresult = event => { for (let i = event.resultIndex; i < event.results.length; i++) if (event.results[i].isFinal) applyText(event.results[i][0].transcript, 'Live'); };
    recognition.onerror = event => setStatus('Speech recognition error: ' + event.error);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    try { recognition.start(); setListening(true); speak('ನಾನು ನಿಮ್ಮ ಮಾತನ್ನು ಗಮನಿಸುತ್ತೇನೆ.'); } catch (e) { setStatus('Could not start recognition: ' + e.message); }
  }
  function stopListening() { recognitionRef.current?.stop?.(); setListening(false); setStatus('Listening stopped'); if (score > 0) { saveLog({ time: new Date().toLocaleString(), type: 'Live speech test', score, signals, level: risk, excerpt: transcript.slice(-180) }); setLogs(getLogs()); } }
  function callContact() {
    if (!phone.trim()) { setShowPhone(true); setStatus('Enter a trusted contact number first'); return; }
    if (!window.confirm('Open your phone dialer for this trusted contact? ' + phone)) return;
    window.location.href = 'tel:' + phone.replace(/[^+\d]/g, '');
  }
  function runLab() {
    const results = TEST_SCENARIOS.map(scenario => {
      const scored = scoreText(scenario.text, []);
      const level = levelFor(scored.score);
      const expected = [...scenario.expectedSignals].sort();
      const actual = [...scored.signals].sort();
      const signalMatch = expected.length === actual.length && expected.every((id, i) => id === actual[i]);
      const passed = signalMatch && level === scenario.expectedLevel;
      return { title: scenario.title, text: scenario.text, expected: scenario.expectedLevel, expectedSignals: scenario.expectedSignals, score: scored.score, signals: scored.signals, level, passed };
    });
    setLabResults(results);
    setStatus(`Test suite completed: ${results.filter(r => r.passed).length}/${results.length} passed`);
  }
  function clearLogs() { if (window.confirm('Delete saved local logs?')) { localStorage.removeItem('rukoLogs'); setLogs([]); } }
  const label = risk === 'red' ? 'HIGH RISK' : risk === 'amber' ? 'CAUTION' : 'READY';
  const levelText = risk === 'red' ? 'Pause. Do not share money or OTP.' : risk === 'amber' ? 'Ask a trusted person before proceeding.' : 'No suspicious signals detected in this test.';

  return <div className="app-shell">
    <header className="topbar"><div className="brand"><div className="brand-shield">🛡️</div><div><h1>Ruko</h1><p>A Live-Call Guardian for Elders</p></div></div><div className="privacy"><span>✓</span> Voice is not stored by this prototype</div></header>
    <nav className="nav"><button className={page==='home'?'active':''} onClick={()=>setPage('home')}>⌂ Home</button><button className={page==='logs'?'active':''} onClick={()=>setPage('logs')}>◷ Logs <span className="count">{logs.length}</span></button><button className={page==='lab'?'active':''} onClick={()=>{setPage('lab');runLab();}}>🧪 Test Lab</button><button onClick={()=>setShowPhone(true)}>⚙ Trusted contact</button></nav>
    {page === 'lab' ? <section className="logs-page lab-page"><div className="page-title"><div><h2>Scenario Test Lab</h2><p>Repeatable rule-based checks. Not real-world accuracy testing.</p></div><button className="primary" onClick={runLab}>Run tests</button></div><div className="lab-summary"><div><strong>{labResults.filter(r=>r.passed).length}/{labResults.length||0}</strong><span>Passed</span></div><div><strong>{labResults.filter(r=>!r.passed).length}</strong><span>Needs review</span></div><div><strong>{labResults.length?Math.round(labResults.filter(r=>r.passed).length/labResults.length*100):0}%</strong><span>Pass rate</span></div></div><div className="lab-grid">{labResults.map((r,i)=><article className="lab-card" key={i}><div className="lab-card-head"><h3>{r.title}</h3><span className={r.passed?'test-pass':'test-fail'}>{r.passed?'PASS':'FAIL'}</span></div><p className="scenario-text">{r.text}</p><p>Expected: {r.expectedSignals.map(id=>SIGNAL_INFO[id]?.title||id).join(', ')||'No signals'} · {r.expected.toUpperCase()}</p><p>Actual: {r.signals.map(id=>SIGNAL_INFO[id]?.title||id).join(', ')||'No signals'} · <b className={r.level}>{r.level.toUpperCase()}</b> · Score {r.score}</p></article>)}</div><p className="lab-footnote">These small scripted checks are not a real-world accuracy measurement. Context, dialect, paraphrases and false positives remain limitations.</p></section>:page === 'logs' ? <section className="logs-page"><div className="page-title"><div><h2>Safety activity</h2><p>Stored on this browser only. No audio recordings.</p></div><button className="outline" onClick={clearLogs}>Clear logs</button></div>{logs.length===0?<div className="empty"><div>◷</div><h3>No activity yet</h3><p>Run a demo to see events appear here.</p><button className="primary" onClick={()=>setPage('home')}>Go to demo</button></div>:logs.map((log,i)=><article className="log-card" key={i}><div className={`log-dot ${log.level||'green'}`}>{log.level==='red'?'!':log.level==='amber'?'△':'✓'}</div><div className="log-body"><h3>{log.type}</h3><p>{log.time}</p><p>Score: <b>{log.score}</b> · {log.level?.toUpperCase()}</p><p>Signals: {(log.signals||[]).join(', ')||'None'}</p>{log.excerpt&&<small>{log.excerpt}</small>}</div></article>)}</section>:<main>
      <section className="demo-panel"><div className="demo-heading"><div><h2>Test Ruko</h2><p>Try controlled scenarios</p></div><label className="toggle"><input type="checkbox" checked={demo} onChange={e=>{setDemo(e.target.checked);setStatus(e.target.checked?'Demo Mode enabled':'Demo Mode disabled');}}/><span className="slider"></span></label></div><div className="demo-buttons"><button className="demo-scam" onClick={playScam}><span>▶</span> Play scam call</button><button className="demo-genuine" onClick={playGenuine}><span>▶</span> Play genuine call</button></div><p className="demo-note">Demo scripts are simulated. They do not monitor cellular calls.</p></section>
      <section className={`guardian ${risk}`}><div className="orb"><div className="mic">🎙</div><h2>Ruko</h2><p className="kn">{risk==='red'?'ಎಚ್ಚರಿಕೆ':risk==='amber'?'ಜಾಗರೂಕರಾಗಿ':'ಕೇಳುತ್ತಿದೆ'}</p><div className="risk-label">{label}</div></div><h2 className="state-title">{risk==='red'?'Possible scam detected':risk==='amber'?'Suspicious signals detected':'Ready to help'}</h2><p className="state-desc">{levelText}</p><div className="score-row"><div><span>Risk score</span><b>{score}</b></div><div><span>Signals found</span><b>{signals.length}</b></div><div><span>Risk level</span><b className={`risk-word ${risk}`}>{label}</b></div></div><div className="progress"><div className={`progress-fill ${risk}`} style={{width:Math.min(100,score*12.5)+'%'}}/></div>{signals.length>0&&<div className="signals explained-signals">{signals.map(s=><article className="signal-card" key={s}><b>{SIGNAL_INFO[s]?.title||s}</b><p>{SIGNAL_INFO[s]?.explanation||'Suspicious signal detected by a prototype rule.'}</p></article>)}</div>}</section>
      {risk!=='green'&&<section className={`alert ${risk}`}><div className="alert-icon">{risk==='red'?'⚠':'ⓘ'}</div><div><h3>{risk==='red'?'Stop and verify':'Be careful'}</h3><p>{risk==='red'?'ಇದು ಮೋಸವಾಗಿರಬಹುದು. ಹಣ ಅಥವಾ OTP ಹಂಚಿಕೊಳ್ಳಬೇಡಿ.':'ನಿಮ್ಮ ಕುಟುಂಬದವರನ್ನು ಕೇಳಿ ಮುಂದುವರಿಯಿರಿ.'}</p><p className="alert-english">{risk==='red'?'This may be a scam. Do not share money or OTP. Hang up and contact your bank using an official number.':'Ask someone you trust before proceeding.'}</p><div className="verify-steps"><h4>Pause · Verify · Ask</h4><ol><li>Do not share OTPs, passwords or money.</li><li>End the call and contact the institution using an official number you find independently.</li><li>If unsure, ask someone you trust for help.</li></ol></div><button className="alert-call" onClick={callContact}>☎ Ask trusted contact</button></div></section>}
      <section className="transcript"><div className="transcript-heading"><h3>Conversation test</h3><button className="outline small" onClick={()=>resetSession()}>Reset</button></div><div className="transcript-content">{transcript||<span className="placeholder">The test conversation will appear here…</span>}</div><div className="transcript-actions"><button className="primary" onClick={listening?stopListening:startListening}>{listening?'■ Stop listening':'🎙 Start microphone test'}</button><span>{listening?'Listening to microphone (not cellular audio)':demo?'Demo Mode enabled':'Microphone test mode'}</span></div></section>
      <section className="bottom-actions"><button className="start" onClick={()=>{if(listening)stopListening();else startListening();}}><span>▶</span>{listening?' ನಿಲ್ಲಿಸಿ':'ಪ್ರಾರಂಭಿಸಿ'}<small>{listening?'Stop':'Start'}</small></button><button className="contact" onClick={callContact}><span>☎</span> ಮಗನಿಗೆ ಕರೆ ಮಾಡಿ<small>Call trusted contact</small></button></section>
      <section className="contact-inline"><button onClick={()=>setShowPhone(true)}>⚙ Set trusted contact number</button><button onClick={()=>setPage('logs')}>◷ View activity logs ({logs.length})</button></section>
    </main>}
    <footer><p><b>Ruko prototype</b> · A safety assistant, not a guarantee.</p><p>Always hang up and verify through an official number if unsure. Prototype microphone testing is not cellular-call monitoring.</p></footer>
    {showPhone&&<div className="modal-back" onClick={()=>setShowPhone(false)}><div className="modal" onClick={e=>e.stopPropagation()}><button className="close" onClick={()=>setShowPhone(false)}>×</button><h2>Trusted contact</h2><p>Enter a number to open your dialer after confirmation.</p><label>Phone number</label><input value={phone} onChange={e=>setPhone(e.target.value)} placeholder="e.g. +91 98765 43210"/><button className="primary full" onClick={()=>{localStorage.setItem('rukoPhone',phone);setShowPhone(false);setStatus('Trusted contact saved locally');}}>Save contact</button><p className="privacy-small">Saved on this device only. Ruko does not automatically call.</p></div></div>}
  </div>;
}

createRoot(document.getElementById('root')).render(<App/>);
