// 김실장 공통 "휴대폰 번호 (선택)" — 다른 방법으로 로그인해 계정이 둘 생겼을 때 내 자료를 찾아 하나로 합친다.
// 원가계산기 계정 화면과 공통 로그인(/common/login.js)의 계정 창이 같이 쓴다.
//
// 쓰는 법:
//   import('/common/phone-link.js?v=1').then((m) => m.mountPhoneLink({ el, auth, toast, appleWeb, onSwitch }));
//     el       : 이 줄을 그릴 빈 칸 (로그인하지 않았으면 아무것도 그리지 않는다)
//     auth     : 앱의 Firebase auth (앱과 같은 Firebase 11.6.0)
//     appleWeb : 웹 Apple 로그인이 켜져 있는지 (앱의 APPLE_WEB_LOGIN 을 그대로 넘긴다)
//     onSwitch : 합친 뒤 '다른 계정'을 남겼을 때 그 계정으로 다시 로그인하는 함수 (token) => Promise. 없으면 여기서 로그인한다.
//
// 흐름: 번호 저장(/api/auth/phone) → 같은 번호의 다른 계정이 있으면 "같은 분이세요?" → 그 계정의 방법으로 한 번 로그인(본인 확인)
//       → 두 계정 모두 자료가 있을 때만 어느 쪽을 남길지 고르기 → 합치기(/api/auth/merge).
// - 번호가 같다는 것만으로는 합치지 않는다. 서버가 두 계정의 로그인 표를 모두 확인한다.
// - 본인 확인 로그인은 따로 만든 두 번째 Firebase 앱에서 한다 → 지금 로그인은 그대로다 (이 기기에 저장하지도 않는다).
// - 이 화면에서 바로 확인할 수 있는 방법: 웹·안드로이드 앱은 Google, 아이폰 앱은 Google·Apple·카카오(카카오톡 부품이 있는 앱).
//   그 밖에는 "그 방법으로 로그인한 뒤 번호를 한 번 더 저장해 주세요"로 안내한다 (반대쪽에서 시작하면 된다).

const FB = 'https://www.gstatic.com/firebasejs/11.6.0/'; // 앱들과 같은 주소·버전
const LABEL = { google: 'Google', kakao: '카카오', apple: 'Apple' };
const IS_IOS_APP = (() => {
  try {
    return sessionStorage.getItem('kimsiljangApp') === 'ios'
      || !!(window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'ios');
  } catch (_) { return false; }
})();
const iosPlugins = () => (IS_IOS_APP && window.Capacitor && window.Capacitor.Plugins) || {};

const CSS = `
.ksjph,.ksjph *,.ksjph-dlg,.ksjph-dlg *{box-sizing:border-box}
.ksjph{margin-bottom:14px;padding:16px 18px;border-radius:14px;background:#fff;box-shadow:0 2px 10px rgba(15,20,45,.06);
  font-family:Pretendard,-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;color:#1a1a2e;text-align:left;word-break:keep-all}
.ksjph label{display:block;font-size:14px;font-weight:500}
.ksjph label span{color:#9096a8;font-weight:400}
.ksjph-in{display:flex;gap:8px;margin-top:10px}
.ksjph-in input{flex:1;min-width:0;height:44px;padding:0 12px;border:1px solid #dfe2ea;border-radius:10px;background:#fff;color:#1a1a2e;font:inherit;font-size:15px;font-weight:400}
.ksjph-in input::placeholder{color:#b8bdcb}
.ksjph-in input:focus{outline:2px solid #3b5fff;outline-offset:-1px}
.ksjph-in button{flex-shrink:0;height:44px;padding:0 16px;border:0;border-radius:10px;background:#3b5fff;color:#fff;font:inherit;font-size:14px;font-weight:700;cursor:pointer}
.ksjph-in button:disabled{opacity:.5}
.ksjph-tip{margin-top:8px;font-size:12.5px;line-height:1.5;color:#9096a8}
.ksjph-tip.bad{color:#e63946}
.ksjph-bg{position:fixed;inset:0;z-index:10050;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(15,20,45,.5)}
.ksjph-dlg{width:100%;max-width:380px;max-height:90vh;overflow-y:auto;padding:24px 20px 20px;border-radius:18px;background:#fff;
  font-family:Pretendard,-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;font-size:15px;line-height:1.55;color:#1a1a2e;text-align:left;word-break:keep-all}
.ksjph-dlg h3{margin:0 0 8px;font-size:18px;font-weight:800;line-height:1.4}
.ksjph-dlg p{margin:0 0 6px;font-size:14px;color:#4a4a6a}
.ksjph-dlg .warn{color:#e63946;font-weight:600}
.ksjph-dlg button{display:block;width:100%;margin:10px 0 0;border:0;border-radius:12px;font:inherit;cursor:pointer}
.ksjph-dlg .ok{height:50px;background:#3b5fff;color:#fff;font-size:15px;font-weight:700}
.ksjph-dlg .ok:disabled{opacity:.5}
.ksjph-dlg .no{height:42px;background:none;color:#9096a8;font-size:14px}
.ksjph-dlg .card{display:block;width:100%;margin-top:10px;padding:14px;border:2px solid #eaecf2;border-radius:12px;background:#fff;color:#1a1a2e;text-align:left;font-size:14px}
.ksjph-dlg .card.on{border-color:#3b5fff;background:#eef2ff}
.ksjph-dlg .card b{display:block;margin-bottom:2px;font-size:15px}
.ksjph-dlg .card span{display:block;color:#4a4a6a}
`;
let cssDone = false;
function addCss() {
  if (cssDone) return;
  cssDone = true;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
}

