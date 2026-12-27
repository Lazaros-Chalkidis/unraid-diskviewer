/* ============================================================================
   DISK VIEWER
   Copyright (C) 2026-27 Lazaros Chalkidis
   License: GPLv3
   ========================================================================= */

window.diskviewerFixTheme = function (root, lightClass) {
    'use strict';
    if (!root) return;
    var rgb = null;
    for (var el = root.parentElement; el && !rgb; el = el.parentElement) {
        var m = (getComputedStyle(el).backgroundColor || '').match(/^rgba?\(([^)]+)\)$/);
        var p = m ? m[1].split(',') : [];
        if (p.length >= 3 && (p.length > 3 ? parseFloat(p[3]) : 1) > 0.1) rgb = p;
    }
    if (!rgb) return;
    var lum = (0.2126 * parseFloat(rgb[0]) + 0.7152 * parseFloat(rgb[1]) + 0.0722 * parseFloat(rgb[2])) / 255;
    if (lum > 0.55) root.classList.add(lightClass);
    else if (lum < 0.45) root.classList.remove(lightClass);
};
