// 김실장 공통 커뮤니티 — 게시판은 하나, 보여 주는 범위만 다르다.
// 홈(/community/)은 전체 탭에서, 각 서비스는 그 서비스 탭에서 시작한다. 탭으로 다른 글도 본다.
//
// 쓰는 법 (module 스크립트 안, Firebase 11.6.0):
//   import { mountCommunity } from '/common/community.js?v=1';
//   const cm = mountCommunity(document.getElementById('cmBox'), {
//     app: fbApp, auth: fbAuth,      // initializeApp / getAuth 결과 (app 은 Firebase 앱. 공통 로그인의 app:'price' 같은 서비스 이름이 아니다)
//     width: 480,                    // 화면(본문) 최대 폭(px). 넓은 화면에서 글쓰기 버튼을 본문 오른쪽 끝에 맞춘다
//     svc: 'cal',                    // 처음 보여 줄 탭. 'cal' | 'alba' | 'price' | 'all'(홈)
//     login: ksjLogin,               // /common/login.js 의 mountLogin 결과 (또는 { open() })
//     toast,                         // (글자) => 안내 표시
//     fabBottom: 84,                 // 글쓰기 버튼을 바닥에서 얼마나 띄울지(px). 아래 탭이 없으면 24
//   });
//   cm.refresh();   // 다시 불러오기 (탭을 열 때)
//   cm.write();     // 글쓰기 창 열기
//
// 저장: posts/{id} { uid, author, cat, svc, title, body, createdAt, likes, commentCount }
//   svc 가 없는 옛 글은 원가 계산기('cal') 글로 본다.
//   내 설정은 users/{uid}.community { blocked:[{uid,name}], agreedAt, nick } — 서비스가 달라도 같다.
//   (옛 원가 계산기 값 users/{uid}.data.cmBlocked · cmTermsAgreedAt · communityNick 은 처음 한 번 읽어 온다)
// 규칙: 사장님은 글 쓰기·고치기·지우기·도움돼요·신고·차단. 댓글과 '김실장 답변'은 운영자만 단다.
// 구글 플레이·앱스토어 심사: 공개 게시판은 신고·차단·글쓰기 전 약관 동의가 있어야 한다. 빼지 않는다.

const FS_URL = 'https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js';

export const SVCS = { cal: '원가계산', alba: '알바관리', price: '가격알림', free: '기타' };
const CATS = { question: '질문', tip: '정보 나눔', request: '바라는 기능' };
const EMPTY = {
  all: '아직 글이 없어요.<br>궁금한 점이나 가게 운영 노하우를 처음으로 나눠 주세요.',
  cal: '아직 글이 없어요.<br>궁금한 점이나 원가 관리 노하우를 처음으로 나눠 주세요.',
  alba: '아직 글이 없어요.<br>알바 채용·급여·근무 관리 이야기를 처음으로 나눠 주세요.',
  price: '아직 글이 없어요.<br>식자재 가격과 장보기 이야기를 처음으로 나눠 주세요.',
  free: '아직 글이 없어요.<br>그 밖의 가게 이야기를 편하게 처음으로 남겨 주세요.',
};

