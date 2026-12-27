// 김실장 공통 상단 표시 — 원가 계산기와 같은 "○○ 사장님" 칩 + 톱니(설정) 아이콘.
// 원가 계산기·알바 관리·식자재 가격 알림이 같은 모양, 같은 이름으로 보인다.
//
// 쓰는 법 (module 스크립트 안):
//   import { mountAccountBar } from '/common/account-bar.js?v=1';
//   const bar = mountAccountBar(document.getElementById('ksjBar'), { auth: fbAuth, login: ksjLogin, onSettings: () => openSettings() });
//   bar.refresh();  // 가게 이름을 바꾼 뒤 다시 그리기
// 이름 정하는 순서: 원가 계산기에서 정한 별명 → 가게 이름 + "사장님" → 로그인 이름 → "사장님".
// 칩을 누르면 login.account() (계정 창), 로그인 전이면 login.open().

const CSS = `
.ksjb{display:flex;align-items:center;gap:6px;flex-shrink:0}
.ksjb-auth{display:flex;align-items:center;gap:6px;padding:7px 12px 7px 10px;border-radius:22px;border:1px solid #e5e7ef;background:#fff;color:#4b5060;
  font:600 13px/1.2 Pretendard,-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;cursor:pointer;flex-shrink:0;max-width:160px;overflow:hidden;transition:all .15s}
.ksjb-auth:active{background:#eef2ff;border-color:#3b5fff}
.ksjb-auth span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;max-width:96px;display:inline-block}
.ksjb-auth svg{width:16px;height:16px;flex-shrink:0}
.ksjb-auth .ksjb-ava{position:relative;width:22px;height:22px;border-radius:50%;background:#3b5fff;color:#fff;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;flex-shrink:0;overflow:hidden}
.ksjb-auth .ksjb-ava img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.ksjb-gear{width:36px;height:36px;border-radius:10px;border:0;background:none;display:flex;align-items:center;justify-content:center;color:#4b5060;cursor:pointer;margin-right:-6px;flex-shrink:0}
.ksjb-gear:active{background:#eef2ff}
.ksjb-gear[hidden]{display:none}
`;

const G_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>';
const GEAR_SVG = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true" width="22" height="22"><path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" stroke="currentColor" stroke-width="2"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';

let cssDone = false;
const cache = new Map(); // uid → { store, profile }

/** 공통 가게 정보·별명 읽기 (/api/auth/store). 실패하면 null */
export async function fetchShared(user, force = false) {
  if (!user || !user.getIdToken) return null;
  if (!force && cache.has(user.uid)) return cache.get(user.uid);
  try {
    const r = await fetch('/api/auth/store', { headers: { Authorization: 'Bearer ' + await user.getIdToken() } });
    if (!r.ok) return null;
    const j = await r.json();
    const v = { store: j.store || null, profile: j.profile || {} };
    cache.set(user.uid, v);
    return v;
  } catch (_) { return null; }
}

/** 공통 가게 정보 저장 (보낸 칸만 바뀜). app: 'alba' | 'price' | 'cal' */
export async function saveSharedStore(user, store, app) {
  if (!user || !user.getIdToken) return null;
  const r = await fetch('/api/auth/store', { method: 'POST', headers: { Authorization: 'Bearer ' + await user.getIdToken(), 'Content-Type': 'application/json' }, body: JSON.stringify({ store, app }) });
  if (!r.ok) throw new Error('가게 정보를 저장하지 못했어요.');
  cache.delete(user.uid);
  return (await r.json()).store || null;
}

/** 원가 계산기와 같은 규칙으로 "○○ 사장님" */
export function bossName(user, shared) {
  const p = (shared && shared.profile) || {};
  if (p.name) return p.name;
  const st = ((shared && shared.store && shared.store.name) || '').trim().replace(/\s*사장님$/, '');
  if (st) return st.slice(0, 12) + ' 사장님';
  const n = (user && (user.displayName || '')).trim();
  return n || '사장님';
}

export function initialOf(name) {
  const n = String(name || '').trim();
  if (!n) return '?';
  if (/사장님$/.test(n)) return [...n][0];
  return /^[가-힣]{3,4}$/.test(n) ? n.slice(-2) : [...n][0];
}

export function mountAccountBar(el, { auth, login, onSettings, settingsLabel = '설정', accountNote = '' } = {}) {
  if (!el) return { refresh() {} };
  if (!cssDone) { const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); cssDone = true; }
  el.classList.add('ksjb');
  el.innerHTML = `<button class="ksjb-auth" type="button"></button><button class="ksjb-gear" type="button" aria-label="${settingsLabel}" title="${settingsLabel}">${GEAR_SVG}</button>`;
  const authBtn = el.querySelector('.ksjb-auth');
  const gear = el.querySelector('.ksjb-gear');
  gear.hidden = typeof onSettings !== 'function';
  gear.addEventListener('click', () => onSettings && onSettings());
  authBtn.addEventListener('click', () => {
    const u = auth && auth.currentUser;
    if (!login) return;
    if (u && login.account) login.account({ note: accountNote });
    else login.open();
  });

  let seq = 0;
  async function refresh(force = false) {
    const my = ++seq;
    const u = auth && auth.currentUser;
    if (!u) {
      authBtn.innerHTML = `${G_SVG}<span>로그인</span>`;
      authBtn.setAttribute('aria-label', '로그인');
      return;
    }
    const draw = (shared) => {
      if (my !== seq) return;
      const name = bossName(u, shared);
      const photo = (shared && shared.profile && shared.profile.photo) || u.photoURL || '';
      authBtn.innerHTML = '<span class="ksjb-ava"></span><span></span>';
      const ava = authBtn.querySelector('.ksjb-ava');
      ava.textContent = initialOf(name);
      if (photo) {
        const img = document.createElement('img');
        img.alt = ''; img.referrerPolicy = 'no-referrer'; img.onerror = () => img.remove(); img.src = photo;
        ava.append(img);
      }
      authBtn.querySelector('span:last-child').textContent = name; // 사용자가 정한 이름이라 textContent 로만
      authBtn.setAttribute('aria-label', name + ' 계정');
    };
    draw(cache.get(u.uid) || null);
    draw(await fetchShared(u, force));
  }
  if (auth && typeof auth.onAuthStateChanged === 'function') auth.onAuthStateChanged(() => refresh());
  refresh();
  return { refresh: () => refresh(true) };
}
