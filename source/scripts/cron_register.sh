#!/bin/bash
# ============================================================================
# DISK VIEWER
# Copyright (C) 2026-27 Lazaros Chalkidis
# License: GPLv3
# =========================================================================

SRC=/usr/local/emhttp/plugins/diskviewer/scripts/diskviewer.cron
DST=/boot/config/plugins/diskviewer/diskviewer.cron
if ! cmp -s "$SRC" "$DST"; then
    if ! ERR=$( { cp "$SRC" "$DST.tmp" && chmod 644 "$DST.tmp" && mv -f "$DST.tmp" "$DST"; } 2>&1 ); then
        rm -f "$DST.tmp"
        MSG="The background SMART job was not registered. $ERR"
        echo "$MSG" >&2
        logger -t diskviewer -- "$MSG"
        exit 1
    fi
fi

[[ -x /usr/local/sbin/update_cron ]] || exit 0

/usr/local/sbin/update_cron
( sleep 20; /usr/local/sbin/update_cron ) >/dev/null 2>&1 &
