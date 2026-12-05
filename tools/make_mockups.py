#!/usr/bin/env python3
# ============================================================================
# DISK VIEWER
# Copyright (C) 2026 Lazaros Chalkidis
# License: GPLv3
# =========================================================================

import os
from xml.sax.saxutils import escape

OUT = 'mockups'
W = 780
FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif"
MONO = "ui-monospace,SFMono-Regular,Menlo,Consolas,'Liberation Mono',monospace"
BG, PANEL, ROW = '#1a1a1a', '#242424', '#2e2e2e'
BORDER = 'rgba(255,255,255,.10)'
BORDER2 = 'rgba(255,255,255,.18)'
T85, T65, T45, T30, T18 = (f'rgba(255,255,255,{a})' for a in ('.85', '.65', '.45', '.30', '.18'))
BLUE = '#42a5f5'
ACCENT = '#f47d42'
YELLOW = '#ffb300'
OK, WARN, CRIT = '#4caf50', '#ffb443', '#ff6a6a'
BAR_WARN, BAR_CRIT = '#ef9f27', '#e24b4a'
HEAD, SUMMARY, MEMBER, ZEBRA = '#161616', '#303030', '#1f2933', ('#232323', '#2b2b2b')
CH = 0.6

BOLT = 'M13 2L3 14h9l-1 8 10-12h-9l1-8z'
STACK = 'M12 3l-9 4.5l9 4.5l9 -4.5l-9 -4.5M3 13.5l9 4.5l9 -4.5'
CHIP = 'M9.5 2h5a1.5 1.5 0 0 1 1.5 1.5v17a1.5 1.5 0 0 1-1.5 1.5h-5a1.5 1.5 0 0 1-1.5-1.5v-17a1.5 1.5 0 0 1 1.5-1.5z'
CHIP_DOTS = 'M10.5 5h3v3h-3zM10.5 10.5h3v3h-3zM10.5 16h3v3h-3z'
THUMB_UP = ('M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10'
            'c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73V10z')
THUMB_DOWN = ('M23 3h-4v12h4V3zM1 14c0 1.1.9 2 2 2h6.31l-.95 4.57-.03.32c0 .41.17.79.44 1.06L9.83 23l6.58-6.59c.37-.36.59-.86.59-1.41V5'
              'c0-1.1-.9-2-2-2H6c-.83 0-1.54.5-1.84 1.22l-3.02 7.05c-.09.23-.14.47-.14.73v2z')
TRIANGLE = 'M12 2L1 22h22L12 2zm0 4.45L19.95 20H4.05L12 6.45zM11 10v5h2v-5h-2zm0 6v2h2v-2h-2z'
THERMO = 'M15 13V5a3 3 0 0 0-6 0v8a5 5 0 1 0 6 0zm-3-9a1 1 0 0 1 1 1v3h-2V5a1 1 0 0 1 1-1z'
GAUGE = ('M12 4a8 8 0 0 0-8 8 8 8 0 0 0 1.6 4.8l1.6-1.2A6 6 0 0 1 6 12a6 6 0 0 1 12 0 6 6 0 0 1-1.2 3.6l1.6 1.2A8 8 0 0 0 20 12a8 8 0 0 0-8-8z'
         'm0 3.5-3 6.5a3.3 3.3 0 0 0 6 0l-3-6.5z')

def n(v):
    return f'{round(v, 2):g}' if isinstance(v, float) else str(v)

