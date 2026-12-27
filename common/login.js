// 김실장 공통 로그인 창 — 알바 관리·식자재 가격 알림 등 www.kimsiljang.com 아래 앱이 같이 쓴다.
// Google(Firebase 팝업) + 카카오(김실장 서버 /api/auth/kakao 가 Firebase 로그인 표를 만들어 줌).
// 같은 Firebase 프로젝트(kimsiljang-1e06d)라 어느 앱에서 로그인해도 같은 계정이다.
//
// 쓰는 법 (module 스크립트 안):
//   import { mountLogin } from '/common/login.js?v=1';
//   const login = mountLogin({ auth: fbAuth, firebase: { signInWithPopup, signInWithRedirect, GoogleAuthProvider, OAuthProvider, signInWithCustomToken }, toast });
//   (OAuthProvider 를 넘기면 Apple 버튼도 보인다)
//   login.open();           // 로그인 창 열기
//   login.account({ note }); // 로그인한 뒤 '내 계정' 창 (이름·로그인 방법·로그아웃). note 는 앱마다 덧붙일 안내 한 줄
// 카카오에서 돌아오면(#kakao_token=…) mountLogin 이 알아서 로그인을 마친다. 로그인 결과는 앱의 onAuthStateChanged 로 받는다.
//
// 가입: 처음 만들어진 계정이면 '김실장 가입하기' 창(약관 동의 버튼 하나)을 띄운다. 동의는 서버(/api/auth/consent)에
// 계정 한 곳으로 기록돼서, 원가 계산기·알바 관리·가격 알림 중 한 곳에서 가입하면 다른 앱에서는 다시 묻지 않는다.
// 취소하면 방금 만든 계정을 지우고(/api/auth/delete-account) 로그아웃한다. mountLogin 에 app: 'alba' | 'price' 를 넘긴다.

const LAST_KEY = 'ksj-last-login';
const KAKAO_LOGIN_ENABLED = true;
// Apple 웹 로그인: Apple 개발자 콘솔 Services ID + Firebase Apple 설정이 끝나야 켠다 (원가 계산기 APPLE_WEB_LOGIN 과 같이)
const APPLE_WEB_LOGIN = false;
const LABEL = { google: 'Google', kakao: '카카오', apple: 'Apple' };

