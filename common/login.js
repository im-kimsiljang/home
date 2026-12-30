// 김실장 공통 로그인 창 — 알바관리·식자재 가격알림 등 www.kimsiljang.com 아래 앱이 같이 쓴다.
// Google(Firebase 팝업) + 카카오(김실장 서버 /api/auth/kakao 가 Firebase 로그인 표를 만들어 줌).
// 같은 Firebase 프로젝트(kimsiljang-1e06d)라 어느 앱에서 로그인해도 같은 계정이다.
//
// 쓰는 법 (module 스크립트 안):
//   import { mountLogin } from '/common/login.js?v=1';
//   const login = mountLogin({ auth: fbAuth, firebase: { signInWithPopup, signInWithRedirect, GoogleAuthProvider, OAuthProvider, signInWithCustomToken }, toast });
//   (OAuthProvider 를 넘기면 Apple 버튼도 보인다)
//   login.open();           // 로그인 창 열기
//   login.account();         // 로그인한 뒤 '계정' 창 (이름·이메일·로그인 방법·가게·휴대폰 번호(선택)·로그아웃)
//   login.logout();          // 원가계산기와 같은 확인 창을 띄우고 로그아웃
// 모양의 기준은 원가계산기(cost-calculator/index.html 의 #login-sheet, #account-sheet, .signup-consent)다. 그쪽을 바꾸면 여기 CSS 도 같이 바꾼다.
// 카카오에서 돌아오면(#kakao_token=…) mountLogin 이 알아서 로그인을 마친다. 로그인 결과는 앱의 onAuthStateChanged 로 받는다.
//
// 가입: 처음 만들어진 계정이면 '김실장 가입하기' 창(약관 동의 버튼 하나)을 띄운다. 동의는 서버(/api/auth/consent)에
// 계정 한 곳으로 기록돼서, 원가계산기·알바관리·가격알림 중 한 곳에서 가입하면 다른 앱에서는 다시 묻지 않는다.
// 취소하면 방금 만든 계정을 지우고(/api/auth/delete-account) 로그아웃한다. mountLogin 에 app: 'alba' | 'price' 를 넘긴다.

const LAST_KEY = 'ksj-last-login';
const KAKAO_LOGIN_ENABLED = true;
// Apple 웹 로그인: Apple 개발자 콘솔 Services ID + Firebase Apple 설정이 끝나야 켠다 (원가계산기 APPLE_WEB_LOGIN 과 같이)
const APPLE_WEB_LOGIN = true;
// 로그인 방법: 웹·안드로이드 앱은 Google·카카오, 아이폰 앱(Capacitor)은 Google·카카오·Apple (원가계산기와 같게)
// 아이폰 앱 여부는 원가계산기와 같은 sessionStorage 값(kimsiljangApp)으로 이어받는다.
const IS_IOS_APP = (() => {
  try {
    if (new URLSearchParams(location.search).get('source') === 'ios'
      || (window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'ios')) sessionStorage.setItem('kimsiljangApp', 'ios');
    return sessionStorage.getItem('kimsiljangApp') === 'ios';
  } catch (_) { return false; }
})();
const iosPlugins = () => (IS_IOS_APP && window.Capacitor && window.Capacitor.Plugins) || {};
// 앱들이 쓰는 Firebase 와 같은 주소·버전이어야 같은 auth 를 쓸 수 있다
const FIREBASE_AUTH_URL = 'https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js';
// 앱마다 다른 것은 로고·이름·안내 문구뿐
const APPS = {
  price: { name: '식자재 가격알림', logo: '/price/icons/icon-192.png?v=4', desc: '찜한 식자재가 쌀 때 알려드려요.', out: '찜한 식자재와 알림 설정은 안전하게 저장돼 있어서\n다시 로그인하면 그대로 볼 수 있어요.' },
  toast: { name: '토스트 가게 알바하기', logo: '/toast/icon-192.png?v=5', desc: '로그인하면 게임 기록이 계정에 저장돼요.', out: '게임 기록은 이 기기에 그대로 남아요.' },
  alba: { name: '알바관리', logo: '/alba/icons/icon-192.png', desc: '김실장 계정으로 로그인해 주세요.', out: '알바 기록은 이 기기에 그대로 남아요.' },
};
const DEFAULT_APP = { name: '김실장', logo: '', desc: '김실장 서비스를 한 계정으로 써요.', out: '' };
const LABEL = { google: 'Google', kakao: '카카오', apple: 'Apple' };

