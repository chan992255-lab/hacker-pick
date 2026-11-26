import { useCallback, useEffect, useState } from 'react';
import Terminal from './components/Terminal';
import MovieMode from './components/MovieMode';
import { fmtTime, rankOf } from './game/missions';
import { setSoundEnabled, sfx, unlockAudio } from './audio';

const RECORD_KEY = 'hackerpick:v1';

function loadRecord() {
  try {
    const raw = localStorage.getItem(RECORD_KEY);
    if (!raw) return { clears: 0, bestRank: null, bestMs: null };
    const p = JSON.parse(raw);
    return {
      clears: Number(p.clears) || 0,
      bestRank: p.bestRank || null,
      bestMs: typeof p.bestMs === 'number' ? p.bestMs : null,
    };
  } catch {
    return { clears: 0, bestRank: null, bestMs: null };
  }
}

const RANK_ORDER = { S: 3, A: 2, B: 1 };

function saveClear(result) {
  const rec = loadRecord();
  const rank = rankOf(result);
  const better = !rec.bestRank || RANK_ORDER[rank] > RANK_ORDER[rec.bestRank];
  const next = {
    clears: rec.clears + 1,
    bestRank: better ? rank : rec.bestRank,
    bestMs: rec.bestMs == null ? result.ms : Math.min(rec.bestMs, result.ms),
  };
  try {
    localStorage.setItem(RECORD_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
  return next;
}

export default function App() {
  const [screen, setScreen] = useState('landing'); // landing | mission | movie | result
  const [result, setResult] = useState(null);
  const [record, setRecord] = useState({ clears: 0, bestRank: null, bestMs: null });
  const [soundOn, setSoundOn] = useState(true);
  const [runKey, setRunKey] = useState(0);

  useEffect(() => {
    setRecord(loadRecord());
  }, []);

  useEffect(() => {
    setSoundEnabled(soundOn);
  }, [soundOn]);

  const startMission = () => {
    unlockAudio();
    setRunKey((k) => k + 1);
    setScreen('mission');
  };

  const onFinish = useCallback((res) => {
    const rank = rankOf(res);
    const next = saveClear(res);
    setRecord(next);
    setResult({ ...res, rank });
    setScreen('result');
  }, []);

  const headerMode = screen === 'movie' ? 'MOVIE' : screen === 'mission' ? 'MISSION' : 'IDLE';

  return (
    <div className="app crt">
      <div className="scanbar" aria-hidden="true" />

      <header className="hdr">
        <button
          type="button"
          className="brand"
          onClick={() => setScreen('landing')}
          aria-label="홈으로"
        >
          <span className="brand-mark">&gt;_</span>
          <span className="brand-name">
            HACKER<span>PICK</span>
          </span>
        </button>
        <div className="hdr-right">
          <span className="mode-tag">{headerMode}</span>
          <button
            type="button"
            className={`icon-btn ${soundOn ? 'on' : ''}`}
            onClick={() => {
              const v = !soundOn;
              setSoundOn(v);
              if (v) {
                unlockAudio();
                sfx('ok');
              }
            }}
            aria-label={soundOn ? '소리 끄기' : '소리 켜기'}
          >
            {soundOn ? '🔊' : '🔇'}
          </button>
        </div>
      </header>

      {screen === 'landing' && (
        <main className="screen landing">
          <div className="hero">
            <div className="hero-glitch" data-text="HACKERPICK">
              HACKERPICK
            </div>
            <p className="hero-sub">
              영화 속 해커가 되어보는
              <br />
              <b>터미널 퍼즐 게임</b>
            </p>
            <div className="hero-line" aria-hidden="true">
              ──────────────────────────
            </div>
          </div>

          <div className="modes">
            <button type="button" className="mode-card" onClick={startMission}>
              <span className="mode-ico">🕵️</span>
              <span className="mode-body">
                <span className="mode-title">
                  MISSION MODE <em>5단계</em>
                </span>
                <span className="mode-desc">
                  포트 스캔 → 소스 추출 → 암호 해독 → SQL 우회 → 방화벽
                </span>
                <span className="mode-chips">
                  <i>scan</i>
                  <i>decode</i>
                  <i>pin</i>
                  <i>FLAG</i>
                </span>
              </span>
              <span className="mode-go">▶</span>
            </button>

            <button type="button" className="mode-card cyan" onClick={() => setScreen('movie')}>
              <span className="mode-ico">⌨️</span>
              <span className="mode-body">
                <span className="mode-title">
                  MOVIE HACKER <em>프리스타일</em>
                </span>
                <span className="mode-desc">
                  화면을 탭할 때마다 코드가 폭풍처럼 쏟아지고 방화벽이 뚫린다
                </span>
                <span className="mode-chips">
                  <i>tap</i>
                  <i>code rain</i>
                  <i>ACCESS GRANTED</i>
                </span>
              </span>
              <span className="mode-go">▶</span>
            </button>
          </div>

          <div className="preview" aria-hidden="true">
            <div className="prev-head">
              <span className="prev-dot" /> SAMPLE SESSION
            </div>
            <pre className="prev-body">
{`operator@shadowgate:~$ scan
HOST            PORT   STATE   SERVICE
10.13.37.42     8081   OPEN    shadowgate-admin
operator@shadowgate:~$ connect 8081
[✓] STAGE CLEAR — KEY: N3ON`}
            </pre>
            <div className="prev-foot">5 STAGES · RANK S/A/B · OFFLINE OK</div>
          </div>

          <div className="record">
            {record.clears > 0 ? (
              <>
                <span className="rec-item">
                  CLEARED <b>{record.clears}</b>
                </span>
                <span className="rec-sep">·</span>
                <span className="rec-item">
                  BEST RANK <b className={`rank-${record.bestRank}`}>{record.bestRank}</b>
                </span>
                <span className="rec-sep">·</span>
                <span className="rec-item">
                  FASTEST <b>{record.bestMs != null ? fmtTime(record.bestMs) : '--'}</b>
                </span>
              </>
            ) : (
              <span className="rec-empty">아직 클리어 기록이 없다. 첫 FLAG를 따보자.</span>
            )}
          </div>

          <div className="tips">
            <p>
              <span className="tip-k">TIP</span> 명령어는 직접 쳐도 되고, 입력창 위 칩을 탭해도 된다.
            </p>
            <p>
              <span className="tip-k">PWA</span> 공유 → 홈 화면에 추가하면 앱처럼 전체 화면으로 실행된다.
            </p>
            <p className="disclaimer">모든 서버·데이터는 가상이며, 실제 해킹 기능은 없다.</p>
          </div>
        </main>
      )}

      {screen === 'mission' && <Terminal key={runKey} onFinish={onFinish} soundOn={soundOn} />}

      {screen === 'movie' && <MovieMode soundOn={soundOn} />}

      {screen === 'result' && result && (
        <main className="screen result">
          <p className="res-kicker">MISSION COMPLETE</p>
          <div className={`res-rank rank-${result.rank}`}>{result.rank}</div>
          <p className="res-ranklabel">RANK {result.rank}</p>

          <div className="res-stats">
            <div>
              <span className="rs-k">TIME</span>
              <span className="rs-v">{fmtTime(result.ms)}</span>
            </div>
            <div>
              <span className="rs-k">HINTS</span>
              <span className="rs-v">{result.hints}</span>
            </div>
            <div>
              <span className="rs-k">CLEARS</span>
              <span className="rs-v">{record.clears}</span>
            </div>
          </div>

          <div className="flag-box">
            <span className="flag-label">FLAG CAPTURED</span>
            <code>{result.flag}</code>
            <button
              type="button"
              className="copy-btn"
              onClick={() => {
                try {
                  navigator.clipboard?.writeText(result.flag);
                  sfx('ok');
                } catch {
                  /* ignore */
                }
              }}
            >
              복사
            </button>
          </div>

          <p className="res-note">
            {result.rank === 'S'
              ? '완벽하다. 힌트 없이 7분 안에 뚫었다.'
              : result.rank === 'A'
                ? '좋다. 힌트 없이 시간을 줄이면 S 랭크다.'
                : '클리어 성공. 힌트 없이 다시 도전하면 랭크가 올라간다.'}
          </p>

          <div className="res-actions">
            <button type="button" className="big-btn" onClick={startMission}>
              다시 도전
            </button>
            <button type="button" className="big-btn ghost" onClick={() => setScreen('movie')}>
              영화 해커 모드
            </button>
            <button type="button" className="text-btn" onClick={() => setScreen('landing')}>
              메인으로
            </button>
          </div>
        </main>
      )}
    </div>
  );
}
