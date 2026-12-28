
# Disk Viewer

## Version 2026.12.28

### New Features
- The plugin comes in Chinese (Simplified and Traditional), Portuguese (Brazil and Portugal), Russian and Swedish too. As with the other languages, it follows the one set in Unraid.

### Fixed
- Tool page on a phone: the lists of the status bar ran off the left edge of the screen. The bar stays on the right now and its lists fit in the page.
- Dashboard tile: the text of a failed spin went away early when the tile refreshed in the meantime. It stays for its three seconds now.
- Tool page: the text of a failed spin showed in the top left corner of the window when the table refreshed right after the click. It shows next to the disk now.

## Version 2026.12.27

### New Features
- The plugin follows the language set in Unraid. German, Greek, French, Italian and Spanish are included next to English, and any other language shows the English texts. Names of disks and pools, units and SMART terms stay as they are.

### Fixed
- A disk without a mounted filesystem, for example one that Unraid calls unmountable, was shown as completely used at 0%, and its whole size was added to the free space of the ARRAY row. It shows only its size now and is left out of the total.
- Used space is the figure of Unraid's Main page now. On btrfs it included space that is neither used nor free. The percentage of a btrfs pool follows Unraid's Dashboard, which makes a difference for pools with disks of unequal size.
- With two pools of several disks, the lists of the status bar and the header icon wrote "Device 1" for both. The name of the pool is in front now, and the used space of a pool is listed once.
- Spin buttons: a click could reach another disk when a label matched the name the plugin had given to a second device, or when a disk was swapped a few seconds earlier. The disk is now checked by name and id at the moment of the click, and if it is not the same one nothing happens and the row says so.
- Spinning the whole POOL group up or down said nothing when a disk failed. A message now names the disks that did. On the Tool page the group button also skipped a disk that had woken up since the last full refresh.
- On the Dashboard tile the text of a failed spin went away as soon as the pointer moved. It stays for three seconds.
- Tool page: when a disk that is awake stopped giving SMART readings, the old ones stayed green with no sign of their age. After a day they turn plain, and the date they were taken is under the verdict.
- Tool page: when the first load failed the page stayed empty until a reload. It tries again by itself now. A request that never gets an answer no longer stops the refresh, and an open page takes over changed settings with its next refresh.
- The header icon kept its colours when the server stopped answering. It turns grey now and its tooltip writes "No response since" and the time. It could also show a state up to two minutes old: that is 30 seconds now, and a change in the settings counts at once.
- Errors of the disks of a pool: Unraid's own count and the counters of the pool are added up, as on Unraid's Main page. Before, they read 0 when the pool gave no answer, and on ZFS pools that list their disks by id.
- The stored SMART readings of a disk could pass to another one that took its drive letter without a reboot.
- Tool page: "Next scrub" could take a pool from the path of a log file or from a comment in a script, and it missed a pool name in quotes. A schedule that was added or changed shows right away.
- "Not installed" next to the device count included disks of a group that is hidden.
- A disk that is not installed or missing had a lit bolt in front of its name, as if it was spinning. It has none now. It also kept the total row of its group at "idle" while all the other disks were asleep; the row says "sleep" now.
- Near a limit the colour of a disk, the colour of the total and the lists could disagree: at 89.9% with a limit of 90 the disk was red, the total amber and the list wrote 89%. They all go by the percentage rounded to a whole number now, as on Unraid's Dashboard. The total of a pool with several disks also follows the limits set on the pool's own page.
- I/O %: after a pause of more than five minutes the first number shown was the one from before the pause. It stays empty now until there is a new one. Unassigned devices had no I/O % at all; they show it like the other disks now.
- An NVMe drive whose controller does not answer had no temperature limits, so it never turned amber or red, however hot it was. It follows the SSD limits of Unraid's Disk Settings now.
- The arrow of a total row could point to reading while the group was writing more. It compares all that the disks read with all that they write.
- When the schedule of the background SMART job could not be written to the flash drive, the installation still ended as if all was well. Its last lines say so now, and the reason is in the system log.
- The text in the tooltip of the header icon ran out of its box when a line was long, for example with a missing disk and a device with a long name in the same list. The box grows with the text now.
- Settings: in a window that was not wide enough for one line, the note under Allow spin actions was split into two columns. It wraps like any other text now.
- Settings: on a phone the arrow of a section heading sat on top of the label next to it. The label leaves room for it now.
- Settings: the small grey texts were too pale to read, most of all in the white and azure themes: the descriptions next to the fields, the words Disabled and Hide, the sizes and ids of the devices, the small print of the Credits box. They stand out from the background now in all four themes. So do the label of the Apply button, the message after a failed save, the note about the header indicator and, in the gray theme, the values of the drop-down lists.
- Settings: in the Credits box and in the notice after Reset to Defaults the label of the OK button disappeared under the pointer in the azure theme, and the button turned black in the gray theme. It keeps its colours now, in a darker orange that makes the white label easier to read.
- Settings: the Apply, Reset to Defaults, Done and Rescan buttons lost their own background under the pointer in the azure and gray themes, and Apply and Rescan turned into a grey box while they were working. They look as in the other themes now.
- Settings: while the custom percentages of Space severity highlighting are locked, their numbers nearly disappeared in the azure and gray themes. They look as in the other themes now.
- While parity was being built or a disk was being rebuilt, the disk had a red thumb and the lists of the status bar and the header icon wrote FAILED for it. Unraid marks such a disk with a yellow ball, so the thumb is amber now and the lists write WARNING.
- Dashboard tile: the TEMP and H headings left out the parity disks. They take the colour of the worst disk now, parity included, as on the Tool page.
- The background job that reads SMART every 15 minutes left out unassigned devices and an internal boot pool that were shown on the Tool page only. It reads them too now.
- Tool page: unassigned NVMe drives had no power draw under the temperature. They show it like the assigned ones now, when "Enable NVME power monitoring" is on in Unraid's Disk Settings.
- Dashboard tile: with the keyboard, the up arrow on the handle under the list did nothing. It makes the list shorter now.
- Tool page: with btrfs or ZFS on every disk of the array, the ARRAY row wrote "no scrub" and "no schedule". The array has no scrub of its own, so it reads n/a now.
- Dashboard tile and Tool page: the column headings, the words sleep, idle and n/a, the name of a missing disk and, on the tile, the group headings and the device count were too pale to read, most of all in the white and azure themes. They stand out from the background now in all four themes, and a sleeping disk still looks paler than one that is awake.
- Dashboard tile and Tool page: the green values, the blue I/O % and file system labels, the gears and the small icons are easier to see too. In the white and azure themes the green and amber icons are darker, and in the gray theme the icons of the totals and of NVMe drives no longer fade into the tile.
- Dashboard tile and Tool page: in the azure and gray themes the spin buttons took the grey of Unraid's own buttons under the pointer, and turned into a grey box while a disk was spinning up or down. They look as in the other themes now: red or green under the pointer, faded while they wait.