const CSS = `
.ksjl-bg{position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:9998;opacity:0;transition:opacity .2s}
.ksjl-bg.on{opacity:1}
.ksjl{position:fixed;left:50%;bottom:0;transform:translate(-50%,100%);width:100%;max-width:480px;background:#fff;border-radius:22px 22px 0 0;z-index:9999;
  padding:22px 20px calc(22px + env(safe-area-inset-bottom));box-shadow:0 -8px 30px rgba(0,0,0,.12);transition:transform .25s ease;
  font-family:Pretendard,-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;color:#111827;word-break:keep-all}
.ksjl.on{transform:translate(-50%,0)}
.ksjl-x{position:absolute;right:14px;top:12px;background:none;border:0;font-size:22px;color:#6b7280;cursor:pointer;padding:6px}
.ksjl h3{margin:6px 0 6px;font-size:19px;text-align:center}
.ksjl p{margin:0 0 18px;font-size:13.5px;color:#6b7280;text-align:center;line-height:1.55}
.ksjl-btn{position:relative;display:flex;align-items:center;justify-content:center;gap:10px;width:100%;margin-top:10px;padding:15px;border-radius:12px;
  font-size:15px;font-weight:600;cursor:pointer;border:1px solid #e5e7eb;background:#fff;color:#111827}
.ksjl-btn svg{width:20px;height:20px;flex-shrink:0}
.ksjl-btn.kakao{background:#FEE500;border-color:#FEE500;color:rgba(0,0,0,.85)}
.ksjl-btn.apple{background:#000;border-color:#000;color:#fff}
.ksjl-btn[hidden]{display:none}
.ksjl-badge{position:absolute;right:12px;top:50%;transform:translateY(-50%);font-size:11px;font-weight:700;color:#2563eb;background:#eff6ff;border-radius:999px;padding:3px 8px;display:none}
.ksjl-btn.last .ksjl-badge{display:inline-block}
.ksjl-legal{margin-top:16px;font-size:12px;color:#9ca3af;text-align:center;line-height:1.6}
.ksjl-legal a{color:#6b7280}
.ksjl-ok{display:block;width:100%;margin-top:18px;padding:15px;border:0;border-radius:12px;background:#2563eb;color:#fff;font-size:16px;font-weight:700;cursor:pointer}
.ksjl-no{display:block;width:100%;margin-top:6px;padding:12px;border:0;background:none;color:#9ca3af;font-size:14px;cursor:pointer}
.ksjl-agree{margin:4px 0 0;font-size:14px;color:#4b5563;line-height:1.6;text-align:center}
.ksjl-agree a{color:#2563eb}
.ksjl-me{display:flex;align-items:center;gap:12px;margin-top:16px;padding:14px;border-radius:14px;background:#f5f6fa}
.ksjl-ava{position:relative;width:44px;height:44px;border-radius:50%;overflow:hidden;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:#3b5fff;color:#fff;font-size:18px;font-weight:700}
.ksjl-ava img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.ksjl-who{min-width:0;flex:1}
.ksjl-who b,.ksjl-who span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ksjl-who b{font-size:16px}
.ksjl-who span{font-size:13px;color:#6b7280;margin-top:2px}
.ksjl p.ksjl-note{margin:14px 0 0}
.ksjl-out{display:block;width:100%;margin-top:16px;padding:15px;border:0;border-radius:12px;background:#e63946;color:#fff;font-size:16px;font-weight:700;cursor:pointer}
.ksjl-out:disabled{opacity:.6}
`;

const G_SVG = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.2l7.9 6.2C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.3 5.7c4.3-4 7-9.9 7-17z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C1 16.6 0 20.2 0 24s1 7.4 2.7 10.8l7.9-6.2z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.3-5.7c-2 1.4-4.7 2.3-8.6 2.3-6.2 0-11.5-4.1-13.4-9.9l-7.9 6.2C6.6 42.6 14.6 48 24 48z"/></svg>';
const A_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.37 12.6c-.02-2.13 1.74-3.15 1.82-3.2-.99-1.45-2.54-1.65-3.09-1.67-1.31-.13-2.57.78-3.23.78-.67 0-1.69-.76-2.78-.74-1.43.02-2.75.83-3.49 2.11-1.49 2.58-.38 6.4 1.07 8.5.71 1.02 1.55 2.17 2.66 2.13 1.07-.04 1.47-.69 2.76-.69 1.29 0 1.65.69 2.78.67 1.15-.02 1.88-1.04 2.58-2.07.81-1.19 1.15-2.34 1.17-2.4-.03-.01-2.24-.86-2.25-3.42zM14.25 6.34c.59-.71.98-1.7.87-2.69-.85.03-1.87.56-2.48 1.27-.55.63-1.02 1.63-.89 2.6.94.07 1.9-.48 2.5-1.18z"/></svg>';
const K_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#191919" d="M12 3C6.48 3 2 6.48 2 10.77c0 2.77 1.86 5.2 4.66 6.57l-.95 3.5c-.08.3.26.54.52.37l4.17-2.77c.53.07 1.06.1 1.6.1 5.52 0 10-3.48 10-7.77S17.52 3 12 3z"/></svg>';

