/* Worksheet: fill years from the CSV and wire up the print button. */
(function () {
  'use strict';
  window.Literacy.fill(document);
  document.getElementById('print-btn').addEventListener('click', () => window.print());
})();
