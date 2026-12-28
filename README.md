# Disk Viewer for Unraid

A compact dashboard widget that replaces Unraid's per-pool disk widgets with a single grid of all array, pool, and unassigned devices. Adds a full-page Tools view with detailed SMART, temperature, and capacity columns. Ideal for servers with many disks.

<p align="center">
  <img src="https://img.shields.io/github/v/release/Lazaros-Chalkidis/unraid-diskviewer?label=Latest%20Version&color=blue" style="margin: 4px;" />&nbsp;
  <img src="https://img.shields.io/github/last-commit/Lazaros-Chalkidis/unraid-diskviewer?label=Last%20Update" style="margin: 4px;" />&nbsp;
  <img src="https://img.shields.io/github/issues/Lazaros-Chalkidis/unraid-diskviewer?label=Issues" style="margin: 4px;" />&nbsp;
  <img src="https://img.shields.io/github/downloads/Lazaros-Chalkidis/unraid-diskviewer/total?label=Downloads&color=brightgreen" style="margin: 4px;" />&nbsp;
  <img src="https://img.shields.io/github/license/Lazaros-Chalkidis/unraid-diskviewer?label=License" style="margin: 4px;" />
</p>

## Features

- Dashboard Widget: Monitor every disk on your Unraid server in real time from the dashboard
- Tools Page: A full-page view under Tools > Viewers Suite > Disk Viewer with a wide table of every disk and detailed SMART, temperature, capacity, scrub, and health columns, a verdict for each disk, and its own independent settings
- Section Organisation: Disks grouped under ARRAY, the name of every pool with two or more devices, POOL for the single-disk pools, UNASSIGNED, and BOOT, with independent show/hide toggles
- At-a-Glance Stats: Capacity, free space, used percentage, temperature, current read/write speed, disk activity, and SMART health per disk
- Status Bar: Four symbols for disk errors, temperature, SMART, and used space. Each one lights up with the number of disks behind it and lists them on hover
- Drag-to-Resize: Footer handle to shorten the widget to its first rows and bring the rest back without leaving the dashboard
- Manual Spin Control: Bolt button to spin a single-disk pool or an unassigned device up or down on demand, with a pair of buttons on the POOL heading for all of its disks. Array members and multi-disk pool members stay protected
- Spindown Aware: Does not wake sleeping disks just to read temperature or SMART, and keeps the last SMART readings on show while they sleep
- Header Bar Indicator: A compact disk badge in the WebGUI top bar with temperature, health, and utilization markers reflecting the worst current state, a list of what is wrong on hover, and a configurable click action
- Severity Highlighting: Used percentage and temperature shift to warning or critical colours. Used space inherits Unraid's native Disk Settings thresholds or takes your own, as percentages or as free space in GB for the array disks. Temperature follows the limits set in Unraid
- Missing Disks: A disk that is assigned in Unraid and not there keeps its row, marked NOT INSTALLED or MISSING
- Device Visibility: Hide single-disk pools and unassigned devices one by one, separately for the widget and the tool
- Identification: Hover a disk name for its model, serial number, and device name
- Auto Refresh: Configurable polling interval for live disk state, set separately for the widget and the tool
- Theme-Aware: Follows the active Unraid theme, with its own colours for black, white, azure, and gray
- Languages: English, Chinese (Simplified and Traditional), French, German, Greek, Italian, Portuguese (Brazil and Portugal), Russian, Spanish, and Swedish. The plugin follows the language set in Unraid and shows English for any other
- Mobile Responsive: Works on all screen sizes. The widget keeps the columns that fit, the Tools table scrolls sideways
- Persistent SMART Cache: A background task reads SMART from whichever disks are awake, never spinning one up, so the SMART columns stay filled while disks sleep. The readings are kept in RAM and copied to the flash config at array stop, so they survive reboots and plugin updates
- Settings Page: Standalone settings at Settings > Disk Viewer Settings, with per-tab Apply and Reset and browser-native form submission

## Screenshots

Every server, disk, and serial number in the pictures is made up.

**Dashboard Widget**