// '01012345678' → '010-1234-5678' (적는 중에도 맞춰 준다)
export function formatPhone(v) {
  const d = String(v || '').replace(/\D/g, '').slice(0, 11);
  if (d.length < 4) return d;
  if (d.length < 8) return d.slice(0, 3) + '-' + d.slice(3);
  return d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7);
}
// 010 번호 11자리면 숫자만, 빈 값이면 '', 아니면 null (서버 lib/account-merge.js 의 normalizePhone 과 같은 규칙)
export function cleanPhone(v) {
  let d = String(v || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('82')) d = '0' + d.slice(2);
  return /^010\d{8}$/.test(d) ? d : null;
}

// 이 화면에서 그 방법으로 바로 로그인(본인 확인)할 수 있는지: 'popup' | 'native' | 'kakao-sdk' | ''
export function verifyWay(method, { ios = IS_IOS_APP, plugins = iosPlugins(), appleWeb = false } = {}) {
  if (method === 'google') return ios ? (plugins.FirebaseAuthentication ? 'native' : '') : 'popup';
  if (method === 'apple') return ios ? (plugins.FirebaseAuthentication ? 'native' : '') : (appleWeb ? 'popup' : '');
  if (method === 'kakao') return ios && plugins.KimsiljangKakao ? 'kakao-sdk' : ''; // 웹 카카오는 페이지가 넘어가서 여기서는 안 한다
  return '';
}
// 다른 계정의 로그인 방법들 중 여기서 확인할 수 있는 것 하나. 없으면 안내 문구.
export function pickVerify(methods, env) {
  for (const m of methods || []) { const way = verifyWay(m, env); if (way) return { method: m, way }; }
  const m = (methods || [])[0];
  const ios = env && env.ios !== undefined ? env.ios : IS_IOS_APP;
  const where = m === 'apple' && !ios ? '아이폰 앱에서 Apple로' : `${LABEL[m] || '그 방법으'}로`;
  return { method: m, way: '', guide: `이 화면에서는 합칠 수 없어요.\n${where} 로그인한 다음, 계정에서 이 번호를 한 번 더 저장해 주세요.` };
}