class Svg:
    def __init__(self, height, label):
        self.h, self.label, self.el = height, label, []

    def add(self, s):
        self.el.append(s)
        return self

    def rect(self, x, y, w, h, rx=3, fill=ROW, stroke=BORDER, sw=None):
        a = f'<rect x="{n(x)}" y="{n(y)}" width="{n(w)}" height="{n(h)}"'
        if rx: a += f' rx="{n(rx)}"'
        a += f' fill="{fill}"'
        if stroke: a += f' stroke="{stroke}"'
        if sw: a += f' stroke-width="{n(sw)}"'
        return self.add(a + '/>')

    def panel(self, x, y, w, h):
        return self.rect(x, y, w, h, rx=4, fill=PANEL)

    def text(self, x, y, s, fill=T85, size=11, anchor='start', weight='normal', mono=False, ls=None, italic=False):
        a = f'<text x="{n(x)}" y="{n(y)}" fill="{fill}" font-size="{n(size)}" text-anchor="{anchor}" font-weight="{weight}"'
        if mono: a += f' font-family="{MONO}" textLength="{n(len(s) * size * CH)}"'
        if ls: a += f' letter-spacing="{n(ls)}"'
        if italic: a += ' font-style="italic"'
        return self.add(a + f' xml:space="preserve">{escape(s)}</text>')

    def spans(self, x, y, parts, size=9.5, anchor='start'):
        body = ''.join(f'<tspan fill="{p[1]}"' + (f' font-weight="{p[2]}"' if len(p) > 2 else '') + f'>{escape(p[0])}</tspan>' for p in parts)
        return self.add(f'<text x="{n(x)}" y="{n(y)}" font-size="{n(size)}" text-anchor="{anchor}" xml:space="preserve">{body}</text>')

    def path(self, d, stroke=T65, sw=1.4, fill='none'):
        a = f'<path d="{d}" fill="{fill}"'
        if stroke: a += f' stroke="{stroke}" stroke-width="{n(sw)}"'
        return self.add(a + '/>')

    def line(self, x1, y1, x2, y2, stroke=BORDER, sw=1):
        return self.add(f'<path d="M{n(x1)} {n(y1)}L{n(x2)} {n(y2)}" stroke="{stroke}" stroke-width="{n(sw)}"/>')

    def circle(self, cx, cy, r, fill='none', stroke=None, sw=1.4):
        a = f'<circle cx="{n(cx)}" cy="{n(cy)}" r="{n(r)}" fill="{fill}"'
        if stroke: a += f' stroke="{stroke}" stroke-width="{n(sw)}"'
        return self.add(a + '/>')

    def arrow(self, x1, y1, x2, y2):
        return self.add(f'<path d="M{n(x1)} {n(y1)}L{n(x2)} {n(y2)}" fill="none" stroke="{BLUE}" stroke-width="1.6" marker-end="url(#a)"/>')

    def note(self, x, y, s, anchor='start'):
        return self.text(x, y, s, fill=BLUE, size=10.5, anchor=anchor, weight='600')

    def glyph(self, x, y, d, size=10, color=T65, outline=False, view=(0, 0, 24)):
        k = size / view[2]
        a = f'<path transform="translate({n(x - size / 2 - view[0] * k)} {n(y - size / 2 - view[1] * k)}) scale({k:.4g})" d="{d}"'
        a += f' fill="none" stroke="{color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"' if outline else f' fill="{color}"'
        return self.add(a + '/>')

    def chip(self, x, y, color=T45, size=11):
        self.glyph(x, y, CHIP, size, color, outline=True)
        return self.glyph(x, y, CHIP_DOTS, size, color)

    def caret(self, x, y, color=T45):
        return self.path(f'M{n(x)} {n(y)}l3 3.4 3-3.4z', stroke=None, fill=color)

    def tri(self, x, y, up=True, color=T45, k=3.2):
        d = f'M{n(x - k)} {n(y + k / 2)}l{n(k)} {n(-k)} {n(k)} {n(k)}z' if up else f'M{n(x - k)} {n(y - k / 2)}l{n(k)} {n(k)} {n(k)} {n(-k)}z'
        return self.path(d, stroke=None, fill=color)

    def pill(self, xr, y, label, w):
        self.rect(xr - w, y, w, 14, rx=3, fill='rgba(255,140,0,.08)', stroke='rgba(255,140,0,.5)')
        return self.text(xr - w / 2, y + 10.3, label, fill=T65, size=8.5, anchor='middle')

    def fs(self, cx, y, label):
        self.rect(cx - 15, y - 5.5, 30, 11, rx=2, fill='rgba(66,165,245,.14)', stroke='rgba(66,165,245,.35)')
        return self.text(cx, y + 2.6, label, fill=BLUE, size=6.5, anchor='middle', weight='700', ls=0.3)

    def toggle(self, x, y, on=True):
        self.rect(x, y, 22, 11, rx=5.5, fill='rgba(244,125,66,.85)' if on else 'rgba(255,255,255,.14)', stroke=None)
        self.circle(x + (16.5 if on else 5.5), y + 5.5, 3.8, fill='#ffffff' if on else T65)
        return self.text(x + 30, y + 9, 'Enabled' if on else 'Disabled', fill=OK if on else T45, size=9.5)

    def cog(self, x, y, color=T65):
        self.circle(x, y, 3.2, stroke=color, sw=1.3)
        self.circle(x, y, 1, fill=color)
        d = ''
        for dx, dy in ((0, -1), (0.7, -0.7), (1, 0), (0.7, 0.7), (0, 1), (-0.7, 0.7), (-1, 0), (-0.7, -0.7)):
            d += f'M{n(x + dx * 3.9)} {n(y + dy * 3.9)}L{n(x + dx * 5.4)} {n(y + dy * 5.4)}'
        return self.path(d, stroke=color, sw=1.5)

    def refresh(self, x, y, color=T65):
        self.path(f'M{n(x + 4)} {n(y)}a4 4 0 1 1-1.4-3', stroke=color, sw=1.3)
        return self.path(f'M{n(x + 3.6)} {n(y - 5.5)}v3h-3', stroke=color, sw=1.3)

    def drive(self, x, y, color=T65, w=11, h=6):
        self.rect(x - w / 2, y - h / 2, w, h, rx=1.2, fill='none', stroke=color, sw=1.2)
        return self.path(f'M{n(x - w / 2 + 2.6)} {n(y)}h.1M{n(x - w / 2 + 5)} {n(y)}h.1', stroke=color, sw=1.5)

    def logo(self, x, y):
        self.rect(x, y, 26, 26, rx=5, fill='#3a3a3a', stroke=BORDER2)
        self.circle(x + 13, y + 13, 8, stroke=T65, sw=1.3)
        self.circle(x + 13, y + 13, 2, fill=T65)
        return self.path(f'M{n(x + 19)} {n(y + 20)}l-4-5', stroke=T65, sw=1.5)

    def out(self):
        head = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{self.h}" viewBox="0 0 {W} {self.h}" '
                f'font-family="{FONT}" role="img" aria-label="{escape(self.label)}"><title>{escape(self.label)}</title>'
                f'<rect width="{W}" height="{self.h}" rx="6" fill="{BG}"/>'
                f'<defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto">'
                f'<path d="M0 0l10 5-10 5z" fill="{BLUE}"/></marker></defs>')
        return head + ''.join(self.el) + '</svg>\n'

