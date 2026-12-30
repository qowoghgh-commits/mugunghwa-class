# 무궁화 교실 — 실시간 「무궁화 꽃이 피었습니다」

선생님이 방을 만들고 맵을 고르면, 학생들이 방 번호로 들어와 함께 하는 3D 게임이에요.

- `index.html` 학생 화면 (방 번호 + 이름 입력)
- `host.html` 선생님 화면 (방 만들기, 맵·규칙 설정, 시작, 결과)
- `js/engine.js` 3D 세상의 바탕(화면, 움직임, 효과음)
- `js/characters.js` 학생 캐릭터와 술래, `js/scenery.js` 배경·장애물·아이템
- `js/tricks.js` 난이도(한 번 노래할 때 빠르기가 바뀌는 횟수)와 술래 속임수, `js/hazards.js` 맵마다 움직이는 방해물
- `js/voice.js` 여러 사람의 술래 목소리 녹음 (녹음은 선생님 컴퓨터에만 저장돼요)
- `js/records.js` 지난 순위 기록 (선생님 컴퓨터의 브라우저에만 저장, CSV로 받기)
- `js/host.js` 선생님 화면 동작, `js/play.js` 학생 화면 동작
- `js/config.js` Firebase 연결 설정 ← **처음 한 번 채워야 해요**
- `database.rules.json` Firebase 보안 규칙

## 1. Firebase 준비 (한 번만)

> **끝났어요.** Firebase 프로젝트 `class-board-test`의 Realtime Database를 써요. 이 프로젝트는 다른 앱과 함께 쓰니, Firestore 규칙은 바꾸지 마세요. 아래는 다른 프로젝트로 옮길 때만 필요해요.

1. <https://console.firebase.google.com> → **프로젝트 추가** (애널리틱스는 꺼도 돼요)
2. **빌드 → Authentication → 시작하기 → 로그인 방법 → 익명 → 사용 설정**
3. **빌드 → Realtime Database → 데이터베이스 만들기** → 위치 **싱가포르(asia-southeast1)** → **잠금 모드**
4. Realtime Database의 **규칙** 탭에 `database.rules.json` 내용을 그대로 붙여 넣고 **게시**
5. **프로젝트 설정(톱니) → 일반 → 내 앱 → 웹(`</>`)** 으로 앱 등록 → 나오는 `firebaseConfig` 값을 `js/config.js` 에 붙여 넣기

## 2. GitHub에 올리기 (웹에서)

1. <https://github.com/new> 에서 새 저장소 만들기 (이름 예: `mugunghwa-class`, Public)
2. 저장소 화면의 **uploading an existing file** 을 누르고 이 폴더 안의 파일과 폴더(`css`, `js`, `index.html`, `host.html`, `vercel.json`, `database.rules.json`, `README.md`)를 **통째로 끌어다 놓기**
3. **Commit changes**

## 3. Vercel로 웹사이트 열기

1. <https://vercel.com/new> → GitHub 저장소 `mugunghwa-class` **Import**
2. 설정은 그대로 두고 **Deploy** (빌드 과정이 없는 정적 사이트예요)
3. 나온 주소(예: `https://mugunghwa-class.vercel.app`)가 학생용 주소, 뒤에 `/host` 를 붙이면 선생님 화면이에요.
4. (권장) Firebase **Authentication → 설정 → 승인된 도메인** 에 Vercel 주소를 추가

코드를 고친 뒤에는 GitHub에서 바뀐 파일만 다시 올리면 Vercel이 자동으로 새로 배포해요.

## 수업에서 쓰기

1. 선생님 컴퓨터(교실 TV·스피커 연결)에서 `주소/host` 열기 → 방 번호와 QR 코드가 나와요.
2. 학생들은 태블릿·크롬북에서 학생 주소를 열거나 QR을 찍고, 방 번호와 이름을 넣어요.
3. 맵·난이도·시간·아이템을 고르고 **게임 시작**. 술래 목소리와 배경음악은 선생님 화면에서만 나와요.
4. 끝나면 순위표가 나오고, **같은 학생들과 다시 하기** 를 누르면 바로 다음 판이에요.

## 참고

- Firebase 무료 요금제(Spark)로 한 반(30명 안팎)이 충분히 쓸 수 있어요. 동시 접속 100명, 하루 사용량 제한이 있으니 여러 반이 동시에 쓰면 사용량을 확인해 주세요.
- 학생 이름 외에 개인정보는 저장하지 않아요. 방을 닫으면 서버에 있는 그 방의 기록이 지워져요. 순위 기록(이름·점수)은 선생님 컴퓨터의 브라우저에만 남고, **지난 순위 기록**에서 지울 수 있어요. 함께 쓰는 컴퓨터라면 수업 뒤에 지워 주세요.
