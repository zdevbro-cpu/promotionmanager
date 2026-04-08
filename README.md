# 프로모션매니저 초기 개발본

## 기술 스택
- 프론트: Vite + React + Tailwind
- 인증/스토리지: Firebase Auth, Firebase Storage
- 백엔드: Firebase Functions (Node.js)
- DB: Cloud SQL PostgreSQL
- OCR: Gemini API

## 폴더 구조
- `web`: 웹/모바일 반응형 UI
- `functions`: API 서버 (Firebase Functions)
- `docs/sql`: DB 스키마

## 환경변수
### web/.env
`web/.env.example`를 복사해서 사용

### functions/.env
`functions/.env.example`를 복사해서 사용

## 실행
1. 루트에서 의존성 설치
```bash
npm install
```
2. 웹 개발 서버
```bash
npm run dev:web
```
3. 함수 에뮬레이터
```bash
npm run dev:functions
```

## 배포 전 필수
- `.firebaserc`의 `default`를 실제 Firebase `projectId`로 변경
- `web/.env`의 Firebase 설정값 입력
- `functions/.env`의 Cloud SQL/Gemini 설정값 입력

# promotionmanager