def status_bar(s, xr, y, items, h=17, step=31):
    x = xr - step * len(items) - 4
    s.rect(x, y, xr - x, h, rx=4, fill='#181818', stroke=BORDER)
    for i, (shape, count, color) in enumerate(items):
        cx = x + 13 + i * step
        if i: s.line(cx - 9.5, y + 3.5, cx - 9.5, y + h - 3.5, stroke=BORDER2)
        s.glyph(cx, y + h / 2, shape, 10, color, view=(3.5, 2, 17) if shape is GAUGE else (0, 0, 24))
        if count: s.text(cx + 8, y + h / 2 + 3.4, count, fill=color, size=9.5, weight='700')

def used(s, x, w, y, amount, pct, color=OK):
    if amount: s.text(x, y + 10.5, amount, size=9, mono=True)
    s.text(x + w, y + 10.5, f'{pct:.2f}%', fill={OK: T65, BAR_WARN: WARN, BAR_CRIT: CRIT}[color], size=9, anchor='end', mono=True)
    s.rect(x, y + 15, w, 2.6, rx=1.3, fill='rgba(255,255,255,.10)', stroke=None)
    s.rect(x, y + 15, w * pct / 100, 2.6, rx=1.3, fill=color, stroke=None)

def speed(s, x, w, y, what, busy=None, bar=OK):
    if what in ('sleep', 'idle'):
        return s.text(x + w - 30, y + 13.5, what, fill=T30, size=9, anchor='end', italic=True)
    reading, amount = what
    end = x + w - (30 if busy is not None else 0)
    s.text(end, y + (10.5 if busy is not None else 13.5), amount, size=9, anchor='end', mono=True)
    s.tri(end - len(amount) * 9 * CH - 7, y + (7.2 if busy is not None else 10.2), up=reading, color=OK if reading else BAR_CRIT)
    if busy is not None:
        s.text(x + w, y + 10.5, f'{busy}%', fill={OK: T65, BLUE: BLUE, BAR_WARN: WARN, BAR_CRIT: CRIT}[bar], size=9, anchor='end', mono=True)
        s.rect(x, y + 15, w, 2.6, rx=1.3, fill='rgba(255,255,255,.10)', stroke=None)
        s.rect(x, y + 15, w * busy / 100, 2.6, rx=1.3, fill=bar, stroke=None)

def lead(s, x, y, kind, color):
    if kind == 'stack': s.glyph(x, y, STACK, 11, color, outline=True)
    elif kind == 'chip': s.chip(x, y, color)
    else:
        if kind == 'hover': s.rect(x - 8, y - 8, 16, 16, rx=3, fill='rgba(226,75,74,.15)', stroke='rgba(226,75,74,.55)')
        s.glyph(x, y, BOLT, 10, color)

def section(s, x, y, label, w=752, bulk=False):
    s.text(x + 8, y + 11, label, fill=T45, size=8.5, weight='600', ls=0.5)
    if bulk:
        for i, up in enumerate((True, False)):
            bx = x + w - 62 + i * 30
            s.rect(bx, y + 1, 26, 13, rx=3, fill='rgba(255,255,255,.05)', stroke=BORDER2)
            s.glyph(bx + 9, y + 7.5, BOLT, 8, T65)
            s.tri(bx + 18.5, y + 7.5, up=up, color=T45, k=2.6)

def tile_row(s, y, bg, kind, color, name, size='', fmt='', free='', use=None, spd=None, temp=None, thumb=OK, gear=True, bold=False):
    s.rect(14.5, y, 751, 22, rx=0, fill=bg, stroke=None)
    lead(s, 34, y + 11, kind, color)
    s.text(52, y + 14.5, name, fill=T85 if color != T30 or kind != 'bolt' else T65, size=9.5, mono=True, weight='700' if bold else 'normal')
    if fmt: s.fs(196, y + 11, fmt)
    if size: s.text(226, y + 14.5, size, size=9.5, mono=True, weight='700' if bold else 'normal')
    if free: s.text(288, y + 14.5, free, size=9.5, mono=True, weight='700' if bold else 'normal')
    if use: used(s, 372, 124, y, *use)
    if spd: speed(s, 520, 124, y, *spd)
    if temp == 'sleep': s.text(694, y + 14.5, 'sleep', fill=T30, size=9, anchor='end', italic=True)
    elif temp: s.text(694, y + 14.5, temp[0], fill=temp[1], size=9.5, anchor='end', mono=True, weight='700')
    if thumb: s.glyph(716, y + 11, THUMB_DOWN if thumb == CRIT else THUMB_UP, 10, thumb)
    if gear: s.cog(746, y + 11, T45)

