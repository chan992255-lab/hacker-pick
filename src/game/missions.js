// HackerPick — mission definitions & command router.
// All targets, hosts and data are fictional. Nothing here touches a real network.

export const B64_KEY = 'U0hBRE9XR0FURV9LRVlfOTk4MQ==';
export const B64_FLAG = 'RkxBR3toNGNrM3JfcDFja19mMXIzdzRsbF9kMHdufQ==';
export const PLAIN_KEY = 'SHADOWGATE_KEY_9981';
export const PLAIN_FLAG = 'FLAG{h4ck3r_p1ck_f1r3w4ll_d0wn}';
export const PIN = '7148';

export const STAGES = [
  {
    id: 1,
    code: 'RECON',
    title: '타겟 스캔',
    objective: '10.13.37.42 서버에서 열린 포트를 찾아 접속하라.',
    commands: [
      ['scan', '타겟 서브넷의 열린 포트 스캔'],
      ['connect <port>', '열린 포트로 접속'],
      ['ls', '현재 디렉터리'],
      ['hint', '힌트 보기 (기록에 남음)'],
    ],
  },
  {
    id: 2,
    code: 'SOURCE',
    title: '숨은 키 추출',
    objective: '소스와 쿠키를 뒤져 백업 키를 찾고, base64를 decode 하라.',
    commands: [
      ['inspect', '페이지 소스 · 헤더 · 쿠키 열람'],
      ['ls', '파일 목록'],
      ['cat <file>', '파일 내용 보기'],
      ['decode <base64>', 'base64 문자열 해독'],
      ['hint', '힌트 보기'],
    ],
  },
  {
    id: 3,
    code: 'CIPHER',
    title: 'MFA 게이트',
    objective: '숫자 시저 암호를 풀어 4자리 관리자 PIN을 입력하라.',
    commands: [
      ['ls', '파일 목록'],
      ['cat <file>', '파일 내용 보기'],
      ['caesar <숫자> <이동>', '시저 암호 해독 (숫자·영문)'],
      ['pin <4자리>', 'PIN 입력'],
      ['hint', '힌트 보기'],
    ],
  },
  {
    id: 4,
    code: 'INJECT',
    title: 'SQL 우회',
    objective: '관리자 로그인 폼을 SQL 인젝션으로 통과하라.',
    commands: [
      ['login', '로그인 폼 보기 / 제출'],
      ['user <name>', '아이디 입력'],
      ['pass <pw>', '비밀번호 입력'],
      ['hint', '힌트 보기'],
    ],
  },
  {
    id: 5,
    code: 'FIREWALL',
    title: '최종 방화벽',
    objective: '마지막 방화벽을 우회하고 FLAG를 탈취하라.',
    commands: [
      ['ls', '파일 목록'],
      ['cat <file>', '파일 내용 보기'],
      ['exploit --loopback', '방화벽 우회 공격 실행'],
      ['decode <base64>', 'base64 문자열 해독'],
      ['hint', '힌트 보기'],
    ],
  },
];

export const INITIAL_STATE = {
  stage: 1,
  hints: 0,
  startedAt: 0,
  solved: {
    scan: false,
    connect: false,
    inspect: false,
    key: false,
    cipher: false,
    pin: false,
    sqli: false,
    firewall: false,
    flag: false,
  },
  form: { user: '', pass: '', passRaw: '' },
  scanCount: 0,
  pinTries: 0,
};

const HINTS = {
  1: 'scan 으로 열린 포트를 찾아. 접속은 connect 8081.',
  2: "inspect 로 소스를 보고 ls → cat keys.enc. 나온 base64 를 decode U0hBRE9XR0FURV9LRVlfOTk4MQ== 처럼 풀면 돼.",
  3: '4815 의 각 자리에서 7을 빼면 돼. 0보다 작아지면 10을 더해. → caesar 4815 -7',
  4: "비밀번호에 ' OR 1=1 -- 를 넣으면 WHERE 조건이 항상 참이 돼. pass ' OR 1=1 -- 후 login.",
  5: '방화벽은 loopback(127.0.0.1)에서 오는 9443만 통과시켜. exploit --loopback 로 그 길을 써.',
};

const line = (k, t) => ({ k, t });

function out(...rows) {
  return rows.map((r) => (Array.isArray(r) ? line(r[0], r[1]) : line('out', r)));
}