const CSS = `
.ksjl-bg{position:fixed;inset:0;background:rgba(15,20,45,.45);z-index:9998;opacity:0;transition:opacity .22s}
.ksjl-bg.on{opacity:1}
.ksjl,.ksjl *{box-sizing:border-box}
.ksjl{position:fixed;left:50%;bottom:0;transform:translate(-50%,100%);width:100%;max-width:480px;max-height:92vh;max-height:92dvh;display:flex;flex-direction:column;
  background:#f5f6fa;border-radius:22px 22px 0 0;z-index:9999;transition:transform .28s cubic-bezier(.22,.8,.28,1);
  font-family:Pretendard,-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;font-size:15px;line-height:1.55;color:#1a1a2e;text-align:left;word-break:keep-all;letter-spacing:normal}
.ksjl.on{transform:translate(-50%,0)}
.ksjl[hidden],.ksjl-bg[hidden]{display:none}
.ksjl button{font-family:inherit;line-height:normal;cursor:pointer;margin:0;min-height:0;box-shadow:none}
.ksjl .ksjl-handle{width:40px;height:4px;background:#eaecf2;border-radius:2px;margin:10px auto 4px;flex-shrink:0}
.ksjl .ksjl-head{display:flex;align-items:center;justify-content:space-between;padding:10px 20px 14px;flex-shrink:0}
.ksjl .ksjl-title{flex:1;min-width:0;font-size:17px;font-weight:700}
.ksjl .ksjl-x{width:32px;height:32px;padding:0;border:0;border-radius:50%;background:none;display:flex;align-items:center;justify-content:center;color:#9096a8;font-size:20px;line-height:1}
.ksjl .ksjl-body{flex:1;overflow-y:auto;padding:0 20px 20px}
.ksjl .ksjl-foot{padding:12px 20px calc(14px + env(safe-area-inset-bottom));border-top:1px solid #eaecf2;flex-shrink:0}
.ksjl .ksjl-hero{text-align:center;padding:4px 10px 20px}
.ksjl .ksjl-logo{display:block;width:64px;height:64px;margin:0 auto 10px;border-radius:16px;object-fit:contain}
.ksjl .ksjl-name{font-size:20px;font-weight:700;margin-bottom:6px}
.ksjl .ksjl-desc{font-size:14px;color:#9096a8;line-height:1.55}
.ksjl .ksjl-btn{position:relative;display:flex;align-items:center;justify-content:center;gap:10px;width:100%;margin-top:10px;padding:15px;border:0;border-radius:12px;font-size:15px;font-weight:600}
.ksjl .ksjl-btn[hidden]{display:none}
.ksjl .ksjl-btn svg{width:20px;height:20px;flex-shrink:0}
.ksjl .ksjl-btn.google{margin-top:0;background:#fff;border:1px solid #dadce0;color:#3c4043}
.ksjl .ksjl-btn.kakao{background:#FEE500;color:rgba(0,0,0,.85)}
.ksjl .ksjl-btn.apple{background:#000;color:#fff}
.ksjl .ksjl-btn:active{opacity:.85}
.ksjl .ksjl-badge{display:none;position:absolute;top:-9px;right:12px;padding:2px 8px;border-radius:10px;background:#3b5fff;color:#fff;font-size:11px;font-weight:700}
.ksjl .ksjl-btn.last .ksjl-badge{display:inline-block}
.ksjl .ksjl-legal{margin-top:14px;font-size:12px;color:#9096a8;text-align:center;line-height:1.6}
.ksjl .ksjl-legal a,.ksjl .ksjl-agree a{color:#3b5fff;text-decoration:underline}
.ksjl.ksjl-join{display:block;background:#fff;padding:26px 22px calc(22px + env(safe-area-inset-bottom))}
.ksjl .ksjl-jt{font-size:20px;font-weight:800}
.ksjl .ksjl-js{margin-top:6px;font-size:14px;color:#9096a8}
.ksjl .ksjl-agree{margin-top:18px;font-size:14px;line-height:1.6;color:#4a4a6a}
.ksjl .ksjl-ok{display:block;width:100%;height:52px;margin-top:16px;border:0;border-radius:14px;background:#3b5fff;color:#fff;font-size:16px;font-weight:700}
.ksjl .ksjl-no{display:block;width:100%;height:44px;margin-top:6px;border:0;background:none;color:#9096a8;font-size:14px}
.ksjl .ksjl-me{display:flex;align-items:center;gap:14px;padding:20px;margin-bottom:14px;border-radius:14px;background:#fff;box-shadow:0 2px 10px rgba(15,20,45,.06)}
.ksjl .ksjl-ava{position:relative;width:52px;height:52px;border-radius:50%;overflow:hidden;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:#3b5fff;color:#fff;font-size:14px;font-weight:700}
.ksjl .ksjl-ava img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.ksjl .ksjl-who{flex:1;min-width:0}
.ksjl .ksjl-who b,.ksjl .ksjl-who span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ksjl .ksjl-who b{font-size:16px;font-weight:700;margin-bottom:2px}
.ksjl .ksjl-who span{font-size:13px;color:#9096a8}
.ksjl .ksjl-how{flex-shrink:0;width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center}
.ksjl .ksjl-how[hidden]{display:none}
.ksjl .ksjl-how svg{width:22px;height:22px}
.ksjl .ksjl-how.p-google{background:#fff;border:1px solid #e5e7eb}
.ksjl .ksjl-how.p-kakao{background:#FEE500}
.ksjl .ksjl-how.p-apple{background:#000;color:#fff}
.ksjl .ksjl-rows{margin-bottom:14px;border-radius:14px;background:#fff;box-shadow:0 2px 10px rgba(15,20,45,.06);overflow:hidden}
.ksjl .ksjl-rows[hidden]{display:none}
.ksjl .ksjl-row{display:flex;align-items:center;padding:16px 18px;border-bottom:1px solid #eaecf2}
.ksjl .ksjl-row:last-child{border-bottom:0}
.ksjl .ksjl-ic{width:32px;height:32px;margin-right:14px;border-radius:9px;background:#eef2ff;color:#3b5fff;display:flex;align-items:center;justify-content:center;flex-shrink:0}
.ksjl .ksjl-ic svg{width:18px;height:18px}
.ksjl .ksjl-lb{flex:1;font-size:14px;font-weight:500;white-space:nowrap}
.ksjl .ksjl-vl{min-width:0;margin-left:12px;font-size:13px;color:#9096a8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ksjl .ksjl-out{display:block;width:100%;padding:16px;border:0;border-radius:14px;background:#5b6072;color:#fff;font-size:15px;font-weight:700}
.ksjl .ksjl-out:disabled{opacity:.6}
`;

