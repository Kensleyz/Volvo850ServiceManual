(function () {
  var id = new URLSearchParams(location.search).get('id');
  var mainEl = document.getElementById('page-main');
  var bcEl = document.getElementById('page-breadcrumbs');

  if (!id) {
    mainEl.textContent = 'No page ID specified.';
    return;
  }

  var chunkId = Math.floor(parseInt(id) / 1000);

  // Called by the data-N.js script once it executes
  window.__charmChunkLoaded = function (loadedChunkId, chunk) {
    var page = chunk[id];
    if (!page) {
      document.title = 'Page not found';
      mainEl.textContent = 'Page ' + id + ' not found.';
      return;
    }
    document.title = page.title;
    bcEl.innerHTML = page.breadcrumbs;
    mainEl.innerHTML = page.body;
    initPage();
  };

  // Inject <script src="data-N.js"> — works on file:// and http://
  var script = document.createElement('script');
  script.src = 'data-' + chunkId + '.js';
  script.onerror = function () {
    mainEl.textContent = 'Failed to load data-' + chunkId + '.js';
  };
  document.head.appendChild(script);
})();