def head_cells(s, y, cells, w=751, x=14.5):
    s.rect(x, y, w, 17, rx=0, fill=HEAD, stroke=None)
    for cx, label, anchor, color in cells:
        s.text(cx, y + 11.5, label, fill=color, size=7.5, anchor=anchor, weight='700', ls=0.6)

made = []

s = Svg(172, 'The Viewers Suite section on the Tools page')
s.rect(14, 14, 752, 26)
s.text(26, 31, 'Viewers Suite', size=12, weight='600')
s.panel(14, 46, 752, 78)
for cx, name in ((90, 'Disk Viewer'), (240, 'Files Viewer'), (390, 'Logs Viewer'), (540, 'Stream Viewer')):
    c = BLUE if name == 'Disk Viewer' else T65
    s.path(f'M{cx - 9} 62h9l6 6v11a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V64a2 2 0 0 1 2-2z', stroke=c)
    s.text(cx, 106, name, fill=c, size=10.5, anchor='middle')
s.arrow(238, 150, 112, 116)
s.note(250, 154, 'Tools > Viewers Suite > Disk Viewer')
made.append(('01-where-it-lives.svg', s.out()))

s = Svg(322, 'The Dashboard tile')
s.panel(14, 14, 752, 248)
s.logo(26, 22)
s.text(62, 34, 'DISK VIEWER', size=12.5, weight='700')
s.spans(62, 48, [('Total ', T45), ('5', T85, '700'), (' Devices', T45)])
for i, hx in enumerate((693.5, 718.5, 743.5)):
    s.rect(hx - 10.5, 20, 21, 21)
    (s.refresh, s.drive, s.cog)[i](hx, 30.5)
status_bar(s, 754, 46, [(TRIANGLE, '', T18), (THERMO, '1', WARN), (THUMB_DOWN, '', T18), (GAUGE, '1', CRIT)])
head_cells(s, 70, [(52, 'DISK', 'start', T45), (196, 'FS', 'middle', T45), (226, 'SIZE', 'start', T45), (288, 'FREE', 'start', T45), (434, 'USED', 'middle', CRIT),
                   (582, 'SPEED - I/O', 'middle', T45), (694, 'TEMP', 'end', WARN), (716, 'H', 'middle', T45), (746, 'S', 'middle', T45)])
section(s, 14, 89, 'ARRAY · DEVICES 4 · RAID 4')
tile_row(s, 105, SUMMARY, 'stack', T65, 'ARRAY', '24 TB', 'XFS', '8.32 TB', ('15.68 TB', 65.33), ((True, '200 MB/s'),), gear=False, bold=True)
tile_row(s, 127, MEMBER, 'bolt', OK, 'PARITY', '8 TB', spd=((False, '50 MB/s'), 40), temp=('34°C', OK))
tile_row(s, 149, MEMBER, 'bolt', OK, 'DISK1', '8 TB', free='3.04 TB', use=('4.96 TB', 62.00), spd=((True, '100 MB/s'), 80), temp=('36°C', OK))
tile_row(s, 171, MEMBER, 'bolt', OK, 'DISK2', '8 TB', free='559.86 GB', use=('7.44 TB', 93.00, BAR_CRIT), spd=((False, '50 MB/s'), 97, BAR_WARN), temp=('47°C', WARN))
tile_row(s, 193, MEMBER, 'bolt', T30, 'DISK3', '8 TB', free='4.72 TB', use=('3.28 TB', 41.00), spd=('sleep',), temp='sleep')
section(s, 14, 217, 'POOL · DEVICE 1', bulk=True)
tile_row(s, 233, ZEBRA[0], 'bolt', OK, 'SCRATCH', '500 GB', 'XFS', '400.00 GB', ('100.00 GB', 20.00), ('idle',), ('30°C', OK))
s.rect(14, 14, 752, 248, rx=4, fill='none')
s.line(376, 255.5, 404, 255.5, stroke=T30, sw=1.2)
s.line(376, 258.5, 404, 258.5, stroke=T30, sw=1.2)
s.arrow(20, 280, 20, 120)
s.note(28, 284, 'The first row of a group is its total.')
s.arrow(430, 280, 396, 263)
s.note(438, 284, 'Drag the handle up for a shorter list, down to get it back.')
s.note(28, 304, 'A lit bolt is a disk that spins, a grey one is asleep.')
s.note(438, 304, 'A heading takes the colour of the worst value under it.')
made.append(('02-the-tile.svg', s.out()))