<table>
  <tr>
    <td width="50%"><img src="screenshots/pc/widget1.png" alt="Black theme"></td>
    <td width="50%"><img src="screenshots/pc/widget-white.png" alt="White theme"></td>
  </tr>
  <tr>
    <td align="center">Black theme</td>
    <td align="center">White theme</td>
  </tr>
  <tr>
    <td width="50%"><img src="screenshots/pc/widget-gray.png" alt="Gray theme"></td>
    <td width="50%"><img src="screenshots/pc/widget-azure.png" alt="Azure theme"></td>
  </tr>
  <tr>
    <td align="center">Gray theme</td>
    <td align="center">Azure theme</td>
  </tr>
  <tr>
    <td width="50%"><img src="screenshots/pc/widget-status.png" alt="The status bar, with the list for used space open"></td>
    <td width="50%"><img src="screenshots/pc/widget-status-smart.png" alt="The same bar, with the list for SMART open"></td>
  </tr>
  <tr>
    <td align="center">The status bar, with the list for used space open</td>
    <td align="center">The same bar, with the list for SMART open</td>
  </tr>
  <tr>
    <td width="50%"><img src="screenshots/pc/widget-resize.png" alt="Shortened with the handle under the list"></td>
    <td width="50%"><img src="screenshots/pc/widget-trimmed.png" alt="With the optional columns and the status bar off"></td>
  </tr>
  <tr>
    <td align="center">Shortened with the handle under the list</td>
    <td align="center">With the optional columns and the status bar off</td>
  </tr>
  <tr>
    <td width="50%"><img src="screenshots/pc/widget-spin.png" alt="The bolt spins a disk down"></td>
    <td width="50%"><img src="screenshots/pc/widget-spin-up.png" alt="The bolt of a sleeping disk spins it up"></td>
  </tr>
  <tr>
    <td align="center">The bolt spins a disk down</td>
    <td align="center">The bolt of a sleeping disk spins it up</td>
  </tr>
  <tr>
    <td width="50%"><img src="screenshots/pc/widget-bulk.png" alt="The pair on the POOL heading does it for all pool disks"></td>
    <td width="50%"><img src="screenshots/pc/widget-bulk-failed.png" alt="A disk that does not follow is named"></td>
  </tr>
  <tr>
    <td align="center">The pair on the POOL heading does it for all pool disks</td>
    <td align="center">A disk that does not follow is named</td>
  </tr>
  <tr>
    <td width="50%"><img src="screenshots/pc/widget-name.png" alt="Model, serial number and device name on hover"></td>
    <td width="50%"><img src="screenshots/pc/widget-temp.png" alt="The limits of a temperature and where they come from"></td>
  </tr>
  <tr>
    <td align="center">Model, serial number and device name on hover</td>
    <td align="center">The limits of a temperature and where they come from</td>
  </tr>
  <tr>
    <td width="50%"><img src="screenshots/pc/widget-missing.png" alt="A missing disk keeps its row"></td>
    <td width="50%"><img src="screenshots/pc/widget-free-space.png" alt="Array disks coloured by the GB they have left"></td>
  </tr>
  <tr>
    <td align="center">A missing disk keeps its row</td>
    <td align="center">Array disks coloured by the GB they have left</td>
  </tr>
  <tr>
    <td width="50%"><img src="screenshots/pc/widget-highlight.png" alt="Pool disks highlighted by used percentage"></td>
    <td width="50%"><img src="screenshots/pc/widget-no-answer.png" alt="No answer from the server, and since when"></td>
  </tr>
  <tr>
    <td align="center">Pool disks highlighted by used percentage</td>
    <td align="center">No answer from the server, and since when</td>
  </tr>
</table>

**Languages**