function helpText(stage) {
  const s = STAGES[stage - 1];
  const rows = [
    line('dim', `── MISSION 0${s.id} · ${s.code} / ${s.title} ─────────────────`),
    line('out', s.objective),
    line('dim', ''),
    line('dim', '사용 가능한 명령'),
  ];
  for (const [cmd, desc] of s.commands) {
    rows.push(line('cmdline', `  ${cmd.padEnd(24, ' ')}${desc}`));
  }
  rows.push(line('cmdline', `  ${'clear'.padEnd(24, ' ')}화면 지우기`));
  rows.push(line('cmdline', `  ${'restart'.padEnd(24, ' ')}미션 처음부터`));
  return rows;
}

function scanOutput(n) {
  return [
    line('dim', '[*] target 10.13.37.0/24 — stealth SYN sweep'),
    line('dim', '[*] 254 hosts .............................. done'),
    line('out', ''),
    line('dim', 'HOST            PORT    STATE      SERVICE'),
    line('dim', '10.13.37.42     22      closed     ssh'),
    line('ok', '10.13.37.42     8081    OPEN       shadowgate-admin'),
    line('dim', '10.13.37.42     3306    filtered   mysql'),
    line('out', ''),
    line('warn', '[!] 열린 포트 1개 발견 — 8081'),
    line('dim', n > 1 ? '[i] 같은 결과야. connect 8081.' : '[i] connect <port> 로 접속하라.'),
  ];
}

function stageClear(extra = []) {
  return [
    line('dim', '──────────────────────────────────────'),
    line('ok', '[✓] STAGE CLEAR'),
    ...extra,
  ];
}

function caesar(text, shift) {
  const n = ((shift % 10) + 10) % 10;
  const L = ((shift % 26) + 26) % 26;
  return text
    .split('')
    .map((ch) => {
      if (ch >= '0' && ch <= '9') return String((Number(ch) + n) % 10);
      if (ch >= 'a' && ch <= 'z') return String.fromCharCode(((ch.charCodeAt(0) - 97 + L) % 26) + 97);
      if (ch >= 'A' && ch <= 'Z') return String.fromCharCode(((ch.charCodeAt(0) - 65 + L) % 26) + 65);
      return ch;
    })
    .join('');
}

