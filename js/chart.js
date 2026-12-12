/* Minimal SVG line chart for the marginal-rate curve. No libraries. */
(function (root) {
  'use strict';
  var TA = root.TaxApp = root.TaxApp || {};
  var NS = 'http://www.w3.org/2000/svg';

  function el(tag, attrs, text) {
    var e = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (text != null) e.textContent = text;
    return e;
  }

  function niceStep(range, target) {
    var raw = range / target;
    var mag = Math.pow(10, Math.floor(Math.log10(raw)));
    var n = raw / mag;
    return (n >= 5 ? 10 : n >= 2 ? 5 : n >= 1 ? 2 : 1) * mag;
  }

  /* opts: { points:[{x, ys:[..]}], series:[{name, cls}], vlines:[{x, label}], marker:{x,label},
   *         xFmt, yFmt, yMin, yMax, height } */
  function lineChart(container, opts) {
    container.innerHTML = '';
    var W = Math.max(320, container.clientWidth || 720), H = opts.height || 340;
    var m = { l: 52, r: 16, t: 34, b: 44 };
    var pw = W - m.l - m.r, ph = H - m.t - m.b;
    var pts = opts.points;
    if (!pts.length) { container.textContent = 'No data.'; return; }
    var xMin = pts[0].x, xMax = pts[pts.length - 1].x || 1;
    var yMin = opts.yMin != null ? opts.yMin : 0;
    var yMax = opts.yMax != null ? opts.yMax : Math.max.apply(null, pts.map(function (p) { return Math.max.apply(null, p.ys); })) * 1.08;
    if (!(yMax > yMin)) yMax = yMin + 0.1;
    var X = function (x) { return m.l + (x - xMin) / (xMax - xMin) * pw; };
    var Y = function (y) { return m.t + ph - (y - yMin) / (yMax - yMin) * ph; };

    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', height: H, role: 'img', 'aria-label': opts.title || 'chart', class: 'chart' });
    var ys = niceStep(yMax - yMin, 6);
    for (var y = Math.ceil(yMin / ys) * ys; y <= yMax + 1e-9; y += ys) {
      svg.appendChild(el('line', { x1: m.l, x2: m.l + pw, y1: Y(y), y2: Y(y), class: 'grid' }));
      svg.appendChild(el('text', { x: m.l - 6, y: Y(y) + 4, 'text-anchor': 'end', class: 'tick' }, opts.yFmt(y)));
    }
    var xs = niceStep(xMax - xMin, 6);
    for (var x = Math.ceil(xMin / xs) * xs; x <= xMax + 1e-9; x += xs) {
      svg.appendChild(el('line', { x1: X(x), x2: X(x), y1: m.t + ph, y2: m.t + ph + 4, class: 'axis' }));
      svg.appendChild(el('text', { x: X(x), y: m.t + ph + 18, 'text-anchor': 'middle', class: 'tick' }, opts.xFmt(x)));
    }
    svg.appendChild(el('line', { x1: m.l, x2: m.l + pw, y1: m.t + ph, y2: m.t + ph, class: 'axis' }));
    svg.appendChild(el('line', { x1: m.l, x2: m.l, y1: m.t, y2: m.t + ph, class: 'axis' }));
    if (opts.xLabel) svg.appendChild(el('text', { x: m.l + pw / 2, y: H - 6, 'text-anchor': 'middle', class: 'axis-label' }, opts.xLabel));

    (opts.vlines || []).forEach(function (v, i) {
      if (v.x < xMin || v.x > xMax) return;
      svg.appendChild(el('line', { x1: X(v.x), x2: X(v.x), y1: m.t, y2: m.t + ph, class: 'vline' }));
      /* a line near the right edge gets its label on its left so the text is not cut off */
      var nearEnd = X(v.x) > m.l + pw - 56;
      svg.appendChild(el('text', { x: X(v.x) + (nearEnd ? -3 : 3), y: m.t + 10 + (i % 3) * 11, 'text-anchor': nearEnd ? 'end' : 'start', class: 'vlabel' }, v.label));
    });
    if (opts.marker && opts.marker.x >= xMin && opts.marker.x <= xMax) {
      svg.appendChild(el('line', { x1: X(opts.marker.x), x2: X(opts.marker.x), y1: m.t, y2: m.t + ph, class: 'marker' }));
      svg.appendChild(el('text', { x: X(opts.marker.x) - 3, y: m.t + ph - 6, 'text-anchor': 'end', class: 'mlabel' }, opts.marker.label));
    }

    opts.series.forEach(function (s, si) {
      var d = pts.map(function (p, i) {
        /* step line: the rate on [x, x+step) is flat */
        var nx = i + 1 < pts.length ? pts[i + 1].x : p.x;
        return (i ? 'L' : 'M') + X(p.x).toFixed(1) + ',' + Y(p.ys[si]).toFixed(1) + 'L' + X(nx).toFixed(1) + ',' + Y(p.ys[si]).toFixed(1);
      }).join('');
      svg.appendChild(el('path', { d: d, class: 'series ' + s.cls }));
    });

    var legend = el('g', { class: 'legend' });
    opts.series.forEach(function (s, i) {
      var lx = m.l + 8 + i * 190;
      legend.appendChild(el('line', { x1: lx, x2: lx + 18, y1: 10, y2: 10, class: 'series ' + s.cls }));
      legend.appendChild(el('text', { x: lx + 22, y: 14, class: 'tick' }, s.name));
    });
    svg.appendChild(legend);

    var hover = el('g', { class: 'hover', visibility: 'hidden' });
    var hl = el('line', { y1: m.t, y2: m.t + ph, class: 'hoverline' });
    var box = el('rect', { width: 190, height: 18 + 15 * opts.series.length, rx: 4, class: 'hoverbox' });
    var texts = [el('text', { class: 'tick' })].concat(opts.series.map(function () { return el('text', { class: 'tick' }); }));
    hover.appendChild(hl); hover.appendChild(box); texts.forEach(function (t) { hover.appendChild(t); });
    svg.appendChild(hover);
    var overlay = el('rect', { x: m.l, y: m.t, width: pw, height: ph, fill: 'transparent' });
    svg.appendChild(overlay);
    function move(ev) {
      var r = svg.getBoundingClientRect();
      var px = (ev.clientX - r.left) * (W / r.width);
      var xv = xMin + (px - m.l) / pw * (xMax - xMin);
      var best = pts[0];
      pts.forEach(function (p) { if (p.x <= xv) best = p; });
      var hx = X(best.x);
      hl.setAttribute('x1', hx); hl.setAttribute('x2', hx);
      var bx = hx + 8 + 190 > W ? hx - 198 : hx + 8;
      box.setAttribute('x', bx); box.setAttribute('y', m.t + 20);
      texts[0].setAttribute('x', bx + 6); texts[0].setAttribute('y', m.t + 34); texts[0].textContent = opts.xFmt(best.x, true);
      opts.series.forEach(function (s, i) {
        texts[i + 1].setAttribute('x', bx + 6); texts[i + 1].setAttribute('y', m.t + 49 + i * 15);
        texts[i + 1].textContent = s.name + ': ' + opts.yFmt(best.ys[i], true);
      });
      hover.setAttribute('visibility', 'visible');
    }
    overlay.addEventListener('mousemove', move);
    overlay.addEventListener('mouseleave', function () { hover.setAttribute('visibility', 'hidden'); });
    container.appendChild(svg);
  }

  TA.chart = { lineChart: lineChart };
})(typeof globalThis !== 'undefined' ? globalThis : this);
