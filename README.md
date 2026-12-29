# 김실장 (Home)

`kimsiljang.com` 메인 페이지 + 월간 앱 레지스트리 + 브랜드 가드레일.

## 이게 뭐야?

김실장은 **자영업자에게 필요한 도구를 매달 하나씩** 만들어 올리는 프로젝트입니다.

- 라이브 사이트: https://www.kimsiljang.com (`kimsiljang.com` 은 여기로 넘어간다 — 대표 주소·사이트맵은 모두 `www` 로 적는다)
- 조직: https://github.com/im-kimsiljang

## 레포 구조

| 레포 | 역할 | URL |
|------|------|-----|
| `home` (이 레포) | 메인 인덱스 + 가드레일 | `kimsiljang.com/` |
| `cost-calculator` | 원가계산기 (2026.04) | `kimsiljang.com/cost-calculator/` |

## 새 앱 추가하려면?

- 🛡️ [GUARDRAILS.md](./GUARDRAILS.md) — 무조건 지켜야 할 룰 (네이밍, .gitignore, PWA 필수 등)
- 📘 [GUIDELINES.md](./GUIDELINES.md) — 권장 사항 + 코드 템플릿

## 파일

- `index.html` — 메인 랜딩 페이지
- `apps.json` — 월간 앱 레지스트리
- `GUIDELINES.md` — 새 앱 만들 때 지킬 규칙
- `vercel.json` — Vercel 라우팅 설정
