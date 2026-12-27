// 김실장 웹 카카오 로그인 — 휴대폰·태블릿(아이폰·아이패드·안드로이드)이면 카카오 JavaScript SDK 로 카카오톡 앱을 바로 연다.
// 컴퓨터이거나 SDK 를 못 쓰면 지금처럼 카카오 로그인 화면(/api/auth/kakao)으로 보낸다.
// 카카오톡에서 동의하면 같은 서버 주소(/api/auth/kakao?code=…&state=…)로 돌아와서, 서버가 Firebase 로그인 표를 만들어 준다.
//
// 쓰는 법: import { startKakaoLogin } from '/common/kakao-talk.js?v=1';  startKakaoLogin(location.pathname + location.search);
// 카카오 JavaScript 키는 공개 키다 (카카오 개발자 콘솔 → 앱 키 → JavaScript 키, 플랫폼 Web 에 www.kimsiljang.com 등록 필요).

const KAKAO_JS_KEY = '8d0ac8e1ceae80170d7371b7a9ec2cf2';
const SDK_URL = 'https://t1.kakaocdn.net/kakao_js_sdk/2.8.3/kakao.min.js';
const SDK_SRI = 'sha384-oroumrnFVE0xtgqyDZJARgERibXg2C28380uaUZz2kHDS5CR7tu20eGiOU6GkTpy';

function isPhoneOrTablet() {
  const ua = navigator.userAgent || '';
  if (/iphone|ipad|ipod|android/i.test(ua)) return true;
  return /macintosh/i.test(ua) && navigator.maxTouchPoints > 1; // 아이패드 Safari 는 맥처럼 보인다
}

let sdkPromise = null;
function loadSdk() {
  if (window.Kakao && window.Kakao.Auth) return Promise.resolve(window.Kakao);
  if (!sdkPromise) {
    sdkPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = SDK_URL; s.integrity = SDK_SRI; s.crossOrigin = 'anonymous'; s.async = true;
      s.onload = () => (window.Kakao ? resolve(window.Kakao) : reject(new Error('no_kakao')));
      s.onerror = () => { sdkPromise = null; reject(new Error('sdk_load')); };
      document.head.appendChild(s);
    });
  }
  return sdkPromise;
}

export function kakaoTalkAvailable() {
  return !!KAKAO_JS_KEY && isPhoneOrTablet();
}

export async function startKakaoLogin(returnPath) {
  const ret = returnPath || (location.pathname + location.search);
  const webLogin = () => { location.href = '/api/auth/kakao?return=' + encodeURIComponent(ret); };
  if (!kakaoTalkAvailable()) return webLogin();
  try {
    const [Kakao, r] = await Promise.all([
      loadSdk(),
      fetch('/api/auth/kakao?js=1&return=' + encodeURIComponent(ret), { credentials: 'same-origin' }).then((x) => (x.ok ? x.json() : Promise.reject(new Error('state_' + x.status)))),
    ]);
    if (!r || !r.state || !r.redirectUri) throw new Error('no_state');
    if (!Kakao.isInitialized()) Kakao.init(KAKAO_JS_KEY);
    Kakao.Auth.authorize({ redirectUri: r.redirectUri, state: r.state, throughTalk: true });
  } catch (_) {
    webLogin();
  }
}
