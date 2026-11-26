import { useCallback, useEffect, useRef, useState } from 'react';
import {
  INITIAL_STATE,
  runCommand,
  STAGES,
  chipSets,
  fmtTime,
} from '../game/missions';
import { sfx, unlockAudio } from '../audio';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function freshState() {
  return {
    ...INITIAL_STATE,
    solved: { ...INITIAL_STATE.solved },
    form: { ...INITIAL_STATE.form },
    startedAt: Date.now(),
  };
}

const BOOT = [
  { k: 'dim', t: 'HACKERPICK TERMINAL OS  v1.0.4   (build 2026.11)' },
  { k: 'dim', t: 'loading kernel modules ....................... ok' },
  { k: 'dim', t: 'mounting /dev/shadow .......................... ok' },
  { k: 'dim', t: 'spawning secure shell ......................... ok' },
  { k: 'out', t: '' },
  { k: 'ok', t: '[+] secure channel established · 10.13.37.0/24' },
  { k: 'dim', t: '──────────────────────────────────────────────' },
  { k: 'warn', t: 'MISSION BRIEFING — 5 gates to the FLAG' },
  { k: 'dim', t: '이 게임의 모든 서버·데이터는 가상이다. 합법 퍼즐.' },
  { k: 'out', t: '' },
];

