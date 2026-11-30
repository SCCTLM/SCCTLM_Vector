/*
 * ARTBOARD CREATE - tạo các artboard theo spec từ tab Artboard trong Illustrator.
 * spec: { mode: 'new' | 'current', name, gap, background: 'white' | 'black' | 'transparent', guides: bool,
 *         boards: [{ name, x, y, w, h }] } - x/y/w/h tính bằng pt (1 px = 1 pt), gốc (0,0) ở góc trên trái, y hướng xuống.
 * Illustrator dùng trục Y hướng lên: artboardRect = [left, top, right, bottom] với top > bottom.
 */
function artboardCreateColor(doc, isWhite) {
  var isCmyk = typeof DocumentColorSpace !== "undefined" && doc.documentColorSpace === DocumentColorSpace.CMYK;
  if (isCmyk) {
    var cmyk = new CMYKColor();
    cmyk.cyan = 0;
    cmyk.magenta = 0;
    cmyk.yellow = 0;
    cmyk.black = isWhite ? 0 : 100;
    return cmyk;
  }
  var rgb = new RGBColor();
  var v = isWhite ? 255 : 0;
  rgb.red = v;
  rgb.green = v;
  rgb.blue = v;
  return rgb;
}

function artboardCreateValidate(spec) {
  if (!spec || typeof spec !== "object") return "D\u1eef li\u1ec7u t\u1ea1o artboard kh\u00f4ng h\u1ee3p l\u1ec7";
  if (spec.mode !== "new" && spec.mode !== "current") return "Ch\u1ebf \u0111\u1ed9 t\u1ea1o artboard kh\u00f4ng h\u1ee3p l\u1ec7";
  if (!spec.boards || !spec.boards.length) return "Ch\u01b0a c\u00f3 artboard n\u00e0o \u0111\u1ec3 t\u1ea1o";
  for (var i = 0; i < spec.boards.length; i++) {
    var b = spec.boards[i];
    if (!b || !(b.w > 0) || !(b.h > 0)) return "K\u00edch th\u01b0\u1edbc artboard kh\u00f4ng h\u1ee3p l\u1ec7";
  }
  return null;
}

function artboardCreateOpenDoc(spec) {
  var first = spec.boards[0];
  var preset = typeof DocumentPreset !== "undefined" ? new DocumentPreset() : null;
  if (preset && typeof app.documents.addDocument === "function") {
    preset.title = spec.name || "SCCTLM_Social";
    preset.colorMode = DocumentColorSpace.RGB;
    preset.units = typeof RulerUnits !== "undefined" ? RulerUnits.Pixels : preset.units;
    preset.width = first.w;
    preset.height = first.h;
    return app.documents.addDocument("", preset);
  }
  return app.documents.add(DocumentColorSpace.RGB, first.w, first.h);
}

function engineCreateArtboards(specJson) {
  try {
    var spec = JSON.parse(specJson || "{}");
    var err = artboardCreateValidate(spec);
    if (err) return JSON.stringify({ ok: false, error: err });

    var doc;
    var offsetX = 0;
    var offsetY = 0;
    var startIndex = 0;
    var i;

    if (spec.mode === "current") {
      if (app.documents.length === 0) {
        return JSON.stringify({
          ok: false,
          error: "H\u00e3y m\u1edf m\u1ed9t t\u00e0i li\u1ec7u tr\u01b0\u1edbc, ho\u1eb7c ch\u1ecdn \"T\u00e0i li\u1ec7u m\u1edbi\"."
        });
      }
      doc = app.activeDocument;
      var maxRight = -Infinity;
      var anchorTop = -Infinity;
      for (i = 0; i < doc.artboards.length; i++) {
        var r = doc.artboards[i].artboardRect;
        if (r[2] > maxRight) maxRight = r[2];
        if (r[1] > anchorTop) anchorTop = r[1];
      }
      var gap = typeof spec.gap === "number" && isFinite(spec.gap) && spec.gap >= 0 ? spec.gap : 40;
      offsetX = maxRight + gap;
      offsetY = anchorTop;
      startIndex = doc.artboards.length;
    } else {
      doc = artboardCreateOpenDoc(spec);
    }

    var rects = [];
    for (i = 0; i < spec.boards.length; i++) {
      var b = spec.boards[i];
      var left = offsetX + b.x;
      var top = offsetY - b.y;
      var right = left + b.w;
      var bottom = top - b.h;
      var rect = [left, top, right, bottom];
      rects.push(rect);

      if (spec.mode === "new" && i === 0) {
        doc.artboards[0].artboardRect = rect;
        doc.artboards[0].name = b.name;
      } else {
        var ab = doc.artboards.add(rect);
        ab.name = b.name;
      }
    }

    if (spec.background === "white" || spec.background === "black") {
      var isWhite = spec.background === "white";
      var bgLayer = doc.layers.add();
      bgLayer.name = isWhite ? "N\u1EC0N TR\u1EAENG" : "N\u1EC0N \u0110EN";
      if (typeof ZOrderMethod !== "undefined" && bgLayer.zOrder) {
        bgLayer.zOrder(ZOrderMethod.SENDTOBACK);
      }
      var fillColor = artboardCreateColor(doc, isWhite);
      for (i = 0; i < rects.length; i++) {
        var br = rects[i];
        var bgItem = bgLayer.pathItems.rectangle(br[1], br[0], br[2] - br[0], br[1] - br[3]);
        bgItem.stroked = false;
        bgItem.filled = true;
        bgItem.fillColor = fillColor;
      }
      bgLayer.locked = true;
    }

    if (spec.guides) {
      var guideLayer = doc.layers.add();
      guideLayer.name = "Guides";
      for (i = 0; i < rects.length; i++) {
        var gr = rects[i];
        var gw = gr[2] - gr[0];
        var gh = gr[1] - gr[3];
        var insetX = Math.round(gw * 0.05);
        var insetY = Math.round(gh * 0.05);
        if (gw - 2 * insetX > 0 && gh - 2 * insetY > 0) {
          var guideItem = guideLayer.pathItems.rectangle(
            gr[1] - insetY,
            gr[0] + insetX,
            gw - 2 * insetX,
            gh - 2 * insetY
          );
          guideItem.filled = false;
          guideItem.stroked = false;
          guideItem.guides = true;
        }
      }
    }

    if (doc.artboards.setActiveArtboardIndex) {
      doc.artboards.setActiveArtboardIndex(startIndex);
    }

    return JSON.stringify({ ok: true, count: rects.length });
  } catch (e) {
    return JSON.stringify({ ok: false, error: e && e.message ? e.message : String(e) });
  }
}