export function mountLogin({ auth, firebase, toast = (m) => alert(m), title = '김실장 로그인', onLogin, app = '' } = {}) {
  const fb = firebase || {};
  const appleOn = APPLE_WEB_LOGIN && !!fb.OAuthProvider;
  let root = null, bg = null;

  function build() {
    if (root) return;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    bg = document.createElement('div'); bg.className = 'ksjl-bg'; bg.hidden = true;
    root = document.createElement('div'); root.className = 'ksjl'; root.hidden = true; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true');
    root.innerHTML = `
      <button class="ksjl-x" type="button" aria-label="닫기">✕</button>
      <h3></h3>
      <p>김실장 원가 계산기·알바 관리·식자재 가격 알림을 한 계정으로 써요.<br>이미 쓰고 계셨다면 <b>처음 가입한 방법</b>으로 로그인해 주세요.</p>
      <button class="ksjl-btn" type="button" data-login="google">${G_SVG}Google 계정으로 계속하기<span class="ksjl-badge">지난번에 사용</span></button>
      <button class="ksjl-btn kakao" type="button" data-login="kakao" ${KAKAO_LOGIN_ENABLED ? '' : 'hidden'}>${K_SVG}카카오로 계속하기<span class="ksjl-badge">지난번에 사용</span></button>
      <button class="ksjl-btn apple" type="button" data-login="apple" ${appleOn ? '' : 'hidden'}>${A_SVG}Apple로 계속하기<span class="ksjl-badge">지난번에 사용</span></button>
      <div class="ksjl-legal"><a href="/terms/" target="_blank">이용약관</a> · <a href="/privacy/" target="_blank">개인정보처리방침</a><br>처음 오셨다면 다음 화면에서 동의하고 가입해요.</div>`;
    root.querySelector('h3').textContent = title;
    document.body.append(bg, root);
    bg.addEventListener('click', close);
    root.querySelector('.ksjl-x').addEventListener('click', close);
    root.querySelector('[data-login="google"]').addEventListener('click', google);
    root.querySelector('[data-login="kakao"]').addEventListener('click', kakao);
    root.querySelector('[data-login="apple"]').addEventListener('click', apple);
  }

  function open() {
    build();
    let last = ''; try { last = localStorage.getItem(LAST_KEY) || ''; } catch (_) {}
    root.querySelectorAll('[data-login]').forEach((b) => b.classList.toggle('last', b.dataset.login === last));
    bg.hidden = false; root.hidden = false;
    requestAnimationFrame(() => { bg.classList.add('on'); root.classList.add('on'); });
  }
  function close() {
    if (!root) return;
    bg.classList.remove('on'); root.classList.remove('on');
    setTimeout(() => { bg.hidden = true; root.hidden = true; }, 250);
  }
  function remember(method) { try { localStorage.setItem(LAST_KEY, method); } catch (_) {} }

  async function google() {
    const provider = new fb.GoogleAuthProvider();
    try {
      const r = await fb.signInWithPopup(auth, provider);
      remember('google'); close(); onLogin && onLogin(r.user, 'google');
    } catch (e) {
      const code = (e && e.code) || '';
      if (/popup-blocked|operation-not-supported/i.test(code) && fb.signInWithRedirect) {
        remember('google');
        try { await fb.signInWithRedirect(auth, provider); } catch (_) {}
      } else if (/account-exists-with-different-credential/.test(code)) {
        toast('같은 이메일로 가입한 다른 로그인 방법이 있어요. 처음 가입한 방법으로 로그인해 주세요.');
      } else if (!/popup-closed|cancelled-popup/.test(code)) {
        toast('로그인하지 못했어요. 다시 시도해 주세요.' + (code ? `\n(${code})` : ''));
      }
    }
  }

  // Apple: Firebase 팝업 (원가 계산기 웹과 같은 방식). 앱에서 firebase.OAuthProvider 를 넘겨야 버튼이 보인다
  async function apple() {
    if (!appleOn) return;
    const provider = new fb.OAuthProvider('apple.com');
    provider.addScope('email'); provider.addScope('name');
    try {
      const r = await fb.signInWithPopup(auth, provider);
      remember('apple'); close(); onLogin && onLogin(r.user, 'apple');
    } catch (e) {
      const code = (e && e.code) || '';
      if (/popup-blocked|operation-not-supported/i.test(code) && fb.signInWithRedirect) {
        remember('apple');
        try { await fb.signInWithRedirect(auth, provider); } catch (_) {}
      } else if (/account-exists-with-different-credential/.test(code)) {
        toast('같은 이메일로 가입한 다른 로그인 방법이 있어요. 처음 가입한 방법으로 로그인해 주세요.');
      } else if (!/popup-closed|cancelled-popup/.test(code)) {
        toast('로그인하지 못했어요. 다시 시도해 주세요.' + (code ? `\n(${code})` : ''));
      }
    }
  }

  function kakao() {
    close();
    // 휴대폰·태블릿이면 카카오톡 앱을 바로 열고, 아니면 카카오 로그인 화면으로 (/common/kakao-talk.js)
    const ret = location.pathname + location.search;
    import('/common/kakao-talk.js?v=1').then((m) => m.startKakaoLogin(ret))
      .catch(() => { location.href = '/api/auth/kakao?return=' + encodeURIComponent(ret); });
  }

  // 카카오에서 돌아왔을 때: /앱/#kakao_token=… → 그 표로 Firebase 로그인
  async function finishKakao() {
    const h = location.hash || '';
    if (!/^#kakao_(token|error)=/.test(h)) return;
    const params = new URLSearchParams(h.slice(1));
    history.replaceState(null, '', location.pathname + location.search);
    const err = params.get('kakao_error');
    if (err) { if (err !== 'cancelled') toast('카카오 로그인에 실패했어요. 다시 시도해 주세요.' + `\n(${err})`); return; }
    const token = params.get('kakao_token');
    if (!token || !fb.signInWithCustomToken) return;
    try {
      const r = await fb.signInWithCustomToken(auth, token);
      remember('kakao'); onLogin && onLogin(r.user, 'kakao');
    } catch (e) {
      toast('카카오 로그인에 실패했어요. 다시 시도해 주세요.' + (e && e.code ? `\n(${e.code})` : ''));
    }
  }
  setTimeout(finishKakao, 0);

  // ── 김실장 가입 (약관 동의) ──
  const asked = new Set();
  function consentSheet() {
    return new Promise((resolve) => {
      build();
      const st = document.createElement('div');
      st.className = 'ksjl'; st.setAttribute('role', 'dialog'); st.setAttribute('aria-modal', 'true');
      st.innerHTML = `
        <h3>김실장 가입하기</h3>
        <p>처음 오셨네요! 버튼 하나면 가입이 끝나요.<br>원가 계산기·알바 관리·식자재 가격 알림을 이 계정 하나로 써요.</p>
        <div class="ksjl-agree">만 14세 이상이며, <a href="/terms/" target="_blank">이용약관</a>과 <a href="/privacy/" target="_blank">개인정보 수집·이용</a>에 동의해요.</div>
        <button class="ksjl-ok" type="button">동의하고 시작하기</button>
        <button class="ksjl-no" type="button">가입하지 않을래요</button>`;
      document.body.append(st);
      bg.hidden = false;
      requestAnimationFrame(() => { bg.classList.add('on'); st.classList.add('on'); });
      const done = (v) => {
        bg.classList.remove('on'); st.classList.remove('on');
        setTimeout(() => { st.remove(); if (!root || !root.classList.contains('on')) bg.hidden = true; }, 250);
        resolve(v);
      };
      st.querySelector('.ksjl-ok').addEventListener('click', () => done(true));
      st.querySelector('.ksjl-no').addEventListener('click', () => done(false));
    });
  }
  async function api(path, user, method = 'GET', body) {
    const r = await fetch(path, { method, headers: { Authorization: 'Bearer ' + await user.getIdToken(), 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    return r.ok ? r.json().catch(() => ({})) : Promise.reject(new Error('http_' + r.status));
  }
  async function checkSignup(user) {
    if (!user || asked.has(user.uid)) return;
    asked.add(user.uid);
    const made = Date.parse((user.metadata && user.metadata.creationTime) || '');
    if (!made || Date.now() - made > 15 * 60000) return; // 처음 만들어진 계정(15분 안)만 묻는다
    let flag = ''; try { flag = localStorage.getItem('ksj-consent:' + user.uid) || ''; } catch (_) {}
    if (flag) return;
    try { if ((await api('/api/auth/consent', user)).agreed) return; } catch (_) { return; } // 확인 못 하면 묻지 않음
    close();
    if (await consentSheet()) {
      try { await api('/api/auth/consent', user, 'POST', { app }); localStorage.setItem('ksj-consent:' + user.uid, '1'); } catch (_) {}
      toast('🎉 김실장에 가입했어요. 반가워요!');
    } else {
      try { await api('/api/auth/delete-account', user, 'POST'); } catch (_) {}
      try { await auth.signOut(); } catch (_) {}
      toast('가입을 취소했어요. 언제든 다시 가입할 수 있어요');
    }
  }
  if (auth && typeof auth.onAuthStateChanged === 'function') auth.onAuthStateChanged((u) => { if (u) checkSignup(u); });

  // ── 내 계정 (로그인한 뒤: 이름·로그인 방법·로그아웃) ──
  let accountOpen = false;
  function account({ note = '' } = {}) {
    const user = auth && auth.currentUser;
    if (!user) { open(); return; }
    if (accountOpen) return;
    accountOpen = true;
    build();
    const name = user.displayName || user.email || '내 계정';
    let how = ''; try { how = localStorage.getItem(LAST_KEY) || ''; } catch (_) {}
    if (!LABEL[how]) {
      const ids = (user.providerData || []).map((p) => p && p.providerId);
      how = ids.includes('apple.com') ? 'apple' : ids.includes('google.com') ? 'google' : String(user.uid || '').startsWith('kakao:') ? 'kakao' : '';
    }
    const st = document.createElement('div');
    st.className = 'ksjl'; st.setAttribute('role', 'dialog'); st.setAttribute('aria-modal', 'true'); st.setAttribute('aria-label', '내 계정');
    st.innerHTML = `
      <button class="ksjl-x" type="button" aria-label="닫기">✕</button>
      <h3>내 계정</h3>
      <div class="ksjl-me"><div class="ksjl-ava"></div><div class="ksjl-who"><b></b><span></span></div></div>
      <p class="ksjl-note"></p>
      <button class="ksjl-out" type="button">로그아웃</button>`;
    // 이름·이메일은 사용자가 정한 값이라 textContent 로만 넣는다
    const ava = st.querySelector('.ksjl-ava'); ava.textContent = [...name][0] || '';
    if (user.photoURL) {
      const img = document.createElement('img');
      img.alt = ''; img.referrerPolicy = 'no-referrer'; img.onerror = () => img.remove(); img.src = user.photoURL;
      ava.append(img);
    }
    st.querySelector('.ksjl-who b').textContent = name;
    const sub = [name === user.email ? '' : user.email, LABEL[how] ? LABEL[how] + '로 로그인' : ''].filter(Boolean).join(' · ');
    st.querySelector('.ksjl-who span').textContent = sub || '로그인되어 있어요';
    const nt = st.querySelector('.ksjl-note'); nt.textContent = note; nt.hidden = !note;
    document.body.append(st);
    bg.hidden = false;
    requestAnimationFrame(() => { bg.classList.add('on'); st.classList.add('on'); });
    const done = () => {
      if (!accountOpen) return;
      accountOpen = false;
      bg.removeEventListener('click', done);
      bg.classList.remove('on'); st.classList.remove('on');
      setTimeout(() => { st.remove(); if (!document.querySelector('.ksjl.on')) bg.hidden = true; }, 250);
    };
    bg.addEventListener('click', done);
    st.querySelector('.ksjl-x').addEventListener('click', done);
    const out = st.querySelector('.ksjl-out');
    out.addEventListener('click', async () => {
      out.disabled = true;
      try { await auth.signOut(); done(); toast('로그아웃했어요'); }
      catch (_) { out.disabled = false; toast('로그아웃하지 못했어요. 다시 시도해 주세요.'); }
    });
  }

  return { open, close, google, kakao, apple, account, appleEnabled: appleOn };
}
