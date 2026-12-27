/* ============================================================================
   DISK VIEWER
   Copyright (C) 2026-27 Lazaros Chalkidis
   License: GPLv3
   ========================================================================= */

window.DVI18n = (function(){
    'use strict';

    function has(o, k){ return Object.prototype.hasOwnProperty.call(o, k); }

    function fill(text, params){
        return text.replace(/\{(\w+)\}/g, function(hole, key){ return has(params, key) ? String(params[key]) : hole; });
    }

    function t(message, params){
        var all = window.dvI18nMessages || {};
        message = String(message == null ? '' : message);
        return fill(has(all, message) ? String(all[message]) : message, params || {});
    }

    function e(message, params){
        return t(message, params).replace(/[&<>"']/g, function(c){
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    function h(message, html){ return fill(e(message), html); }

    function msg(pair, plain){ return pair ? t(pair[0], pair[1]) : String(plain == null ? '' : plain); }

    function up(text){ return text.toLocaleUpperCase(document.documentElement.lang || 'en'); }

    function diskName(d){ return msg(d.name_msg, d.display_name || d.name); }

    function sectionName(sec){
        return String(sec.id || '').indexOf('pool_') === 0 ? sec.label : t(sec.label || sec.id);
    }

    function issue(it){
        return { name: up(diskName(it) || '?'), label: msg(it.label_msg, t(it.label)) };
    }

    function tempTip(lines){
        return (lines || []).map(function(l){ return t(l[0], { temp: l[1], source: t(l[2]) }); }).join('\n');
    }

    function date(text){
        return String(text).replace(/[A-Z][a-z]{2}/, function(month){ return t(month); });
    }

    return { t: t, e: e, h: h, up: up, diskName: diskName, sectionName: sectionName, issue: issue, tempTip: tempTip, date: date };
})();