s = Svg(242, 'The status bar of the tile and the icon in the header bar')
s.panel(14, 14, 366, 166)
s.text(26, 32, 'In the tile and on the Tools page', fill=T45, size=9.5)
status_bar(s, 368, 44, [(TRIANGLE, '1', WARN), (THERMO, '2', CRIT), (THUMB_DOWN, '1', WARN), (GAUGE, '1', CRIT)], h=24, step=44)
s.rect(196, 76, 130, 62, rx=4, fill='#2b2b2b', stroke='rgba(255,106,106,.55)')
s.path('M252 76.5l6-6 6 6', stroke='rgba(255,106,106,.55)', sw=1, fill='#2b2b2b')
s.text(206, 92, 'TEMPERATURE', fill=T45, size=7.5, weight='700', ls=0.6)
s.text(206, 109, 'DISK3 - 58°C', fill=CRIT, size=9.5, weight='600')
s.text(206, 126, 'DISK1 - 47°C', fill=WARN, size=9.5, weight='600')
s.text(26, 100, 'errors, temperature,', fill=T65, size=10)
s.text(26, 115, 'SMART, used space', fill=T65, size=10)
s.panel(400, 14, 366, 166)
s.text(412, 32, 'In the header bar, on every page', fill=T45, size=9.5)
s.rect(412, 42, 342, 30, rx=3, fill='#f2f2f2', stroke=None)
for lx, label in ((424, 'DASHBOARD'), (498, 'MAIN'), (540, 'SHARES')):
    s.text(lx, 61, label, fill='#333333', size=8, weight='700', ls=0.8)
s.glyph(628, 54, THERMO, 9, BAR_CRIT)
s.glyph(640, 51, THUMB_UP, 9, BAR_WARN)
s.text(652, 57.5, '%', fill=BAR_CRIT, size=9, anchor='middle', weight='700')
s.rect(632, 60, 17, 6.5, rx=1.4, fill='none', stroke=BAR_WARN, sw=1.3)
s.path('M636 63.2h.1M639.4 63.2h.1', stroke=BAR_WARN, sw=1.5)
for i in range(3):
    s.circle(684 + i * 26, 57, 4.2, stroke='#555555', sw=1.3)
s.rect(486, 82, 268, 90, rx=4, fill='#2b2b2b', stroke=BORDER2)
for i, (name, axis, label, color) in enumerate((('DISK3', 'SMART', 'WARNING', WARN), ('DISK3', '', '3 errors', WARN), ('DISK3', 'TEMP', '58°C', CRIT),
                                                ('DISK1', 'TEMP', '47°C', WARN), ('DISK2', 'USED', '93%', CRIT))):
    y = 98 + i * 15.5
    s.text(498, y, name, fill=color, size=9.5, weight='600')
    s.text(590, y, axis, fill=color, size=8, weight='700', ls=0.4)
    s.text(742, y, label, fill=color, size=9.5, anchor='end', weight='700')
s.arrow(640, 82, 640, 70)
s.note(26, 200, 'A lit symbol carries the number of disks behind it. Hover it for the list.')
s.note(26, 220, 'Amber is a warning, red is critical. With nothing wrong the tooltip says "All disks are OK".')
made.append(('03-status-bar-and-header-icon.svg', s.out()))

def tool_row(s, y, bg, kind, color, name, size='', fmt='', free='', use=None, spd=None, temp=None, watts='', thumb=OK, wear=None, written='', bold=False):
    s.rect(14.5, y, 751, 24, rx=0, fill=bg, stroke=None)
    lead(s, 34, y + 12, kind, color)
    s.text(52, y + 15.5, name, size=9.5, mono=True, weight='700' if bold else 'normal')
    if fmt: s.fs(172, y + 12, fmt)
    if size: s.text(246, y + 15.5, size, size=9.5, anchor='end', mono=True, weight='700' if bold else 'normal')
    if free: s.text(326, y + 15.5, free, size=9.5, anchor='end', mono=True, weight='700' if bold else 'normal')
    if use: used(s, 344, 112, y + 1, *use)
    if spd: speed(s, 474, 116, y + 1, *spd)
    if temp == 'sleep': s.text(640, y + 15.5, 'sleep', fill=T30, size=9, anchor='end', italic=True)
    elif temp:
        s.text(640, y + (11 if watts else 15.5), temp[0], fill=temp[1], size=9.5, anchor='end', mono=True, weight='700')
        if watts: s.text(640, y + 20.5, watts, fill=BLUE, size=7.5, anchor='end', mono=True)
    if thumb: s.glyph(668, y + 12, THUMB_UP, 10, thumb)
    if wear: s.text(677, y + 15.3, wear[0], fill=wear[1], size=8.5, mono=True)
    if written == 'sleep': s.text(754, y + 15.5, 'sleep', fill=T30, size=9, anchor='end', italic=True)
    elif written: s.text(754, y + 15.5, written, fill=T65 if written != 'n/a' else T30, size=9.5, anchor='end', mono=True, italic=written == 'n/a')

