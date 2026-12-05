#!/bin/bash
# ============================================================================
# DISK VIEWER
# Copyright (C) 2026 Lazaros Chalkidis
# License: GPLv3
# =========================================================================

SRC=/usr/local/emhttp/plugins/diskviewer/scripts/diskviewer.cron
DST=/boot/config/plugins/diskviewer/diskviewer.cron
if ! cmp -s "$SRC" "$DST"; then
    cp "$SRC" "$DST.tmp" && chmod 644 "$DST.tmp" && mv -f "$DST.tmp" "$DST"
    rm -f "$DST.tmp"
fi

[[ -x /usr/local/sbin/update_cron ]] || exit 0

/usr/local/sbin/update_cron
( sleep 20; /usr/local/sbin/update_cron ) >/dev/null 2>&1 &