const G_SVG = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.2l7.9 6.2C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.3 5.7c4.3-4 7-9.9 7-17z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C1 16.6 0 20.2 0 24s1 7.4 2.7 10.8l7.9-6.2z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.3-5.7c-2 1.4-4.7 2.3-8.6 2.3-6.2 0-11.5-4.1-13.4-9.9l-7.9 6.2C6.6 42.6 14.6 48 24 48z"/></svg>';
const A_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.37 12.6c-.02-2.13 1.74-3.15 1.82-3.2-.99-1.45-2.54-1.65-3.09-1.67-1.31-.13-2.57.78-3.23.78-.67 0-1.69-.76-2.78-.74-1.43.02-2.75.83-3.49 2.11-1.49 2.58-.38 6.4 1.07 8.5.71 1.02 1.55 2.17 2.66 2.13 1.07-.04 1.47-.69 2.76-.69 1.29 0 1.65.69 2.78.67 1.15-.02 1.88-1.04 2.58-2.07.81-1.19 1.15-2.34 1.17-2.4-.03-.01-2.24-.86-2.25-3.42zM14.25 6.34c.59-.71.98-1.7.87-2.69-.85.03-1.87.56-2.48 1.27-.55.63-1.02 1.63-.89 2.6.94.07 1.9-.48 2.5-1.18z"/></svg>';
const K_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#191919" d="M12 3C6.48 3 2 6.48 2 10.77c0 2.77 1.86 5.2 4.66 6.57l-.95 3.5c-.08.3.26.54.52.37l4.17-2.77c.53.07 1.06.1 1.6.1 5.52 0 10-3.48 10-7.77S17.52 3 12 3z"/></svg>';