### Improvements
- The settings page has a Forum Thread link at the bottom, between Guide and Credits. It opens the plugin's thread in the Unraid forum. The Credits box has it too, together with a Guide link.

## Version 2026.12.05

### Fixed
- The Dashboard tile did not adapt to the space it had. It kept a width of about 607 px: on a phone it ran off the screen, on tablets and narrow windows it took space from the tiles next to it, and with the Neoraid theme its right-hand columns were cut off. It now takes the width Unraid gives it and shows the columns that fit. Speed goes first, then FS, then Temp, and last Free and Health. Where the tile already had enough room it looks the same as before.
- After a reboot the Tool page could show a disk with the stored SMART readings of another disk. The readings were kept by drive letter (sdb, sdc...), and letters can change between boots. A sleeping disk kept the wrong values until it woke up. The readings now follow the disk itself.
- On touch screens the icon of the spin button was drawn squeezed. It keeps its shape now.
- Errors of btrfs and ZFS pools could be missed: on the devices of a pool after the first one, on ZFS pools with a single disk, on encrypted pools and on the internal boot pool. Counts written as 3.33K were dropped too. They all show now.
- Unassigned devices: two disks of the same model without a label counted as one, so the spin button always reached the first and their speeds shared a row. Each one has its own name now. The spin button sends the name Unraid uses for the device, and the state, temperature and error count come from Unraid instead of the mount state.
- The Speed column showed wrong figures when two pages asked at the same time, for example the Dashboard and the Tool page, and could jump to half or double the real speed with a single page open.
- The Tool page followed the widget's settings for the spin button and for Device visibility instead of its own.
- On the Tool page the status badges and the device count under the title were not updated by the automatic refresh.
- A Dashboard tile closed with its X kept asking the server for data every 2 seconds. It stops now and starts again when the tile is restored.
- The header button left an empty gap in the header for 2 seconds on every page, also with the indicator switched off.
- With the Tool tab in charge of the header indicator, the indicator was still built with the widget's choice of sections and hidden devices.
- Every boot rewrote the settings file on the flash drive although nothing had changed. It is left alone now.
- After an update the package of the previous version stayed on the flash drive. It is removed now.
- Installing the plugin could hand four system folders (/usr, /usr/local, /usr/local/emhttp, /usr/local/emhttp/plugins) to a user that does not exist on the server. They belong to root again.
- On servers without user shares every array start left a waiting task behind, and the header indicator and the SMART readings were not prepared at start.
- Settings: the custom warning and critical percentages for used space went back to 70 and 90 after an Apply made in another mode. They are kept now.
- Settings: Apply did nothing, and said nothing, when a number in a closed section or in the other tab was out of range. The page now opens the section and points at the field, and a value in the other tab no longer holds an Apply back.
- Settings: a warning percentage above the critical one was saved as typed, while the pages used a different pair. The page now asks for a critical value above the warning.
- Settings: reloading the page after Apply sent the form again.
- Settings: in the white and azure themes the title of the notice after Reset to Defaults was white on white.
- Settings: after an update the page could keep its old look until the browser cache was cleared.
- Settings: in the white theme the links at the bottom of the page were pale against the background. They are darker now.
- Settings: the hint of Space severity highlighting on the Widget tab named Unraid's Display Settings. The limits are in Disk Settings.
- A device label with characters that are not valid text left the tile and the Tool page empty. Such characters now show as a replacement mark.
- Labels of unassigned devices with non-Latin letters, quotes or a dollar sign were shown as codes like \xce\x94. They read as written now.
- The ARRAY total in the Size column was cut off ("43.99..."). Sizes are rounded to fit the column and the exact figure is in a tooltip.
- With the large font the Free column lost its unit.
- Summary rows showed a dash for the speed for a few seconds after traffic stopped. They show idle or sleep right away.
- When the server stopped answering, the tile and the Tool page kept the old figures with no sign of it. They now write "No response since" and the time next to the device count, until data comes in again.
- Tool page: a spin up or spin down that failed was not reported.
- Tool page: in the azure and gray themes the table needed a sideways scroll on a 1920 px wide screen.
- Tool page: "Last scrub" of a ZFS pool could show the date of a resilver. A scrub that is running shows its start date.
- Tool page: with a date format that writes the month in full, "Last scrub" was cut off. The month is shortened, and the date is also in a tooltip.
- Tool page: the rows of unassigned devices were not striped like the ones on the tile.
- The gear of the boot device opened the generic device page. It opens the boot device page of Unraid now.
- The header indicator tooltip wrote FAILED for a disk that is not installed. It writes NOT INSTALLED or MISSING, and DISABLED for a disabled disk.
- Encrypted pools had no RAID label, no Last scrub, Next scrub or Frag, and their FS badge read "luks:btrfs".
- With five or more pages open at once the Activity bars stopped following the disks.
- Devices on eMMC or SD storage had no Activity bar.
- The verdict "Check cable" stayed for good once the CRC count passed 100, also after the cable was replaced. It goes away when you acknowledge the SMART warning of the disk in Unraid.
- Tool page: an internal boot pool showed no Last scrub, and on ZFS no Frag. With some pool names it showed no Next scrub either.
- Tool page: "Next scrub" counted in blocks of 24 hours, so a scrub due later the same day read "tomorrow" and others could be a day off. It follows the calendar now, with "today" for the same day.
- The scroll hint of the Dashboard tile stayed dark on the white and azure themes. It follows the theme now.
- Amber and red figures were hard to read in places, mostly in the white and azure themes and for the used percentage on the Tool page. Their text is now darker in the light themes and, where it was needed, slightly lighter in the dark ones. The bars and the row colours are as they were.
- The Dashboard tile could show an empty list below its header: while the server was slow with its first answer after the page loaded, and after you expanded a collapsed tile or put a closed tile back, until the next refresh. The rows are now there as soon as the tile is on screen. After a window resize the list also ends on a full row right away.
- The USB flash drive of the boot device was asked for SMART data once a minute while the Tool page was open, and every 15 minutes in the background. It has none, so it is no longer asked. Any other drive that is awake and gives no SMART data is asked again after 15 minutes instead of one.