s = Svg(394, 'The Tools page, left half of the table')
s.panel(14, 14, 752, 302)
s.logo(26, 22)
s.text(62, 34, 'DISK VIEWER', size=12.5, weight='700')
s.spans(62, 48, [('Total ', T45), ('6', T85, '700'), (' Devices', T45)])
s.rect(733, 20, 21, 21)
s.cog(743.5, 30.5)
status_bar(s, 754, 46, [(TRIANGLE, '1', WARN), (THERMO, '', T18), (THUMB_DOWN, '2', WARN), (GAUGE, '', T18)])
head_cells(s, 70, [(52, 'DISK', 'start', T45), (172, 'FS', 'middle', T45), (246, 'SIZE', 'end', T45), (326, 'FREE', 'end', T45), (400, 'USED', 'middle', T45),
                   (532, 'SPEED R/W - I/O', 'middle', T45), (640, 'TEMP', 'end', T45), (672, 'HEALTH', 'middle', WARN), (754, 'WRITTEN', 'end', T45)])
section(s, 14, 89, 'ARRAY · DEVICES 4 · RAID 4')
tool_row(s, 105, SUMMARY, 'stack', T65, 'ARRAY', '24 TB', 'XFS', '10.96 TB', ('13.04 TB', 54.33), ((True, '100 MB/s'),), thumb=WARN, bold=True)
tool_row(s, 129, MEMBER, 'bolt', OK, 'PARITY', '8 TB', spd=('idle',), temp=('34°C', OK), written='n/a')
tool_row(s, 153, MEMBER, 'bolt', OK, 'DISK1', '8 TB', free='3.04 TB', use=('4.96 TB', 62.00), spd=((True, '100 MB/s'), 80), temp=('36°C', OK), thumb=WARN, written='16.01 TB')
tool_row(s, 177, MEMBER, 'bolt', T30, 'DISK2', '8 TB', free='4.72 TB', use=('3.28 TB', 41.00), spd=('sleep',), temp='sleep', written='9.37 TB')
tool_row(s, 201, MEMBER, 'bolt', OK, 'DISK3', '8 TB', free='3.20 TB', use=('4.80 TB', 60.00), spd=('idle',), temp=('38°C', OK), thumb=WARN, written='22.40 TB')
section(s, 14, 227, 'CACHE · DEVICES 2 · MIRROR')
tool_row(s, 243, SUMMARY, 'stack', T65, 'CACHE', '960 GB', 'ZFS', '624.00 GB', ('336.00 GB', 35.00), ((True, '600 MB/s'),), bold=True)
tool_row(s, 267, MEMBER, 'chip', T45, 'DEVICE 1', '1 TB', spd=((True, '450 MB/s'), 30, BLUE), temp=('41°C', OK), watts='8.49 W', wear=('7%', OK), written='21.11 TB')
tool_row(s, 291, MEMBER, 'chip', T45, 'DEVICE 2', '1 TB', spd=((False, '150 MB/s'), 10, BLUE), temp=('43°C', OK), watts='8.12 W', wear=('78%', WARN), written='21.11 TB')
s.rect(14, 14, 752, 302, rx=4, fill='none')
s.arrow(452, 334, 500, 318)
s.note(26, 338, 'Green up is reading, red down is writing. The % is how busy the disk is.')
s.arrow(486, 354, 630, 319)
s.note(26, 358, 'NVMe only: the watts under the temperature and the wear % next to the thumb.')
s.note(26, 378, 'The table goes on to the right. The next drawing shows the same rows there.')
made.append(('04-the-tools-page.svg', s.out()))

def smart_row(s, y, bg, kind, color, name, cells, bold=False):
    s.rect(14.5, y, 751, 22, rx=0, fill=bg, stroke=None)
    lead(s, 34, y + 11, kind, color)
    s.text(52, y + 14.5, name, size=9.5, mono=True, weight='700' if bold else 'normal')
    for (x, anchor), cell in zip(SMART_X, cells):
        if cell is None: continue
        value, tone = cell if isinstance(cell, tuple) else (cell, T65)
        if value in ('n/a', 'no schedule'): s.text(x, y + 14.5, value, fill=T30, size=9, anchor=anchor, italic=True)
        else: s.text(x, y + 14.5, value, fill=tone, size=9.5, anchor=anchor, mono=anchor == 'end', weight='600' if anchor == 'middle' and tone != T65 else 'normal')

SMART_X = ((168, 'end'), (286, 'end'), (340, 'end'), (394, 'end'), (436, 'end'), (494, 'middle'), (562, 'middle'), (628, 'middle'), (692, 'middle'), (756, 'end'))

