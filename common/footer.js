/*
 * 김실장 공통 푸터 — 서비스 링크 목록
 * 서비스가 늘거나 이름이 바뀌면 이 파일의 SERVICES 만 고치면 모든 서비스 하단에 반영된다.
 *
 * 쓰는 법 (각 서비스 페이지):
 *   <span data-ks-services="cal" style="display:contents">...지금 링크(스크립트가 안 될 때 보임)...</span>
 *   <script src="https://www.kimsiljang.com/common/footer.js" defer></script>
 *
 *   data-ks-services : 지금 페이지의 서비스 id (그 서비스 링크는 빼고 보여 준다)
 *   data-ks-sep      : 링크 사이에 넣을 구분 글자 (예: "·"). 없으면 구분 글자 없이 링크만
 *   data-ks-lead     : "sep" 이면 첫 링크 앞에도 구분 글자를 넣는다 (앞에 다른 링크가 있을 때)
 */
(function () {
  var SERVICES = [
    { id: 'cal',   name: '원가계산기',      url: 'https://www.kimsiljang.com/cal/intro' },
    { id: 'price', name: '식자재 가격알림', url: 'https://www.kimsiljang.com/price/intro' },
    { id: 'alba',  name: '알바관리',        url: 'https://www.kimsiljang.com/alba/intro' },
    { id: 'toast', name: '토스트 알바 게임', url: 'https://www.kimsiljang.com/toast/intro/' },
    { id: 'community', name: '커뮤니티', url: 'https://www.kimsiljang.com/community/' },
    { id: 'home',  name: '김실장 홈',        url: 'https://www.kimsiljang.com/' }
  ];

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function fill() {
    var els = document.querySelectorAll('[data-ks-services]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var current = el.getAttribute('data-ks-services');
      var sep = el.getAttribute('data-ks-sep');
      var lead = el.getAttribute('data-ks-lead') === 'sep';
      var html = '';
      var n = 0;
      for (var j = 0; j < SERVICES.length; j++) {
        var s = SERVICES[j];
        if (s.id === current) continue;
        if (sep && (n > 0 || lead)) html += (n > 0 ? '&nbsp;' : ' ') + '<span class="footer-sep">' + esc(sep) + '</span> ';
        html += '<a style="white-space:nowrap" href="' + esc(s.url) + '">' + esc(s.name) + '</a>';
        n++;
      }
      el.innerHTML = html;
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fill);
  else fill();
})();