### New Features
- Space severity highlighting has a new choice, Custom free space (GB). The data disks of the array turn amber and red by the free space they have left, whatever their size: under 150 GB and under 75 GB, or the two limits you set. The Free value takes the colour too, and the status bar and the header icon list such a disk as "64 GB free". Pools, unassigned devices and the boot device keep Unraid's percentages. The Widget and the Tool tab each have their own setting. The choice "Custom thresholds" now reads "Custom thresholds (%)".

### Improvements
- Much lighter on the server. The 2-second speed refresh no longer runs any disk tool. Pool status is read at most every 30 seconds, and pages stop refreshing while their browser tab is hidden.
- The Health thumb now shows the SMART state the way Unraid's own Dashboard does: the health check of the drive, the attributes Unraid monitors, and what you acknowledged in Unraid. A disk that Unraid marks as disabled or emulated stays flagged.
- "Inherit" limits for temperature and used space behave exactly like Unraid's: 0 switches a limit off, the limits of a single disk apply one by one, a temperature equal to the limit does not warn, and NVMe drives use the limits of their controller.
- Hover a temperature, on the widget or the Tool page, to see the warning and critical limits that apply to that disk and where each one comes from: set on the disk, reported by the drive's controller, or Unraid's defaults.
- The header indicator belongs to the Widget tab unless the Disk Viewer tile is closed on the Dashboard. Then the Tool tab takes over. It no longer changes hands by itself after 48 hours without a Dashboard visit.
- NVMe power draw is shown on the Tool page only. The widget never showed it and no longer asks the drives for it.
- SMART on the Tool page uses the controller type set in Unraid, per disk or as the default in Disk Settings, for drives behind RAID controllers and USB bridges that need one.
- With the Neoraid theme the tile header lines up with the other Dashboard tiles, and the Settings page takes its light or dark colours from the page it is shown in.
- Apply writes the settings file to the flash drive only when a setting changed.
- The security check of the spin button is stricter.
- The schedule file of the plugin on the flash drive is replaced in one step, so it cannot be left half written.
- The settings page has a Guide link at the bottom, between Support and Credits. It opens the plugin's guide on GitHub.