s = Svg(342, 'The SMART and scrub columns of the Tools page')
s.panel(14, 14, 752, 230)
head_cells(s, 14.5, [(52, 'DISK', 'start', T45), (168, 'ERRORS', 'end', CRIT), (286, 'AGE/HOURS', 'end', T45), (340, 'REALLOC', 'end', CRIT), (394, 'PENDING', 'end', CRIT),
                     (436, 'CRC', 'end', WARN), (494, 'LINK', 'middle', WARN), (562, 'VERDICT', 'middle', T45), (628, 'LAST SCRUB', 'middle', T45),
                     (692, 'NEXT SCRUB', 'middle', T45), (756, 'FRAG', 'end', T45)])
section(s, 14, 33, 'ARRAY · DEVICES 4 · RAID 4')
smart_row(s, 49, SUMMARY, 'stack', T65, 'ARRAY', (None, None, None, None, None, None, None, 'n/a', 'n/a', 'n/a'), bold=True)
smart_row(s, 71, MEMBER, 'bolt', OK, 'PARITY', ('0', '4.1 y / 35.912 h', ('0', OK), ('0', OK), ('0', OK), ('S 6 Gb/s', OK), ('Healthy', OK), None, None, None))
smart_row(s, 93, MEMBER, 'bolt', OK, 'DISK1', ('0', '3.5 y / 30.500 h', ('0', OK), ('0', OK), ('340', WARN), ('S 3/6 Gb/s', WARN), ('Check cable', WARN), None, None, None))
smart_row(s, 115, MEMBER, 'bolt', T30, 'DISK2', ('0', '2.7 y / 23.266 h', ('0', OK), ('0', OK), ('0', OK), ('S 6 Gb/s', OK), ('Healthy', OK), None, None, None))
smart_row(s, 137, MEMBER, 'bolt', OK, 'DISK3', (('3', CRIT), '3.5 y / 30.447 h', ('24', CRIT), ('8', CRIT), ('0', OK), ('S 6 Gb/s', OK), ('Replace soon', CRIT), None, None, None))
section(s, 14, 161, 'CACHE · DEVICES 2 · MIRROR')
smart_row(s, 177, SUMMARY, 'stack', T65, 'CACHE', (None, None, None, None, None, None, None, ('2026/11/01', T85), ('in 6 days', T85), ('12%', T85)), bold=True)
smart_row(s, 199, MEMBER, 'chip', T45, 'DEVICE 1', ('0', '1.1 y / 9.876 h', 'n/a', ('0', OK), 'n/a', ('G3 x4', OK), ('Healthy', OK), None, None, None))
smart_row(s, 221, MEMBER, 'chip', T45, 'DEVICE 2', ('0', '1.1 y / 9.870 h', 'n/a', ('0', OK), 'n/a', ('G3 x4', OK), ('Aging', WARN), None, None, None))
s.rect(14, 14, 752, 230, rx=4, fill='none')
s.note(26, 266, '0 is the healthy value in Realloc, Pending and CRC.')
s.note(26, 286, 'S 3/6 Gb/s: the link runs at 3, the drive can do 6. Look at the cable.')
s.note(26, 306, 'DISK2 is asleep and still shows its last readings.')
s.arrow(660, 312, 660, 201)
s.note(754, 326, 'Scrub dates and Frag belong to the pool, so they sit on its total row.', anchor='end')
made.append(('05-smart-and-scrub-columns.svg', s.out()))

s = Svg(238, 'Which disks have a spin button')
s.panel(14, 14, 752, 144)
section(s, 14, 17, 'ARRAY · DEVICES 3 · RAID 4')
tile_row(s, 33, MEMBER, 'bolt', OK, 'DISK1', '8 TB', free='3.04 TB', use=('4.96 TB', 62.00), spd=('idle',), temp=('36°C', OK))
section(s, 14, 57, 'CACHE · DEVICES 2 · RAID 1')
tile_row(s, 73, MEMBER, 'chip', T45, 'DEVICE 1', '1 TB', spd=((True, '450 MB/s'), 30, BLUE), temp=('41°C', OK))
section(s, 14, 97, 'POOL · DEVICES 2', bulk=True)
tile_row(s, 113, ZEBRA[0], 'hover', OK, 'SCRATCH', '500 GB', 'XFS', '400.00 GB', ('100.00 GB', 20.00), ('idle',), ('30°C', OK))
tile_row(s, 135, ZEBRA[1], 'bolt', T30, 'VAULT', '4 TB', 'XFS', '1.20 TB', ('2.80 TB', 70.00), ('sleep',), 'sleep')
s.rect(20, 92, 140, 18, rx=3, fill='#4a1717', stroke='rgba(226,75,74,.6)')
s.glyph(31, 101, TRIANGLE, 9, CRIT)
s.text(41, 104.3, 'Spin down SCRATCH now', fill=CRIT, size=9, weight='600')
s.rect(14, 14, 752, 144, rx=4, fill='none')
s.arrow(236, 101, 166, 101)
s.note(244, 104.6, 'Under the pointer: a box around the bolt, and what a click will do.')
s.note(26, 180, 'Only single-disk pools and unassigned devices have a bolt that can be clicked.')
s.note(26, 200, 'Array disks and members of a multi-disk pool keep a plain bolt. An NVMe drive has a chip in its place.')
s.arrow(731, 208, 731, 113)
s.note(722, 220, 'The pair on the heading spins every disk of the POOL section up, or down.', anchor='end')
made.append(('06-spin-buttons.svg', s.out()))

