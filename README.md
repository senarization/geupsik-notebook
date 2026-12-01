# 급식 알림장
---
오늘의 중식 메뉴와 '오늘의 콩글리시'를 알림장 모양으로 보여 주는 Windows 바탕화면 위젯입니다.
## 기능
- 나이스 교육정보 개방 포털에서 우리 학교 중식 메뉴를 불러와 표시 (알레르기 번호는 자동 제거)
- `‹ ›` 버튼으로 이전·다음 급식일 보기 (주말 건너뜀)
- 오늘의 콩글리시 100개가 날짜에 따라 순환 (`renderer/konglish.js`에서 수정)
- 야구 모드: 실밥 여백선, 타순 번호, 입장권 모양 콩글리시, 팀 컬러 10가지(색 이름만 사용)
- 좋아하는 메뉴: 위젯에서 메뉴를 누르거나 설정에서 단어로 등록 (기본형은 하트·형광펜, 야구 모드는 홈런 뱃지)
- 트레이 아이콘: 위젯 숨기기·보이기, 설정, 새로고침, 항상 위 표시, 종료
- 사용자 계정 단위 자동 실행 (관리자 권한 불필요), 위치·설정 자동 저장
## exe 만들기 (GitHub Actions)
- 이 폴더를 GitHub 저장소에 올리기
- 저장소의 `Actions` 탭 → `Windows 빌드` → `Run workflow`
- 끝나면 실행 결과 아래 `Artifacts`에서 `geupsik-notebook-windows` 내려받기
    - `geupsik-notebook-setup-1.1.0.exe`: 현재 사용자 계정에만 설치 (관리자 권한 불필요)
    - `geupsik-notebook-portable-1.1.0.exe`: 설치 없이 바로 실행
- `v1.0.0`처럼 태그를 푸시하면 Releases에도 자동 첨부
## 내 PC에서 직접 실행·빌드 (Node.js 필요)
- `npm install` → `npm start`로 실행
- `npm run dist`로 exe 생성 (`dist/` 폴더)
## 참고
- 코드 서명이 없어 처음 실행할 때 'Windows의 PC 보호' 창이 뜰 수 있음 → `추가 정보` → `실행`
- 인증키 없이도 동작하지만, 호출이 막히면 나이스 포털에서 무료 인증키를 받아 설정에 입력
- 설정 파일 위치: `%APPDATA%\급식 알림장\settings.json`
- 글꼴: Gaegu, Jua (SIL Open Font License, `renderer/fonts/`)