## Version 2026.10.17

### Fixed
- Seagate drives showed no Age on the Tool page. smartctl prints their power-on hours as "23266 (48 159 0)" and the parser expected a bare number at the end of the line. Drives that print the hours as "30447h+18m+42.213s" are covered too. Thanks to nielsdraaisma for tracking this down (PR #4).
- The Tool page showed "sleep" in the SMART columns of every disk that happened to be asleep, and kept showing it, because SMART was only read while the Tool page was open. A background task now reads SMART from the disks that are awake every 15 minutes, never spinning one up, so Age, Written, Realloc, Pending, CRC, Link and Verdict stay filled while a disk sleeps. Temperature still shows sleep, a stored reading would be wrong.
- A plugin update no longer throws away the stored SMART readings.
- A disk that had just woken up could show n/a in the SMART columns for up to 15 minutes, because a read that found it asleep was not retried before then. Once the disk is up it is retried within a minute.
- The Written column treated every drive's lifetime-writes attribute as 512-byte sectors. Intel, Kioxia, Kingston, SanDisk and similar SSDs count in 32 MiB or GiB units and showed a tiny wrong figure, and Crucial and Micron drives, which report it under another attribute, showed n/a. Each known format now gets its unit, and an unknown one stays n/a.

### Improvements
- The Speed arrows now follow the disk: a red arrow pointing down is data written to the disk, a green arrow pointing up is data read from it. They used to point the other way round.
- The SMART cache lives in RAM and is copied to the flash drive only when the array stops or a disk is read for the first time, instead of on every change.

## Version 2026.10.14

### Fixed
- On the widget, a disk that is not installed lost its name: the "NOT INSTALLED or MISSING" label pushed the name out of the Disk column and ran over the FS badge. The name and the FS badge now stay where they are on every row, and the label sits in the empty space to their right.
- On the Tool page a disk that is not installed now shows its FS badge too, with the label in the same place as on the widget.

## Version 2026.08.13

### Fixed
- On Unraid 7.3 with a shared internal boot pool, the data partition did not show up. The plugin hid anything sitting on the same disk as the boot partition. It now follows Unraid and hides it only when the whole disk is dedicated to boot.
- Several settings descriptions did not match what the plugin actually does.
- The status bar on the Tool page looked flat next to the one on the widget.

### Improvements
- The SMART symbol in the status bar is now a thumbs down that stays off while every disk is healthy, and lights up with the number of affected disks. Hover it for the list.

## Version 2026.08.10

### Fixed
- Reduced writes to the USB flash drive.
- Settings were lost on every update. Everything on the Tool tab, plus font size, hidden devices and the space thresholds, went back to default. Your settings now survive an update, and uninstalling leaves them alone.
- On the white and azure themes several tooltips showed dark text on a dark background and could not be read. The identification tooltip, the section warnings and the credits links are all readable now.
- The widget forced its dashboard column wider than the other two. It now takes the same width, and both the widget and the Tool page adapt to the space they actually have instead of the size of the browser window.
- The Speed column flickered between the speed and idle on disks that work in bursts, so you could not read the values. It now holds the last reading for a few seconds.
- The boot device showed no filesystem on the widget. An internal boot pool that Unraid reports without a filesystem type now reads it from the mounted pool.
- Firefox drew its own up and down arrows inside the number fields in settings.
- A disk label containing HTML could break the dashboard page.

### New Features
- A status bar under the header buttons, on the widget and on the Tool page. Four symbols for errors, temperature, SMART and used space sit there dimmed while everything is fine, and light up with a disk count when something crosses a threshold. Hover one for the list of disks. This replaces the small icons that used to sit next to each section header.
- The FS badge now has its own column and covers pool disks and the boot device too.

### Improvements
- The USED and Speed columns now share the width evenly. USED used to take all the spare room.
- The USED bar fades from light to full colour, so how full a disk is reads faster.
- Disk activity is on by default on the widget.
- The read and write arrows in the Speed column are easier to see, and the icons in the Unraid header are sharper.
- Settings page: shorter labels and notes that match the rest of the suite.

## Version 2026.07.25

### Fixed
- Removed four dead `::-moz-focus-inner` rules that current Firefox no longer supports. They were logging warnings in the browser console on every dashboard load. No visual change: the pseudo-element they targeted is not rendered any more.

## Version 2026.07.21

### Fixed
- Support links now point to GitHub Issues, and the README wording was tightened

## Version 2026.07.09

### Fixed
- The browser now always loads the current version of the plugin's files after an update. They previously had no version tag, so a browser could keep serving old cached copies of the dashboard and Tool page code even after the plugin was updated, which made fixes look like they had not applied. A normal page reload after updating is now enough.
- Spin up and down failed with a "bad csrf token" message on both the widget and the Tool page, on individual disks and the bulk buttons. Recent Unraid versions validate the security token themselves and then strip it from the request, both from the form body and from headers, before the plugin sees it, so the plugin's own check found nothing and refused. The token now also travels under a second field name that Unraid leaves untouched, satisfying both checks. The plugin additionally keeps the token fresh on every update and retries once automatically if it is ever rejected.

## Version 2026.07.08

### Fixed
- On systems set to Fahrenheit, the Tool page showed the temperature in Celsius with an F after it, so a 38C disk read as 38F. It now converts correctly. The widget and header badge were already right.
- The health dot in each section header of the widget was always red. It now shows amber for SMART warnings and red only for a real fault.
- A pool whose scrub schedule you had turned off could still show a next scrub date on the Tool page. It now follows Unraid's current schedule, so a disabled pool shows no schedule. Note: if Unraid left the old job behind in its own crontab, the scrub can still run until you rebuild cron or reboot.
- On the Tool page, scrolling sideways to reach the far columns no longer jumps back to the start every time the page refreshes.
- Cleared a harmless PHP warning from the log when spinning a disk up or down from the Tool page.

### New Features
- The dashboard widget can now show disk activity in the Speed column, like the Tool page does. Each busy disk shows its i/o as a percentage next to the read/write speed, with a small bar: blue for SSD and NVMe, green through amber to red for hard drives as they get busier. It reads the kernel's counters, so it never wakes a sleeping disk. Off by default, turn it on under the Widget tab in settings.
- Two new columns on the Tool page. Link shows each drive's current interface speed against its maximum, so a SATA disk stuck at 1.5 Gb/s on a 6 Gb/s port, or an NVMe drive running below its PCIe speed, is easy to spot. That is often what sits behind CRC errors and corruption. Written shows total lifetime writes for drives that report it. Both use SMART data the plugin already collects, so there is no extra disk access.

### Improvements
- The Tool page now fits a 1920-wide screen without a sideways scrollbar. The Speed column was made narrower, and NVMe power draw now sits under the temperature on a small second line instead of beside it.
- The Link column spells out the unit, for example S 6 Gb/s instead of a bare 6.0.
- New icon for NVMe drives that reads better at small sizes.

## Version 2026.06.26

### Fixed
- Disk name labels could appear invisible on the white and azure themes, and on systems where the dashboard theme had never been explicitly chosen. The plugin now follows Unraid's active theme reliably and also confirms light or dark from the page itself, so the disk names always show.
- On the gray theme the widget and Tool page now use Unraid's slate-blue surface colours for the sticky column header and the cache and pool row striping, instead of a flat neutral grey that clashed with the dashboard.
- On the Tool settings page the header indicator options no longer unlock by mistake on a fresh install or right after a reboot, before the dashboard has been opened. The dashboard widget is treated as present until it is genuinely removed, so the options stay managed by the widget as intended.

### New Features
- The Tool page now shows how busy each disk is, not just how fast. The Speed column, renamed Speed r/w - i/o, shows each active disk's i/o as a percentage next to its read/write speed, with a bar. SSD and NVMe drives show it in blue, spinning drives go from green to amber to red as they get busier, at thresholds you can set. It reads the kernel's activity counters, so it never wakes a sleeping disk, and updates live with the speed. Idle and sleeping disks read idle or sleep. On by default; switch it off under the Tool tab.

## Version 2026.06.24

### Fixed
- The internal boot pool is now detected correctly on Unraid 7.3. On a server that boots from an internal pool instead of a USB stick, the pool now appears once under Boot Device with its real size, usage and member drives, and the tiny bootable partition Unraid keeps on those same drives is no longer shown as a separate 1 MB pool or listed twice.
- The widget now keeps the height you set after a reboot or a fresh login, not only for the current browser session.

### New Features
- You can now hide individual unassigned devices and single-disk pools from the disk list, with a separate list for the widget and for the Tool page, so you can hide something on one without touching the other. Handy for clutter like built-in card readers that always read 0 B. Devices are matched by their stable id, so they stay hidden across reboots and reconnects, and your array, parity, pool members and boot device are never on the list. A Rescan button picks up anything you just plugged in.

### Improvements
- NVMe drives now show a chip icon and no longer have a spin control, since they don't spin down. SATA SSDs and hard drives keep the bolt.
- The Tool page section headings now match the widget, showing the disk count and RAID profile next to the name.
- On the Tool page, the Realloc, Pending and CRC headings turn amber or red when a disk in that column needs attention, the same as the Temp heading.
- Unassigned devices now start hidden on a fresh install and after Reset to Defaults, like the Boot Device section. Settings you have already saved are not touched.

## Version 2026.06.19

### Fixed
- The settings gear has been removed from the summary rows (Array, Cache, Pool and Boot). Those rows are totals, not a single disk, so the gear only opened a blank settings page. The gear stays on the real disk rows.

### New Features
- NVMe drives now show their power draw in watts next to the temperature on the Tool page, the same as Unraid's own display. It follows Unraid's "Enable NVME power monitoring" setting under Settings, Disk Settings, and drives that report no draw stay blank.
- The Boot Device section now also covers a dedicated internal boot pool, whether a single drive or a RAID pool, not just the USB flash drive. The Boot device Display setting still controls whether it appears, separately for the widget and the Tool page.

### Improvements
- On the widget, the disk columns now match the Tool page: cells that do not apply to a row stay blank instead of showing a dash (for example free and used space on parity and pool member rows), and a disk with no activity reads "idle" or "sleep" in the Speed and Temperature columns instead of a dash.
- The Used column title on the widget is now centred over its column, like the Tool page.
- Hovering a disk name, or the temperature, error and health icons, no longer shows a question-mark cursor, and the divider line inside those tooltips has been removed.

## Version 2026.06.16

### Fixed
- A pool scrub scheduled in Unraid is now detected, so the Tool page shows the next scrub time instead of always reading "no schedule". This covers both ZFS and BTRFS pool scrubs.
- Empty array slots are no longer shown as phantom rows. Unraid keeps a placeholder entry for every configured array position and the unused ones were appearing as blank rows. A disk that is assigned but currently missing still appears, since that is a real warning worth seeing.
- A configured array or pool disk whose drive is missing (disconnected or removed) is now shown as "NOT INSTALLED or MISSING": the name is dimmed with a label beside it, spaced clearly from the name, and every column is blank instead of an empty 0 percent row, and its spin control shows no tooltip since there is no drive to spin. This covers missing parity, data and pool disks, and can be turned off separately for the widget and the Tool page under Settings, Display.

### New Features
- The Unraid boot (flash) drive is now shown as its own Boot Device section after the unassigned devices, on both the widget and the Tool page. It cannot be spun up or down from the bolt, and a new Boot device Display setting (separate for each, on by default) controls whether it appears.
- Hovering a disk name now shows a tooltip with the drive's identification (model, serial and device node), like the Main page Identification column. It works on both the widget and the Tool page, for array, pool and unassigned disks, and can be turned on or off separately for each under Settings, Display.
- NVMe drives now show their wear level, the percentage of rated life used, next to the health icon in the Tool page Health column, coloured green, amber or red as it rises. Drives that do not report it stay blank.

### Improvements
- The Reallocated, Pending and CRC columns on the Tool page are now colour-coded green, amber or red, so a healthy zero stands out from a count worth watching.
- The Age column now shows the drive's age in years next to its total power-on hours, on a single line.
- Pool and array totals rows are cleaner: columns that apply only to a single disk are left blank instead of showing "n/a", and pool-level values such as scrub and fragmentation show once on the summary row instead of on every member.
- On the Tool page, array disks and multi-disk pool members now carry the same subtle row highlight as on the widget, making them easy to tell apart from the totals row.
- The spin tooltip on the bolt now starts at the bolt and extends to the right, on both the widget and the Tool page, instead of being centred over the bolt.
- The header icon's tooltip is now sized to its contents with aligned columns, and grows as needed so a disk's error count is never cut off.

## Version 2026.06.08

### Fixed
- The Used and Free columns now always show two decimals, and the used percentage shows two decimals too, so drives with close usage stay distinct.
- Multi-device pools (cache and other RAID pools) now report the pool's real usable size, free and used, the same figures as the official Main page, instead of adding the member disks together. Mirror and raidz pools that previously read roughly double are now correct, and pool member rows show each disk's own size.
- Font size now has three steps (Small, Default, Large) on both the widget and the Tool page, so you can fine-tune the disk-row text.
- Unassigned drives are now detected directly from the system instead of relying on the Unassigned Devices plugin's own files, so they appear on every version of that plugin and even unformatted or empty drives now show up.

## Version 2026.06.05

### Fixed
- Unassigned drives show up again on the newest Unassigned Devices plugin, which changed how it stores its device list.
- The header badge now pulses only when a disk runs well over its critical temperature, matching the widget, instead of flashing on any critical reading.
- Tool settings are now fully independent from the Widget: a Tool option left at its default no longer follows the Widget value.

### New Features
- Header click action now includes "Open Tool", so the top-bar icon can jump straight to the Disk Viewer page.

### Improvements
- Unassigned drives now show real temperature and SMART health when the drive reports it.
- Unassigned drives now show their live read/write speed.
- Last scrub now follows your Unraid date format from Settings > Date and Time.
- Tool page Small font size is now only slightly smaller, so it stays comfortable to read.
- Widget font size options are now Default (compact) and Large.

## Version 2026.06.02

### Fixed
- Disk sizes now match the Unraid Main page (a 2 TB drive reads as 2 TB).
- Disk Viewer page column headers now stay pinned while scrolling.
- Live read/write speed updates again on its own fast cadence.
- Used column and decimal percentage now display correctly right after a fresh install.
- Empty Parity 2 slot no longer appears on single-parity arrays.

### New Features
- Disk Viewer page: a new full-page view under Tools > Disk Viewer with a wide table of every disk, including detailed SMART, temperature, capacity, scrub and health columns.
- Separate Widget and Tool settings: Settings now has Widget and Tool tabs, each configured independently with its own Apply and Reset.
- USED column now shows the used bytes next to the percentage, with optional one-decimal precision.
- Section header indicators: small icons next to ARRAY, CACHE, RAID and POOL show how many disks have errors, high temperature, or bad health, with a tooltip listing them.
- Font size option to shrink the disk rows and fit more on screen.

### Improvements
- Critical temperatures now stand out: a separate red indicator sits next to the amber one and pulses when a disk runs well over its limit, in both the widget and the header badge.
- Used bytes and one-decimal percentage are now shown by default.
- Refreshed zebra striping for a cleaner look across all themes.

## Version 2026.05.28

### Fixed
- Pool disk errors are now actually detected and flagged.
- SSD and NVMe drives use their own temperature thresholds instead of the HDD ones.
- Per-disk temperature overrides set in Unraid SMART settings are honoured.
- Failed or disabled array disks are now flagged as critical.
- Unassigned drives are visible by default.
- Header click action setting now works.
- Array data disks show their correct capacity.
- Parity disks now show their I/O activity, and aggregate rows show real totals.
- Hover tooltip works reliably across all themes.
- Filesystem badge stays readable on light themes.

### New Features
- Hover the header icon to see exactly which disks have issues and why.
- Warning triangle next to a section header when any disk in that group has errors.
- RAID type shown in section headers (RAID 6, BTRFS RAID 1, ZFS Mirror, and so on).
- Click action setting for the header icon: Open Main, Dashboard, or Settings.
- New toggles: highlight pool disks by used %, show filesystem badge, show disk errors.
- Per-disk free-space overrides honoured (set from the Main page).

### Improvements
- ARRAY section redesigned: parity, data disks, and aggregate row.
- CACHE section now shows the pools actually used as cache, not just the one named "cache".
- Multi-disk pool members shown as DEVICE 1, 2, ... with the totals on the summary row.
- Cleaner zebra striping in combined sections.
- Default refresh interval is now 20 seconds.
- Show Unassigned defaults to off.
- Hover tooltip colours match your active Unraid theme.
- Bigger, clearer speed arrows without bouncing the row height.

## Version 2026.05.21

### Feature additions
- Space Severity Highlighting: New dropdown in Display with three modes (Inherit, Custom, Disabled).
- Temperature Unit Awareness: Plugin now follows Unraid's global Temperature Unit setting (°C / °F) automatically.

### Improvements
- Wider Settings Panel
- Refreshed Credits Modal


## Version 2026.05.08

### First release
- Dashboard Widget: Monitor every disk on your Unraid server in real-time from the dashboard
- Section Organisation: Disks grouped under ARRAY, CACHE, POOLS, and UNASSIGNED with independent show/hide toggles
- At-a-Glance Stats: Capacity, free space, used percentage, temperature, current read/write speed, and SMART health per disk
- Drag-to-Resize: Footer handle to reveal more rows or shrink the widget back down without leaving the dashboard
- Manual Spin Control: Per-disk bolt button to spin up or spin down on demand, with bulk controls at section headers for groups
- Spindown Respect: Skips waking disks to read temperature or SMART when they are asleep, configurable
- Header Bar Indicator: Thumb-up icon in the WebGUI top bar showing worst current state across all disks, click-action configurable
- Severity Highlighting: Used percentage and temperature colour-shift to warning or critical based on Unraid's native Display thresholds
- Auto Refresh: Configurable polling interval from 5 to 300 seconds for live disk state updates
- Theme-Aware: Inherits the active Unraid theme (black, white, azure, gray) without override hacks
- Mobile Responsive: Works on all screen sizes including the Unraid 7.2+ responsive WebGUI
- Performance Friendly: Per-request memoisation, request-frame-throttled drag, CSS containment on the tile, lightweight polling
- Settings Page: Standalone settings at Settings > Disk Viewer Settings with browser-native form submission for instant Apply