<table>
  <tr>
    <td width="50%"><img src="screenshots/pc/lang-greek.png" alt="Greek"></td>
    <td width="50%"><img src="screenshots/pc/lang-german.png" alt="German"></td>
  </tr>
  <tr>
    <td align="center">Greek</td>
    <td align="center">German</td>
  </tr>
  <tr>
    <td width="50%"><img src="screenshots/pc/lang-french.png" alt="French"></td>
    <td width="50%"><img src="screenshots/pc/lang-italian.png" alt="Italian"></td>
  </tr>
  <tr>
    <td align="center">French</td>
    <td align="center">Italian</td>
  </tr>
  <tr>
    <td width="50%"><img src="screenshots/pc/lang-spanish.png" alt="Spanish"></td>
    <td width="50%"><img src="screenshots/pc/lang-portuguese.png" alt="Portuguese"></td>
  </tr>
  <tr>
    <td align="center">Spanish</td>
    <td align="center">Portuguese</td>
  </tr>
  <tr>
    <td width="50%"><img src="screenshots/pc/lang-russian.png" alt="Russian"></td>
    <td width="50%"><img src="screenshots/pc/lang-swedish.png" alt="Swedish"></td>
  </tr>
  <tr>
    <td align="center">Russian</td>
    <td align="center">Swedish</td>
  </tr>
  <tr>
    <td width="50%"><img src="screenshots/pc/lang-chinese.png" alt="Chinese"></td>
    <td width="50%"><img src="screenshots/pc/lang-settings.png" alt="The settings page in Greek"></td>
  </tr>
  <tr>
    <td align="center">Chinese</td>
    <td align="center">The settings page in Greek</td>
  </tr>
</table>

**Tools Page**

![Tools page](screenshots/pc/tool1.png)

<table>
  <tr>
    <td width="50%"><img src="screenshots/pc/tool-disks.png" alt="A closer look, left side of the table"></td>
    <td width="50%"><img src="screenshots/pc/tool-smart.png" alt="The same rows, temperature, health and SMART columns"></td>
  </tr>
  <tr>
    <td align="center">A closer look, left side of the table</td>
    <td align="center">The same rows, temperature, health and SMART columns</td>
  </tr>
  <tr>
    <td width="50%"><img src="screenshots/pc/tool-scrub.png" alt="The same rows, link, verdict and scrub columns"></td>
    <td width="50%"><img src="screenshots/pc/tool-white.png" alt="The left side in the White theme"></td>
  </tr>
  <tr>
    <td align="center">The same rows, link, verdict and scrub columns</td>
    <td align="center">The left side in the White theme</td>
  </tr>
  <tr>
    <td width="50%"><img src="screenshots/pc/tool-status.png" alt="The status bar, with the list for disk errors open"></td>
    <td width="50%"><img src="screenshots/pc/tool-read.png" alt="Readings older than a day carry their date"></td>
  </tr>
  <tr>
    <td align="center">The status bar, with the list for disk errors open</td>
    <td align="center">Readings older than a day carry their date</td>
  </tr>
</table>

**Header Badge**

<table>
  <tr>
    <td width="50%"><img src="screenshots/pc/header-badge.png" alt="What is wrong, on hover"></td>
    <td width="50%"><img src="screenshots/pc/header-badge-ok.png" alt="All is well"></td>
  </tr>
  <tr>
    <td align="center">What is wrong, on hover</td>
    <td align="center">All is well</td>
  </tr>
  <tr>
    <td width="50%"><img src="screenshots/pc/header-free-space.png" alt="With limits in GB the list shows the space left"></td>
    <td width="50%"><img src="screenshots/pc/header-no-answer.png" alt="Grey when the server does not answer"></td>
  </tr>
  <tr>
    <td align="center">With limits in GB the list shows the space left</td>
    <td align="center">Grey when the server does not answer</td>
  </tr>
</table>

**On a Phone**

<table>
  <tr>
    <td width="50%" align="center"><img src="screenshots/pc/phone-widget.png" width="300" alt="The widget keeps the columns that fit"></td>
    <td width="50%" align="center"><img src="screenshots/pc/phone-tool.png" width="300" alt="The Tools table scrolls sideways"></td>
  </tr>
  <tr>
    <td align="center">The widget keeps the columns that fit</td>
    <td align="center">The Tools table scrolls sideways</td>
  </tr>
</table>

## Guide

A short walkthrough of the parts that are not obvious the first time, with tables for what each column and each number means, is in [GUIDE.md](GUIDE.md).

## Requirements

- Unraid 7.2.0 or later
- Optional: the **Unassigned Devices** plugin, to mount unassigned drives so their usage shows. Drives are detected and listed without it.

## Installation

**Via Community Applications (recommended)**
1. Open Community Applications in Unraid
2. Search for Disk Viewer
3. Click Install