function tryDecode(arg) {
  try {
    const clean = arg.replace(/\s+/g, '');
    if (!/^[A-Za-z0-9+/=]+$/.test(clean) || clean.length % 4 !== 0) return null;
    const txt = decodeURIComponent(
      Array.prototype.map
        .call(atob(clean), (c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join(''),
    );
    return txt;
  } catch {
    return null;
  }
}

// Run one command. Returns { lines, state } where state may be the same object.
export function runCommand(prev, raw) {
  const input = raw.trim();
  const st = { ...prev, solved: { ...prev.solved }, form: { ...prev.form } };
  const lower = input.toLowerCase();
  const [cmd, ...rest] = input.split(/\s+/);
  const c = (cmd || '').toLowerCase();
  const arg = rest.join(' ');
  const stage = st.stage;

  if (!input) return { lines: [], state: prev };

  if (c === 'help' || c === '?') return { lines: helpText(stage), state: prev };

  if (c === 'clear' || c === 'cls') return { lines: [{ k: 'clr', t: '' }], state: prev };

  if (c === 'restart') return { lines: [{ k: 'restart', t: '' }], state: prev };

  if (c === 'sudo') {
    return {
      lines: out(
        line('err', 'sudo: this incident has been logged. nice try, though.'),
      ),
      state: prev,
    };
  }

  if (c === 'history') {
    return { lines: out(line('dim', 'history 는 이 게임에 없다. 기억으로 가자.')), state: prev };
  }

  if (c === 'hint' || c === 'clue') {
    st.hints = prev.hints + 1;
    return {
      lines: [
        line('hint', `[?] HINT ${st.hints}`),
        line('hint', HINTS[stage]),
        line('dim', '   (힌트를 쓰면 최고 랭크가 A 로 제한돼)'),
      ],
      state: st,
    };
  }

  // ── universal noise commands ──────────────────────────────────────────
  if (c === 'ls' && (stage === 1 || stage === 4)) {
    if (stage === 1) {
      return {
        lines: out(
          'total 3',
          line('dim', 'drwxr-xr-x  scan.log'),
          line('dim', 'drwxr-xr-x  targets.txt'),
          line('dim', 'dr-xr-xr-x  shell'),
        ),
        state: prev,
      };
    }
    return { lines: out(line('dim', 'admin/  index.php  login.php  shadowgate.db')), state: prev };
  }

  if (c === 'whoami') {
    return { lines: out(line('ok', 'guest@shadowgate  (uid=1000, no shell)')), state: prev };
  }

  // ══ STAGE 1 ══════════════════════════════════════════════════════════
  if (stage === 1) {
    if (c === 'scan' || c === 'nmap') {
      st.scanCount = prev.scanCount + 1;
      st.solved.scan = true;
      return { lines: scanOutput(st.scanCount), state: st };
    }
    if (c === 'connect' || c === 'ssh' || c === 'nc') {
      const port = (arg.match(/\d+/) || [])[0];
      if (port === '8081') {
        if (st.solved.connect) {
          return {
            lines: out(line('dim', '[i] 이미 연결돼 있다. 다음 단계로 가자.')),
            state: prev,
          };
        }
        st.solved.connect = true;
        return {
          lines: [
            line('dim', '[+] TCP 10.13.37.42:8081 — 3-way handshake OK'),
            line('out', ''),
            line('ok', 'SHADOWGATE ADMIN CONSOLE  v2.7'),
            line('dim', '> guest access only. some keys are hidden in plain sight.'),
            line('dim', '> try: inspect'),
            ...stageClear([line('ok', '[KEY] N3ON')]),
            { k: 'stage', t: '2' },
          ],
          state: st,
        };
      }
      if (!port) {
        return { lines: out(line('err', 'usage: connect <port>')), state: prev };
      }
      return {
        lines: out(
          line('err', `[x] connect ${port}: connection refused`),
          line('dim', '    힌트: scan 결과의 OPEN 포트만 열려 있다.'),
        ),
        state: prev,
      };
    }
    return { lines: unknown(input, stage), state: prev };
  }

  // ══ STAGE 2 ══════════════════════════════════════════════════════════
  if (stage === 2) {
    if (c === 'inspect' || c === 'view-source') {
      st.solved.inspect = true;
      return {
        lines: [
          line('dim', 'GET /admin HTTP/1.1'),
          line('dim', 'Host: 10.13.37.42:8081'),
          line('dim', 'Cookie: sid=c2lkPWV5SmhaRzFwYmlJNlptRnNjMlVzSW5KdmJHVWlPaUpuZFdWemRDSjk='),
          line('out', ''),
          line('dim', '<!-- TODO: remove before prod -->'),
          line('warn', '<!-- backup access key stored in keys.enc (base64) -->'),
          line('dim', '<meta name="generator" content="shadowgate 2.7">'),
          line('out', ''),
          line('dim', '[i] 다음: ls → cat keys.enc → decode'),
        ],
        state: st,
      };
    }
    if (c === 'ls' || c === 'dir') {
      return {
        lines: [
          line('dim', 'total 4'),
          line('dim', '-rw-r--r--  1 www-data   admin.bak'),
          line('dim', '-rw-r-----  1 www-data   cookie.txt'),
          line('warn', '-rw-r--r--  1 www-data   keys.enc'),
          line('dim', 'drwxr-xr-x  2 www-data   index.php'),
        ],
        state: prev,
      };
    }
    if (c === 'cat' || c === 'less' || c === 'type') {
      const f = arg.toLowerCase().replace(/^\.\//, '');
      if (!f) return { lines: out(line('err', 'usage: cat <file>')), state: prev };
      if (f === 'keys.enc') {
        return {
          lines: [
            line('warn', B64_KEY),
            line('dim', '[!] base64 로 인코딩된 백업 키. decode 로 풀어라.'),
          ],
          state: prev,
        };
      }
      if (f === 'cookie.txt') {
        const dec = tryDecode('c2lkPWV5SmhaRzFwYmlJNlptRnNjMlVzSW5KdmJHVWlPaUpuZFdWemRDSjk=');
        return {
          lines: [
            line('out', 'sid=c2lkPWV5SmhaRzFwYmlJNlptRnNjMlVzSW5KdmJHVWlPaUpuZFdWemRDSjk='),
            line('dim', `[i] decode 하면 → ${dec || '(invalid)'}`),
            line('dim', '[i] 게스트 세션이야. 키가 아니다.'),
          ],
          state: prev,
        };
      }
      if (f === 'admin.bak') {
        return {
          lines: [
            line('dim', '$2y$10$QmFja3VwLWFkbWluLXBhZ2Utbm90LXVzZWZ1bA'),
            line('dim', '[i] 해시처럼 보이지만 이건 그냥 백업 파일 이름이다.'),
          ],
          state: prev,
        };
      }
      return { lines: out(line('err', `cat: ${arg}: no such file`)), state: prev };
    }
    if (c === 'decode' || c === 'base64') {
      if (!arg) return { lines: out(line('err', 'usage: decode <base64>')), state: prev };
      const txt = tryDecode(arg);
      if (!txt) {
        return {
          lines: out(
            line('err', 'decode: invalid base64 input'),
            line('dim', '       문자열을 그대로 복사했는지 확인해봐.'),
          ),
          state: prev,
        };
      }
      if (txt === PLAIN_KEY) {
        st.solved.key = true;
        return {
          lines: [
            line('ok', `[+] decoded: ${txt}`),
            line('dim', '[+] 관리자 백업 키 확인'),
            ...stageClear([line('ok', '[KEY] SHADOWGATE_KEY_9981')]),
            { k: 'stage', t: '3' },
          ],
          state: st,
        };
      }
      return {
        lines: [
          line('out', `[+] decoded: ${txt}`),
          line('err', '[x] 이 값으로는 다음 문이 열리지 않는다. keys.enc 를 봐.'),
        ],
        state: prev,
      };
    }
    return { lines: unknown(input, stage), state: prev };
  }

  // ══ STAGE 3 ══════════════════════════════════════════════════════════
  if (stage === 3) {
    if (c === 'ls') {
      return {
        lines: [
          line('dim', 'total 2'),
          line('warn', '-rw-r--r--  1 root   mfa.log'),
          line('dim', '-rw-r--r--  1 root   note.txt'),
        ],
        state: prev,
      };
    }
    if (c === 'cat' || c === 'less') {
      const f = arg.toLowerCase();
      if (f === 'mfa.log' || f === 'mf.log') {
        return {
          lines: [
            line('dim', '[03:12:07] gate:mfa  armed — 4 digit pin required'),
            line('warn', '[03:12:19] cipher=4815   offset=+7'),
            line('dim', '[03:12:20] # digits wrap 9 -> 0'),
            line('dim', '[03:12:31] gate:mfa  waiting for operator'),
          ],
          state: prev,
        };
      }
      if (f === 'note.txt') {
        return {
          lines: [
            line('dim', '"키를 만들 때 숫자도 7칸 밀었다."'),
            line('dim', '"되돌리려면 반대로 밀면 된다."'),
          ],
          state: prev,
        };
      }
      return { lines: out(line('err', `cat: ${arg}: no such file`)), state: prev };
    }
    if (c === 'caesar' || c === 'rot' || c === 'shift') {
      const m = arg.match(/^(\S+)\s+(-?\d+)$/);
      if (!m) return { lines: out(line('err', 'usage: caesar <숫자나 문자> <이동값>')), state: prev };
      const res = caesar(m[1], Number(m[2]));
      return {
        lines: [
          line('out', `${m[1]}  --shift ${m[2]}-->  ${res}`),
          line('dim', '[i] 숫자 시저는 10으로 순환해. pin <4자리> 로 넣어봐.'),
        ],
        state: prev,
      };
    }
    if (c === 'pin' || c === 'auth') {
      const p = (arg.match(/\d{4}/) || [])[0];
      if (!p) return { lines: out(line('err', 'usage: pin <4자리>')), state: prev };
      if (p === PIN) {
        if (st.solved.pin) return { lines: out(line('dim', '[i] 이미 통과했다.')), state: prev };
        st.solved.pin = true;
        return {
          lines: [
            line('ok', '[+] pin accepted'),
            line('dim', '[*] mfa gate disarmed'),
            line('dim', '[*] operator session elevated → root'),
            ...stageClear([line('ok', '[KEY] ROOT_SHELL')]),
            { k: 'stage', t: '4' },
          ],
          state: st,
        };
      }
      st.pinTries = prev.pinTries + 1;
      return {
        lines: out(
          line('err', `[x] PIN rejected: ${p}`),
          line('dim', `    시도 ${st.pinTries}회. 로그의 cipher 를 반대로 밀어봐.`),
        ),
        state: st,
      };
    }
    return { lines: unknown(input, stage), state: prev };
  }

  // ══ STAGE 4 ══════════════════════════════════════════════════════════
  if (stage === 4) {
    const formView = () => [
      line('dim', '┌── SHADOWGATE LOGIN ──────────────────┐'),
      line('out', `│  username: ${st.form.user || '________'}`),
      line('out', `│  password: ${st.form.pass ? '*'.repeat(Math.min(st.form.pass.length, 14)) : '________'}`),
      line('dim', '└──────────────────────────────────────┘'),
      line('dim', '[i] user <name> · pass <pw> · login 으로 제출'),
    ];

    if (c === 'login') {

      if (!arg) {
        if (!st.form.user && !st.form.pass) {
          return {
            lines: [
              line('dim', '[*] POST /login — 세션 없음. 폼을 열었다.'),
              ...formView(),
              line('dim', '[i] 힌트: 이 폼은 사용자 입력을 그대로 SQL 에 붙인다.'),
            ],
            state: st,
          };
        }
        // submit
        const raw = `${st.form.user} ${st.form.passRaw}`;
        if (/or\s+1\s*=\s*1/i.test(raw) || /'\s*or\s*'/i.test(raw)) {
          st.solved.sqli = true;
          return {
            lines: [
              line('dim', `SELECT * FROM users WHERE user='${st.form.user}' AND pass='${st.form.passRaw}'`),
              line('ok', '[+] query returned 1 row → role=root'),
              line('dim', '[*] session cookie issued: sid=admin%3Dtrue'),
              line('dim', '[*] panel unlocked'),
              ...stageClear([line('ok', '[KEY] ADMIN_SESSION')]),
              { k: 'stage', t: '5' },
            ],
            state: st,
          };
        }
        return {
          lines: [
            line('err', '[x] 401 unauthorized — 0 rows'),
            line('dim', "    WHERE 조건이 항상 참이 되게 만들어봐."),
            ...formView(),
          ],
          state: prev,
        };
      }
      // login <user> <pass...>
      const first = arg.split(/\s+/)[0];
      const passPart = arg.slice(first.length).trim();
      if (/or\s+1\s*=\s*1/i.test(arg)) {
        st.solved.sqli = true;
        return {
          lines: [
            line('dim', `SELECT * FROM users WHERE user='${first}' AND pass='${passPart}'`),
            line('ok', '[+] query returned 1 row → role=root'),
            line('dim', '[*] panel unlocked'),
            ...stageClear([line('ok', '[KEY] ADMIN_SESSION')]),
            { k: 'stage', t: '5' },
          ],
          state: st,
        };
      }
      return {
        lines: out(line('err', '[x] 401 unauthorized'), line('dim', '    username/password 로그인 실패.')),
        state: prev,
      };
    }

    if (c === 'user' || c === 'username') {
      if (!arg) return { lines: out(line('err', 'usage: user <name>')), state: prev };
      st.form.user = arg;
      return { lines: [...formView()], state: st };
    }

    if (c === 'pass' || c === 'password' || c === 'pw') {
      if (!arg) return { lines: out(line('err', "usage: pass <pw>  예: pass ' OR 1=1 --")), state: prev };
      st.form.pass = arg;
      st.form.passRaw = arg;
      return { lines: [...formView(), line('dim', '[i] login 으로 제출.')], state: st };
    }

    if (c === 'cat' && /login|admin/.test(arg.toLowerCase())) {
      return {
        lines: [
          line('dim', "if ($user && $pass) {"),
          line('dim', "  $q = \"SELECT * FROM users WHERE user='$user' AND pass='$pass'\";"),
          line('dim', '  $row = mysqli_query($db, $q);'),
          line('dim', '}'),
          line('warn', '// 입력값을 그대로 붙인다. 이스케이프 없음.'),
        ],
        state: prev,
      };
    }

    return { lines: unknown(input, stage), state: prev };
  }

  // ══ STAGE 5 ══════════════════════════════════════════════════════════
  if (stage === 5) {
    if (c === 'ls') {
      return {
        lines: [
          line('dim', 'total 3'),
          line('warn', '-rw-r--r--  1 root   firewall.acl'),
          line('dim', '-rwxr-xr-x  1 root   exploit.bin'),
          line('warn', '-rw-------  1 root   flag.enc'),
        ],
        state: prev,
      };
    }
    if (c === 'cat') {
      const f = arg.toLowerCase();
      if (f === 'firewall.acl' || f === 'acl') {
        return {
          lines: [
            line('dim', '# SHADOWGATE EDGE FIREWALL — last line of defense'),
            line('err', 'DENY  tcp any -> 9443'),
            line('err', 'DENY  tcp any -> 443'),
            line('ok', 'ALLOW tcp loopback -> 9443     # local health check'),
            line('dim', ''),
            line('dim', '[i] 외부에서는 9443 이 막혀 있다. loopback 만 통과.'),
          ],
          state: prev,
        };
      }
      if (f === 'flag.enc') {
        return {
          lines: [
            line('warn', B64_FLAG),
            line('dim', '[!] 암호화된 FLAG. decode 로 열어라.'),
          ],
          state: prev,
        };
      }
      if (f === 'exploit.bin') {
        return { lines: out(line('dim', 'ELF 64-bit LSB executable — usage: exploit --loopback')), state: prev };
      }
      return { lines: out(line('err', `cat: ${arg}: no such file`)), state: prev };
    }
    if (c === 'exploit' || c === 'bypass' || c === 'run') {
      if (!/loopback|local|127/.test(arg.toLowerCase())) {
        return {
          lines: [
            line('err', '[x] exploit: source 10.13.37.9:51322 blocked by ACL (9443)'),
            line('dim', '    방화벽 룰을 다시 읽어봐. (cat firewall.acl)'),
          ],
          state: prev,
        };
      }
      if (st.solved.firewall) {
        return { lines: out(line('dim', '[i] 방화벽은 이미 내려갔다. cat flag.enc → decode.')), state: prev };
      }
      st.solved.firewall = true;
      return {
        lines: [
          line('dim', '[*] binding source 127.0.0.1:9443'),
          line('dim', '[*] crafting invalid state packet ........'),
          { k: 'proc', t: 'injecting payload' },
          line('dim', '[*] ACL match: loopback → ALLOW'),
          line('ok', '[+] firewall rule bypassed'),
          line('ok', '[+] remote 9443 is now ours'),
          line('warn', '[!] root keychain is encrypted — flag.enc'),
          line('dim', '[i] cat flag.enc → decode <값>'),
        ],
        state: st,
      };
    }
    if (c === 'decode' || c === 'base64') {
      if (!arg) return { lines: out(line('err', 'usage: decode <base64>')), state: prev };
      const txt = tryDecode(arg);
      if (!txt) return { lines: out(line('err', 'decode: invalid base64 input')), state: prev };
      if (txt === PLAIN_FLAG) {
        st.solved.flag = true;
        return {
          lines: [
            line('ok', `[+] ${txt}`),
            line('dim', '[*] trace wiped. session closed.'),
            { k: 'finish', t: txt },
          ],
          state: st,
        };
      }
      return { lines: out(line('out', `[+] decoded: ${txt}`)), state: prev };
    }
    return { lines: unknown(input, stage), state: prev };
  }

  return { lines: unknown(input, stage), state: prev };
}

function unknown(input, stage) {
  return [
    line('err', `command not found: ${input}`),
    line('dim', 'help 를 입력하면 이 단계에서 쓸 수 있는 명령이 나온다.'),
  ];
}

export function rankOf({ ms, hints }) {
  if (hints === 0 && ms <= 7 * 60 * 1000) return 'S';
  if (hints <= 2 && ms <= 15 * 60 * 1000) return 'A';
  return 'B';
}

export function fmtTime(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = String(Math.floor(total / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export const chipSets = {
  1: [
    { label: 'help', run: 'help' },
    { label: 'scan', run: 'scan' },
    { label: 'connect 8081', run: 'connect 8081' },
    { label: 'ls', run: 'ls' },
    { label: 'hint', run: 'hint' },
  ],
  2: [
    { label: 'help', run: 'help' },
    { label: 'inspect', run: 'inspect' },
    { label: 'ls', run: 'ls' },
    { label: 'cat keys.enc', run: 'cat keys.enc' },
    { label: 'decode ', insert: 'decode ' },
    { label: 'hint', run: 'hint' },
  ],
  3: [
    { label: 'help', run: 'help' },
    { label: 'ls', run: 'ls' },
    { label: 'cat mfa.log', run: 'cat mfa.log' },
    { label: 'caesar ', insert: 'caesar ' },
    { label: 'pin ', insert: 'pin ' },
    { label: 'hint', run: 'hint' },
  ],
  4: [
    { label: 'help', run: 'help' },
    { label: 'login', run: 'login' },
    { label: 'user ', insert: 'user ' },
    { label: 'pass ', insert: 'pass ' },
    { label: 'hint', run: 'hint' },
  ],
  5: [
    { label: 'help', run: 'help' },
    { label: 'ls', run: 'ls' },
    { label: 'cat firewall.acl', run: 'cat firewall.acl' },
    { label: 'exploit --loopback', run: 'exploit --loopback' },
    { label: 'cat flag.enc', run: 'cat flag.enc' },
    { label: 'decode ', insert: 'decode ' },
    { label: 'hint', run: 'hint' },
  ],
};