const CSS = `
.ksjc{--p:#3b5fff;--ps:#eef2ff;--ink:#1a1a2e;--soft:#4a4a6a;--mute:#9096a8;--bg:#f5f6fa;--sf:#fff;--rule:#eaecf2;
  font-family:Pretendard,-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;color:var(--ink);text-align:left}
.ksjc button{font-family:inherit;cursor:pointer;border:0;background:none;color:inherit}
.ksjc-head{display:flex;align-items:center;justify-content:space-between;margin:4px 0 18px}
.ksjc-title{font-size:24px;font-weight:800;letter-spacing:-.02em}
.ksjc-all{font-size:13px;font-weight:600;color:var(--soft);text-decoration:none;padding:6px 0}
.ksjc-tabs{display:flex;gap:8px;margin:0 0 14px;overflow-x:auto;scrollbar-width:none}
.ksjc-tabs::-webkit-scrollbar{display:none}
.ksjc-tabs button,.ksjc-chips button{flex:none;padding:8px 14px;border-radius:999px;border:1px solid var(--rule);font-size:13px;font-weight:600;color:var(--soft);background:var(--sf)}
.ksjc-tabs button.on,.ksjc-chips button.on{border-color:var(--p);color:var(--p);background:var(--ps)}
.ksjc-notice{background:var(--ps);border-radius:16px;padding:14px 16px;margin-bottom:10px;cursor:pointer}
.ksjc-notice-top{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--mute);margin-bottom:6px}
.ksjc-notice-badge{background:var(--p);color:#fff;font-weight:700;padding:2px 8px;border-radius:999px}
.ksjc-notice-title{font-size:15px;font-weight:700}
.ksjc-notice-body{font-size:14px;line-height:1.65;color:var(--soft);white-space:pre-wrap;margin-top:10px}
.ksjc-more{display:block;width:100%;text-align:center;font-size:13px;font-weight:600;color:var(--soft);padding:10px 0 14px;text-decoration:none}
.ksjc-post{background:var(--sf);border:1px solid var(--rule);border-radius:16px;padding:14px 16px;margin-bottom:10px}
.ksjc-meta{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--mute);flex-wrap:wrap}
.ksjc-badge{font-size:11px;font-weight:700;padding:3px 8px;border-radius:999px;background:var(--bg);color:var(--soft)}
.ksjc-badge.answered{background:#ecfdf5;color:#16a34a}
.ksjc-badge.svc{background:var(--ps);color:var(--p)}
.ksjc-badge.mine{background:none;border:1px solid var(--rule);color:var(--mute);padding:2px 7px}
.ksjc-author{color:var(--soft);max-width:40%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ksjc-stats{margin-left:auto;display:flex;gap:10px;white-space:nowrap}
.ksjc-ptitle{display:flex;align-items:center;gap:8px;margin-top:8px;font-size:15px;font-weight:700;cursor:pointer;width:100%;text-align:left;padding:0;line-height:1.45}
.ksjc-ptitle span:first-child{flex:1;min-width:0;word-break:break-word}
.ksjc-chev{flex:none;display:flex;align-items:center;color:var(--mute);transition:transform .2s}
.ksjc-post.open .ksjc-chev{transform:rotate(180deg)}
.ksjc-detail{display:none;margin-top:12px;border-top:1px solid var(--rule);padding-top:12px}
.ksjc-post.open .ksjc-detail{display:block}
.ksjc-body{font-size:14px;line-height:1.7;color:var(--soft);white-space:pre-wrap;word-break:break-word}
.ksjc-answer{margin-top:14px;padding:14px 16px 12px;border:1px solid var(--rule);border-left:4px solid #d1d5db;border-radius:16px;background:var(--sf)}
.ksjc-answer-head{display:flex;align-items:center;gap:8px;margin-bottom:10px}
.ksjc-answer-icon{width:28px;height:28px;border-radius:50%;background:#f1f2f4;color:var(--soft);display:flex;align-items:center;justify-content:center;flex:none}
.ksjc-answer-name{font-size:13px;font-weight:800}
.ksjc-answer-date{margin-left:auto;font-size:12px;color:var(--mute)}
.ksjc-answer .ksjc-body{color:var(--ink)}
.ksjc .ksjc-alike{display:inline-flex;align-items:center;gap:5px;margin-top:10px;padding:4px 2px;font-size:14px;font-weight:700;color:var(--mute)}
.ksjc .ksjc-alike.on{color:#e5484d}
.ksjc-actions{display:flex;gap:8px;margin-top:12px;align-items:center}
.ksjc .ksjc-act{font-size:13px;font-weight:600;padding:7px 12px;border-radius:999px;border:1px solid var(--rule);color:var(--soft);background:var(--sf)}
.ksjc .ksjc-act.liked{color:#e11d48;border-color:#fecdd3;background:#fff1f2}
.ksjc .ksjc-act.quiet{border:0;padding:7px 6px;color:var(--mute);font-weight:500}
.ksjc-empty{text-align:center;color:var(--mute);font-size:14px;padding:36px 0;line-height:1.7}
.ksjc .ksjc-fab{position:fixed;right:max(20px,calc(50% - var(--ksjc-w,480px) / 2 + 20px));width:56px;height:56px;border-radius:50%;background:var(--p);color:#fff;display:none;align-items:center;justify-content:center;box-shadow:0 6px 18px rgba(59,95,255,.35);z-index:44}
.ksjc .ksjc-fab.show{display:flex}
.ksjc-fab svg{width:24px;height:24px}
.ksjc-dim{position:fixed;inset:0;background:rgba(15,18,35,.45);z-index:9000;opacity:0;pointer-events:none;transition:opacity .2s}
.ksjc-dim.show{opacity:1;pointer-events:auto}
.ksjc-sheet{position:fixed;left:50%;bottom:0;width:100%;max-width:var(--ksjc-w,480px);max-height:92vh;max-height:92dvh;background:var(--sf);border-radius:24px 24px 0 0;z-index:9001;
  transform:translate(-50%,105%);transition:transform .25s;display:flex;flex-direction:column;padding-bottom:env(safe-area-inset-bottom)}
.ksjc-sheet.show{transform:translate(-50%,0)}
.ksjc-sheet-handle{width:40px;height:4px;border-radius:2px;background:#d7dae3;margin:10px auto 0;flex:none}
.ksjc-sheet-head{display:flex;align-items:center;justify-content:space-between;padding:14px 20px 12px;flex:none}
.ksjc-sheet-title{font-size:18px;font-weight:800}
.ksjc .ksjc-x{width:32px;height:32px;border-radius:50%;background:var(--bg);color:var(--soft);font-size:14px}
.ksjc-sheet-body{padding:0 20px 20px;overflow-y:auto}
.ksjc-chips{display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap}
.ksjc-field{width:100%;box-sizing:border-box;border:1px solid var(--rule);border-radius:12px;padding:12px 14px;font-size:16px;font-family:inherit;background:var(--sf);margin-bottom:10px;color:var(--ink)}
textarea.ksjc-field{min-height:150px;resize:vertical;line-height:1.6}
.ksjc-label{font-size:12px;font-weight:600;color:var(--mute);margin:4px 0 6px;display:block}
.ksjc-warn{font-size:12px;color:var(--mute);line-height:1.6;background:var(--bg);border-radius:10px;padding:10px 12px;margin:4px 0 14px}
.ksjc-agree{display:flex;gap:10px;align-items:flex-start;font-size:13px;line-height:1.6;color:var(--soft);margin:0 0 14px;padding:4px 0;cursor:pointer}
.ksjc-agree[hidden]{display:none}
.ksjc-agree input{width:20px;height:20px;margin:0;flex-shrink:0;accent-color:var(--p)}
.ksjc-agree a{color:var(--p);text-decoration:underline}
.ksjc .ksjc-submit{width:100%;padding:16px;border-radius:14px;background:var(--p);color:#fff;font-size:16px;font-weight:700}
.ksjc .ksjc-submit:disabled{opacity:.6}
`;

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dateOf = (ms) => { const d = new Date(ms || 0); return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`; };
/** 글의 서비스. 표시가 없는 옛 글은 원가 계산기 글 */
export const svcOf = (p) => (p && SVCS[p.svc] ? p.svc : 'cal');
/** 계정마다 고정된 4자리 번호 (이름이 겹치지 않게) */
export function shortNo(uid) {
  let h = 0;
  for (let i = 0; i < String(uid || '').length; i++) h = (h * 31 + String(uid).charCodeAt(i)) >>> 0;
  return String(1000 + (h % 9000));
}
/** 공개 화면에 보일 기본 이름. 로그인 이름(실명)과 이메일은 쓰지 않는다 */
export function defaultNick(uid, shared) {
  const p = (shared && shared.profile) || {};
  if (p.name) return String(p.name).slice(0, 16);
  const st = String((shared && shared.store && shared.store.name) || '').trim().replace(/\s*사장님$/, '');
  if (st) return st.slice(0, 12) + ' 사장님';
  return uid ? '사장님 #' + shortNo(uid) : '사장님';
}

let cssDone = false;

export function mountCommunity(el, { app, auth, svc = 'all', login, toast = (m) => alert(m), fabBottom = 84, width = 480 } = {}) {
  if (!el) return { refresh() {}, write() {} };
  if (!cssDone) { const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); cssDone = true; }
  // 어디서 열어도 탭(전체·서비스별·기타)을 보여 준다. 서비스 안에서는 그 서비스 탭에서 시작한다.
  // 그래서 서비스 화면(위쪽 줄·아래 탭)을 떠나지 않고 전체 글을 볼 수 있다.
  const home = true;
  let tab = svc === 'all' || !SVCS[svc] ? 'all' : svc;      // 지금 보는 범위
  let posts = [];                    // 불러온 글 (걸러내기 전)
  let open = new Set();
  let notices = [], noticesOpen = false;
  let my = { blocked: [], agreedAt: 0, nick: '' }, myUid = null, shared = null;
  let editId = null, writeCat = 'question', writeSvc = 'free';
  let F = null, db = null;

  el.classList.add('ksjc');
  el.style.setProperty('--ksjc-w', (Number(width) || 480) + 'px'); // 글쓰기 버튼·글쓰기 창이 본문 폭에 맞게
  el.innerHTML = `
    <div class="ksjc-head"><div class="ksjc-title">커뮤니티</div>${home ? '' : '<a class="ksjc-all" href="/community/">전체 글 보기 ›</a>'}</div>
    ${home ? `<div class="ksjc-tabs" role="tablist">${['all', 'cal', 'alba', 'price', 'free'].map((k) => `<button type="button" data-tab="${k}"${k === tab ? ' class="on"' : ''}>${k === 'all' ? '전체' : SVCS[k]}</button>`).join('')}</div>` : ''}
    <div class="ksjc-notices"></div>
    <div class="ksjc-list"><div class="ksjc-empty">불러오는 중...</div></div>
    <button type="button" class="ksjc-fab" aria-label="글쓰기" style="--ksjc-w:${Number(width) || 480}px;bottom:calc(${Number(fabBottom) || 0}px + env(safe-area-inset-bottom))">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
    </button>
    <div class="ksjc-dim"></div>
    <div class="ksjc-sheet" role="dialog" aria-modal="true" aria-label="글쓰기">
      <div class="ksjc-sheet-handle"></div>
      <div class="ksjc-sheet-head"><div class="ksjc-sheet-title">글쓰기</div><button type="button" class="ksjc-x" aria-label="닫기">✕</button></div>
      <div class="ksjc-sheet-body">
        ${home ? `<label class="ksjc-label">어떤 이야기인가요?</label><div class="ksjc-chips" data-pick="svc">${['free', 'cal', 'alba', 'price'].map((k) => `<button type="button" data-v="${k}">${SVCS[k]}</button>`).join('')}</div>` : ''}
        <div class="ksjc-chips" data-pick="cat">${Object.keys(CATS).map((k) => `<button type="button" data-v="${k}">${CATS[k]}</button>`).join('')}</div>
        <input class="ksjc-field" data-f="title" maxlength="60" placeholder="제목">
        <textarea class="ksjc-field" data-f="body" maxlength="2000" placeholder="내용을 써 주세요"></textarea>
        <label class="ksjc-label">다른 사장님에게 보이는 이름</label>
        <input class="ksjc-field" data-f="nick" maxlength="16" placeholder="예: 한돈마당 사장님">
        <div class="ksjc-warn">다른 사장님도 볼 수 있는 글이에요. 전화번호·주소 같은 개인정보는 쓰지 말아 주세요. 결제·환불처럼 나만 알아야 하는 문의는 각 서비스의 설정 → 문의하기를 이용해 주세요.</div>
        <label class="ksjc-agree"><input type="checkbox" data-f="agree"><span><a href="/terms/" target="_blank" rel="noopener">이용약관</a>에 동의해요. 욕설·광고·불법 정보·남의 개인정보가 담긴 글은 숨겨지고 이용이 제한될 수 있어요.</span></label>
        <button type="button" class="ksjc-submit">올리기</button>
      </div>
    </div>`;
  const $ = (q) => el.querySelector(q);
  const listEl = $('.ksjc-list'), fab = $('.ksjc-fab'), dim = $('.ksjc-dim'), sheet = $('.ksjc-sheet');
  const f = (k) => el.querySelector(`[data-f="${k}"]`);

  const uid = () => (auth && auth.currentUser && auth.currentUser.uid) || null;
  function needLogin() {
    if (uid()) return false;
    toast('로그인하면 글을 쓸 수 있어요');
    if (login && login.open) setTimeout(() => login.open(), 400);
    return true;
  }
  async function ready() {
    if (F) return true;
    try { F = await import(FS_URL); db = F.getFirestore(app); return true; }
    catch (_) { F = null; return false; }
  }

  // ── 내 설정 (차단 목록·약관 동의·이름) ──
  async function loadMine() {
    const u = uid();
    if (u === myUid) return;
    myUid = u; my = { blocked: [], agreedAt: 0, nick: '' }; shared = null;
    if (!u || !(await ready())) return;
    try {
      const snap = await F.getDoc(F.doc(db, 'users', u));
      if (uid() !== u) return;
      const d = snap.exists() ? snap.data() : {};
      const c = d.community, old = d.data || {};
      my = c ? { blocked: Array.isArray(c.blocked) ? c.blocked : [], agreedAt: c.agreedAt || 0, nick: c.nick || '' }
        : { blocked: Array.isArray(old.cmBlocked) ? old.cmBlocked : [], agreedAt: old.cmTermsAgreedAt || 0, nick: String(old.communityNick || '').slice(0, 16) };
    } catch (_) {}
    try {
      const r = await fetch('/api/auth/store', { headers: { Authorization: 'Bearer ' + await auth.currentUser.getIdToken() } });
      if (r.ok && uid() === u) { const j = await r.json(); shared = { store: j.store || null, profile: j.profile || {} }; }
    } catch (_) {}
  }
  async function saveMine() {
    const u = uid();
    if (!u || !(await ready())) return;
    try { await F.setDoc(F.doc(db, 'users', u), { community: { blocked: my.blocked.slice(0, 200), agreedAt: my.agreedAt || 0, nick: my.nick || '' } }, { merge: true }); }
    catch (e) { console.warn('[community] settings save failed', e && e.code); }
  }
  const nick = () => my.nick || defaultNick(uid(), shared);
  const isBlocked = (u) => !!u && u !== uid() && my.blocked.some((b) => b.uid === u);

  // ── 공지 ──
  async function loadNotices() {
    const box = $('.ksjc-notices');
    try {
      const snap = await F.getDoc(F.doc(db, 'settings', 'notices'));
      notices = (snap.exists() && Array.isArray(snap.data().items) ? snap.data().items : []).filter((n) => n && n.published);
    } catch (_) { notices = []; }
    const show = noticesOpen ? notices : notices.slice(0, 1);
    box.innerHTML = show.map((n) => `
      <div class="ksjc-notice" data-act="notice">
        <div class="ksjc-notice-top"><span class="ksjc-notice-badge">공지</span><span>${esc(n.date || '')}</span></div>
        <div class="ksjc-notice-title">${esc(n.title || '')}</div>
        <div class="ksjc-notice-body" hidden>${esc(n.content || '')}</div>
      </div>`).join('') + (notices.length > 1 && !noticesOpen ? `<button type="button" class="ksjc-more" data-act="notices">지난 소식 ${notices.length - 1}개 더보기</button>` : '');
  }

  // ── 글 목록 ──
  async function refresh() {
    if (!(await ready())) { listEl.innerHTML = '<div class="ksjc-empty">인터넷에 연결하면 볼 수 있어요.</div>'; return; }
    await loadMine();
    loadNotices();
    try {
      const snap = await F.getDocs(F.query(F.collection(db, 'posts'), F.orderBy('createdAt', 'desc'), F.limit(200)));
      posts = [];
      snap.forEach((d) => posts.push({ id: d.id, ...d.data() }));
      render();
    } catch (e) {
      console.warn('[community] load failed', e && e.code);
      listEl.innerHTML = '<div class="ksjc-empty">글을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</div>';
    }
  }
  function visible() {
    const u = uid();
    // 관리자가 숨긴 글은 글쓴이 본인에게만 보인다
    return posts.filter((p) => (!p.hidden || p.uid === u) && !isBlocked(p.uid) && (tab === 'all' || svcOf(p) === tab));
  }
  function render() {
    const u = uid(), rows = visible();
    let html = rows.length ? rows.map((p) => {
      const likes = p.likes || [], liked = u && likes.includes(u), ans = p.answer && p.answer.body;
      const aLikes = p.answerLikes || [], aOn = u && aLikes.includes(u), mine = u && p.uid === u;
      return `
      <div class="ksjc-post${open.has(p.id) ? ' open' : ''}" data-id="${esc(p.id)}">
        <div class="ksjc-meta">
          ${ans ? '<span class="ksjc-badge answered">✓ 답변 완료</span>' : `<span class="ksjc-badge">${CATS[p.cat] || '질문'}</span>`}
          ${home && tab === 'all' ? `<span class="ksjc-badge svc">${SVCS[svcOf(p)]}</span>` : ''}
          ${p.hidden ? '<span class="ksjc-badge">숨겨진 글</span>' : ''}
          <span class="ksjc-author">${esc(p.author || '사장님')}</span>
          ${mine ? '<span class="ksjc-badge mine">내 글</span>' : ''}
          <span class="ksjc-stats"><span>♡ ${likes.length}</span><span>${dateOf(p.createdAt)}${p.editedAt ? ' · 수정됨' : ''}</span></span>
        </div>
        <button type="button" class="ksjc-ptitle" data-act="toggle" aria-expanded="${open.has(p.id)}"><span>${esc(p.title || '')}</span><span class="ksjc-chev"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></span></button>
        <div class="ksjc-detail">
          <div class="ksjc-body">${esc(p.body || '')}</div>
          ${ans ? `<div class="ksjc-answer">
            <div class="ksjc-answer-head"><span class="ksjc-answer-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></span><span class="ksjc-answer-name">김실장 답변</span><span class="ksjc-answer-date">${dateOf(p.answer.at)}</span></div>
            <div class="ksjc-body">${esc(p.answer.body)}</div>
            <button type="button" class="ksjc-alike${aOn ? ' on' : ''}" data-act="alike" aria-label="답변이 도움돼요">${aOn ? '♥' : '♡'} ${aLikes.length}</button>
          </div>` : ''}
          <div class="ksjc-actions">
            <button type="button" class="ksjc-act${liked ? ' liked' : ''}" data-act="like">${liked ? '♥' : '♡'} 도움돼요 ${likes.length}</button>
            <span style="flex:1"></span>
            ${mine
              ? (ans ? '<button type="button" class="ksjc-act quiet" data-act="hide">숨김 요청하기</button>'
                : '<button type="button" class="ksjc-act quiet" data-act="edit">수정</button><button type="button" class="ksjc-act quiet" data-act="del">삭제</button>')
              : '<button type="button" class="ksjc-act quiet" data-act="report">신고</button><button type="button" class="ksjc-act quiet" data-act="block">차단</button>'}
          </div>
        </div>
      </div>`;
    }).join('') : `<div class="ksjc-empty">${EMPTY[tab] || EMPTY.all}</div>${home ? '' : '<a class="ksjc-more" href="/community/">다른 서비스 글도 보기 ›</a>'}`;
    if (my.blocked.length) html += `<button type="button" class="ksjc-more" data-act="unblock">차단한 사용자 ${my.blocked.length}명 · 차단 풀기</button>`;
    listEl.innerHTML = html;
  }

  // ── 글쓰기 창 ──
  function pick(kind, v) {
    if (kind === 'cat') writeCat = v; else writeSvc = v;
    el.querySelectorAll(`[data-pick="${kind}"] button`).forEach((b) => b.classList.toggle('on', b.dataset.v === v));
  }
  function openSheet(p) {
    editId = p ? p.id : null;
    $('.ksjc-sheet-title').textContent = p ? '글 수정' : '글쓰기';
    pick('cat', (p && CATS[p.cat] && p.cat) || 'question');
    if (home) {
      pick('svc', p ? svcOf(p) : (tab === 'all' ? 'free' : tab));
      // 서비스 분류는 처음 쓸 때만 고른다 (저장 규칙이 수정으로 바꾸는 것을 막는다)
      el.querySelectorAll('[data-pick="svc"] button').forEach((b) => { b.disabled = !!p; });
    } else writeSvc = svc;
    f('title').value = p ? (p.title || '') : '';
    f('body').value = p ? (p.body || '') : '';
    f('nick').value = (p && p.author) || nick();
    f('agree').checked = false;
    f('agree').closest('.ksjc-agree').hidden = !!my.agreedAt;
    const btn = $('.ksjc-submit');
    btn.disabled = false; btn.textContent = p ? '수정하기' : '올리기';
    dim.classList.add('show'); sheet.classList.add('show');
    if (!p) setTimeout(() => f('title').focus(), 250);
  }
  function closeSheet() { dim.classList.remove('show'); sheet.classList.remove('show'); editId = null; }
  async function write() {
    if (needLogin()) return;
    await loadMine();
    openSheet(null);
  }
  async function submit() {
    if (needLogin()) return;
    const title = f('title').value.trim(), body = f('body').value.trim();
    const name = (f('nick').value.trim() || nick()).slice(0, 16);
    if (!title) return toast('제목을 써 주세요');
    if (!body) return toast('내용을 써 주세요');
    if (!my.agreedAt) {
      if (!f('agree').checked) return toast('이용약관에 동의해 주세요');
      my.agreedAt = Date.now();
    }
    const btn = $('.ksjc-submit'), was = btn.textContent;
    btn.disabled = true; btn.textContent = editId ? '고치는 중...' : '올리는 중...';
    try {
      if (!(await ready())) throw new Error('offline');
      // 기본 이름 그대로면 저장하지 않는다 (가게 이름을 나중에 넣으면 자동으로 따라가게)
      my.nick = name === defaultNick(uid(), shared) ? '' : name;
      if (editId) {
        const upd = { cat: writeCat, title: title.slice(0, 60), body: body.slice(0, 2000), author: name, editedAt: Date.now() };
        await F.updateDoc(F.doc(db, 'posts', editId), upd);
        const p = posts.find((x) => x.id === editId); if (p) Object.assign(p, upd);
        toast('글을 고쳤어요');
      } else {
        const pid = 'p_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
        const doc = { uid: uid(), author: name, cat: writeCat, svc: writeSvc, title: title.slice(0, 60), body: body.slice(0, 2000), createdAt: Date.now(), likes: [], commentCount: 0 };
        if (writeSvc === 'cal') delete doc.svc; // svc 가 없으면 원가 글 (svcOf). 예전 저장 규칙에서도 통과한다
        await F.setDoc(F.doc(db, 'posts', pid), doc);
        posts.unshift({ id: pid, ...doc });
        open = new Set([pid]);
        if (home && tab !== 'all' && tab !== writeSvc) setTab(writeSvc);
        toast('글을 올렸어요');
      }
      saveMine();
      closeSheet();
      render();
    } catch (e) {
      console.warn('[community] save failed', e && e.code);
      toast(editId ? '글을 고치지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.' : '글을 올리지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.');
      btn.disabled = false; btn.textContent = was;
    }
  }

  // ── 글에서 하는 일 ──
  async function toggleArr(p, key) {
    if (needLogin()) return;
    const u = uid(), cur = p[key] || [], on = cur.includes(u);
    p[key] = on ? cur.filter((x) => x !== u) : [...cur, u];
    render();
    try { await F.updateDoc(F.doc(db, 'posts', p.id), { [key]: on ? F.arrayRemove(u) : F.arrayUnion(u) }); }
    catch (_) { toast('반영하지 못했어요. 다시 눌러 주세요.'); refresh(); }
  }
  async function report(p, own) {
    if (needLogin()) return;
    let reason;
    if (own) {
      if (!confirm('김실장 답변이 달린 글은 직접 고치거나 지울 수 없어요.\n운영자에게 이 글을 숨겨 달라고 요청할까요?')) return;
      reason = '[글쓴이 숨김 요청] 본인이 이 글을 숨겨 달라고 요청했어요';
    } else {
      reason = prompt('신고하는 이유를 짧게 적어 주세요 (광고, 욕설, 개인정보 등)');
      if (reason === null) return;
    }
    try {
      await F.setDoc(F.doc(db, 'reports', p.id + '__' + uid()), { pid: p.id, uid: uid(), reason: String(reason).slice(0, 200), createdAt: Date.now() });
      toast(own ? '숨김 요청을 보냈어요. 확인 후 숨겨 드릴게요.' : '신고를 접수했어요. 확인 후 조치할게요.');
    } catch (_) { toast(own ? '요청을 보내지 못했어요. 다시 눌러 주세요.' : '신고를 보내지 못했어요. 다시 눌러 주세요.'); }
  }
  function block(p) {
    if (needLogin() || !p.uid || p.uid === uid()) return;
    const name = p.author || '사장님';
    if (!confirm(`'${name}' 님을 차단할까요?\n이 사용자가 쓴 글이 모두 보이지 않아요. 목록 맨 아래에서 다시 풀 수 있어요.`)) return;
    my.blocked = [...my.blocked, { uid: p.uid, name }];
    saveMine(); render();
    toast('차단했어요. 이 사용자의 글은 보이지 않아요.');
  }
  function unblock() {
    if (!confirm(`차단을 모두 풀까요?\n${my.blocked.map((b) => b.name).join(', ')}`)) return;
    my.blocked = [];
    saveMine(); render();
    toast('차단을 풀었어요');
  }
  async function del(p) {
    if (!confirm('이 글을 지울까요? 지운 글은 되돌릴 수 없어요.')) return;
    try {
      await F.deleteDoc(F.doc(db, 'posts', p.id));
      posts = posts.filter((x) => x.id !== p.id);
      render(); toast('글을 지웠어요');
    } catch (_) { toast('지우지 못했어요. 다시 눌러 주세요.'); }
  }
  function setTab(t) {
    tab = t;
    el.querySelectorAll('.ksjc-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
    render();
  }

  el.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tab],[data-act],[data-pick] button,.ksjc-fab,.ksjc-x,.ksjc-dim,.ksjc-submit');
    if (!t || !el.contains(t)) return;
    if (t.dataset.tab) return setTab(t.dataset.tab);
    if (t.matches('.ksjc-fab')) return write();
    if (t.matches('.ksjc-x,.ksjc-dim')) return closeSheet();
    if (t.matches('.ksjc-submit')) return submit();
    if (t.parentElement && t.parentElement.dataset.pick) return pick(t.parentElement.dataset.pick, t.dataset.v);
    const act = t.dataset.act;
    if (act === 'notice') { const b = t.querySelector('.ksjc-notice-body'); if (b) b.hidden = !b.hidden; return; }
    if (act === 'notices') { noticesOpen = true; return loadNotices(); }
    if (act === 'unblock') return unblock();
    const row = t.closest('.ksjc-post'), p = row && posts.find((x) => x.id === row.dataset.id);
    if (!p) return;
    if (act === 'toggle') { open.has(p.id) ? open.delete(p.id) : open.add(p.id); return render(); }
    if (act === 'like') return toggleArr(p, 'likes');
    if (act === 'alike') return toggleArr(p, 'answerLikes');
    if (act === 'report') return report(p, false);
    if (act === 'hide') return report(p, true);
    if (act === 'block') return block(p);
    if (act === 'del') return del(p);
    if (act === 'edit') {
      if (needLogin() || p.uid !== uid()) return;
      if (p.answer && p.answer.body) return toast('답변이 달린 글은 고칠 수 없어요');
      return openSheet(p);
    }
  });

  // 글쓰기 버튼은 게시판이 화면에 보일 때만 띄운다 (탭으로 숨겨져 있으면 감춘다)
  if (typeof IntersectionObserver === 'function') {
    new IntersectionObserver((es) => fab.classList.toggle('show', es.some((x) => x.isIntersecting))).observe(el);
  } else fab.classList.add('show');

  // 로그인·로그아웃하면 내 글 표시와 차단 목록이 달라진다
  if (auth && typeof auth.onAuthStateChanged === 'function') auth.onAuthStateChanged(() => { if (posts.length || F) loadMine().then(render); });

  return { refresh, write, setTab, get tab() { return tab; } };
}