**Manual Installation**
1. Go to Plugins in Unraid
2. Click Install Plugin
3. Paste the following URL and click Install:
   ```
   https://raw.githubusercontent.com/Lazaros-Chalkidis/unraid-diskviewer/main/diskviewer.plg
   ```

After installing, open the dashboard. You can hide the default per-pool disk widgets from the dashboard layout editor. The full table lives under Tools > Viewers Suite > Disk Viewer.

## Settings

**Settings > Disk Viewer Settings** has two tabs, **Widget** and **Tool**, each with its own independent options. Apply and Reset to Defaults act on the tab that is open and never affect the other.

**Behavior**
- Automatic refresh on or off
- Refresh interval in seconds, from 5 to 100 (widget default 20, tool default 10)
- Drag step size in rows, widget only (default 1)
- Allow spin actions: makes the bolt clickable on single-disk pool and unassigned devices. Array members and multi-disk pool members are always protected

**Display**
- Show array, RAID groups, pool, unassigned, and boot device sections, each toggled independently. The last two are off by default
- Missing disks: keep a row for a disk that is assigned and not there (on by default)
- Header indicator on or off, with a click action (Open Main, Open Dashboard, Open Tool, or Open Settings). On the Tool tab the two unlock once the widget is closed on the Dashboard
- Highlight pool disks by used percentage and Filesystem badge (widget only)
- Status bar on or off
- Used column and Decimal in used percentage (both on by default)
- Disk activity bar, with the percentages at which a spinning disk turns amber and red (defaults 95 and 98)
- Identification tooltip on or off
- Font size (small, default, or large)
- Space severity highlighting: Inherit (use Unraid's native Disk Settings thresholds), Custom thresholds (your own warning and critical percentages, defaults 70 and 90), Custom free space (array disks turn amber and red by the GB they have left, defaults 150 and 75), or Disabled

Temperature warning and critical thresholds come from Unraid: the disk's own page first, then the limits an NVMe drive reports, the SSD defaults for a solid state drive, and the general defaults under Settings > Disk Settings.

**Device visibility**
- Hide single-disk pools and unassigned devices one by one. A hidden device stays hidden after a reboot or a reconnect
- Rescan lists a device that was connected while the page was open

**Settings Page**

<table>
  <tr>
    <td width="50%"><img src="screenshots/pc/settings1.png" alt="The Widget tab"></td>
    <td width="50%"><img src="screenshots/pc/settings-tool.png" alt="The Tool tab"></td>
  </tr>
  <tr>
    <td align="center">The Widget tab</td>
    <td align="center">The Tool tab</td>
  </tr>
  <tr>
    <td width="50%"><img src="screenshots/pc/settings-display.png" alt="Display: font size, sections and the header indicator"></td>
    <td width="50%"><img src="screenshots/pc/settings-columns.png" alt="Display: status bar, columns and activity limits"></td>
  </tr>
  <tr>
    <td align="center">Display: font size, sections and the header indicator</td>
    <td align="center">Display: status bar, columns and activity limits</td>
  </tr>
  <tr>
    <td width="50%"><img src="screenshots/pc/settings-space.png" alt="Free space in GB as the limit for the array disks"></td>
    <td width="50%"><img src="screenshots/pc/settings-devices.png" alt="Device visibility, with one device hidden"></td>
  </tr>
  <tr>
    <td align="center">Free space in GB as the limit for the array disks</td>
    <td align="center">Device visibility, with one device hidden</td>
  </tr>
  <tr>
    <td width="50%"><img src="screenshots/pc/settings-header.png" alt="The header indicator, locked while the widget is open"></td>
    <td width="50%"><img src="screenshots/pc/settings-reset.png" alt="Reset to Defaults changes nothing until Apply"></td>
  </tr>
  <tr>
    <td align="center">The header indicator, locked while the widget is open</td>
    <td align="center">Reset to Defaults changes nothing until Apply</td>
  </tr>
</table>

## How it works

Disk Viewer reads `/var/local/emhttp/disks.ini` (Unraid's live disk state) and `/boot/config/pools/*.cfg` to classify each device into array, multi-disk pool, single-disk pool, unassigned, or boot device. Unassigned devices are detected directly from the system (whole disks from lsblk minus the assigned disks in disks.ini), so they appear with or without the Unassigned Devices plugin. Usage figures show once a drive is mounted.

The widget and the tool poll the backend at their configured intervals. The backend writes a small runtime cache under `/tmp/diskviewer_cache/` that the header bar badge reads every 30 seconds. When that copy is older, the backend works out a new one, so the header icon stays current without the widget being open. A cron job (`/boot/config/plugins/diskviewer/diskviewer.cron`, merged into the system crontab by Unraid's `update_cron`, every 15 minutes) reads SMART attributes from the disks that are awake, so the SMART columns stay populated while disks sleep. The readings are kept in `/tmp/diskviewer_cache/` and copied to `/boot/config/plugins/diskviewer/` when the array stops and the first time a disk is read, so they persist across reboots and plugin updates.

## Development

### Requirements
- Unraid 7.2.0 or later (for testing)
- Bash (for the build script)

### Build
```bash
./build.sh                  # release build
./build.sh "" dev           # dev build
./build.sh "" local         # local build (embeds .txz in .plg)
./build.sh --help           # every form
```

The version is the build date. A release build stops unless the top entry of `CHANGELOG.md` is the version being built.

### Translations

The English text in the code is the key of a message, and every other language is one file in `source/languages/`. To add a language, copy `de_DE.js` to the code Unraid uses for it, for example `nl_NL.js`, and translate the values. Keys and placeholders in curly brackets, such as `{count}`, stay as they are. A message that is missing shows in English. The headings of the widget (`SIZE`, `TEMP`, `H`) sit over narrow columns and need short words.

In PHP a message goes through `dv_e()` and in JavaScript through `DVI18n.e()`. `dv_h()` and `DVI18n.h()` do the same and let the code put markup in a placeholder.

### Project structure

```
unraid-diskviewer/
├── source/
│   ├── css/
│   │   ├── widget.css
│   │   ├── tool.css
│   │   └── settings.css
│   ├── js/
│   │   ├── diskviewer.js
│   │   ├── diskviewer-tool.js
│   │   ├── diskviewer-header.js
│   │   ├── diskviewer-i18n.js
│   │   └── diskviewer-theme.js
│   ├── include/
│   │   ├── diskviewer_api.php
│   │   ├── diskviewer_header.php
│   │   ├── diskviewer_i18n.php
│   │   └── diskviewer_owner.php
│   ├── languages/
│   │   ├── de_DE.js
│   │   ├── el_GR.js
│   │   ├── es_ES.js
│   │   ├── fr_FR.js
│   │   ├── it_IT.js
│   │   ├── pt_BR.js
│   │   ├── pt_PT.js
│   │   ├── ru_RU.js
│   │   ├── sv_SE.js
│   │   ├── zh_CN.js
│   │   └── zh_TW.js
│   ├── img/
│   │   ├── avatar.png
│   │   ├── diskviewer.png
│   │   └── diskviewerplugin.png
│   ├── event/
│   │   ├── driver_loaded
│   │   ├── started
│   │   └── stopped
│   ├── scripts/
│   │   ├── cron_register.sh
│   │   ├── diskviewer.cron
│   │   └── smart_collect.php
│   ├── DiskViewer.page
│   ├── DiskViewerTool.page
│   ├── DiskViewerButton.page
│   ├── DiskViewerSettings.page
│   ├── ViewersSuite.page
│   └── README.md
├── mockups/
├── screenshots/
├── tools/
│   └── make_mockups.py
├── build.sh
├── CHANGELOG.md
├── ca_profile.xml
├── diskviewer.plg
├── diskviewer.xml
├── GUIDE.md
├── LICENSE
└── README.md
```

## Issues and support

- GitHub Issues: https://github.com/Lazaros-Chalkidis/unraid-diskviewer/issues

## Author

**Lazaros Chalkidis** - https://github.com/Lazaros-Chalkidis

## License

Copyright (C) 2026-27 Disk Viewer Unraid Plugin - Lazaros Chalkidis

Licensed under the GNU General Public License v3.0 or later (GPL-3.0-or-later). See the `LICENSE` file for the full text.