export default function Terminal({ onFinish, soundOn }) {
  const [state, setState] = useState(freshState);
  const [lines, setLines] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [flash, setFlash] = useState('');
  const [hintFlash, setHintFlash] = useState(false);

  const logRef = useRef(null);
  const inputRef = useRef(null);
  const stateRef = useRef(state);
  const historyRef = useRef([]);
  const histIdx = useRef(-1);
  const bootedRef = useRef(false);
  const finishedRef = useRef(false);

  stateRef.current = state;

  const scrollBottom = () => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  };

  const push = useCallback((entry) => {
    setLines((prev) => {
      const next = [...prev, entry];
      return next.length > 260 ? next.slice(next.length - 260) : next;
    });
  }, []);

  const emit = useCallback(
    async (items) => {
      for (const item of items) {
        if (!item) continue;
        if (item.k === 'clr') {
          setLines([]);
          await sleep(60);
          continue;
        }
        if (item.k === 'restart') {
          finishedRef.current = false;
          setLines([]);
          setState(freshState());
          setElapsed(0);
          push({ k: 'ok', t: '[*] 미션을 처음부터 다시 시작한다.' });
          await sleep(200);
          for (const b of BOOT) {
            push(b);
            await sleep(35);
          }
          push({ k: 'warn', t: 'MISSION 01 — RECON / 타겟 스캔' });
          push({ k: 'out', t: STAGES[0].objective });
          push({ k: 'dim', t: '[i] help 로 사용 가능한 명령 확인' });
          await sleep(80);
          continue;
        }
        if (item.k === 'proc') {
          for (const pct of [22, 47, 63, 88, 100]) {
            push({ k: 'dim', t: `[*] ${item.t} ${'.'.repeat(6)} ${pct}%` });
            if (soundOn) sfx('tick');
            await sleep(130);
          }
          continue;
        }
        if (item.k === 'stage') {
          const next = Number(item.t);
          setState((s) => ({ ...s, stage: next }));
          const meta = STAGES[next - 1];
          if (soundOn) sfx('stage');
          setFlash(`STAGE 0${next} UNLOCKED`);
          setTimeout(() => setFlash(''), 1700);
          await sleep(260);
          push({ k: 'out', t: '' });
          push({ k: 'ok', t: `━━ STAGE 0${next} · ${meta.code} / ${meta.title} ━━` });
          push({ k: 'out', t: meta.objective });
          push({ k: 'dim', t: '[i] help 로 명령 목록, hint 로 힌트' });
          await sleep(120);
          continue;
        }
        if (item.k === 'finish') {
          if (finishedRef.current) continue;
          finishedRef.current = true;
          const s = stateRef.current;
          const ms = Date.now() - s.startedAt;
          if (soundOn) sfx('grant');
          push({ k: 'out', t: '' });
          push({ k: 'ok', t: '╔════════════════════════════════════════╗' });
          push({ k: 'ok', t: '║        ACCESS GRANTED — MISSION CLEAR   ║' });
          push({ k: 'ok', t: '╚════════════════════════════════════════╝' });
          await sleep(700);
          onFinish({ ms, hints: s.hints, flag: item.t });
          continue;
        }
        push(item);
        if (soundOn) {
          if (item.k === 'ok') sfx('ok');
          else if (item.k === 'err') sfx('err');
          else if (item.k === 'hint') sfx('out');
          else if (item.k === 'warn') sfx('tick');
          else sfx('out');
        }
        let delay = 62;
        if (item.k === 'dim') delay = 34;
        if (item.k === 'cmdline') delay = 28;
        if (item.k === 'ok') delay = 85;
        if (item.k === 'err') delay = 85;
        if (item.slow) delay = 260;
        await sleep(delay);
      }
      scrollBottom();
    },
    [onFinish, push, soundOn],
  );

  // boot
  useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;
    (async () => {
      await sleep(280);
      for (const b of BOOT) {
        push(b);
        if (soundOn && b.k === 'ok') sfx('ok');
        else if (soundOn) sfx('out');
        await sleep(105);
      }
      push({ k: 'warn', t: 'MISSION 01 — RECON / 타겟 스캔' });
      push({ k: 'out', t: STAGES[0].objective });
      push({ k: 'dim', t: '[i] help 로 사용 가능한 명령 확인' });
      await sleep(120);
      setBusy(false);
      scrollBottom();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // timer
  useEffect(() => {
    const id = setInterval(() => {
      setElapsed(Date.now() - stateRef.current.startedAt);
    }, 500);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    scrollBottom();
  }, [lines]);

  const submit = useCallback(
    async (raw) => {
      const text = (raw ?? '').trim();
      if (busy || !text) return;
      unlockAudio();
      setBusy(true);
      historyRef.current.push(text);
      histIdx.current = -1;
      setInput('');
      if (soundOn) sfx('enter');
      push({ k: 'echo', t: text });
      await sleep(70);

      const result = runCommand(stateRef.current, text);
      if (result.state !== stateRef.current) setState(result.state);
      if (text.toLowerCase().startsWith('hint') || text.toLowerCase() === 'clue') {
        setHintFlash(true);
        setTimeout(() => setHintFlash(false), 900);
      }
      await emit(result.lines);
      setBusy(false);
      inputRef.current?.focus({ preventScroll: true });
    },
    [busy, emit, push, soundOn],
  );

  const onKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submit(input);
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      const h = historyRef.current;
      if (!h.length) return;
      histIdx.current = histIdx.current < 0 ? h.length - 1 : Math.max(0, histIdx.current - 1);
      setInput(h[histIdx.current] || '');
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const h = historyRef.current;
      if (!h.length) return;
      histIdx.current = Math.min(h.length - 1, histIdx.current + 1);
      setInput(h[histIdx.current] || '');
    }
  };

  const onChip = (chip) => {
    unlockAudio();
    if (busy) return;
    if (chip.insert) {
      setInput(chip.insert);
      requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
      return;
    }
    submit(chip.run);
  };

  const stage = state.stage;
  const meta = STAGES[stage - 1];
  const chips = chipSets[stage] || [];

  const renderLine = (l, i) => {
    const cls = `ln ln-${l.k}`;
    if (l.k === 'echo') {
      return (
        <div className={cls} key={i}>
          <span className="prompt">operator@shadowgate:~$</span> {l.t}
        </div>
      );
    }
    if (l.k === 'clr') return null;
    return (
      <div className={cls} key={i}>
        {l.t || '\u00A0'}
      </div>
    );
  };

  return (
    <div className="screen term-screen">
      <div className="stage-bar">
        <div className="stage-meta">
          <span className="stage-tag">STAGE {String(stage).padStart(2, '0')}/05</span>
          <span className="stage-name">
            {meta.code} <em>{meta.title}</em>
          </span>
        </div>
        <div className="stage-right">
          <span className={`stat ${state.hints ? 'stat-warn' : ''}`}>HINT {state.hints}</span>
          <span className="stat">{fmtTime(elapsed)}</span>
        </div>
      </div>

      <div className="pips" aria-hidden="true">
        {STAGES.map((s) => (
          <span key={s.id} className={`pip ${state.stage > s.id ? 'done' : ''} ${state.stage === s.id ? 'now' : ''}`} />
        ))}
      </div>

      <div
        className="log"
        ref={logRef}
        onClick={() => inputRef.current?.focus({ preventScroll: true })}
      >
        {lines.map(renderLine)}
        {busy ? <div className="ln ln-dim cursor-line">▌</div> : null}
      </div>

      <div className="chips" role="toolbar" aria-label="명령어 칩">
        {chips.map((chip) => (
          <button
            type="button"
            key={chip.label}
            className="chip"
            onClick={() => onChip(chip)}
            disabled={busy}
          >
            {chip.label}
          </button>
        ))}
      </div>

      <form
        className={`input-row ${hintFlash ? 'hint-flash' : ''}`}
        onSubmit={(e) => {
          e.preventDefault();
          submit(input);
        }}
      >
        <span className="input-prompt">{busy ? '···' : '❯'}</span>
        <input
          ref={inputRef}
          className="term-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={busy ? 'processing…' : '명령 입력 또는 위 칩을 탭'}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="send"
          inputMode="text"
          disabled={busy}
          aria-label="터미널 명령 입력"
        />
        <button type="submit" className="send-btn" disabled={busy || !input.trim()} aria-label="실행">
          RUN
        </button>
      </form>

      {flash ? <div className="flash">{flash}</div> : null}
    </div>
  );
}
