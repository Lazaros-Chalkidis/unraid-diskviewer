/* ============================================================================
   DISK VIEWER
   Copyright (C) 2026-27 Lazaros Chalkidis
   License: GPLv3
   ========================================================================= */

(function(){
    'use strict';

    function $(id){ return document.getElementById(id); }

    var cfg = window.diskviewerConfig || {};
    var dragStepRows    = +cfg.dragStepRows || 1;
    var refreshEnabled  = cfg.refreshEnabled !== false;
    var refreshInterval = +cfg.refreshInterval || 20000;

    var tempUnit        = (cfg.tempUnit === 'F') ? 'F' : 'C';

    function fmtTemp(celsius){
        if (tempUnit === 'F') {
            return Math.round(9/5 * celsius + 32) + '°F';
        }
        return celsius + '°C';
    }

    var defaultExpandLevel = Math.max(0, Math.min(3, +cfg.defaultExpandRows || 0));
    var enableSpinButton  = !!cfg.enableSpinButton;
    var poolHighlightUsed = !!cfg.poolHighlightUsed;
    var showFsBadge       = cfg.showFsBadge !== false;
    var showDecimalPct    = !!cfg.showDecimalPct;
    var showUsedColumn    = !!cfg.showUsedColumn;
    var showIdTooltip     = cfg.showIdTooltip !== false;
    var showSectionIndicators = cfg.showSectionIndicators !== false;
    var showActivity      = !!cfg.showActivity;
    var activityWarning   = +cfg.activityWarning  || 95;
    var activityCritical  = +cfg.activityCritical || 98;
    var fontSize          = (cfg.fontSize === 'small' || cfg.fontSize === 'large') ? cfg.fontSize : 'default';
    var STORAGE_KEY  = 'dv_expand_v3';

    var API_URL      = '/plugins/diskviewer/include/diskviewer_api.php';

    var SPEED_REFRESH_INTERVAL = 2000;
    var pollTimer    = null;
    var speedTimer   = null;
    var lastModel    = null;
    var expandRows   = null;
    var dragState    = null;

    function loadExpand(){
        try {
            var v = window.localStorage.getItem(STORAGE_KEY);
            if (v === null || v === '') {
                try {
                    var old = sessionStorage.getItem(STORAGE_KEY);
                    if (old !== null && old !== '') { window.localStorage.setItem(STORAGE_KEY, old); v = old; }
                } catch(e2){}
            }
            if (v === null || v === '') return 0;
            var n = parseInt(v, 10);
            if (isNaN(n)) return 0;

            return Math.max(-100, Math.min(100, n));
        } catch(e){ return 0; }
    }

    function saveExpand(n){
        try { window.localStorage.setItem(STORAGE_KEY, String(n)); } catch(e){}
    }

    function formatBytes(bytes, precision, alwaysTwo){
        if (!bytes || bytes <= 0) return '0 B';
        if (precision === undefined) precision = 1;
        var units = ['B','KB','MB','GB','TB','PB'];
        var i = Math.floor(Math.log(bytes) / Math.log(1000));
        i = Math.min(i, units.length - 1);
        var val = bytes / Math.pow(1000, i);
        var str;
        if (alwaysTwo && i >= 3) {

            str = val.toFixed(2);
        } else if (i >= 4) {

            var dp = Math.max(precision, 2);
            str = val.toFixed(dp).replace(/\.?0+$/, '');
        } else {

            str = String(Math.round(val));
        }
        return str + ' ' + units[i];
    }

    function formatSize(bytes){
        if (!bytes || bytes <= 0) return '0 B';
        var units = ['B','KB','MB','GB','TB','PB'];
        var i = Math.min(Math.floor(Math.log(bytes) / Math.log(1000)), units.length - 1);
        var val = bytes / Math.pow(1000, i);
        var str = String(+val.toFixed(i >= 4 ? Math.max(0, 2 - String(Math.floor(val)).length) : 0));
        if (str === '1000' && i < units.length - 1) { str = '1'; i++; }
        return str + ' ' + units[i];
    }

    function sizeCell(bytes){
        var shown = formatSize(bytes), exact = formatBytes(bytes);
        return exact === shown ? escapeHtml(shown) : '<span title="' + escapeHtml(exact) + '">' + escapeHtml(shown) + '</span>';
    }

    function diskIdent(row){
        if (!row || row.is_summary || !showIdTooltip || row.not_installed) return '';
        var id  = (row.ident_id || '').toString().trim();
        var dev = (row.dev_short || '').toString().trim();
        var s = id;
        if (dev) s += (s ? ' ' : '') + '(' + dev + ')';
        return s;
    }

    function escapeHtml(s){
        s = String(s == null ? '' : s);
        return s.replace(/[&<>"']/g, function(c){
            return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c];
        });
    }

    var GEAR_SVG   = '<svg width="11" height="11" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M9.405 1.05c-.413-1.4-2.397-1.4-2.81 0l-.1.34a1.464 1.464 0 01-2.105.872l-.31-.17c-1.283-.698-2.686.705-1.987 1.987l.169.311c.446.82.023 1.841-.872 2.105l-.34.1c-1.4.413-1.4 2.397 0 2.81l.34.1a1.464 1.464 0 01.872 2.105l-.17.31c-.698 1.283.705 2.686 1.987 1.987l.311-.169a1.464 1.464 0 012.105.872l.1.34c.413 1.4 2.397 1.4 2.81 0l.1-.34a1.464 1.464 0 012.105-.872l.31.17c1.283.698 2.686-.705 1.987-1.987l-.169-.311a1.464 1.464 0 01.872-2.105l.34-.1c1.4-.413 1.4-2.397 0-2.81l-.34-.1a1.464 1.464 0 01-.872-2.105l.17-.31c.698-1.283-.705-2.686-1.987-1.987l-.311.169a1.464 1.464 0 01-2.105-.872l-.1-.34zM8 10.93a2.929 2.929 0 110-5.858 2.929 2.929 0 010 5.858z"/></svg>';
    var BOLT_SVG   = '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>';

    var STACK_SVG  = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l-9 4.5l9 4.5l9 -4.5l-9 -4.5"/><path d="M3 13.5l9 4.5l9 -4.5"/></svg>';
    var NVME_SVG   = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="2" width="8" height="20" rx="1.5"/><rect x="10.5" y="5" width="3" height="3" rx=".5" fill="currentColor" stroke="none"/><rect x="10.5" y="10.5" width="3" height="3" rx=".5" fill="currentColor" stroke="none"/><rect x="10.5" y="16" width="3" height="3" rx=".5" fill="currentColor" stroke="none"/></svg>';
    var THUMB_SVG  = '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73V10z"/></svg>';

    var ARROW_UP   = '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 14l5-5 5 5z"/></svg>';
    var ARROW_DOWN = '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 10l5 5 5-5z"/></svg>';

    var SPD_UP   = '<svg width="12" height="12" viewBox="0 0 14 9" fill="currentColor" aria-hidden="true"><path d="M2 7l5-5 5 5z"/></svg>';
    var SPD_DOWN = '<svg width="12" height="12" viewBox="0 0 14 9" fill="currentColor" aria-hidden="true"><path d="M2 2l5 5 5-5z"/></svg>';

    var WARN_TRIANGLE_SVG = '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2L1 22h22L12 2zm0 4.45L19.95 20H4.05L12 6.45zM11 10v5h2v-5h-2zm0 6v2h2v-2h-2z"/></svg>';

    var THERMO_SVG = '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M15 13V5a3 3 0 0 0-6 0v8a5 5 0 1 0 6 0zm-3-9a1 1 0 0 1 1 1v3h-2V5a1 1 0 0 1 1-1z"/></svg>';

    var GAUGE_SVG = '<svg width="13" height="13" viewBox="3.5 2 17 17" fill="currentColor" aria-hidden="true"><path d="M12 4a8 8 0 0 0-8 8 8 8 0 0 0 1.6 4.8l1.6-1.2A6 6 0 0 1 6 12a6 6 0 0 1 12 0 6 6 0 0 1-1.2 3.6l1.6 1.2A8 8 0 0 0 20 12a8 8 0 0 0-8-8zm0 3.5-3 6.5a3.3 3.3 0 0 0 6 0l-3-6.5z"/></svg>';

    var THUMB_DOWN_SVG = '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M23 3h-4v12h4V3zM1 14c0 1.1.9 2 2 2h6.31l-.95 4.57-.03.32c0 .41.17.79.44 1.06L9.83 23l6.58-6.59c.37-.36.59-.86.59-1.41V5c0-1.1-.9-2-2-2H6c-.83 0-1.54.5-1.84 1.22l-3.02 7.05c-.09.23-.14.47-.14.73v2z"/></svg>';

    var STATUS_AXES = [
        { key: 'errors', title: 'Disk errors', icon: function(){ return WARN_TRIANGLE_SVG; }, label: 'Errors' },
        { key: 'temp',   title: 'Temperature', icon: function(){ return THERMO_SVG; },       label: 'Temperature' },
        { key: 'health', title: 'SMART',       icon: function(){ return THUMB_DOWN_SVG; },   label: 'SMART health' },
        { key: 'used',   title: 'Used space',  icon: function(){ return GAUGE_SVG; },        label: 'Used space' }
    ];

    function renderStatusStrip(model){
        var host = $('dv-status') || $('dv-status-legacy');
        if (!host) return;
        if (!showSectionIndicators) { host.innerHTML = ''; host.hidden = true; return; }
        host.hidden = false;

        var rank   = { ok: 0, warning: 1, critical: 2 };
        var issues = (model && model.disk_issues) || [];
        var byAxis = {};
        for (var i = 0; i < issues.length; i++) {
            var it = issues[i];
            var a  = it.axis || '';
            if (!byAxis[a]) byAxis[a] = { worst: 'ok', warn: [], crit: [] };
            var sev = it.severity === 'critical' ? 'critical' : 'warning';
            if (rank[sev] > rank[byAxis[a].worst]) byAxis[a].worst = sev;
            var text = DVI18n.issue(it);
            byAxis[a][sev === 'critical' ? 'crit' : 'warn'].push(text.name + (text.label ? ' - ' + text.label : ''));
        }

        var html = '';
        for (var k = 0; k < STATUS_AXES.length; k++) {
            var ax = STATUS_AXES[k];
            var d  = byAxis[ax.key];
            var n  = d ? (d.warn.length + d.crit.length) : 0;

            if (!d || n === 0) {
                html += '<span class="dv-status-item dv-status-item--off" title="' + DVI18n.e('{what}: OK', { what: DVI18n.t(ax.label) }) + '">'
                      + ax.icon() + '</span>';
                continue;
            }

            var blink = (ax.key === 'temp' && model && model.temp_blink) ? ' dv-status-item--blink' : '';
            var tip   = '<span class="dv-toast-title">' + DVI18n.e(ax.title) + '</span>';
            for (var c = 0; c < d.crit.length; c++) tip += '<span class="dv-toast-item dv-toast-item--crit">' + escapeHtml(d.crit[c]) + '</span>';
            for (var w = 0; w < d.warn.length; w++) tip += '<span class="dv-toast-item dv-toast-item--warn">' + escapeHtml(d.warn[w]) + '</span>';

            html += '<span class="dv-status-item dv-status-item--' + (d.worst === 'critical' ? 'crit' : 'warn') + blink + '">'
                  + ax.icon()
                  + '<span class="dv-status-n">' + n + '</span>'
                  + '<span class="dv-row-toast dv-row-toast--' + (d.worst === 'critical' ? 'crit' : 'warn') + '">' + tip + '</span>'
                  + '</span>';
        }
        host.innerHTML = html;
    }

    function computeColumnSeverities(model){
        var worstPct = 'ok', worstTemp = 'ok', worstHealth = 'ok';
        var rank = { ok: 0, warning: 1, critical: 2 };
        var sections = model && model.sections || [];

        for (var i = 0; i < sections.length; i++) {
            var tiles = sections[i].tiles || [];
            for (var j = 0; j < tiles.length; j++) {
                var t = tiles[j];
                if (t.is_summary) continue;

                var sev = t.severity || 'ok';
                if ((rank[sev] || 0) > (rank[worstPct] || 0)) worstPct = sev;

                var tsev = t.temp_sev || 'ok';
                if ((rank[tsev] || 0) > (rank[worstTemp] || 0)) worstTemp = tsev;

                var smart = t.smart || 'unknown';
                var hsev = smart === 'critical' ? 'critical' :
                           smart === 'warning'  ? 'warning'  : 'ok';
                if ((rank[hsev] || 0) > (rank[worstHealth] || 0)) worstHealth = hsev;
            }
        }
        return { pct: worstPct, temp: worstTemp, health: worstHealth };
    }

    function severityModifier(prefix, sev){
        if (sev === 'critical') return ' ' + prefix + '--crit';
        if (sev === 'warning')  return ' ' + prefix + '--warn';
        return '';
    }

    function levelOfSectionId(id){
        if (id === 'array') return 0;
        if (id && id.indexOf('pool_') === 0) return 1;
        if (id === 'pools') return 2;
        if (id === 'unassigned') return 2;
        if (id === 'boot') return 2;
        return 3;
    }

    function computeBaselineRowCount(level){
        var container = $('dv-sections');
        if (!container) return 0;
        var sections = container.querySelectorAll('.dv-section');
        var count = 0;
        for (var i = 0; i < sections.length; i++) {
            var secId = sections[i].getAttribute('data-section') || '';
            if (levelOfSectionId(secId) <= level) {
                count += sections[i].querySelectorAll('.dv-row').length;
            }
        }
        return count;
    }

    function renderColumnHeaders(colSev){
        colSev = colSev || { pct: 'ok', temp: 'ok', health: 'ok' };
        var usedCls   = 'dv-colhd-used'   + severityModifier('dv-colhd-used',   colSev.pct);
        var tempCls   = 'dv-colhd-temp'   + severityModifier('dv-colhd-temp',   colSev.temp);
        var healthCls = 'dv-colhd-health' + severityModifier('dv-colhd-health', colSev.health);
        return '<div class="dv-colhd">' +
            '<span></span>' +
            '<span class="dv-colhd-name">' + DVI18n.e('DISK') + '</span>' +
            '<span class="dv-colhd-fs">' + DVI18n.e('FS') + '</span>' +
            '<span class="dv-colhd-size">' + DVI18n.e('SIZE') + '</span>' +
            '<span class="dv-colhd-free">' + DVI18n.e('FREE') + '</span>' +
            '<span class="' + usedCls + '">' + DVI18n.e('USED') + '</span>' +
            '<span class="dv-colhd-speed">' + DVI18n.e(showActivity ? 'SPEED - I/O' : 'SPEED') + '</span>' +
            '<span class="' + tempCls + '">' + DVI18n.e('TEMP') + '</span>' +
            '<span class="' + healthCls + '">' + DVI18n.e('H') + '</span>' +
            '<span class="dv-colhd-settings">' + DVI18n.e('S') + '</span>' +
        '</div>';
    }

    var SPEED_HOLD_MS = 6000;
    var speedHold = {};

    function holdSpeed(name, o){
        if (!name) return o;
        var now  = Date.now();
        var live = !!o.spun && (+o.speed || 0) > 0;
        if (live) { speedHold[name] = { until: now + SPEED_HOLD_MS, o: o }; return o; }
        var h = speedHold[name];
        if (h && o.spun && now < h.until) return h.o;
        if (h) delete speedHold[name];
        return o;
    }

    function buildSpeedHtml(o){
        var spun      = !!o.spun;
        var speed     = +o.speed || 0;
        var speedDir  = String(o.speedDir || '');

        if (spun && speed > 0) {
            var isRead = (speedDir === 'r');
            var arrow  = isRead ? SPD_UP : SPD_DOWN;

            var dirCls = isRead ? 'dv-col-speed--r' : 'dv-col-speed--w';
            return '<span class="dv-col-speed ' + dirCls + '">' + arrow
                 + '<span class="dv-col-speed-num">' + formatBytes(speed) + '/s</span></span>';
        }
        return '<span class="dv-col-speed-na">' + DVI18n.e(spun ? 'idle' : 'sleep') + '</span>';
    }

    function updateSpeedCell(cell, o){
        var spun  = !!o.spun;
        var speed = +o.speed || 0;
        if (!(spun && speed > 0)) {
            var idle = buildSpeedHtml(o);
            if (cell.innerHTML !== idle) cell.innerHTML = idle;
            return;
        }
        var wantCls = (String(o.speedDir || '') === 'r') ? 'dv-col-speed--r' : 'dv-col-speed--w';
        var span = cell.querySelector('.dv-col-speed');
        var numTxt = formatBytes(speed) + '/s';
        if (span && span.className.indexOf(wantCls) !== -1) {
            var numEl = span.querySelector('.dv-col-speed-num');
            if (numEl) { if (numEl.textContent !== numTxt) numEl.textContent = numTxt; }
            else cell.innerHTML = buildSpeedHtml(o);
        } else {
            cell.innerHTML = buildSpeedHtml(o);
        }
    }

    function actFillCls(pct, rotational){
        var rot = String(rotational) === '1';
        return !rot ? 'dv-bar-fill--blue'
             : pct > activityCritical ? 'dv-bar-fill--crit'
             : pct > activityWarning  ? 'dv-bar-fill--warn'
             : 'dv-bar-fill--ok';
    }
    function actPctCls(pct, rotational){
        var rot = String(rotational) === '1';
        return !rot ? ' dv-act-pct--blue'
             : pct > activityCritical ? ' dv-act-pct--crit'
             : pct > activityWarning  ? ' dv-act-pct--warn'
             : '';
    }
    function buildActHtml(o){
        var spun = !!o.spun;
        if (!spun) return '<span class="dv-col-speed-na">' + DVI18n.e('sleep') + '</span>';
        var speed = +o.speed || 0;
        if (!(speed > 0)) return '<span class="dv-col-speed-na">' + DVI18n.e('idle') + '</span>';
        var hasPct = (o.activity != null);
        var pct    = hasPct ? Math.max(0, Math.min(100, +o.activity)) : 0;
        var isRead = (String(o.speedDir || '') === 'r');
        var speedHtml = '<span class="dv-col-speed ' + (isRead ? 'dv-col-speed--r' : 'dv-col-speed--w') + '">'
                      + (isRead ? SPD_UP : SPD_DOWN)
                      + '<span class="dv-col-speed-num">' + formatBytes(speed) + '/s</span></span>';
        return '<div class="dv-col-act">'
             + '<div class="dv-act-line">' + speedHtml
             + '<span class="dv-act-pct' + actPctCls(pct, o.rotational) + '">' + (hasPct ? Math.round(pct) + '%' : '') + '</span></div>'
             + '<div class="dv-col-bar"><div class="dv-bar-fill ' + actFillCls(pct, o.rotational) + '" style="width:' + pct + '%"></div></div>'
             + '</div>';
    }
    function updateActCell(cell, o){
        var spun  = !!o.spun;
        var speed = +o.speed || 0;
        var wrap  = cell.querySelector('.dv-col-act');
        if (!spun || !(speed > 0) || !wrap) {
            var html = buildActHtml(o);
            if (cell.innerHTML !== html) cell.innerHTML = html;
            return;
        }
        var line = wrap.querySelector('.dv-act-line');
        if (line) {
            var isRead = (String(o.speedDir || '') === 'r');
            var wantCls = isRead ? 'dv-col-speed--r' : 'dv-col-speed--w';
            var speedEl = line.querySelector('.dv-col-speed');
            var numTxt  = formatBytes(speed) + '/s';
            if (speedEl && speedEl.className.indexOf(wantCls) !== -1) {
                var numEl = speedEl.querySelector('.dv-col-speed-num');
                if (numEl && numEl.textContent !== numTxt) numEl.textContent = numTxt;
            } else {
                var wantSpeed = '<span class="dv-col-speed ' + wantCls + '">'
                              + (isRead ? SPD_UP : SPD_DOWN)
                              + '<span class="dv-col-speed-num">' + numTxt + '</span></span>';
                if (speedEl) speedEl.outerHTML = wantSpeed;
                else line.insertAdjacentHTML('afterbegin', wantSpeed);
            }
        }
        var hasPct = (o.activity != null);
        var pct    = hasPct ? Math.max(0, Math.min(100, +o.activity)) : 0;
        var pctEl  = wrap.querySelector('.dv-act-pct');
        if (pctEl) {
            var t = hasPct ? Math.round(pct) + '%' : '';
            if (pctEl.textContent !== t) pctEl.textContent = t;
            var pc = 'dv-act-pct' + actPctCls(pct, o.rotational);
            if (pctEl.className !== pc) pctEl.className = pc;
        }
        var fillEl = wrap.querySelector('.dv-bar-fill');
        if (fillEl) {
            var w = pct + '%';
            if (fillEl.style.width !== w) fillEl.style.width = w;
            var fc = 'dv-bar-fill ' + actFillCls(pct, o.rotational);
            if (fillEl.className !== fc) fillEl.className = fc;
        }
    }

    function renderRow(row, isMember, secId){
        var rawName  = row.name || '';

        var nameEsc  = escapeHtml(DVI18n.diskName(row));
        var devName  = encodeURIComponent(row.main_dev || rawName);
        var pct      = Math.max(0, Math.min(100, +row.pct || 0));
        var isSummary = !!row.is_summary;
        var isParity  = !!row.is_parity;
        var spinDisabled = !!row.spin_disabled;
        var notInstalled = !!row.not_installed;
        var severity  = row.severity || 'ok';
        var size      = +row.size || 0;
        var free      = +row.free || 0;
        var temp      = row.temp || '*';
        var spun      = !!row.spun;
        var smart     = row.smart || 'unknown';
        var speed     = +row.speed_bps || 0;
        var speedDir  = row.speed_dir || '';
        var errors    = +row.errors || 0;

        var cls = 'dv-row';

        var isBootRow = row.group === 'boot' && !isMember;
        if (isSummary)            cls += ' dv-row--summary';
        if (isMember)             cls += ' dv-row--member';

        if (isBootRow) cls += ' dv-row--boot';
        if (severity === 'warning')  cls += ' dv-row--warn';
        if (severity === 'critical') cls += ' dv-row--crit';

        var boltCls = spun ? 'dv-bolt dv-bolt--on' : 'dv-bolt dv-bolt--off';

        var boltLabel = DVI18n.e(spun ? 'Click to spin down' : 'Click to spin up');
        var boltEl;
        var canBeButton = !isSummary && !isParity && !spinDisabled && enableSpinButton;
        if (isSummary || row.group === 'boot') {

            boltEl = '<span class="dv-bolt dv-bolt--static" aria-hidden="true">' + STACK_SVG + '</span>';
        } else if (row.is_nvme) {
            boltEl = '<span class="dv-bolt dv-bolt--static" aria-hidden="true">' + NVME_SVG + '</span>';
        } else if (canBeButton) {
            boltEl = '<button type="button" class="' + boltCls + '" aria-label="' + boltLabel + '" data-dv-spin="' + (spun ? 'down' : 'up') + '" data-dv-name="' + escapeHtml(row.name || '') + '" data-dv-id="' + escapeHtml(row.ident_id || '') + '">' + BOLT_SVG + '</button>';
        } else {
            boltEl = '<span class="' + boltCls + ' dv-bolt--static" aria-hidden="true">' + BOLT_SVG + '</span>';
        }

        var isPoolMember = !!row.is_pool_member;
        var collapseCapacity = isParity || isPoolMember || !!row.no_capacity || notInstalled;
        var sizeText = size > 0 ? sizeCell(size) : '-';
        var freeText = collapseCapacity ? '' : escapeHtml(formatBytes(free, 1, true));
        var usedText = escapeHtml(formatBytes(+row.used || 0, 1, true));

        var pctText;
        if (showDecimalPct) {
            pctText = pct.toFixed(2) + '%';
        } else {
            pctText = Math.round(pct) + '%';
        }

        var usedPctCls = 'dv-col-used-pct' +
                         (severity === 'critical' ? ' dv-col-used-pct--crit' :
                          severity === 'warning'  ? ' dv-col-used-pct--warn' : '');

        var freeCls = 'dv-col-free' + (row.by_free ? severityModifier('dv-col-free', severity) : '');

        var fillCls = severity === 'critical' ? 'dv-bar-fill dv-bar-fill--crit' :
                      severity === 'warning'  ? 'dv-bar-fill dv-bar-fill--warn' : 'dv-bar-fill dv-bar-fill--ok';

        var usedCellHtml;
        if (collapseCapacity) {

            usedCellHtml =
                '<div class="dv-col-used">' +
                    '<div class="dv-col-used-line"><span class="dv-col-used-pct"></span></div>' +
                    '<div class="dv-col-bar dv-col-bar--empty"></div>' +
                '</div>';
        } else {
            var bytesSpan = showUsedColumn ? '<span class="dv-col-used-bytes">' + usedText + '</span>' : '';
            usedCellHtml =
                '<div class="dv-col-used">' +
                    '<div class="dv-col-used-line">' +
                        bytesSpan +
                        '<span class="' + usedPctCls + '">' + pctText + '</span>' +
                    '</div>' +
                    '<div class="dv-col-bar"><div class="' + fillCls + '" style="width:' + pct + '%"></div></div>' +
                '</div>';
        }

        var speedHtml;
        if (showActivity && !isSummary) {
            speedHtml = buildActHtml(holdSpeed(rawName, {
                spun: spun, speed: speed, speedDir: speedDir,
                activity: (row.activity == null ? null : +row.activity),
                rotational: row.rotational
            }));
        } else {
            var held = holdSpeed(rawName, { spun: spun, speed: speed, speedDir: speedDir });
            speedHtml = buildSpeedHtml({
                errors: errors, spun: held.spun, speed: held.speed, speedDir: held.speedDir,
                isSummary: isSummary, isParity: isParity
            });
        }

        var tempText = isSummary ? '' : DVI18n.t(spun ? 'n/a' : 'sleep');
        var tempCls  = 'dv-col-temp dv-temp-na';
        var tempTip  = '';
        if (temp && temp !== '*' && temp !== '-') {
            var n = parseInt(temp, 10);
            if (!isNaN(n)) {
                tempText = fmtTemp(n);
                tempCls = 'dv-col-temp ' + (
                    row.temp_sev === 'critical' ? 'dv-temp-crit' :
                    row.temp_sev === 'warning'  ? 'dv-temp-warn' : 'dv-temp-ok'
                );
                if (row.temp_lines) tempTip = ' title="' + escapeHtml(DVI18n.tempTip(row.temp_lines)) + '"';
            }
        }

        var thumbDir = smart === 'critical' ? 'down' : 'up';
        var thumbCol = smart === 'critical' ? 'dv-thumb--crit' :
                       smart === 'warning'  ? 'dv-thumb--warn' :
                       smart === 'healthy'  ? 'dv-thumb--ok'   : 'dv-thumb--na';
        var smartTitle = DVI18n.t(smart === 'unknown' ? 'no data' : smart);
        var thumbHtml = '<span class="dv-thumb ' + thumbCol + ' dv-thumb--' + thumbDir + '" title="' + DVI18n.e('SMART: {state}', { state: smartTitle }) + '">' + THUMB_SVG + '</span>';

        if (notInstalled) {
            sizeText     = '';
            freeText     = '';
            usedCellHtml = '<div class="dv-col-used"></div>';
            speedHtml    = '';
            tempText     = '';
            thumbHtml    = '';
        }

        var gearEl = isSummary
            ? '<span class="dv-col-gear"></span>'
            : '<a class="dv-col-gear" href="/Main/' + (row.page === 'Boot' || row.page === 'Flash' ? row.page : 'Device') + '?name=' + devName + '" title="' + DVI18n.e('Disk settings') + '" aria-label="' + DVI18n.e('Open disk settings') + '">' + GEAR_SVG + '</a>';

        var nameTip  = diskIdent(row);
        var nameHtml = '<span class="dv-name' + (notInstalled ? ' dv-name--missing' : '') + '"'
                     + (nameTip ? ' data-dv-ident="' + escapeHtml(nameTip) + '"' : '')
                     + '>' + nameEsc + '</span>';
        var sizeHtml = notInstalled
            ? '<span class="dv-col-size dv-col-size--missing"><span class="dv-missing-label">' + DVI18n.e('NOT INSTALLED or MISSING') + '</span></span>'
            : '<span class="dv-col-size">' + sizeText + '</span>';
        var wantsFs = showFsBadge && (isSummary || isBootRow || secId === 'pools');
        var fsHtml  = (wantsFs && row.fs)
            ? '<span class="dv-fs-pill">' + escapeHtml(row.fs) + '</span>'
            : '';

        var toastHtml = '<div class="dv-row-toast" role="tooltip" aria-hidden="true"></div>';

        return '<div class="' + cls + '" data-name="' + escapeHtml(row.name || '') + '" data-severity="' + severity + '"' + (isSummary ? ' data-is-summary="1"' : '') + (notInstalled ? ' data-dv-missing="1"' : '') + '>' +
            '<span class="dv-col-bolt">' + boltEl + '</span>' +
            '<div class="dv-col-name">' + nameHtml + '</div>' +
            '<span class="dv-col-fs">' + fsHtml + '</span>' +
            sizeHtml +
            '<span class="' + freeCls + '">' + freeText + '</span>' +
            usedCellHtml +
            '<span class="dv-col-speed-wrap">' + speedHtml + '</span>' +
            '<span class="' + tempCls + '"' + tempTip + '>' + escapeHtml(tempText) + '</span>' +
            '<span class="dv-col-thumb">' + thumbHtml + '</span>' +
            gearEl +
            toastHtml +
        '</div>';
    }

    function renderSection(sec){

        var count    = +sec.count || 0;
        var raid     = sec.raid || '';
        var secId    = sec.id || '';
        var rawLabel = DVI18n.sectionName(sec);
        var pieces = [];
        if (rawLabel) pieces.push(rawLabel);

        if (secId !== 'boot' || count > 1) pieces.push(DVI18n.t(count === 1 ? 'DEVICE {count}' : 'DEVICES {count}', { count: count }));
        if (raid) pieces.push(raid);
        var label = escapeHtml(pieces.join(' · '));
        var rows  = sec.tiles || [];

        var hasSummary = false;
        for (var i = 0; i < rows.length; i++) {
            if (rows[i].is_summary) { hasSummary = true; break; }
        }

        var html = '<div class="dv-section" data-section="' + escapeHtml(secId) + '">';
        html += '<div class="dv-section-hd">';
        html += '<span class="dv-section-lbl">' + label + '</span>';

        if (secId === 'pools' && enableSpinButton) {
            html += '<span class="dv-section-actions">';
            html +=   '<button type="button" class="dv-bulk-spin" data-dv-bulk="up" '
                  +     'aria-label="' + DVI18n.e('Spin up all pool disks') + '">'
                  +     BOLT_SVG + '<span class="dv-bulk-arrow">' + ARROW_UP + '</span>'
                  +   '</button>';
            html +=   '<button type="button" class="dv-bulk-spin" data-dv-bulk="down" '
                  +     'aria-label="' + DVI18n.e('Spin down all pool disks') + '">'
                  +     BOLT_SVG + '<span class="dv-bulk-arrow">' + ARROW_DOWN + '</span>'
                  +   '</button>';

            html +=   '<div class="dv-row-toast" data-dv-bulk-toast role="tooltip" aria-hidden="true"></div>';
            html += '</span>';
        }

        html += '</div>';
        html += '<div class="dv-rows">';
        for (i = 0; i < rows.length; i++) {
            var isMember = hasSummary && !rows[i].is_summary;
            html += renderRow(rows[i], isMember, secId);
        }
        html += '</div>';
        html += '</div>';
        return html;
    }

    function render(model){
        lastModel = model;

        var container = $('dv-sections');
        if (!container) return;

        var countEl = $('dv-device-count');
        if (countEl) countEl.textContent = model.total_devices;
        var missingEl = $('dv-badge-missing');
        if (missingEl) {
            var dvMissing = model.missing_devices || 0;
            if (dvMissing > 0) {
                missingEl.textContent = '- ' + DVI18n.t('{count} Not installed', { count: dvMissing });
                missingEl.style.display = '';
            } else {
                missingEl.textContent = '';
                missingEl.style.display = 'none';
            }
        }

        renderStatusStrip(model);

        var html = '';
        if ((model.sections || []).length > 0) {
            var colSev = computeColumnSeverities(model);
            html += renderColumnHeaders(colSev);
            for (var i = 0; i < model.sections.length; i++) {
                html += renderSection(model.sections[i]);
            }
        }

        if (html === '') {
            html = '<div class="dv-empty-state"><span>' + DVI18n.e('No disks to display') + '</span></div>';
        }
        container.innerHTML = html;

        container.classList.toggle('dv-pool-highlight', poolHighlightUsed);
        container.classList.toggle('dv-show-act', showActivity);
        container.classList.toggle('dv-hide-fscol', !showFsBadge);

        container.classList.remove('dv-font-small', 'dv-font-default', 'dv-font-large');
        container.classList.add('dv-font-' + fontSize);

        expandRows = clampToExtraRows(expandRows);

        applyContainerHeight();
        updateDragHandleVisibility();
        if (bulkText) showBulkText();
        for (var name in spinFails) showFail(spinToast(name), spinFails[name].text);
    }

    function applyContainerHeight(){
        var container = $('dv-sections');
        if (!container) return;

        var defaultVisibleRows = computeBaselineRowCount(defaultExpandLevel);

        var totalVisible = defaultVisibleRows + expandRows;
        if (totalVisible < 1) totalVisible = 1;

        var px;
        if (dragState && dragState.rowOffsets) {
            var off = dragState.rowOffsets;
            var n = off.length;
            if (n > 0) {
                var idx = Math.min(totalVisible, n) - 1;
                if (idx < 0) idx = 0;
                px = off[idx][0] + off[idx][1];
            } else {
                px = totalVisible * 26 + 28;
            }
            container.style.setProperty('max-height', px + 'px', 'important');
            return;
        }

        var rows = container.querySelectorAll('.dv-row');
        if (rows.length > 0) {

            var idx2 = Math.min(totalVisible, rows.length) - 1;
            if (idx2 < 0) idx2 = 0;
            var row = rows[idx2];

            var top = 0;
            var node = row;
            while (node && node !== container) {
                top += node.offsetTop;
                node = node.offsetParent;
            }
            px = top + row.offsetHeight;
        } else {

            var rowH = 26;
            px = totalVisible * rowH + 28;
        }

        container.style.setProperty('max-height', px + 'px', 'important');
    }

    function updateDragHandleVisibility(){
        var handle = $('dv-drag-handle');
        if (!handle) return;
        handle.style.display = '';
    }

    function tileRowHeight(){
        var container = document.querySelector('.dv-rows');
        if (!container) return 28;
        var row = container.querySelector('.dv-row');
        if (!row) return 28;
        var rect = row.getBoundingClientRect();
        return Math.max(20, Math.round(rect.height));
    }

    function clampToExtraRows(n){

        var container = $('dv-sections');
        if (!container) return n;
        var rows = container.querySelectorAll('.dv-row');
        if (rows.length === 0) return n;
        var defaultVisibleRows = computeBaselineRowCount(defaultExpandLevel);
        var maxExtra = Math.max(0, rows.length - defaultVisibleRows);
        var minExtra = -(Math.max(0, defaultVisibleRows - 1));
        return Math.max(minExtra, Math.min(maxExtra, n));
    }

    var stateBusy = false, speedBusy = false, missedRefresh = false;
    var stateFailed = false, speedFails = 0, lastGood = Date.now();

    function showStale(){
        var el = $('dv-badge-stale');
        if (!el) return;
        var stale = stateFailed || speedFails >= 3;
        el.hidden = !stale;
        if (stale) el.textContent = '- ' + DVI18n.t('No response since {time}', { time: new Date(lastGood).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
    }

    function tileHidden(){
        var tile = $('db-diskviewer');
        return document.hidden || !tile || tile.getClientRects().length === 0;
    }

    function fetchState(done){
        if (stateBusy) {
            if (typeof done === 'function') done();
            return;
        }
        stateBusy = true;
        var x = new XMLHttpRequest();
        x.open('GET', API_URL + '?action=state&t=' + Date.now());
        x.timeout = 8000;
        var ok = false;
        x.onload = function(){
            if (x.status !== 200) return;
            try {
                var model = JSON.parse(x.responseText);
                if (!model || !Array.isArray(model.sections)) return;
                render(model);
                ok = true;
                lastGood = Date.now();
            } catch(e){}
        };
        x.onloadend = function(){
            stateBusy = false;
            stateFailed = !ok;
            showStale();
            if (typeof done === 'function') done();
        };
        x.send();
    }

    function fetchSpeeds(){
        if (speedBusy) return;
        speedBusy = true;
        var x = new XMLHttpRequest();
        x.open('GET', API_URL + '?action=speeds' + (showActivity ? '&act=1' : '') + '&t=' + Date.now());
        x.timeout = 5000;
        var ok = false;
        x.onload = function(){
            if (x.status !== 200) return;
            try {
                var arr = JSON.parse(x.responseText);
                if (!Array.isArray(arr)) return;
                updateSpeeds(arr);
                ok = true;
            } catch(e){}
        };
        x.onloadend = function(){
            speedBusy = false;
            speedFails = ok ? 0 : speedFails + 1;
            showStale();
        };
        x.send();
    }

    function updateSpeeds(arr){
        if (!arr || !arr.length) return;

        var byName = {};
        for (var i = 0; i < arr.length; i++) {
            var d = arr[i];
            if (!d || !d.name) continue;
            byName[d.name] = d;
        }

        var rows = document.querySelectorAll('.dv-row');
        for (var r = 0; r < rows.length; r++) {
            var row = rows[r];
            if (row.getAttribute('data-is-summary') === '1') continue;

            if (row.getAttribute('data-dv-missing') === '1') continue;
            var name = row.getAttribute('data-name') || '';
            d = byName[name];
            if (!d) continue;
            var cell = row.querySelector('.dv-col-speed-wrap');
            if (!cell) continue;
            if (showActivity) {
                updateActCell(cell, holdSpeed(name, {
                    spun:       d.spun,
                    speed:      d.speed_bps,
                    speedDir:   d.speed_dir,
                    activity:   (d.activity == null ? null : +d.activity),
                    rotational: d.rotational
                }));
            } else {
                updateSpeedCell(cell, holdSpeed(name, {
                    spun:     d.spun,
                    speed:    d.speed_bps,
                    speedDir: d.speed_dir
                }));
            }
        }

        var sections = document.querySelectorAll('.dv-section');
        for (var si = 0; si < sections.length; si++) {
            var sec = sections[si];
            var summaryRow = sec.querySelector('.dv-row[data-is-summary="1"]');
            if (!summaryRow) continue;
            var summaryCell = summaryRow.querySelector('.dv-col-speed-wrap');
            if (!summaryCell) continue;
            var memberRows = sec.querySelectorAll('.dv-row:not([data-is-summary="1"])');
            var sumR = 0, sumW = 0;
            var anyMemberSpun = false;
            for (var mi = 0; mi < memberRows.length; mi++) {
                var memberName = memberRows[mi].getAttribute('data-name') || '';
                var md = byName[memberName];
                if (!md) continue;
                sumR += +md.read_bps || 0;
                sumW += +md.write_bps || 0;
                if (md.spun) anyMemberSpun = true;
            }
            var totalSum = sumR + sumW;
            updateSpeedCell(summaryCell, holdSpeed('\u0000sec:' + (sec.getAttribute('data-section') || si), {
                spun: anyMemberSpun,
                speed: totalSum,
                speedDir: totalSum > 0 ? (sumR >= sumW ? 'r' : 'w') : ''
            }));
        }

        if (lastModel && Array.isArray(lastModel.sections)) {
            for (var s = 0; s < lastModel.sections.length; s++) {
                sec = lastModel.sections[s];
                if (!sec || !Array.isArray(sec.tiles)) continue;
                for (var k = 0; k < sec.tiles.length; k++) {
                    var row2 = sec.tiles[k];
                    if (!row2 || !row2.name) continue;
                    var d2 = byName[row2.name];
                    if (!d2) continue;
                    row2.speed_bps = d2.speed_bps;
                    row2.speed_dir = d2.speed_dir;
                    row2.errors    = d2.errors;
                    row2.spun      = d2.spun;
                    row2.activity  = d2.activity;
                    if (d2.rotational !== undefined) row2.rotational = d2.rotational;
                }
            }
        }
    }

    function startPolling(){
        stopPolling();
        if (!refreshEnabled) return;
        pollTimer  = setInterval(function(){
            if (tileHidden()) missedRefresh = true;
            else fetchState();
        }, refreshInterval);
        speedTimer = setInterval(function(){
            if (tileHidden()) return;
            if (missedRefresh) {
                missedRefresh = false;
                fetchState();
            }
            fetchSpeeds();
        }, SPEED_REFRESH_INTERVAL);
    }

    function stopPolling(){
        if (pollTimer)  { clearInterval(pollTimer);  pollTimer  = null; }
        if (speedTimer) { clearInterval(speedTimer); speedTimer = null; }
    }

    function spinRequest(name, id, dir, done){
        var token = encodeURIComponent(cfg.csrfToken || window.csrf_token || '');
        var body = 'name=' + encodeURIComponent(name) +
                   '&id=' + encodeURIComponent(id || '') +
                   '&direction=' + encodeURIComponent(dir) +
                   '&csrf_token=' + token +
                   '&dv_csrf=' + token;
        var x = new XMLHttpRequest();
        x.open('POST', API_URL + '?action=spin');
        x.setRequestHeader('Content-Type','application/x-www-form-urlencoded');
        x.timeout = 10000;
        x.onload = function(){
            var ok = false, err = '';
            try { var r = JSON.parse(x.responseText); ok = !!r.ok; err = r.error || ''; }
            catch(e){ err = 'invalid response'; }
            done(ok, err);
        };
        x.onerror = x.ontimeout = function(){ done(false, 'request failed'); };
        x.send(body);
    }

    function onHandleDown(ev){
        var handle = $('dv-drag-handle');
        if (!handle) return;
        if (ev.button !== undefined && ev.button !== 0) return;
        ev.preventDefault();
        var rowH = tileRowHeight();

        var rowOffsets = [];
        var container  = $('dv-sections');
        if (container) {
            var rows = container.querySelectorAll('.dv-row');
            for (var i = 0; i < rows.length; i++) {
                var n = rows[i], top = 0;
                while (n && n !== container) {
                    top += n.offsetTop;
                    n = n.offsetParent;
                }
                rowOffsets.push([top, rows[i].offsetHeight]);
            }
        }
        dragState = {
            startY: ev.clientY,
            startRows: expandRows,
            rowH: rowH,
            moved: false,
            rowOffsets: rowOffsets,
        };
        handle.classList.add('dv-drag-handle--active');
        document.addEventListener('mousemove', onHandleMove);
        document.addEventListener('mouseup', onHandleUp);
    }

    function onHandleMove(ev){
        if (!dragState) return;

        dragState.lastY = ev.clientY;
        if (dragState.rafPending) return;
        dragState.rafPending = true;
        requestAnimationFrame(function(){
            dragState.rafPending = false;
            if (!dragState) return;
            var dy = dragState.lastY - dragState.startY;
            dragState.moved = true;
            var steps = Math.round(dy / dragState.rowH) * dragStepRows;

            var target = dragState.startRows + steps;
            target = clampToExtraRows(target);
            if (target !== expandRows) {
                expandRows = target;
                applyContainerHeight();
            }
        });
    }

    function onHandleUp(){
        var handle = $('dv-drag-handle');
        if (handle) handle.classList.remove('dv-drag-handle--active');
        document.removeEventListener('mousemove', onHandleMove);
        document.removeEventListener('mouseup', onHandleUp);
        saveExpand(expandRows);
        dragState = null;
    }

    function onHandleKey(ev){
        if (ev.key === 'ArrowDown' || ev.key === 'ArrowRight') {
            ev.preventDefault();
            expandRows = clampToExtraRows(expandRows + dragStepRows);
            applyContainerHeight();
            saveExpand(expandRows);
        } else if (ev.key === 'ArrowUp' || ev.key === 'ArrowLeft') {
            ev.preventDefault();
            expandRows = clampToExtraRows(expandRows - dragStepRows);
            applyContainerHeight();
            saveExpand(expandRows);
        }
    }

    function wireSpinButtons(){
        var container = $('dv-sections');
        if (!container) return;

        container.addEventListener('mouseover', function(ev){
            var btn = ev.target.closest && ev.target.closest('button.dv-bolt');
            if (!btn) return;
            var row = btn.closest('.dv-row');
            if (!row) return;
            var dir  = btn.getAttribute('data-dv-spin');
            var name = btn.getAttribute('data-dv-name') || '';
            var toast = row.querySelector('.dv-row-toast');
            if (!toast || toast.classList.contains('dv-row-toast--list')) return;
            if (dir === 'down') {
                toast.className = 'dv-row-toast dv-row-toast--crit dv-row-toast--show';
                toast.innerHTML = '\u26A0 ' + DVI18n.e('Spin down {name} now', { name: name.toUpperCase() });
            } else {
                toast.className = 'dv-row-toast dv-row-toast--ok dv-row-toast--show';
                toast.innerHTML = DVI18n.e('Spin up {name}', { name: name.toUpperCase() });
            }
        });
        container.addEventListener('mouseout', function(ev){
            var btn = ev.target.closest && ev.target.closest('button.dv-bolt');
            if (!btn) return;
            var row = btn.closest('.dv-row');
            if (!row) return;
            var toast = row.querySelector('.dv-row-toast');
            if (toast && !toast.classList.contains('dv-row-toast--list')) toast.className = 'dv-row-toast';
        });

        container.addEventListener('click', function(ev){
            var btn = ev.target.closest && ev.target.closest('button.dv-bolt');
            if (!btn) return;
            ev.preventDefault();
            ev.stopPropagation();
            var dir  = btn.getAttribute('data-dv-spin');
            var name = btn.getAttribute('data-dv-name') || '';
            if (!name || !dir) return;
            if (spinFails[name]) holdSpinFail(name, '');
            btn.disabled = true;
            btn.classList.add('dv-bolt--busy');
            spinRequest(name, btn.getAttribute('data-dv-id'), dir, function(ok, err){
                if (!ok) holdSpinFail(name, '\u26A0 ' + DVI18n.t('Spin failed: {error}', { error: DVI18n.t(err || 'unknown') }));
                setTimeout(function(){
                    btn.classList.remove('dv-bolt--busy');
                    btn.disabled = false;
                    fetchState();
                }, ok ? 1200 : 3000);
            });
        });
    }

    function showFail(toast, text){
        if (!toast) return;
        toast.className = 'dv-row-toast' + (text ? ' dv-row-toast--crit dv-row-toast--list dv-row-toast--show' : '');
        toast.textContent = text;
    }

    var spinFails = {};

    function spinToast(name){
        var btn = document.querySelector('#dv-sections button.dv-bolt[data-dv-name="' + CSS.escape(name) + '"]');
        return btn && btn.closest('.dv-row').querySelector('.dv-row-toast');
    }

    function holdSpinFail(name, text){
        if (spinFails[name]) clearTimeout(spinFails[name].timer);
        delete spinFails[name];
        if (text) spinFails[name] = { text: text, timer: setTimeout(holdSpinFail, 3000, name, '') };
        showFail(spinToast(name), text);
    }

    var bulkText = '', bulkTimer = null;

    function showBulkText(){
        showFail(document.querySelector('#dv-sections [data-dv-bulk-toast]'), bulkText);
    }

    function holdBulkText(text){
        clearTimeout(bulkTimer);
        bulkText = text;
        showBulkText();
        if (text) bulkTimer = setTimeout(holdBulkText, 6000, '');
    }

    function wireBulkSpin(){
        var container = $('dv-sections');
        if (!container) return;

        container.addEventListener('mouseover', function(ev){
            var btn = ev.target.closest && ev.target.closest('button.dv-bulk-spin');
            if (!btn || bulkText) return;
            var actions = btn.closest('.dv-section-actions');
            if (!actions) return;
            var toast = actions.querySelector('[data-dv-bulk-toast]');
            if (!toast) return;
            var dir = btn.getAttribute('data-dv-bulk');
            if (dir === 'down') {
                toast.className = 'dv-row-toast dv-row-toast--crit dv-row-toast--show';
                toast.innerHTML = '\u26A0 ' + DVI18n.e('Spin down all pool disks');
            } else {
                toast.className = 'dv-row-toast dv-row-toast--ok dv-row-toast--show';
                toast.innerHTML = DVI18n.e('Spin up all pool disks');
            }
        });
        container.addEventListener('mouseout', function(ev){
            var btn = ev.target.closest && ev.target.closest('button.dv-bulk-spin');
            if (!btn || bulkText) return;
            var actions = btn.closest('.dv-section-actions');
            if (!actions) return;
            var toast = actions.querySelector('[data-dv-bulk-toast]');
            if (toast) toast.className = 'dv-row-toast';
        });

        container.addEventListener('click', function(ev){
            var btn = ev.target.closest && ev.target.closest('button.dv-bulk-spin');
            if (!btn) return;
            ev.preventDefault();
            ev.stopPropagation();
            var dir = btn.getAttribute('data-dv-bulk');
            if (dir !== 'up' && dir !== 'down') return;
            if (!lastModel || !lastModel.sections) return;

            var pools = null;
            for (var i = 0; i < lastModel.sections.length; i++) {
                if (lastModel.sections[i].id === 'pools') { pools = lastModel.sections[i]; break; }
            }
            if (!pools || !pools.tiles || !pools.tiles.length) return;

            var targets = [];
            for (var j = 0; j < pools.tiles.length; j++) {
                var t = pools.tiles[j];
                if (t.is_summary) continue;
                if (t.spin_disabled) continue;
                if (dir === 'up'   && t.spun)  continue;
                if (dir === 'down' && !t.spun) continue;
                if (t.name) targets.push(t);
            }

            if (bulkText) holdBulkText('');
            var allBulk = container.querySelectorAll('button.dv-bulk-spin');
            for (var k = 0; k < allBulk.length; k++) {
                allBulk[k].disabled = true;
                allBulk[k].classList.add('dv-bolt--busy');
            }

            if (targets.length === 0) {

                setTimeout(function(){
                    for (var m = 0; m < allBulk.length; m++) {
                        allBulk[m].disabled = false;
                        allBulk[m].classList.remove('dv-bolt--busy');
                    }
                    fetchState();
                }, 400);
                return;
            }

            var throttleMs = (dir === 'up') ? 350 : 200;

            var idx = 0, failed = [];
            function next(){
                if (idx >= targets.length) {
                    if (failed.length) {
                        holdBulkText('\u26A0 ' + DVI18n.t(dir === 'up' ? 'Spin up failed for {count} of {total}: {names}' : 'Spin down failed for {count} of {total}: {names}',
                            { count: failed.length, total: targets.length, names: failed.join(', ').toUpperCase() }));
                    }
                    setTimeout(function(){
                        for (var m = 0; m < allBulk.length; m++) {
                            allBulk[m].disabled = false;
                            allBulk[m].classList.remove('dv-bolt--busy');
                        }
                        fetchState();
                    }, 1000);
                    return;
                }
                var t = targets[idx++];
                spinRequest(t.name, t.ident_id, dir, function(ok){
                    if (!ok) failed.push(t.name);
                    setTimeout(next, throttleMs);
                });
            }
            next();
        });
    }

    function wireRefresh(){
        var btn = $('dv-manual-refresh');
        if (!btn) return;
        btn.addEventListener('click', function(ev){
            ev.preventDefault();
            var icon = btn.querySelector('i');
            if (btn.classList.contains('dv-busy')) return;
            btn.classList.add('dv-busy');
            if (icon) {
                icon.classList.remove('fa-refresh');
                icon.classList.add('fa-hourglass-half');
            }

            var t0 = Date.now();
            fetchState(function(){
                var elapsed = Date.now() - t0;
                var hold = Math.max(0, 450 - elapsed);
                setTimeout(function(){
                    if (icon) {
                        icon.classList.remove('fa-hourglass-half');
                        icon.classList.add('fa-refresh');
                    }
                    btn.classList.remove('dv-busy');
                }, hold);
            });
        });
    }

    function wireNameTips(){
        var container = $('dv-sections');
        if (!container || container._dvNameTipWired) return;
        container._dvNameTipWired = true;

        var tip = null;
        function ensureTip(){
            if (tip) return tip;
            tip = document.createElement('div');
            tip.className = 'dv-tip dv-tip--info';
            tip.style.display = 'none';
            document.body.appendChild(tip);
            return tip;
        }
        function showTip(el, text){
            var t = ensureTip();
            t.textContent = text;
            t.style.display = 'block';
            var r  = el.getBoundingClientRect();
            var tr = t.getBoundingClientRect();

            var left = r.left - 9;
            left = Math.max(6, Math.min(left, window.innerWidth - tr.width - 6));
            var top = r.top - tr.height - 6;
            if (top < 4) top = r.bottom + 6;
            t.style.left = Math.round(left) + 'px';
            t.style.top  = Math.round(top) + 'px';
        }
        function hideTip(){ if (tip) tip.style.display = 'none'; }

        container.addEventListener('mouseover', function(ev){
            var el = ev.target.closest && ev.target.closest('.dv-name[data-dv-ident]');
            if (!el) return;
            var text = el.getAttribute('data-dv-ident') || '';
            if (text) showTip(el, text);
        });
        container.addEventListener('mouseout', function(ev){
            if (ev.target.closest && ev.target.closest('.dv-name[data-dv-ident]')) hideTip();
        });
        container.addEventListener('scroll', hideTip, { passive: true });
        container.addEventListener('wheel',  hideTip, { passive: true });
        window.addEventListener('scroll', hideTip, { passive: true });
    }

    function wireScrollHint(){
        var sections = $('dv-sections');
        if (!sections) return;

        var HINT_SVG =
            '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
                '<path d="M7 14l5-5 5 5z"/>' +
            '</svg>' +
            '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
                '<path d="M7 10l5 5 5-5z"/>' +
            '</svg>';

        var hint = null;
        var hideTimer = null;
        var hidden = true;

        function ensureHint(){
            if (hint) return hint;
            hint = document.createElement('div');
            hint.className = 'dv-scroll-hint';
            hint.setAttribute('aria-hidden', 'true');
            hint.innerHTML = HINT_SVG;
            document.body.appendChild(hint);
            return hint;
        }

        function show(x, y){
            ensureHint();
            hint.classList.toggle('dv-scroll-hint--light', !!sections.closest('.dv-light'));

            hint.style.left = (x + 14) + 'px';
            hint.style.top  = (y + 4)  + 'px';
            if (hidden) {
                hint.classList.add('dv-scroll-hint--show');
                hidden = false;
            }
        }

        function hide(){
            if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
            if (hint && !hidden) {
                hint.classList.remove('dv-scroll-hint--show');
                hidden = true;
            }
        }

        function hasOverflow(){
            return sections.scrollHeight > sections.clientHeight + 1;
        }

        sections.addEventListener('mouseenter', function(ev){
            if (!hasOverflow()) return;
            show(ev.clientX, ev.clientY);

            if (hideTimer) clearTimeout(hideTimer);
            hideTimer = setTimeout(hide, 2000);
        });

        sections.addEventListener('mousemove', function(ev){

            if (!hidden) {
                hint.style.left = (ev.clientX + 14) + 'px';
                hint.style.top  = (ev.clientY + 4)  + 'px';
            }
        });

        sections.addEventListener('mouseleave', hide);

        sections.addEventListener('scroll', hide, { passive: true });
        sections.addEventListener('wheel',  hide, { passive: true });
    }

    function init(){
        if (window.diskviewerFixTheme) window.diskviewerFixTheme($('db-diskviewer'), 'dv-light');
        expandRows = loadExpand();

        var handle = $('dv-drag-handle');
        if (handle) {
            handle.addEventListener('mousedown', onHandleDown);
            handle.addEventListener('keydown', onHandleKey);
            handle.addEventListener('touchstart', function(ev){
                var t = ev.touches[0];
                if (!t) return;
                onHandleDown({ clientY: t.clientY, button: 0, preventDefault: function(){ ev.preventDefault(); } });
            }, { passive: false });
            handle.addEventListener('touchmove', function(ev){
                var t = ev.touches[0];
                if (!t || !dragState) return;
                onHandleMove({ clientY: t.clientY });
                ev.preventDefault();
            }, { passive: false });
            handle.addEventListener('touchend', function(){ onHandleUp(); });
            if (window.ResizeObserver) new ResizeObserver(applyContainerHeight).observe(handle);
        }
        wireRefresh();
        wireSpinButtons();
        wireBulkSpin();
        wireScrollHint();
        wireNameTips();

        try { window.localStorage.removeItem('diskviewer.lastModel.v1'); } catch(e) {}
        if (cfg.initialModel && cfg.initialModel.sections) render(cfg.initialModel);
        fetchState();
        startPolling();

        if (!document._dvVisListener) {
            document._dvVisListener = true;
            document.addEventListener('visibilitychange', function(){
                if (!tileHidden()) {
                    missedRefresh = false;
                    fetchState();
                }
            });
            window.addEventListener('pageshow', function(){
                if (!tileHidden()) fetchState();
            });
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
