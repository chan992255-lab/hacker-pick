# HACKERPICK — 해커 터미널 퍼즐

영화 속 해커가 되어보는 터미널 게임. 모든 서버·데이터는 가상이며 실제 해킹 기능은 없습니다.

**라이브:** https://hacker-pick.vercel.app

## 모드

| 모드 | 내용 |
| --- | --- |
| 🕵️ 미션 모드 | 5단계 합법 퍼즐 — 포트 스캔 → Base64 키 추출 → 숫자 시저 암호(MFA PIN) → SQL 인젝션 우회 → 방화벽 우회 + `FLAG` 탈취 |
| ⌨️ 영화 해커 모드 | 화면을 탭할 때마다 코드가 쏟아지고 진행률 게이지가 차오르는 프리스타일 연출, 100%에서 `ACCESS GRANTED` |

미션을 힌트 없이 빠르게 끝내면 S 랭크, 힌트를 쓰면 A/B로 내려갑니다. 클리어 기록은 브라우저에 저장됩니다.

## 모바일

- 390×844 기준으로 설계된 세로 터미널 화면, CRT 스캔라인, 네온 그린/시안 UI
- 긴 명령어를 치기 번거로운 폰을 위해 입력창 위에 **원터치 명령어 칩**(`help`, `scan`, `cat keys.enc`, `exploit --loopback` 등) 배치 — 직접 타이핑해도 동작
- PWA 매니페스트·아이콘 포함, iOS Safari에서 공유 → 홈 화면에 추가 시 전체 화면 실행

## 개발

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # dist/
npm run preview  # http://localhost:4173
```

React 18 + Vite 5, 외부 라이브러리·서버 없이 프론트엔드만으로 동작합니다. 사운드는 Web Audio로 합성합니다.

## 구조

```
src/
  App.jsx                 화면 전환(랜딩·미션·결과·영화 모드)과 클리어 기록
  components/Terminal.jsx 미션 터미널 UI·명령 입력·로그 타이핑 연출
  components/MovieMode.jsx 영화 해커 모드(매트릭스 레인·게이지·ACCESS GRANTED)
  game/missions.js        스테이지 정의·명령 라우터·랭크 계산
  audio.js                WebAudio 효과음
  styles.css
```

## 배포

`main` 브랜치에 푸시하면 Vercel이 자동으로 프로덕션 배포합니다.

## 라이선스

개인 프로젝트입니다. 코드 열람은 자유이나 재배포·상업적 사용은 문의해 주세요.