const STORE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 21v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5"/><path d="M17.774 10.31a1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.451 0 1.12 1.12 0 0 0-1.548 0 2.5 2.5 0 0 1-3.452 0 1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.77-3.248l2.889-4.184A2 2 0 0 1 7 2h10a2 2 0 0 1 1.653.873l2.895 4.192a2.5 2.5 0 0 1-3.774 3.244"/><path d="M4 10.95V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.05"/></svg>';
const PIN_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 5-5.5 10.2-7.4 11.8a1 1 0 0 1-1.2 0C9.5 20.2 4 15 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>';
const headHTML = (t) => `<div class="ksjl-handle"></div><div class="ksjl-head"><div class="ksjl-title">${t}</div><button class="ksjl-x" type="button" aria-label="닫기">✕</button></div>`;

export function mountLogin({ auth, firebase, toast = (m) => alert(m), onLogin, app = '' } = {}) {
  const fb = firebase || {};
  const info = APPS[app] || DEFAULT_APP;
  const appleOn = (IS_IOS_APP || APPLE_WEB_LOGIN) && !!fb.OAuthProvider;
  let root = null, bg = null;

  function build() {
    if (root) return;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    bg = document.createElement('div'); bg.className = 'ksjl-bg'; bg.hidden = true;
    root = document.createElement('div'); root.className = 'ksjl'; root.hidden = true; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true');
    root.innerHTML = `
      ${headHTML('')}
      <div class="ksjl-body"><div class="ksjl-hero">
        ${info.logo ? `<img class="ksjl-logo" src="${info.logo}" alt="">` : ''}
        <div class="ksjl-name">${info.name}</div>
        <div class="ksjl-desc">${info.desc}<br>이미 쓰고 계셨다면 <b>처음 가입한 방법</b>으로 로그인해 주세요.</div>
      </div></div>
      <div class="ksjl-foot">
        <button class="ksjl-btn google" type="button" data-login="google">${G_SVG}Google 계정으로 계속하기<span class="ksjl-badge">지난번에 사용</span></button>
        <button class="ksjl-btn kakao" type="button" data-login="kakao" ${KAKAO_LOGIN_ENABLED ? '' : 'hidden'}>${K_SVG}카카오로 계속하기<span class="ksjl-badge">지난번에 사용</span></button>
        <button class="ksjl-btn apple" type="button" data-login="apple" ${appleOn ? '' : 'hidden'}>${A_SVG}Apple로 계속하기<span class="ksjl-badge">지난번에 사용</span></button>
        <div class="ksjl-legal"><a href="/terms/" target="_blank" rel="noopener">서비스 이용약관</a>과 <a href="/privacy/" target="_blank" rel="noopener">개인정보 처리방침</a>을 확인할 수 있어요.<br>처음 오셨다면 다음 화면에서 동의하고 가입해요.</div>
      </div>`;
    root.setAttribute('aria-label', '로그인');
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

  // 아이폰 앱: 앱 안 웹 화면에서는 구글이 로그인을 막는다 → 아이폰 기본 로그인 창(Google·Apple)으로 받은 토큰으로 로그인
  async function nativeLogin(N, method) {
    try {
      const r = method === 'apple' ? await N.signInWithApple({ skipNativeAuth: true }) : await N.signInWithGoogle({ skipNativeAuth: true });
      const c = r && r.credential;
      if (!c || !c.idToken) return; // 로그인 창을 닫음
      const cred = method === 'apple'
        ? new fb.OAuthProvider('apple.com').credential({ idToken: c.idToken, rawNonce: c.nonce })
        : fb.GoogleAuthProvider.credential(c.idToken);
      const { signInWithCredential } = await import(FIREBASE_AUTH_URL);
      const res = await signInWithCredential(auth, cred);
      remember(method); close(); onLogin && onLogin(res.user, method);
    } catch (e) {
      const why = String((e && (e.code || e.message)) || '').replace(/\s+/g, ' ').slice(0, 60);
      if (/cancel|closed|1001/i.test(why)) return;
      if (/account-exists-with-different-credential/.test(why)) toast('같은 이메일로 가입한 다른 로그인 방법이 있어요. 처음 가입한 방법으로 로그인해 주세요.');
      else toast(LABEL[method] + ' 로그인에 실패했어요. 다시 시도해 주세요.' + (why ? `\n(${why})` : ''));
    }
  }

  async function google() {
    const N = iosPlugins().FirebaseAuthentication;
    if (N) return nativeLogin(N, 'google');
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

  // Apple: Firebase 팝업 (원가계산기 웹과 같은 방식). 앱에서 firebase.OAuthProvider 를 넘겨야 버튼이 보인다
  async function apple() {
    if (!appleOn) return;
    const N = iosPlugins().FirebaseAuthentication;
    if (N) return nativeLogin(N, 'apple');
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

  // 아이폰 앱의 카카오: 원가계산기(loginWithKakaoSdk, openKakaoInAppBrowser)와 같은 방식
  // 1) 카카오 부품이 있으면 카카오톡 앱으로, 2) 없으면 아이폰 기본 브라우저 창으로 열고 com.kimsiljang.cal://kakao 로 돌아온다
  const kakaoFail = (why) => toast('카카오 로그인에 실패했어요. 다시 시도해 주세요.' + (why ? `\n(${String(why).slice(0, 40)})` : ''));
  const b64u = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64u = (v) => Uint8Array.from(atob(v.replace(/-/g, '+').replace(/_/g, '/')), (ch) => ch.charCodeAt(0));
  let kakaoKey = null;
  async function kakaoSdk(P) {
    let r;
    try { r = await P.KimsiljangKakao.login(); } catch (e) {
      const m = String((e && (e.message || e.code)) || '');
      if (/cancel/i.test(m)) return;
      if (/not_configured/.test(m) && P.Browser && P.App) return kakaoBrowser(P);
      return kakaoFail(m);
    }
    try {
      const res = await fetch('/api/auth/kakao', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ accessToken: r && r.accessToken }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.token) throw new Error(j.error || 'http_' + res.status);
      await kakaoSignIn(j.token);
    } catch (e) { kakaoFail((e && e.message) || 'server'); }
  }
  async function kakaoBrowser(P) {
    kakaoKey = crypto.getRandomValues(new Uint8Array(32));
    try {
      await P.Browser.open({ url: location.origin + '/api/auth/kakao?app=ios&return=' + encodeURIComponent(location.pathname) + '&pk=' + b64u(kakaoKey), presentationStyle: 'popover' });
    } catch (_) { toast('카카오 로그인 창을 열지 못했어요'); }
  }
  (function listenKakaoReturn() {
    const P = iosPlugins();
    if (!P.Browser || !P.App) return;
    P.App.addListener('appUrlOpen', async (ev) => {
      const u = String((ev && ev.url) || '');
      if (!u.startsWith('com.kimsiljang.cal://kakao')) return;
      try { await P.Browser.close(); } catch (_) {}
      const params = new URLSearchParams(u.split('#')[1] || '');
      const err = params.get('kakao_error');
      if (err) { if (err !== 'cancelled') kakaoFail(err); return; }
      try {
        if (!kakaoKey) throw new Error('no_key');
        const [iv, ct] = (params.get('d') || '').split('.');
        const key = await crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', kakaoKey), 'AES-GCM', false, ['decrypt']);
        const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64u(iv) }, key, unb64u(ct));
        kakaoKey = null;
        await kakaoSignIn(new TextDecoder().decode(plain));
      } catch (_) { kakaoFail('app'); }
    });
  })();

  function kakao() {
    close();
    const P = iosPlugins();
    if (P.KimsiljangKakao) return kakaoSdk(P);
    if (P.Browser && P.App) return kakaoBrowser(P);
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
    if (token) await kakaoSignIn(token);
  }
  async function kakaoSignIn(token) {
    if (!fb.signInWithCustomToken) return;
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
      st.className = 'ksjl ksjl-join'; st.setAttribute('role', 'dialog'); st.setAttribute('aria-modal', 'true'); st.setAttribute('aria-label', '김실장 가입하기');
      st.innerHTML = `
        <div class="ksjl-jt">김실장 가입하기</div>
        <div class="ksjl-js">처음 오셨네요! 버튼 하나면 가입이 끝나요.<br>원가계산기·알바관리·식자재 가격알림을 이 계정 하나로 써요.</div>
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

  // ── 로그아웃 (원가계산기와 같은 확인 창) ──
  async function logout() {
    if (!confirm('로그아웃할까요?' + (info.out ? '\n\n' + info.out : ''))) return false;
    try { await auth.signOut(); toast('로그아웃했어요'); return true; }
    catch (_) { toast('로그아웃하지 못했어요. 다시 시도해 주세요.'); return false; }
  }

  // ── 계정 (로그인한 뒤: 이름·이메일·로그인 방법·가게·로그아웃) ──
  let accountOpen = false;
  function account() {
    const user = auth && auth.currentUser;
    if (!user) { open(); return; }
    if (accountOpen) return;
    accountOpen = true;
    build();
    let how = ''; try { how = localStorage.getItem(LAST_KEY) || ''; } catch (_) {}
    const ids = (user.providerData || []).map((p) => p && p.providerId);
    if (String(user.uid || '').startsWith('kakao:')) how = 'kakao';
    else if (!ids.includes(how + '.com')) {
      how = ids.includes('apple.com') ? 'apple' : ids.includes('google.com') ? 'google' : '';
    }
    const st = document.createElement('div');
    st.className = 'ksjl'; st.setAttribute('role', 'dialog'); st.setAttribute('aria-modal', 'true'); st.setAttribute('aria-label', '계정');
    st.innerHTML = `
      ${headHTML('계정')}
      <div class="ksjl-body">
        <div class="ksjl-me"><div class="ksjl-ava"></div><div class="ksjl-who"><b></b><span></span></div><div class="ksjl-how" role="img" hidden></div></div>
        <div class="ksjl-rows" hidden></div>
        <div class="ksjl-phone"></div>
      </div>
      <div class="ksjl-foot"><button class="ksjl-out" type="button">로그아웃</button></div>`;
    // 휴대폰 번호 (선택): 다른 방법으로 로그인한 내 계정을 찾아 하나로 합친다 (/common/phone-link.js)
    import('/common/phone-link.js?v=1').then((m) => m.mountPhoneLink({
      el: st.querySelector('.ksjl-phone'), auth, toast, appleWeb: APPLE_WEB_LOGIN,
      onSwitch: fb.signInWithCustomToken ? (token) => fb.signInWithCustomToken(auth, token) : undefined,
    })).catch(() => {});
    // 이름·이메일·가게 정보는 사용자가 정한 값이라 textContent 로만 넣는다
    const draw = (name, initial, photo, store = {}) => {
      const ava = st.querySelector('.ksjl-ava'); ava.textContent = initial;
      if (photo) {
        const img = document.createElement('img');
        img.alt = ''; img.referrerPolicy = 'no-referrer'; img.onerror = () => img.remove(); img.src = photo;
        ava.append(img);
      }
      st.querySelector('.ksjl-who b').textContent = name;
      st.querySelector('.ksjl-who span').textContent = name === user.email ? '' : (user.email || '');
      const rows = st.querySelector('.ksjl-rows'); rows.textContent = '';
      for (const [icon, label, value] of [[STORE_SVG, '업종', store.category], [PIN_SVG, '가게 이름', store.name]]) {
        if (!value) continue;
        const row = document.createElement('div'); row.className = 'ksjl-row';
        row.innerHTML = `<div class="ksjl-ic">${icon}</div><div class="ksjl-lb">${label}</div><div class="ksjl-vl"></div>`;
        row.querySelector('.ksjl-vl').textContent = value;
        rows.append(row);
      }
      rows.hidden = !rows.children.length;
    };
    const first = user.displayName || user.email || '사장님';
    draw(first, [...first][0], user.photoURL);
    // 원가계산기에서 정한 별명·사진·업종, 공통 가게 정보로 바꿔 그린다 (상단 칩과 같은 이름)
    import('/common/account-bar.js?v=1').then(async (m) => {
      const sh = await m.fetchShared(user);
      if (!sh) return;
      const p = sh.profile || {}, name = m.bossName(user, sh);
      draw(name, m.initialOf ? m.initialOf(name) : [...name][0], p.photo || user.photoURL, sh.store || {});
    }).catch(() => {});
    if (LABEL[how]) {
      const h = st.querySelector('.ksjl-how');
      h.classList.add('p-' + how); h.innerHTML = { google: G_SVG, kakao: K_SVG, apple: A_SVG }[how];
      h.title = LABEL[how] + '로 로그인했어요'; h.setAttribute('aria-label', h.title); h.hidden = false;
    }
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
      if (await logout()) done(); else out.disabled = false;
    });
  }

  return { open, close, google, kakao, apple, account, logout, appleEnabled: appleOn };
}
