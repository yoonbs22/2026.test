# 구구단 탐험대

초등학생을 위한 구구단 학습 웹앱입니다. 설치 없이 브라우저에서 이용할 수 있습니다.

## 학생용 및 관리자용

- 학생용: `index.html` — 2~9단, 10/20/30문제, 테스트/연습 모드, 채점, 오답 다시 풀기.
- 관리자용: `admin.html` — 등록된 Google 계정으로 로그인하고 완료된 학생 테스트를 조회합니다. 이름·응시 날짜 검색, 응시 횟수·응시 이름 수·평균 점수·평균 소요 시간, 학생별 오답 내역을 제공합니다.
- 온라인 연결이 설정되면 학생은 테스트 시작 시 이름만 입력합니다. 로그인 화면은 없습니다(Firebase 익명 인증). 테스트 완료 시 이름, 제출 일시(서버 시각), 선택한 단, 정답 수, 소요 초, 오답이 저장됩니다. 점수는 정답 수로 계산합니다.
- 정확한 성적 기록을 위해 연습 모드와 오답 다시 풀기는 저장하지 않습니다. 동명이인은 이름으로만 구분되며, 실제 로그인 없이 제출하는 연습용 기록이므로 공식 평가나 부정행위 방지용으로는 적합하지 않습니다.

## 최초 설정 — Firebase 연결

기본 상태에서는 로그인과 온라인 기록 저장이 **비활성화**되어 있습니다. 아래 순서로 선생님이 소유한 Firebase 프로젝트를 한 번 설정해야 합니다.

1. [Firebase Console](https://console.firebase.google.com/)에서 관리자 Google 계정으로 로그인하고 새 프로젝트를 추가합니다. 기존에 만든 전용 프로젝트가 있다면 사용해도 됩니다. 이 앱은 Analytics가 필요하지 않습니다.
2. 프로젝트에 웹 앱을 추가합니다. Project settings → Your apps에서 제공되는 Firebase 웹 앱 설정 객체(`apiKey`, `authDomain`, `projectId`, `appId` 등)를 복사합니다.
3. Authentication에서 **Google**과 **Anonymous** 로그인 공급자를 모두 활성화합니다. 학생은 익명 인증을 사용하며 관리자 권한은 Google 공급자와 확인된 이메일을 검사합니다.
4. Authentication 설정의 Authorized domains에 GitHub Pages를 사용할 경우 `yoonbs22.github.io`를 추가합니다(경로 `/2026.test/`는 넣지 않습니다). 다른 도메인을 쓸 경우 그 도메인을 추가합니다.
5. Cloud Firestore 데이터베이스를 생성하고 **Production mode(프로덕션 모드)**로 시작합니다. 데이터 위치 및 학교의 개인정보 처리 요건을 확인하고 선택합니다.
6. Firestore → Rules에서 이 저장소의 [firestore.rules](firestore.rules) 전체를 복사해 게시(Publish)합니다. **테스트 모드의 공개 읽기·쓰기 규칙을 사용하지 마세요.**
7. Firestore → Data에서 컬렉션 ID `private_config`, 문서 ID `admin`을 만들고 필드 `email` (타입 string)에 **실제로 관리자 권한을 부여할 Google 이메일 주소 한 개**를 입력합니다. 이 값은 공개 GitHub 소스에 넣지 않습니다. 웹 클라이언트는 이 문서를 읽거나 쓸 수 없습니다.
8. [firebase-config.js](firebase-config.js) 파일의 `window.GUGUDAN_FIREBASE_CONFIG = null;`을 2번에서 복사한 설정 객체에 대한 할당으로 바꿔 저장소에 커밋합니다. 예:

   ```js
   window.GUGUDAN_FIREBASE_CONFIG = {
     apiKey: "Firebase의 웹 API 키",
     authDomain: "프로젝트.firebaseapp.com",
     projectId: "프로젝트 ID",
     appId: "웹 앱 ID"
   };
   ```

   Firebase 웹 설정 객체만 사용합니다. **서비스 계정 JSON, 비밀번호, 비공개 인증 토큰은 GitHub에 올리지 마세요.**

## GitHub Pages 배포

저장소의 Settings → Pages에서 Deploy from a branch → `main` → `/ (root)`를 선택합니다.

- 학생용: https://yoonbs22.github.io/2026.test/
- 관리자용: https://yoonbs22.github.io/2026.test/admin.html

위 주소는 GitHub Pages가 활성화된 후 사용할 수 있습니다. 이전처럼 `index.html`을 로컬에서 직접 열 수 있지만, Firebase 연결 후에는 HTTPS 웹주소를 사용하세요.

## 실제 학생 사용 전 검증

- 관리자 이메일로 로그인해서 대시보드에 접근할 수 있는지 확인합니다.
- 다른 Google 계정은 로그인 직후 관리자 권한 검사에서 차단·로그아웃되는지 확인합니다.
- 학생 계정으로 테스트 1회 완료 후 저장 성공 메시지가 나오는지, 관리자 화면에 정확한 이름·점수·오답이 표시되는지 확인합니다.
- 학생 익명 인증으로 Firestore 데이터 읽기가 금지되며, 생성된 제출을 수정·삭제할 수 없는지 Firebase Rules Simulator/Emulator에서 확인합니다.
- 이름 등 학생 개인정보가 포함되므로 학교의 개인정보 수집·이용 및 위탁 처리 요건을 확인하고 필요한 기간만 보관합니다. 오래된 기록은 Firebase Console에서 관리합니다. Apps가 공개 웹에 노출되어 있으므로 실제 운영 전 App Check 등 무단 제출 방지 조치를 검토하세요. 현재는 익명 제출 방식으로 학생 본인 여부나 성적 위변조를 완전히 확인할 수 없습니다.

공개 GitHub 저장소에는 학생 응시 데이터와 관리자 이메일을 두지 않습니다. Firestore 보안 규칙은 등록된 검증된 Google 계정의 읽기만 허용하고, 학생에게는 제한된 새 기록 생성만 허용합니다. 관리자 대시보드에서 로그인 상태는 메모리에만 유지되며, 새로고침 시 다시 로그인해야 합니다. 목록은 100건씩 조회합니다.

개발용 로직 검사: 저장소 루트에서 `node smoke.cjs` 실행. Firebase 연동과 실제 보안 규칙은 본 문서의 운영 전 검증 절차를 별도로 수행해야 합니다.
