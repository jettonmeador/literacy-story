/* Worksheet and answer key: fill values from the CSV, show the story's
   address (so a printed copy says where to find it), and wire up printing. */
(function () {
  'use strict';
  window.Literacy.fill(document);
  const url = document.getElementById('story-url');
  if (url) url.textContent = '(' + new URL('index.html', location.href).href + ')';
  document.getElementById('print-btn').addEventListener('click', () => window.print());
})();
