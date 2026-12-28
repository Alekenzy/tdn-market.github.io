/* Загрузчик сцены города: виды лежат в js/city/*.js, поэтому страница работает и с сервера, и двойным кликом. */
(function () {
  var files = {}, jobs = {};
  window.TDNPack = function (o) {
    Object.keys(o).forEach(function (k) {
      var s = atob(o[k][1]), a = new Uint8Array(s.length);
      for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
      files[k] = new Blob([a], { type: o[k][0] });
    });
  };
  /* id: «вид/слой», например 0/bg, 0_1_2/z, 3/v */
  window.TDNCity = function (id) {
    var v = id.split('/')[0].split('_'), p = /\/v$/.test(id) ? 'move-' + v[0] : v.length > 1 ? 'fly-' + v[0] + '-' + v[1] : 'stop-' + v[0];
    jobs[p] = jobs[p] || new Promise(function (ok, no) {
      var s = document.createElement('script');
      s.src = 'js/city/' + p + '.js';
      s.onload = ok;
      s.onerror = function () { delete jobs[p]; s.remove(); no(Error('нет файла ' + s.src)); };
      document.head.appendChild(s);
    });
    return jobs[p].then(function () { if (!files[id]) throw Error('нет слоя ' + id); return files[id]; });
  };
})();
