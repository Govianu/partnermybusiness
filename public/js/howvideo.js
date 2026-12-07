/* "How it works" explainer video with its parts as chapters: tap one to jump there, the one playing is highlighted.
   Put <div data-how-video></div> where it should appear and load /css/howvideo.css and this file. */
(function () {
  var SRC = '/media/how-it-works.mp4', POSTER = '/media/how-it-works.jpg';
  // [seconds, title]: where each part starts in the video
  var CHAPTERS = [
    [0, 'Space and hours that earn nothing'],
    [15, 'Brands and professionals looking for customers'],
    [24, 'Partnermybusiness connects them'],
    [36, 'Seven simple steps'],
    [45, 'Little or no investment'],
    [51, 'You stay in control'],
    [57, 'We never split gross sales'],
    [66, 'For professionals: a place to work, more clients'],
    [75, 'Get your own dashboard'],
    [87, 'One business. Multiple revenue streams.']
  ];
  var mmss = function (s) { return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  function mount(el) {
    el.innerHTML = '<div class="hv"><div class="hv-player">' +
      '<video controls preload="metadata" playsinline poster="' + POSTER + '"><source src="' + SRC + '" type="video/mp4">' +
      'Your browser cannot play this video. <a href="' + SRC + '">Download it</a>.</video></div>' +
      '<ol class="hv-ch" aria-label="Parts of the video">' + CHAPTERS.map(function (c, i) {
        return '<li><button type="button" data-i="' + i + '"><span class="hv-n">' + (i + 1) + '</span><span class="hv-t">' + c[1] + '</span><span class="hv-time">' + mmss(c[0]) + '</span></button></li>';
      }).join('') + '</ol></div>';
    var video = el.querySelector('video'), buttons = el.querySelectorAll('.hv-ch button');
    el.querySelector('.hv-ch').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-i]');
      if (!b) return;
      video.currentTime = CHAPTERS[Number(b.dataset.i)][0];
      var p = video.play(); if (p && p.catch) p.catch(function () {});
    });
    video.addEventListener('timeupdate', function () {
      var at = 0;
      CHAPTERS.forEach(function (c, i) { if (video.currentTime >= c[0]) at = i; });
      buttons.forEach(function (b, i) { b.setAttribute('aria-current', String(i === at && video.currentTime > 0)); });
    });
  }
  document.querySelectorAll('[data-how-video]').forEach(mount);
})();