const day = (t) => { if (!t) return ''; const d = new Date(t); return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`; };
// 자료 요약 한 줄 (서버가 준 숫자만 쓴다)
export function summaryLines(s) {
  const parts = [];
  if (s.menus || s.ingredients) parts.push(`메뉴 ${s.menus || 0}개 · 식자재 ${s.ingredients || 0}개`);
  if (s.watches) parts.push(`찜한 식자재 ${s.watches}개`);
  if (s.subscribed) parts.push('구독 이용 중');
  if (!parts.length) parts.push('자료 없음');
  if (s.lastUsed) parts.push(`마지막 사용 ${day(s.lastUsed)}`);
  return parts;
}

export function mountPhoneLink({ el, auth, toast = (m) => alert(m), appleWeb = false, onSwitch } = {}) {
  const user = auth && auth.currentUser;
  if (!el) return null;
  el.textContent = '';
  if (!user) return null;
  addCss();

  const box = document.createElement('div'); box.className = 'ksjph';
  box.innerHTML = `
    <label for="ksjph-input">휴대폰 번호 <span>(선택)</span></label>
    <div class="ksjph-in"><input id="ksjph-input" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="010-1234-5678" maxlength="13"><button type="button">저장</button></div>
    <div class="ksjph-tip">다른 방법으로 로그인해도 내 자료를 찾을 수 있어요</div>`;
  el.append(box);
  const input = box.querySelector('input'), save = box.querySelector('button'), tip = box.querySelector('.ksjph-tip');
  const TIP = tip.textContent;
  const say = (msg, bad) => { tip.textContent = msg || TIP; tip.classList.toggle('bad', !!bad); };
  input.addEventListener('input', () => { input.value = formatPhone(input.value); say(''); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') save.click(); });

  async function api(path, method = 'GET', body) {
    const r = await fetch(path, { method, headers: { Authorization: 'Bearer ' + await auth.currentUser.getIdToken(), 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || '잠시 후 다시 시도해 주세요.'), { code: j.code, status: r.status });
    return j;
  }

  api('/api/auth/phone').then((j) => { if (!input.value) input.value = formatPhone(j.phone); }).catch(() => {});

  save.addEventListener('click', async () => {
    const phone = cleanPhone(input.value);
    if (phone === null) { say('010으로 시작하는 휴대폰 번호 11자리를 적어 주세요.', true); return; }
    save.disabled = true;
    try {
      const j = await api('/api/auth/phone', 'POST', { phone });
      input.value = formatPhone(j.phone);
      say('');
      if (!j.phone) toast('휴대폰 번호를 지웠어요');
      else if (j.match && j.match.methods && j.match.methods.length) askMerge(j.match.methods);
      else toast('휴대폰 번호를 저장했어요');
    } catch (e) { say(e.message, true); }
    save.disabled = false;
  });

  // ── 합치기 창 (창 하나에서 끝낸다) ──
  let link = null; // 본인 확인용 두 번째 Firebase 앱 { A, app, auth }
  async function linkAuth() {
    if (link) return link;
    const [{ initializeApp }, A] = await Promise.all([import(FB + 'firebase-app.js'), import(FB + 'firebase-auth.js')]);
    const app = initializeApp(auth.app.options, 'ksj-link-' + Date.now());
    // 이 기기에 저장하지 않는다 (지금 로그인과 섞이지 않게)
    link = { A, app, auth: A.initializeAuth(app, { persistence: A.inMemoryPersistence, popupRedirectResolver: A.browserPopupRedirectResolver }) };
    return link;
  }
  async function dropLink() {
    const l = link; link = null;
    if (!l) return;
    try { await l.A.signOut(l.auth); } catch (_) {}
    try { const { deleteApp } = await import(FB + 'firebase-app.js'); await deleteApp(l.app); } catch (_) {}
  }

  // 다른 계정으로 로그인해서 그 계정의 ID 토큰을 받는다. 취소하면 null.
  async function verify({ method, way }) {
    const l = await linkAuth(), A = l.A;
    try {
      let res;
      if (way === 'popup') {
        const provider = method === 'apple' ? new A.OAuthProvider('apple.com') : new A.GoogleAuthProvider();
        res = await A.signInWithPopup(l.auth, provider);
      } else if (way === 'native') {
        const N = iosPlugins().FirebaseAuthentication;
        const r = method === 'apple' ? await N.signInWithApple({ skipNativeAuth: true }) : await N.signInWithGoogle({ skipNativeAuth: true });
        const c = r && r.credential;
        if (!c || !c.idToken) return null;
        const cred = method === 'apple'
          ? new A.OAuthProvider('apple.com').credential({ idToken: c.idToken, rawNonce: c.nonce })
          : A.GoogleAuthProvider.credential(c.idToken);
        res = await A.signInWithCredential(l.auth, cred);
      } else if (way === 'kakao-sdk') {
        const r = await iosPlugins().KimsiljangKakao.login();
        const k = await fetch('/api/auth/kakao', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ accessToken: r && r.accessToken }) });
        const j = await k.json().catch(() => ({}));
        if (!k.ok || !j.token) throw new Error(j.error || 'http_' + k.status);
        res = await A.signInWithCustomToken(l.auth, j.token);
      }
      return res && res.user ? await res.user.getIdToken() : null;
    } catch (e) {
      const why = String((e && (e.code || e.message)) || '');
      if (/cancel|closed|1001/i.test(why)) return null;
      throw new Error(`${LABEL[method]} 로그인을 마치지 못했어요. 다시 시도해 주세요.`);
    }
  }

  function askMerge(methods) {
    const plan = pickVerify(methods, { appleWeb });
    const bg = document.createElement('div'); bg.className = 'ksjph-bg';
    const dlg = document.createElement('div'); dlg.className = 'ksjph-dlg'; dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true');
    bg.append(dlg); document.body.append(bg);
    const close = () => { bg.remove(); dropLink(); };
    // 제목·설명·버튼을 다시 그린다. lines 는 글자로만 넣는다.
    const show = (title, lines, buttons) => {
      dlg.textContent = '';
      const h = document.createElement('h3'); h.textContent = title; dlg.append(h);
      for (const [text, cls] of lines) { const p = document.createElement('p'); p.textContent = text; p.style.whiteSpace = 'pre-line'; if (cls) p.className = cls; dlg.append(p); }
      const made = buttons.map(([text, cls, fn]) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = text; b.addEventListener('click', fn); dlg.append(b); return b; });
      if (made[0]) made[0].focus();
      return made;
    };
    const failed = (msg) => show('합치지 못했어요', [[msg]], [['확인', 'ok', close]]);
    const how = methods.map((m) => LABEL[m]).filter(Boolean).join(' · ');

    if (!plan.way) {
      show('같은 분이세요?', [[`이 번호로 가입한 계정이 있어요. (${how}로 가입)`], [plan.guide]], [['확인', 'ok', close]]);
      return;
    }
    linkAuth().catch(() => {}); // 버튼을 누르자마자 로그인 창을 띄울 수 있게 미리 준비
    let otherToken = '';
    const start = async () => {
      try {
        show('확인하고 있어요', [[`${LABEL[plan.method]} 로그인 창에서 그 계정으로 로그인해 주세요.`]], []);
        otherToken = await verify(plan);
        if (!otherToken) return first();
        await merge();
      } catch (e) { failed(e.message); }
    };
    const first = () => show('같은 분이세요?',
      [[`이 번호로 가입한 계정이 있어요. (${how}로 가입)`], [`${LABEL[plan.method]}로 한 번 로그인하면 두 계정을 하나로 합쳐 드려요.`]],
      [[`네, ${LABEL[plan.method]}로 로그인할게요`, 'ok', start], ['아니요', 'no', close]]);

    async function merge(keep) {
      show('합치고 있어요', [['잠시만 기다려 주세요.']], []);
      let j;
      try { j = await api('/api/auth/merge', 'POST', { otherToken, keep }); }
      catch (e) { return failed(e.message); }
      if (j.needChoice) return choose(j);
      if (j.kept === 'other' && j.token) {
        try {
          if (onSwitch) await onSwitch(j.token);
          else { const { signInWithCustomToken } = await import(FB + 'firebase-auth.js'); await signInWithCustomToken(auth, j.token); }
        } catch (_) {
          return show('계정을 하나로 합쳤어요', [['다시 로그인하면 합친 자료가 보여요.']], [['확인', 'ok', () => { close(); location.reload(); }]]);
        }
      }
      show('계정을 하나로 합쳤어요', [['이제 어느 방법으로 로그인해도 같은 자료가 보여요.']], [['확인', 'ok', close]]);
    }

    // 두 계정 모두 자료가 있을 때만: 어느 쪽을 남길지 한 번 고른다
    function choose(j) {
      let pick = '';
      dlg.textContent = '';
      const h = document.createElement('h3'); h.textContent = '어느 쪽 자료를 남길까요?'; dlg.append(h);
      const cards = [['current', '지금 로그인한 계정', j.current], ['other', `${LABEL[plan.method]}로 확인한 계정`, j.other]].map(([key, title, s]) => {
        const c = document.createElement('button'); c.type = 'button'; c.className = 'card'; c.setAttribute('aria-pressed', 'false');
        const b = document.createElement('b'); b.textContent = s.store ? `${title} · ${s.store}` : title; c.append(b);
        for (const line of summaryLines(s)) { const sp = document.createElement('span'); sp.textContent = line; c.append(sp); }
        c.addEventListener('click', () => {
          pick = key; ok.disabled = false;
          cards.forEach((x) => { x.classList.toggle('on', x === c); x.setAttribute('aria-pressed', String(x === c)); });
        });
        dlg.append(c);
        return c;
      });
      const w = document.createElement('p'); w.className = 'warn'; w.style.marginTop = '12px'; w.textContent = '안 고른 쪽 자료는 지워져요. 되돌릴 수 없어요.'; dlg.append(w);
      const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'ok'; ok.textContent = '고른 자료만 남기고 합치기'; ok.disabled = true;
      ok.addEventListener('click', () => merge(pick)); dlg.append(ok);
      const no = document.createElement('button'); no.type = 'button'; no.className = 'no'; no.textContent = '그만두기'; no.addEventListener('click', close); dlg.append(no);
    }

    first();
  }

  return { askMerge };
}
