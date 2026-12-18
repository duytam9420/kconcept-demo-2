// Static preview: serve the costume grid from saved JSON; the booking form does not send anything.
window.kcPreviewFetch = function (url, opts) {
  if (opts && String(opts.method || '').toUpperCase() === 'POST') {
    return Promise.resolve(new Response(JSON.stringify({ success: false, data: { message: "Bản xem trước: form chưa gửi đi đâu. Trên web thật, yêu cầu sẽ được gửi cho K concept." } }), { headers: { 'Content-Type': 'application/json' } }));
  }
  var u = new URL(url, location.href), p = u.searchParams;
  if (p.get('action') === 'kc_products') {
    url = '/kconcept-demo-2/kc-data/products-' + p.get('post') + '-' + p.get('widget') + '-' + (p.get('cat') || 'all') + '-' + p.get('page') + '.json';
  }
  return fetch(url, opts);
};
