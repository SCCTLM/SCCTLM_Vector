

function engineSelectionSize() {
  try {
    if (!app.documents.length) return JSON.stringify({ ok: false, error: 'nodoc' });
    var sel = app.activeDocument.selection;
    if (!sel || typeof sel.length !== 'number' || !sel.length) return JSON.stringify({ ok: false, error: 'nosel' });
    var L = 1e12, T = -1e12, R = -1e12, B = 1e12, i, b;
    for (i = 0; i < sel.length; i++) {
      b = sel[i].visibleBounds;
      if (b[0] < L) L = b[0];
      if (b[1] > T) T = b[1];
      if (b[2] > R) R = b[2];
      if (b[3] < B) B = b[3];
    }
    return JSON.stringify({ ok: true, w: Math.max(1, Math.round(R - L)), h: Math.max(1, Math.round(T - B)) });
  } catch (e) {
    return JSON.stringify({ ok: false, error: String(e && e.message || e) });
  }
}