s = Svg(360, 'The settings page with its two tabs')
x = 14
for name, w, on in (('Widget', 76, True), ('Tool', 62, False)):
    s.rect(x, 14, w, 23, fill=PANEL if on else '#1e1e1e', stroke='rgba(244,125,66,.45)' if on else BORDER)
    s.text(x + w / 2, 29.5, name, fill=T85 if on else T45, size=10, anchor='middle', weight='600')
    x += w + 2
s.arrow(330, 26, 168, 26)
s.note(342, 29.5, 'Each tab has its own settings and its own list of hidden devices.')
s.panel(14, 41, 752, 262)

def heading(y, title, tag, tw, opened):
    s.rect(22, y, 736, 22)
    s.text(32, y + 15, title, size=11, weight='600')
    s.pill(734, y + 4, tag, tw)
    s.tri(747, y + 11, up=opened, color=T30)

def option(y, label, hint):
    s.rect(22.5, y, 735, 22, rx=0, fill='#1e1e1e', stroke=None)
    s.rect(22.5, y, 168, 22, rx=0, fill='rgba(0,0,0,.20)', stroke=None)
    s.text(32, y + 14.5, label, fill=T85, size=10)
    s.text(748, y + 14.5, hint, fill=T45, size=9, anchor='end')

heading(49, 'Behavior', 'Polling and interaction', 112, True)
option(71, 'Automatic refresh', 'Poll the server for updated disk state')
s.toggle(202, 76.5)
option(93, 'Refresh interval', 'How often to refresh the widget')
s.rect(202, 96, 92, 16, fill='#1e1e1e', stroke='rgba(255,255,255,.14)')
s.text(210, 107.5, '20s - Default', size=9.5)
s.caret(280, 102.5)
option(115, 'Allow spin actions', 'Makes the bolt icon clickable on single-disk pools and unassigned devices')
s.toggle(202, 120.5)
heading(143, 'Display', 'Widget layout', 72, False)
heading(171, 'Device visibility', 'Hide devices from the widget', 136, True)
s.rect(22.5, 193, 735, 78, rx=0, fill='#1e1e1e', stroke=None)
s.spans(32, 209, [('1', T85, '700'), (' hidden', T45)])
s.rect(690, 198, 58, 16, fill='rgba(255,255,255,.035)', stroke='rgba(255,255,255,.15)')
s.refresh(702, 206, T65)
s.text(725, 209.5, 'Rescan', fill=T65, size=8.5, anchor='middle', weight='500')
s.text(32, 228, 'UNASSIGNED', fill=T45, size=7.5, weight='700', ls=0.6)
for i, (name, size, ident, shown) in enumerate((('Backup USB', '4 TB', 'usb-WD_Elements_25A3_575831', True), ('Old SSD', '500 GB', 'ata-CT500MX500SSD1_2117E5', False),
                                                ('ST3000DM001-1ER166', '3 TB', 'ata-ST3000DM001-1ER166_Z500', True))):
    cx = 32 + i * 242
    s.rect(cx, 234, 232, 30, rx=3, fill='#262626' if shown else '#202020', stroke='rgba(255,255,255,.10)')
    s.spans(cx + 10, 247, [(name, T85 if shown else T30, '600'), ('  ' + size, T45 if shown else T30)])
    s.text(cx + 10, 259, ident, fill=T45 if shown else T18, size=8, mono=True)
    s.rect(cx + 198, 243.5, 22, 11, rx=5.5, fill='rgba(244,125,66,.85)' if shown else 'rgba(255,255,255,.14)', stroke=None)
    s.circle(cx + (214.5 if shown else 203.5), 249, 3.8, fill='#ffffff' if shown else T65)
for bx, w, label, color, edge in ((262, 62, 'APPLY', OK, 'rgba(76,175,80,.45)'), (332, 124, 'RESET TO DEFAULTS', ACCENT, 'rgba(244,125,66,.55)'), (464, 54, 'DONE', T65, BORDER2)):
    s.rect(bx, 278, w, 18, fill='rgba(255,255,255,.035)', stroke=edge)
    s.text(bx + w / 2, 290.5, label, fill=color, size=8.5, anchor='middle', weight='600', ls=0.9)
s.arrow(520, 322, 432, 300)
s.note(26, 326, 'Reset to Defaults touches only the open tab, and nothing is saved until Apply.')
s.note(26, 346, 'A switched off device is hidden from the tile. The Tool tab has its own list.')
made.append(('07-settings.svg', s.out()))

os.makedirs(OUT, exist_ok=True)
for name, body in made:
    with open(os.path.join(OUT, name), 'w', encoding='utf-8', newline='\n') as f:
        f.write(body)
    print(f'  {name:36s} {len(body.encode("utf-8")):6d} bytes')
