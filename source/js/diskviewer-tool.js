/* ============================================================================
   DISK VIEWER
   Copyright (C) 2026-27 Lazaros Chalkidis
   License: GPLv3
   ========================================================================= */

(function () {
    'use strict';

    var _cfg = window.diskviewerToolConfig || {};
    var API  = '/plugins/diskviewer/include/diskviewer_api.php';

    function request(query, ms, opts) {
        var ctl   = new AbortController();
        var timer = setTimeout(function () { ctl.abort(); }, ms);
        opts.credentials = 'same-origin';
        opts.signal      = ctl.signal;
        opts.headers     = Object.assign({ 'X-Requested-With': 'XMLHttpRequest' }, opts.headers);
        return fetch(API + '?action=' + query, opts).then(function (r) {
            return r.json().then(function (data) { return { ok: r.ok, data: data }; });
        }).finally(function () { clearTimeout(timer); });
    }

    function spinRequest(name, id, dir) {
        var token = encodeURIComponent(_cfg.csrfToken || window.csrf_token || '');
        return request('spin&tool=1', 10000, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: 'name=' + encodeURIComponent(name) + '&id=' + encodeURIComponent(id || '') + '&direction=' + encodeURIComponent(dir)
                + '&csrf_token=' + token + '&dv_csrf=' + token
        }).then(function (r) { return r.data || {}; }, function () { return {}; });
    }

    function fetchJson(query, ms) {
        return request(query, ms, {}).then(function (r) {
            if (!r.ok) throw new Error('bad response');
            return r.data;
        });
    }

    var _lastUnit      = 'C';
    var _enableSpin    = false;
    var _showUsedBytes = false;
    var _showDecimal   = false;
    var _showIdTooltip = true;
    var _showPower     = false;
    var _showActivity  = false;
    var _showStatusBar = true;
    var _actWarn       = 95;
    var _actCrit       = 98;
    var _refreshTimer  = null;
    var _refreshMs     = 0;
    var _lastSections  = [];

    var BOLT_SVG   = '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>';
    var STACK_SVG  = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l-9 4.5l9 4.5l9 -4.5l-9 -4.5"/><path d="M3 13.5l9 4.5l9 -4.5"/></svg>';
    var NVME_SVG   = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="2" width="8" height="20" rx="1.5"/><rect x="10.5" y="5" width="3" height="3" rx=".5" fill="currentColor" stroke="none"/><rect x="10.5" y="10.5" width="3" height="3" rx=".5" fill="currentColor" stroke="none"/><rect x="10.5" y="16" width="3" height="3" rx=".5" fill="currentColor" stroke="none"/></svg>';
    var ARROW_UP   = '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 14l5-5 5 5z"/></svg>';
    var ARROW_DOWN = '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 10l5 5 5-5z"/></svg>';

    var SPD_UP   = '<svg width="11" height="11" viewBox="0 0 14 9" fill="currentColor" aria-hidden="true"><path d="M2 7l5-5 5 5z"/></svg>';
    var SPD_DOWN = '<svg width="11" height="11" viewBox="0 0 14 9" fill="currentColor" aria-hidden="true"><path d="M2 2l5 5 5-5z"/></svg>';

    var THUMB_SVG  = '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73V10z"/></svg>';
    var GEAR_SVG   = '<svg width="11" height="11" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M9.405 1.05c-.413-1.4-2.397-1.4-2.81 0l-.1.34a1.464 1.464 0 01-2.105.872l-.31-.17c-1.283-.698-2.686.705-1.987 1.987l.169.311c.446.82.023 1.841-.872 2.105l-.34.1c-1.4.413-1.4 2.397 0 2.81l.34.1a1.464 1.464 0 01.872 2.105l-.17.31c-.698 1.283.705 2.686 1.987 1.987l.311-.169a1.464 1.464 0 012.105.872l.1.34c.413 1.4 2.397 1.4 2.81 0l.1-.34a1.464 1.464 0 012.105-.872l.31.17c1.283.698 2.686-.705 1.987-1.987l-.169-.311a1.464 1.464 0 01.872-2.105l.34-.1c1.4-.413 1.4-2.397 0-2.81l-.34-.1a1.464 1.464 0 01-.872-2.105l.17-.31c.698-1.283-.705-2.686-1.987-1.987l-.311.169a1.464 1.464 0 01-2.105-.872l-.1-.34zM8 10.93a2.929 2.929 0 110-5.858 2.929 2.929 0 010 5.858z"/></svg>';

    function formatBytes(bytes, precision, alwaysTwo) {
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
        var str = String(+val.toFixed(i >= 4 ? Math.max(0, 3 - String(Math.floor(val)).length) : 0));
        if (str === '1000' && i < units.length - 1) { str = '1'; i++; }
        return str + ' ' + units[i];
    }

    function sizeCell(bytes){
        var shown = formatSize(bytes), exact = formatBytes(bytes);
        return exact === shown ? esc(shown) : '<span title="' + esc(exact) + '">' + esc(shown) + '</span>';
    }

    function diskIdent(tile){
        if (!tile || tile.is_summary || !_showIdTooltip || tile.not_installed) return '';
        var id  = (tile.ident_id || '').toString().trim();
        var dev = (tile.dev_short || '').toString().trim();
        var s = id;
        if (dev) s += (s ? ' ' : '') + '(' + dev + ')';
        return s;
    }

    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function setHtml(id, html) {
        var el = document.getElementById(id);
        if (el) el.innerHTML = html;
    }

    function buildLoading() {
        return '<div class="dvt-loading">'
             + '<div class="dvt-loading__bars">'
             + '<div class="dvt-loading__bar"></div>'
             + '<div class="dvt-loading__bar"></div>'
             + '<div class="dvt-loading__bar"></div>'
             + '<div class="dvt-loading__bar"></div>'
             + '<div class="dvt-loading__bar"></div>'
             + '</div>'
             + '<span class="dvt-loading__text">' + DVI18n.e('Loading disks...') + '</span>'
             + '</div>';
    }

    var WARN_TRIANGLE_SVG = '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2L1 22h22L12 2zm0 4.45L19.95 20H4.05L12 6.45zM11 10v5h2v-5h-2zm0 6v2h2v-2h-2z"/></svg>';
    var THERMO_SVG = '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M15 13V5a3 3 0 0 0-6 0v8a5 5 0 1 0 6 0zm-3-9a1 1 0 0 1 1 1v3h-2V5a1 1 0 0 1 1-1z"/></svg>';
    var GAUGE_SVG  = '<svg width="11" height="11" viewBox="3.5 2 17 17" fill="currentColor" aria-hidden="true"><path d="M12 4a8 8 0 0 0-8 8 8 8 0 0 0 1.6 4.8l1.6-1.2A6 6 0 0 1 6 12a6 6 0 0 1 12 0 6 6 0 0 1-1.2 3.6l1.6 1.2A8 8 0 0 0 20 12a8 8 0 0 0-8-8zm0 3.5-3 6.5a3.3 3.3 0 0 0 6 0l-3-6.5z"/></svg>';

    var THUMB_DOWN_SVG = '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M23 3h-4v12h4V3zM1 14c0 1.1.9 2 2 2h6.31l-.95 4.57-.03.32c0 .41.17.79.44 1.06L9.83 23l6.58-6.59c.37-.36.59-.86.59-1.41V5c0-1.1-.9-2-2-2H6c-.83 0-1.54.5-1.84 1.22l-3.02 7.05c-.09.23-.14.47-.14.73v2z"/></svg>';

    var STATUS_AXES = [
        { key: 'errors', title: 'Disk errors', icon: WARN_TRIANGLE_SVG, label: 'Errors' },
        { key: 'temp',   title: 'Temperature', icon: THERMO_SVG,        label: 'Temperature' },
        { key: 'health', title: 'SMART',       icon: THUMB_DOWN_SVG,    label: 'SMART health' },
        { key: 'used',   title: 'Used space',  icon: GAUGE_SVG,         label: 'Used space' }
    ];

    function renderStatusStrip(model) {
        var host = document.getElementById('dvt-status');
        if (!host) return;
        if (!_showStatusBar) { host.innerHTML = ''; host._dvtHtml = ''; host.hidden = true; return; }
        host.hidden = false;

        var rank   = { ok: 0, warning: 1, critical: 2 };
        var issues = (model && model.disk_issues) || [];
        var byAxis = {};
        for (var i = 0; i < issues.length; i++) {
            var it = issues[i], a = it.axis || '';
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
                html += '<span class="dvt-status-item dvt-status-item--off" title="' + DVI18n.e('{what}: OK', { what: DVI18n.t(ax.label) }) + '">' + ax.icon + '</span>';
                continue;
            }

            var blink = (ax.key === 'temp' && model && model.temp_blink) ? ' dvt-status-item--blink' : '';
            var worst = d.worst === 'critical' ? 'crit' : 'warn';

            var tip = '<span class="dvt-tip-title">' + DVI18n.e(ax.title) + '</span>';
            for (var cI = 0; cI < d.crit.length; cI++) tip += '<span class="dvt-tip-item dvt-tip-item--crit">' + esc(d.crit[cI]) + '</span>';
            for (var wI = 0; wI < d.warn.length; wI++) tip += '<span class="dvt-tip-item dvt-tip-item--warn">' + esc(d.warn[wI]) + '</span>';

            html += '<span class="dvt-status-item dvt-status-item--' + worst + blink + '">'
                  + ax.icon + '<span class="dvt-status-n">' + n + '</span>'
                  + '<span class="dvt-status-tip dvt-status-tip--' + worst + '">' + tip + '</span></span>';
        }
        if (host._dvtHtml === html) return;
        host._dvtHtml = html;
        host.innerHTML = html;
    }

    function applyOptions(cfg) {
        _lastUnit      = cfg.temp_unit === 'F' ? 'F' : 'C';
        _enableSpin    = !!cfg.enable_spin_button;
        _showUsedBytes = !!cfg.show_used_column;
        _showDecimal   = !!cfg.show_decimal_pct;
        _showIdTooltip = cfg.show_id_tooltip !== false;
        _showPower     = !!cfg.show_power;
        _showActivity  = !!cfg.show_activity;
        _actWarn       = (typeof cfg.activity_warning  === 'number') ? cfg.activity_warning  : 95;
        _actCrit       = (typeof cfg.activity_critical === 'number') ? cfg.activity_critical : 98;
        _showStatusBar = cfg.show_section_indicators !== false;
        applyFontSize(cfg);
        setupRefresh(cfg);
    }

    function renderSubtitle(ov) {
        var sub = document.getElementById('dvt-subtitle');
        if (!sub) return;
        var totalDev   = +ov.device_count || 0;
        var missingDev = +ov.missing_count || 0;
        sub.innerHTML = DVI18n.e('Total {count} Devices', { count: totalDev })
                      + (missingDev > 0 ? ' <span class="dvt-sub-missing">- ' + DVI18n.e('{count} Not installed', { count: missingDev }) + '</span>' : '');
    }

    var _overviewBusy = false, _overviewAgain = false;
    var _overviewFailed = false, _speedFails = 0, _lastGood = 0;
    var _retryTimer = null, _retryMs = 0;

    function showStale() {
        var sub = document.getElementById('dvt-subtitle');
        if (!sub) return;
        var el = document.getElementById('dvt-stale');
        if (!el) {
            el = document.createElement('span');
            el.id = 'dvt-stale';
            el.className = 'dvt-sub-stale';
            sub.insertAdjacentElement('afterend', el);
        }
        var stale = _lastGood > 0 && (_overviewFailed || _speedFails >= 3);
        el.hidden = !stale;
        if (stale) el.textContent = ' - ' + DVI18n.t('No response since {time}', { time: new Date(_lastGood).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
    }

    function refreshOverview() {
        if (_overviewBusy) { _overviewAgain = true; return; }
        _overviewBusy = true;
        fetchJson('tool_overview', 60000).then(function (model) {
            applyOptions(model.cfg || {});
            renderStatusStrip(model);
            renderSubtitle(model.overview || {});
            renderOverviewDisks(model.sections || []);
            ensureFixedThead();
            startSpeedPolling();
            _overviewFailed = false;
            _lastGood = Date.now();
        }).catch(function () {
            _overviewFailed = true;
            if (!_lastGood) firstLoadFailed();
        }).then(function () {
            showStale();
            _overviewBusy = false;
            if (_overviewAgain) { _overviewAgain = false; refreshOverview(); }
        });
    }

    function firstLoadFailed() {
        var sub = document.getElementById('dvt-subtitle');
        if (sub) sub.textContent = DVI18n.t('Failed to load');
        setHtml('dvt-overview-disks', '<div class="dvt-empty">' + DVI18n.e('Could not load disk data.') + '</div>');
        _retryMs = Math.min(60000, _retryMs * 2 || 5000);
        retryLater();
    }

    function retryLater() {
        _retryTimer = setTimeout(function () {
            if (document.hidden) retryLater();
            else refreshOverview();
        }, _retryMs);
    }

    function applyFontSize(cfg) {
        var host = document.getElementById('dvt-overview-disks');
        if (!host) return;
        var fs = (cfg.font_size === 'small' || cfg.font_size === 'large') ? cfg.font_size : 'default';
        host.classList.remove('dvt-font-small', 'dvt-font-default', 'dvt-font-large');
        host.classList.add('dvt-font-' + fs);
    }

    function setupRefresh(cfg) {
        var ms = cfg.refresh_enabled ? Math.max(5000, parseInt(cfg.refresh_interval, 10) || 10000) : 0;
        if (ms === _refreshMs) return;
        _refreshMs = ms;
        clearInterval(_refreshTimer);
        _refreshTimer = ms ? setInterval(function () {

            if (_overviewBusy) return;
            if (document.hidden) { _missedRefresh = true; return; }
            refreshOverview();
        }, ms) : null;
    }

    var COLS = [
        { key: 'bolt',    label: '',            cls: 'dvt-tbl__ctr',  width: 38  },
        { key: 'disk',    label: 'Disk',        cls: 'dvt-tbl__name', width: 110 },
        { key: 'fs',      label: 'FS',          cls: 'dvt-tbl__ctr',  width: 60  },
        { key: 'size',    label: 'Size',        cls: 'dvt-tbl__num',  width: 64  },
        { key: 'free',    label: 'Free',        cls: 'dvt-tbl__num',  width: 86  },
        { key: 'used',    label: 'Used',        cls: 'dvt-tbl__num',  hdCls: 'dvt-tbl__ctr', width: 150 },
        { key: 'speed',   label: 'Speed r/w - i/o', cls: 'dvt-tbl__ctr', hdCls: 'dvt-tbl__ctr', width: 118 },
        { key: 'temp',    label: 'Temp',        cls: 'dvt-tbl__num',  width: 62,  fsw: true },
        { key: 'health',  label: 'Health',      cls: 'dvt-tbl__ctr',  width: 78  },
        { key: 'written', label: 'Written',     cls: 'dvt-tbl__num',  width: 80,  ph: true, fsw: true },
        { key: 'errors',  label: 'Errors',      cls: 'dvt-tbl__num',  width: 64  },
        { key: 'age',     label: 'Age/Hours',   cls: 'dvt-tbl__num',  width: 120, ph: true, fsw: true },
        { key: 'realloc', label: 'Realloc',     cls: 'dvt-tbl__num',  width: 72,  ph: true },
        { key: 'pending', label: 'Pending',     cls: 'dvt-tbl__num',  width: 72,  ph: true },
        { key: 'crc',     label: 'CRC',         cls: 'dvt-tbl__num',  width: 58,  ph: true },
        { key: 'link',    label: 'Link',        cls: 'dvt-tbl__ctr',  width: 82,  ph: true, fsw: true },
        { key: 'verdict', label: 'Verdict',     cls: 'dvt-tbl__ctr',  width: 108, ph: true },
        { key: 'scrub',   label: 'Last scrub',  cls: 'dvt-tbl__ctr',  width: 94,  ph: true },
        { key: 'nscrub',  label: 'Next scrub',  cls: 'dvt-tbl__ctr',  width: 94,  ph: true },
        { key: 'frag',    label: 'Frag',        cls: 'dvt-tbl__num',  width: 64,  ph: true },
        { key: 's',       label: 'Settings',    cls: 'dvt-tbl__ctr',  width: 84  }
    ];

    function renderOverviewDisks(sections) {
        var anyTiles = false;
        for (var i = 0; i < sections.length; i++) {
            if ((sections[i].tiles || []).length) { anyTiles = true; break; }
        }
        if (!anyTiles) {
            setHtml('dvt-overview-disks', '<div class="dvt-empty">' + DVI18n.e('No disks found.') + '</div>');
            return;
        }

        _lastSections = sections;

        var colSev = worstColSeverity(sections);

        var colgroup = '<colgroup>';
        var thead = '<thead><tr>';
        for (var c = 0; c < COLS.length; c++) {

            var colBaseW = COLS[c].width;
            var colFsw   = COLS[c].fsw;
            var colW = colFsw
                     ? 'calc(' + colBaseW + 'px * var(--dvt-fs, 1))'
                     : (colBaseW + 'px');
            colgroup += '<col style="width:' + colW + '">';
            var hdCls = COLS[c].hdCls || COLS[c].cls;
            var sevForCol = colSev[COLS[c].key];
            if (sevForCol && sevForCol !== 'ok') hdCls += ' dvt-hd--' + sevForCol;
            thead += '<th class="' + hdCls + '">' + DVI18n.e(COLS[c].label) + '</th>';
        }
        colgroup += '</colgroup>';
        thead += '</tr></thead>';

        var nCols = COLS.length;
        var html = '<div class="dvt-tbl-scroll"><table class="dvt-tbl dvt-tbl--wide">'
                 + colgroup + thead + '<tbody>';
        for (var s = 0; s < sections.length; s++) {
            var sec = sections[s];
            var tiles = sec.tiles || [];
            if (!tiles.length) continue;
            var secId = sec.id || '';

            var zebra = (secId === 'pools' || secId === 'unassigned');

            var actions = '';
            if (_enableSpin && secId === 'pools') {
                actions = '<span class="dvt-bulk-actions">'
                    + '<button type="button" class="dvt-bulk-spin" data-dvt-bulk="up" data-dvt-secid="' + esc(secId) + '" aria-label="' + DVI18n.e('Spin up all pool disks') + '">' + BOLT_SVG + '<span class="dvt-bulk-arrow">' + ARROW_UP + '</span></button>'
                    + '<button type="button" class="dvt-bulk-spin" data-dvt-bulk="down" data-dvt-secid="' + esc(secId) + '" aria-label="' + DVI18n.e('Spin down all pool disks') + '">' + BOLT_SVG + '<span class="dvt-bulk-arrow">' + ARROW_DOWN + '</span></button>'
                    + '</span>';
            }
            var secHdrPieces = [];
            var secHdrLabel  = DVI18n.sectionName(sec);
            var secHdrCount  = +sec.count || 0;
            if (secHdrLabel) secHdrPieces.push(secHdrLabel);
            if (secId !== 'boot' || secHdrCount > 1) secHdrPieces.push(DVI18n.t(secHdrCount === 1 ? 'DEVICE {count}' : 'DEVICES {count}', { count: secHdrCount }));
            if (sec.raid) secHdrPieces.push(sec.raid);
            var secHdr = esc(secHdrPieces.join(' · '));
            html += '<tr class="dvt-sec-row"><td colspan="' + nCols + '">'
                  + '<div class="dvt-sec-row__inner"><span class="dvt-sec-lbl">' + secHdr + '</span>' + actions + '</div></td></tr>';

            var secHasSummary = false;
            for (var hs = 0; hs < tiles.length; hs++) {
                if (tiles[hs].is_summary) { secHasSummary = true; break; }
            }
            var memberIdx = 0;
            for (var t = 0; t < tiles.length; t++) {
                var tile = tiles[t];
                var zCls = '';
                if (zebra && !tile.is_summary) {
                    zCls = (memberIdx % 2 === 0) ? ' dvt-zebra-odd' : ' dvt-zebra-even';
                    memberIdx++;
                }
                html += renderDiskRow(tile, secId, zCls, secHasSummary);
            }
        }
        html += '</tbody></table></div>';

        var prevLeft = 0;
        var oldScroller = document.querySelector('#dvt-overview-disks .dvt-tbl-scroll');
        if (oldScroller) prevLeft = oldScroller.scrollLeft || 0;

        setHtml('dvt-overview-disks', html);

        if (prevLeft > 0) {
            var newScroller = document.querySelector('#dvt-overview-disks .dvt-tbl-scroll');
            if (newScroller) {
                newScroller.scrollLeft = prevLeft;
                syncFixedThead();
            }
        }
    }

    function worstColSeverity(sections) {
        var rank = { ok: 0, warn: 1, crit: 2 };
        var w = { temp: 'ok', health: 'ok', errors: 'ok', realloc: 'ok', pending: 'ok', crc: 'ok', link: 'ok' };
        function bump(col, sev) { if (rank[sev] > rank[w[col]]) w[col] = sev; }
        function smartSev(v, warnGt, critGt) {
            if (v === null || v === undefined) return 'ok';
            if (critGt !== undefined && v > critGt) return 'crit';
            if (warnGt !== undefined && v > warnGt) return 'warn';
            return 'ok';
        }
        for (var s = 0; s < sections.length; s++) {
            var tiles = sections[s].tiles || [];
            for (var t = 0; t < tiles.length; t++) {
                var d = tiles[t];
                if (d.temp_sev === 'critical') bump('temp', 'crit');
                else if (d.temp_sev === 'warning') bump('temp', 'warn');
                var sm = d.smart || '';
                if (sm === 'critical') bump('health', 'crit');
                else if (sm === 'warning') bump('health', 'warn');
                if ((+d.errors || 0) > 0) bump('errors', 'crit');
                var saw = d.smart_attrs || null;
                if (saw) {
                    bump('realloc', smartSev(saw.realloc, 0, 10));
                    bump('pending', smartSev(saw.pending, 0, 5));
                    bump('crc',     smartSev(saw.crc, d.crc_ack ? undefined : 100, undefined));
                    if (saw.link_ok === false) bump('link', 'warn');
                }
            }
        }
        return w;
    }

    var _fixedWrap  = null;
    var _fixedTable = null;
    var _fixedBound = false;

    var _hdrOffset = null;
    function unraidHeaderOffset() {
        if (_hdrOffset !== null) return _hdrOffset;
        var sels = ['#header', '.header', 'header', '#menu'];
        for (var i = 0; i < sels.length; i++) {
            var el = document.querySelector(sels[i]);
            if (!el) continue;
            var cs = window.getComputedStyle(el);
            if (cs.position === 'fixed' || cs.position === 'sticky') {
                var h = el.getBoundingClientRect().height;
                if (h > 20 && h < 200) { _hdrOffset = Math.round(h); return _hdrOffset; }
            }
        }
        return 52;
    }

    function ensureFixedThead() {
        var realTable = document.querySelector('#dvt-overview-disks .dvt-tbl--wide');
        if (!realTable) {
            if (_fixedWrap) _fixedWrap.style.display = 'none';
            return;
        }
        if (!_fixedWrap) {
            _fixedWrap = document.createElement('div');
            _fixedWrap.style.display = 'none';
            document.body.appendChild(_fixedWrap);
        }

        var realThead = realTable.querySelector('thead');
        var realCols  = realTable.querySelector('colgroup');
        var dvtWrap = document.querySelector('.dvt-wrapper');
        var light   = (dvtWrap && dvtWrap.classList.contains('dvt-light')) ? ' dvt-light' : '';
        var themeM  = dvtWrap ? (dvtWrap.className.match(/\bdvt-theme-[a-z]+\b/) || [''])[0] : '';
        var theme   = themeM ? ' ' + themeM : '';
        var fontCls = (function () {
            var host = document.getElementById('dvt-overview-disks');
            if (!host) return '';
            if (host.classList.contains('dvt-font-small'))   return ' dvt-font-small';
            if (host.classList.contains('dvt-font-large'))   return ' dvt-font-large';
            if (host.classList.contains('dvt-font-default')) return ' dvt-font-default';
            return '';
        })();

        _fixedWrap.className = 'dvt-fixed-thead-wrap' + theme + light + fontCls;
        _fixedWrap.innerHTML = '';
        var clone = document.createElement('table');
        clone.className = 'dvt-tbl dvt-tbl--wide dvt-fixed-thead';
        if (realCols)  clone.appendChild(realCols.cloneNode(true));
        if (realThead) clone.appendChild(realThead.cloneNode(true));
        _fixedWrap.appendChild(clone);
        _fixedTable = clone;

        bindFixedTheadListeners();
        syncFixedThead();
    }

    function syncFixedThead() {
        if (!_fixedWrap || !_fixedTable) return;
        var realTable = document.querySelector('#dvt-overview-disks .dvt-tbl--wide');
        var scroller  = document.querySelector('#dvt-overview-disks .dvt-tbl-scroll');
        var realThead = realTable && realTable.querySelector('thead');
        if (!realTable || !realThead || !scroller) {
            _fixedWrap.style.display = 'none';
            return;
        }
        var off    = unraidHeaderOffset();
        var sRect  = scroller.getBoundingClientRect();
        var hRect  = realThead.getBoundingClientRect();

        var show = (hRect.top < off) && (sRect.bottom > off + 4);
        if (!show) { _fixedWrap.style.display = 'none'; return; }

        _fixedWrap.style.position = 'fixed';
        _fixedWrap.style.top      = off + 'px';
        _fixedWrap.style.left     = Math.round(sRect.left) + 'px';
        _fixedWrap.style.width    = Math.round(sRect.width) + 'px';
        _fixedWrap.style.zIndex   = '90';
        _fixedTable.style.width = realTable.offsetWidth + 'px';
        _fixedTable.style.transform = 'translateX(' + (-scroller.scrollLeft) + 'px)';
        _fixedWrap.style.display = 'block';
    }

    function bindFixedTheadListeners() {
        if (_fixedBound) return;
        _fixedBound = true;
        window.addEventListener('scroll', syncFixedThead, { passive: true });
        window.addEventListener('resize', syncFixedThead, { passive: true });

        var host = document.getElementById('dvt-overview-disks');
        if (host) host.addEventListener('scroll', syncFixedThead, { passive: true, capture: true });
    }

    var SPEED_INTERVAL = 2000;
    var _speedTimer = null;

    function startSpeedPolling() {
        if (_speedTimer) return;
        _speedTimer = setInterval(pollSpeeds, SPEED_INTERVAL);
    }

    var SPEED_HOLD_MS = 6000;
    var speedHold = {};

    function holdSpeed(name, o) {
        var now = Date.now();
        if (o.spun && o.bps > 0) { speedHold[name] = { until: now + SPEED_HOLD_MS, o: o }; return o; }
        var h = speedHold[name];
        if (h && o.spun && now < h.until) return h.o;
        if (h) delete speedHold[name];
        return o;
    }

    var _speedBusy = false, _missedRefresh = false;

    function pollSpeeds() {
        if (_speedBusy || document.hidden) return;
        var host = document.getElementById('dvt-overview-disks');
        if (!host || !host.querySelector('.dvt-tbl__row')) return;
        if (_missedRefresh) { _missedRefresh = false; refreshOverview(); }
        _speedBusy = true;
        fetchJson('speeds&tool=1', 5000).then(function (arr) {
            if (!Array.isArray(arr)) throw new Error('bad response');
            applySpeeds(arr, host);
            _speedFails = 0;
        }).catch(function () { _speedFails++; }).then(function () {
            _speedBusy = false;
            showStale();
        });
    }

    function applySpeeds(arr, host) {
        var byName = {};
        for (var i = 0; i < arr.length; i++) {
            if (arr[i] && arr[i].name) byName[arr[i].name] = arr[i];
        }
        var rows = host.querySelectorAll('.dvt-tbl__row');

        var agg = {};
        for (var r = 0; r < rows.length; r++) {
            var row = rows[r];
            var secId = row.getAttribute('data-dvt-section') || '';
            if (!agg[secId]) agg[secId] = { sumR: 0, sumW: 0, anySpun: false, summary: null };

            if (row.getAttribute('data-dvt-summary') === '1') {
                agg[secId].summary = row;
                continue;
            }
            var name = row.getAttribute('data-dvt-row') || '';
            var d = byName[name];
            if (!d) continue;

            var h = holdSpeed(name, {
                spun: !!d.spun, bps: +d.speed_bps || 0, dir: d.speed_dir || '',
                read: +d.read_bps || 0, write: +d.write_bps || 0,
                act: (d.activity == null ? null : +d.activity), rot: d.rotational
            });
            var actWrap = row.querySelector('.dvt-col-act');
            if (actWrap) {
                updateActCell(actWrap, h.spun, h.bps, h.dir, h.act, h.rot);
            } else {
                var cell = row.querySelector('.dvt-speed-cell');
                if (cell) updateSpeedCell(cell, h.spun, h.bps, h.dir);
            }
            agg[secId].sumR += h.read;
            agg[secId].sumW += h.write;
            if (d.spun) agg[secId].anySpun = true;
        }

        for (var sid in agg) {
            if (!agg.hasOwnProperty(sid)) continue;
            var a = agg[sid];
            if (!a.summary) continue;
            var sCell = a.summary.querySelector('.dvt-speed-cell');
            if (!sCell) continue;
            var total = a.sumR + a.sumW;
            var hs = holdSpeed('\u0000sec:' + sid, {
                spun: a.anySpun, bps: total, dir: total > 0 ? (a.sumR >= a.sumW ? 'r' : 'w') : ''
            });
            updateSpeedCell(sCell, hs.spun, hs.bps, hs.dir);
        }

        _lastSections.forEach(function (sec) {
            (sec.tiles || []).forEach(function (t) {
                if (byName[t.name]) t.spun = !!byName[t.name].spun;
            });
        });
    }

    function muted(txt) { return '<span class="dvt-na">' + txt + '</span>'; }

    var SLEEP_HTML = '<i class="fa fa-hdd-o dvt-sleep-ico" aria-hidden="true"></i>' + DVI18n.e('sleep');

    function buildSpeed(spun, bps, dir) {
        bps = +bps || 0;
        if (!spun)     return muted(SLEEP_HTML);
        if (bps <= 0)  return muted(DVI18n.e('idle'));
        var isRead = (dir || '') === 'r';
        var arrow = isRead ? SPD_UP : SPD_DOWN;
        var cls = isRead ? 'dvt-speed--r' : 'dvt-speed--w';
        return '<span class="dvt-speed ' + cls + '">' + arrow
             + '<span class="dvt-speed-num">' + formatBytes(bps) + '/s</span></span>';
    }

    function speedCell(tile) {
        return buildSpeed(!!tile.spun, +tile.speed_bps || 0, tile.speed_dir || '');
    }

    function actFillCls(pct, rotational) {
        var rot = String(rotational) === '1';
        return !rot ? 'dvt-act-fill--blue'
             : pct > _actCrit ? 'dvt-act-fill--crit'
             : pct > _actWarn ? 'dvt-act-fill--warn'
             : 'dvt-act-fill--ok';
    }
    function actCell(spun, bps, dir, activity, rotational) {
        var active = spun && bps > 0;
        var idleCls = active ? '' : ' dvt-col-act--idle';
        var hasPct  = (activity != null);
        var pct     = hasPct ? Math.max(0, Math.min(100, +activity)) : 0;
        var cls     = hasPct ? actFillCls(pct, rotational) : 'dvt-act-fill--ok';
        return '<span class="dvt-col-act' + idleCls + '">'
             + '<span class="dvt-act-inner">'
             + '<span class="dvt-act-line"><span class="dvt-speed-cell">' + buildSpeed(spun, bps, dir) + '</span>'
             + '<span class="dvt-act-pct">' + (hasPct ? Math.round(pct) + '%' : '') + '</span></span>'
             + '<span class="dvt-act-bar"><span class="dvt-act-fill ' + cls + '" style="width:' + pct + '%"></span></span>'
             + '</span></span>';
    }
    function updateActCell(wrap, spun, bps, dir, activity, rotational) {
        var active = spun && bps > 0;
        wrap.classList.toggle('dvt-col-act--idle', !active);
        var sc = wrap.querySelector('.dvt-speed-cell');
        if (sc) updateSpeedCell(sc, spun, bps, dir);
        var hasPct = (activity != null);
        var pct    = hasPct ? Math.max(0, Math.min(100, +activity)) : 0;
        var pctEl  = wrap.querySelector('.dvt-act-pct');
        if (pctEl) { var t = hasPct ? Math.round(pct) + '%' : ''; if (pctEl.textContent !== t) pctEl.textContent = t; }
        var fillEl = wrap.querySelector('.dvt-act-fill');
        if (fillEl) {
            var w = pct + '%'; if (fillEl.style.width !== w) fillEl.style.width = w;
            var fc = 'dvt-act-fill ' + actFillCls(pct, rotational);
            if (fillEl.className !== fc) fillEl.className = fc;
        }
    }

    function updateSpeedCell(cell, spun, bps, dir) {
        bps = +bps || 0;
        var active = spun && bps > 0;
        if (!active) {
            var emptyHtml = muted(spun ? DVI18n.e('idle') : SLEEP_HTML);
            if (cell.innerHTML !== emptyHtml) cell.innerHTML = emptyHtml;
            return;
        }
        var wantCls = ((dir || '') === 'r') ? 'dvt-speed--r' : 'dvt-speed--w';
        var span = cell.querySelector('.dvt-speed');
        var numTxt = formatBytes(bps) + '/s';
        if (span && span.classList.contains(wantCls)) {
            var numEl = span.querySelector('.dvt-speed-num');
            if (numEl) { if (numEl.textContent !== numTxt) numEl.textContent = numTxt; }
            else cell.innerHTML = buildSpeed(true, bps, dir);
        } else {
            cell.innerHTML = buildSpeed(true, bps, dir);
        }
    }

    function boltCell(tile) {
        var isSummary = !!tile.is_summary;
        var isParity  = !!tile.is_parity;
        var spun      = !!tile.spun;
        var spinDisabled = !!tile.spin_disabled;
        var boltCls = spun ? 'dvt-bolt dvt-bolt--on' : 'dvt-bolt dvt-bolt--off';

        if (isSummary || tile.group === 'boot') {
            return '<span class="dvt-bolt dvt-bolt--static" aria-hidden="true">' + STACK_SVG + '</span>';
        }
        if (tile.is_nvme) {
            return '<span class="dvt-bolt dvt-bolt--static" aria-hidden="true">' + NVME_SVG + '</span>';
        }
        var canButton = !isParity && !spinDisabled && _enableSpin;
        if (canButton) {
            var dir = spun ? 'down' : 'up';
            var label = DVI18n.e(spun ? 'Click to spin down' : 'Click to spin up');
            return '<button type="button" class="' + boltCls + '" aria-label="' + label + '" '
                 + 'data-dvt-spin="' + dir + '" data-dvt-name="' + esc(tile.name || '') + '" data-dvt-id="' + esc(tile.ident_id || '') + '">' + BOLT_SVG + '</button>';
        }
        return '<span class="' + boltCls + ' dvt-bolt--static" aria-hidden="true">' + BOLT_SVG + '</span>';
    }

    function renderDiskRow(tile, secId, zCls, secHasSummary) {
        var isParity  = !!tile.is_parity;
        var isMember  = !!tile.is_pool_member;
        var isSummary = !!tile.is_summary;

        var isMemberRow = !!secHasSummary && !isSummary;
        var notInstalled = !!tile.not_installed;
        var collapse  = isParity || isMember || !!tile.no_capacity || notInstalled;
        var spun      = !!tile.spun;

        var NA   = muted(DVI18n.e('n/a'));
        var SPUN = muted(SLEEP_HTML);

        function metricEmpty() { return isSummary ? '' : (!spun ? SPUN : NA); }

        var name = esc(DVI18n.up(DVI18n.diskName(tile)));

        var nameTip  = diskIdent(tile);
        var nameCell = '<span class="dvt-name' + (notInstalled ? ' dvt-name--missing' : '') + '"'
                     + (nameTip ? ' data-dvt-ident="' + esc(nameTip) + '"' : '')
                     + '>' + name + '</span>';
        var size = (tile.size > 0) ? sizeCell(tile.size) : NA;
        var free = collapse ? '' : (tile.size > 0 ? formatBytes(tile.free, 1, true) : NA);
        if (free && tile.by_free && (tile.severity === 'warning' || tile.severity === 'critical')) {
            free = '<span class="' + (tile.severity === 'critical' ? 'dvt-crit' : 'dvt-warn') + '">' + free + '</span>';
        }

        var usedCell;
        if (collapse) {
            usedCell = '';
        } else if (tile.size > 0) {
            var pct = Math.max(0, Math.min(100, +tile.pct || 0));
            var pctText = _showDecimal ? pct.toFixed(2) + '%' : Math.round(pct) + '%';
            var usedSev = tile.severity || 'ok';
            var pctCls = 'dvt-col-used-pct'
                       + (usedSev === 'critical' ? ' dvt-col-used-pct--crit'
                        : usedSev === 'warning'  ? ' dvt-col-used-pct--warn' : '');
            var fillCls = 'dvt-bar-fill '
                        + (usedSev === 'critical' ? 'dvt-bar-fill--crit'
                         : usedSev === 'warning'  ? 'dvt-bar-fill--warn' : 'dvt-bar-fill--ok');
            var bytesSpan = _showUsedBytes
                ? '<span class="dvt-col-used-bytes">' + formatBytes(tile.used, 1, true) + '</span>'
                : '';
            usedCell = '<div class="dvt-col-used"><div class="dvt-col-used-line">'
                     + bytesSpan + '<span class="' + pctCls + '">' + pctText + '</span></div>'
                     + '<div class="dvt-col-bar"><div class="' + fillCls + '" style="width:' + pct + '%"></div></div></div>';
        } else {
            usedCell = NA;
        }

        var fsRaw = (tile.fs || '').toString().trim();
        var fs = fsRaw.toLowerCase();
        var showFs = (isSummary || secId === 'pools' || secId === 'boot') && fsRaw;
        var fsHtml = showFs ? '<span class="dvt-fs-pill">' + esc(fsRaw) + '</span>' : '';

        var rawT = tile.temp, tempCell, tempCls = '';
        var hasTemp = false;
        if (rawT && rawT !== '*' && rawT !== '-') {
            var n = parseInt(rawT, 10);
            if (!isNaN(n)) {
                hasTemp = true;
                if (tile.temp_sev === 'critical') tempCls = ' dvt-crit';
                else if (tile.temp_sev === 'warning') tempCls = ' dvt-warn';
                var tOut = (_lastUnit === 'F') ? Math.round(9 / 5 * n + 32) : n;
                tempCell = '<span class="' + tempCls.trim() + '"' + (tile.temp_lines ? ' title="' + esc(DVI18n.tempTip(tile.temp_lines)) + '"' : '') + '>' + tOut + (_lastUnit === 'F' ? '\u00b0F' : '\u00b0C') + '</span>';
            }
        }
        if (!hasTemp) tempCell = metricEmpty();

        if (_showPower && !isSummary) {
            var pw = +tile.power || 0;
            if (pw > 0) {
                var pwTxt = (pw < 10 ? pw.toFixed(2) : pw.toFixed(1)) + ' W';
                tempCell = '<span class="dvt-temp-stack"><span class="dvt-temp-top">' + tempCell + '</span>'
                         + '<span class="dvt-pwr">' + pwTxt + '</span></span>';
            }
        }

        var smart = tile.smart || 'unknown';
        var thumbDir = smart === 'critical' ? 'down' : 'up';
        var thumbCol = smart === 'critical' ? 'dvt-thumb--crit' :
                       smart === 'warning'  ? 'dvt-thumb--warn' :
                       smart === 'healthy'  ? 'dvt-thumb--ok'   : 'dvt-thumb--na';
        var healthHtml = '<span class="dvt-thumb ' + thumbCol + ' dvt-thumb--' + thumbDir
                       + '" title="' + DVI18n.e('SMART: {state}', { state: DVI18n.t(smart === 'unknown' ? 'no data' : smart) }) + '">' + THUMB_SVG + '</span>';

        var devName = encodeURIComponent(tile.main_dev || tile.name || '');
        var gearHtml = isSummary ? '' : '<a class="dvt-gear" href="/Main/' + (tile.page === 'Boot' || tile.page === 'Flash' ? tile.page : 'Device') + '?name=' + devName
                     + '" title="' + DVI18n.e('Disk settings') + '" aria-label="' + DVI18n.e('Open disk settings') + '">' + GEAR_SVG + '</a>';

        var errCount = +tile.errors || 0;
        var errText = isSummary ? '' : (errCount > 0 ? '<span class="dvt-crit">' + errCount + '</span>' : '0');

        var sa = tile.smart_attrs || null;
        var okCls = tile.smart_old ? 'dvt-old' : 'dvt-ok';

        if (sa && sa.wear_pct !== null && sa.wear_pct !== undefined) {
            var wcls = sa.wear_pct >= 90 ? 'dvt-crit' : sa.wear_pct >= 75 ? 'dvt-warn' : okCls;

            healthHtml = '<span class="dvt-health">' + healthHtml
                       + '<span class="dvt-health-wear ' + wcls + '">' + sa.wear_pct + '%</span></span>';
        }
        function smartNum(v, warnGt, critGt) {
            if (v === null || v === undefined) return metricEmpty();

            var cls;
            if (critGt !== undefined && v > critGt) cls = 'dvt-crit';
            else if (warnGt !== undefined && v > warnGt) cls = 'dvt-warn';
            else cls = okCls;
            return '<span class="' + cls + '">' + v + '</span>';
        }
        var ageCell;
        if (sa && sa.age_hours !== null && sa.age_hours !== undefined) {

            var years = (sa.age_hours / 8760).toFixed(1);
            var hours = String(sa.age_hours).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
            ageCell = '<span class="dvt-col-age">' + DVI18n.e('{years} y / {hours} h', { years: years, hours: hours }) + '</span>';
        } else {
            ageCell = metricEmpty();
        }
        var verdictCell;
        if (tile.verdict) {
            var vsev = tile.verdict_sev || 'ok';
            var vcls = vsev === 'critical' ? 'dvt-crit' : vsev === 'warning' ? 'dvt-warn' : vsev === 'ok' ? okCls : '';
            verdictCell = '<span class="' + vcls + '">' + DVI18n.e(tile.verdict) + '</span>';
        } else {
            verdictCell = metricEmpty();
        }
        if (tile.smart_old) {
            verdictCell = '<span class="dvt-temp-stack dvt-temp-stack--mid"><span class="dvt-temp-top">' + verdictCell + '</span>'
                        + '<span class="dvt-read">' + DVI18n.e('read {date}', { date: DVI18n.date(tile.smart_old) }) + '</span></span>';
        }

        var writtenCell;
        if (sa && sa.written !== null && sa.written !== undefined && sa.written > 0) {
            writtenCell = '<span class="dvt-col-age">' + formatBytes(sa.written) + '</span>';
        } else {
            writtenCell = metricEmpty();
        }

        var linkCell;
        if (sa && sa.link_cur !== null && sa.link_cur !== undefined && sa.link_cur !== '') {
            var lc = String(sa.link_cur).trim();
            if (/^[\d.]+$/.test(lc)) {
                var sataNum = function (v) { var f = parseFloat(v); return isNaN(f) ? String(v) : String(f); };
                if (sa.link_ok === false) {
                    linkCell = '<span class="dvt-warn">S ' + esc(sataNum(lc)) + '/' + esc(sataNum(sa.link_max)) + ' Gb/s</span>';
                } else {
                    linkCell = '<span class="' + okCls + '">S ' + esc(sataNum(lc)) + ' Gb/s</span>';
                }
            } else {
                if (sa.link_ok === false) {
                    linkCell = '<span class="dvt-warn">' + esc(lc.replace(' ', '')) + '/' + esc(String(sa.link_max).replace(' ', '')) + '</span>';
                } else {
                    linkCell = '<span class="' + okCls + '">' + esc(lc) + '</span>';
                }
            }
        } else {
            linkCell = metricEmpty();
        }

        function relAge(ts, fmt) {
            var d = new Date(ts * 1000), now = new Date();
            if (d.getFullYear() === now.getFullYear()
                && d.getMonth() === now.getMonth()
                && d.getDate() === now.getDate()) {
                return '<span class="dvt-scrub-today">' + DVI18n.e('today') + '</span>';
            }

            var label = fmt ? DVI18n.date(fmt) : '';
            if (!label) {
                var mm = ('0' + (d.getMonth() + 1)).slice(-2);
                var dd = ('0' + d.getDate()).slice(-2);
                label = d.getFullYear() + '/' + mm + '/' + dd;
            }
            return '<span class="dvt-scrub-date" title="' + esc(label) + '">' + esc(label) + '</span>';
        }
        function relFuture(ts) {
            var d = new Date(ts * 1000), now = new Date();
            if (d <= now) return DVI18n.e('soon');
            var days = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
            if (days === 0) return DVI18n.e('today');
            if (days === 1) return DVI18n.e('tomorrow');
            if (days < 60)  return DVI18n.e('in {count} days', { count: days });
            return DVI18n.e('in {count} mo', { count: Math.round(days / 30) });
        }
        var scrubCapable = secId !== 'array' && (fs === 'btrfs' || fs === 'zfs') && (isSummary || (!isParity && !isMember));

        var scrubCell  = isMemberRow ? '' : (scrubCapable ? (tile.scrub_last_ts ? relAge(tile.scrub_last_ts, tile.scrub_last_fmt) : muted(DVI18n.e('no scrub'))) : NA);
        var fragCell   = isMemberRow ? '' : ((fs === 'zfs' && scrubCapable && tile.scrub_frag != null && tile.scrub_frag !== '')
                       ? esc(tile.scrub_frag) : NA);
        var nscrubCell = isMemberRow ? '' : (scrubCapable ? (tile.scrub_next_ts ? relFuture(tile.scrub_next_ts) : muted(DVI18n.e('no schedule'))) : NA);

        var speedCellHtml;
        if (_showActivity && !tile.is_summary) {
            speedCellHtml = actCell(!!tile.spun, +tile.speed_bps || 0, tile.speed_dir || '',
                                    (tile.activity == null ? null : +tile.activity), tile.rotational);
        } else {
            speedCellHtml = '<span class="dvt-speed-cell">' + speedCell(tile) + '</span>';
        }

        var cells = {
            bolt:    boltCell(tile),
            disk:    nameCell,
            fs:      fsHtml,
            size:    size,
            free:    free,
            used:    usedCell,
            speed:   speedCellHtml,
            temp:    tempCell,
            health:  healthHtml,
            written: writtenCell,
            link:    linkCell,
            s:       gearHtml,
            age:     ageCell,

            realloc: smartNum(sa ? sa.realloc : null, 0, 10),
            pending: smartNum(sa ? sa.pending : null, 0, 5),
            crc:     smartNum(sa ? sa.crc : null, tile.crc_ack ? undefined : 100, undefined),
            verdict: verdictCell,
            scrub:   scrubCell,
            errors:  errText,
            frag:    fragCell,
            nscrub:  nscrubCell
        };

        if (notInstalled) {
            cells.size = '<span class="dvt-missing-label">' + DVI18n.e('NOT INSTALLED or MISSING') + '</span>';
            cells.free = cells.used = '';
            cells.speed = cells.temp = cells.health = '';
            cells.age = cells.realloc = cells.pending = cells.crc = '';
            cells.written = cells.link = '';
            cells.verdict = cells.scrub = cells.errors = cells.frag = cells.nscrub = '';
        }

        var rowCls = 'dvt-tbl__row';
        if (isSummary) rowCls += ' dvt-tbl__row--summary';
        else if (isMemberRow) rowCls += ' dvt-tbl__row--member';
        if (notInstalled) rowCls += ' dvt-tbl__row--missing';

        if (secId === 'boot' && !isMemberRow) rowCls += ' dvt-tbl__row--boot';
        rowCls += (zCls || '');

        var tds = '';
        for (var c = 0; c < COLS.length; c++) {
            var col = COLS[c];
            var tdCls = (notInstalled && col.key === 'size') ? 'dvt-tbl__missing' : col.cls;
            tds += '<td class="' + tdCls + '">' + cells[col.key] + '</td>';
        }
        return '<tr class="' + rowCls + '" data-dvt-row="' + esc(tile.name || '')
             + '" data-dvt-section="' + esc(secId || '') + '"'
             + (isSummary ? ' data-dvt-summary="1"' : '') + '>' + tds + '</tr>';
    }

    function wireSpin() {
        var host = document.getElementById('dvt-overview-disks');
        if (!host) return;
        host.addEventListener('click', function (ev) {
            var btn = ev.target.closest && ev.target.closest('button.dvt-bolt');
            if (!btn) return;
            ev.preventDefault();
            ev.stopPropagation();
            var dir  = btn.getAttribute('data-dvt-spin');
            var name = btn.getAttribute('data-dvt-name') || '';
            if (!name || !dir) return;
            btn.disabled = true;
            btn.classList.add('dvt-bolt--busy');
            spinRequest(name, btn.getAttribute('data-dvt-id'), dir).then(function (r) {
                if (r.ok) { refreshOverview(); return; }
                btn.classList.remove('dvt-bolt--busy');
                btn.disabled = false;
                var at = host.querySelector('button.dvt-bolt[data-dvt-name="' + CSS.escape(name) + '"]');
                if (at) holdTip(at, DVI18n.t('Spin failed: {error}', { error: DVI18n.t(r.error || 'no response') }), 'left', 3000);
            });
        });
    }

    function wireBulkSpin() {
        var host = document.getElementById('dvt-overview-disks');
        if (!host) return;
        host.addEventListener('click', function (ev) {
            var btn = ev.target.closest && ev.target.closest('button.dvt-bulk-spin');
            if (!btn) return;
            ev.preventDefault();
            ev.stopPropagation();
            var dir   = btn.getAttribute('data-dvt-bulk');
            var secId = btn.getAttribute('data-dvt-secid') || '';
            if (dir !== 'up' && dir !== 'down') return;

            var sec = null;
            for (var i = 0; i < _lastSections.length; i++) {
                if (_lastSections[i].id === secId) { sec = _lastSections[i]; break; }
            }
            if (!sec || !sec.tiles || !sec.tiles.length) return;

            var targets = [];
            for (var j = 0; j < sec.tiles.length; j++) {
                var t = sec.tiles[j];
                if (t.is_summary || t.spin_disabled) continue;
                if (dir === 'up' && t.spun) continue;
                if (dir === 'down' && !t.spun) continue;
                if (t.name) targets.push(t);
            }

            var allBulk = host.querySelectorAll('button.dvt-bulk-spin');
            function release() {
                for (var m = 0; m < allBulk.length; m++) {
                    allBulk[m].disabled = false;
                    allBulk[m].classList.remove('dvt-bolt--busy');
                }
                refreshOverview();
            }
            for (var k = 0; k < allBulk.length; k++) {
                allBulk[k].disabled = true;
                allBulk[k].classList.add('dvt-bolt--busy');
            }
            if (targets.length === 0) { setTimeout(release, 400); return; }

            var throttleMs = (dir === 'up') ? 350 : 200;
            var idx = 0, failed = [];
            function next() {
                if (idx >= targets.length) {
                    var at = host.querySelector('button.dvt-bulk-spin[data-dvt-bulk="' + dir + '"]');
                    if (failed.length && at) {
                        holdTip(at, DVI18n.t(dir === 'up' ? 'Spin up failed for {count} of {total}: {names}' : 'Spin down failed for {count} of {total}: {names}',
                            { count: failed.length, total: targets.length, names: failed.join(', ').toUpperCase() }), 'right', 6000);
                    }
                    setTimeout(release, 1000);
                    return;
                }
                var t = targets[idx++];
                spinRequest(t.name, t.ident_id, dir).then(function (r) {
                    if (!r.ok) failed.push(t.name);
                    setTimeout(next, throttleMs);
                });
            }
            next();
        });
    }

    var _tip = null, _tipHold = 0, _tipTimer = null;
    function ensureTip() {
        if (_tip) return _tip;
        _tip = document.createElement('div');
        _tip.className = 'dvt-tip';
        _tip.style.display = 'none';
        document.body.appendChild(_tip);
        return _tip;
    }
    function showTip(btn, variant, text, align) {
        var tip = ensureTip();
        tip.className = 'dvt-tip dvt-tip--' + variant;
        tip.innerHTML = text;
        tip.style.display = 'block';
        var r = btn.getBoundingClientRect();
        var tr = tip.getBoundingClientRect();

        var left = (align === 'left')  ? (r.left - 9)
                 : (align === 'right') ? (r.right + 9 - tr.width)
                 : (r.left + (r.width / 2) - (tr.width / 2));
        left = Math.max(6, Math.min(left, window.innerWidth - tr.width - 6));
        var top = r.top - tr.height - 6;
        if (top < 4) top = r.bottom + 6;
        tip.style.left = Math.round(left) + 'px';
        tip.style.top  = Math.round(top) + 'px';
    }
    function hideTip() { if (_tip) _tip.style.display = 'none'; }
    function holdTip(btn, text, align, ms) {
        showTip(btn, 'crit dvt-tip--list', '\u26A0 ' + esc(text), align);
        _tipHold = Date.now() + ms;
        clearTimeout(_tipTimer);
        _tipTimer = setTimeout(hideTip, ms);
    }

    function wireTooltips() {
        var host = document.getElementById('dvt-overview-disks');
        if (!host) return;
        host.addEventListener('mouseover', function (ev) {
            if (Date.now() < _tipHold) return;
            var nameEl = ev.target.closest && ev.target.closest('.dvt-name[data-dvt-ident]');
            if (nameEl) {
                var ident = nameEl.getAttribute('data-dvt-ident') || '';
                if (ident) showTip(nameEl, 'info', esc(ident), 'left');
                return;
            }
            var bulk = ev.target.closest && ev.target.closest('button.dvt-bulk-spin');
            if (bulk) {
                if (bulk.getAttribute('data-dvt-bulk') === 'down') showTip(bulk, 'crit', '\u26A0 ' + DVI18n.e('Spin down all pool disks'), 'right');
                else showTip(bulk, 'ok', DVI18n.e('Spin up all pool disks'), 'right');
                return;
            }
            var bolt = ev.target.closest && ev.target.closest('button.dvt-bolt');
            if (bolt) {
                var name = (bolt.getAttribute('data-dvt-name') || '').toUpperCase();
                if (bolt.getAttribute('data-dvt-spin') === 'down') showTip(bolt, 'crit', '\u26A0 ' + DVI18n.e('Spin down {name} now', { name: name }), 'left');
                else showTip(bolt, 'ok', DVI18n.e('Spin up {name}', { name: name }), 'left');
            }
        });
        host.addEventListener('mouseout', function (ev) {
            if (Date.now() < _tipHold) return;
            if (ev.target.closest && (ev.target.closest('button.dvt-bulk-spin') || ev.target.closest('button.dvt-bolt') || ev.target.closest('.dvt-name[data-dvt-ident]'))) hideTip();
        });

        window.addEventListener('scroll', hideTip, { passive: true });
    }

    function boot() {
        if (window.diskviewerFixTheme) window.diskviewerFixTheme(document.querySelector('.dvt-wrapper'), 'dvt-light');
        setHtml('dvt-overview-disks', buildLoading());
        wireSpin();
        wireBulkSpin();
        wireTooltips();
        refreshOverview();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }

    window.addEventListener('pagehide', function () {
        clearInterval(_refreshTimer);
        clearInterval(_speedTimer);
        clearTimeout(_retryTimer);
    });
})();
