/**
 * Drive Sweep — the no-setup version, for Google Apps Script.
 * https://dev270303.github.io/drive-sweep/
 *
 * 1. Run scanDrive. It writes a "Drive Sweep report" spreadsheet to your Drive
 *    listing duplicates, giant old files, old videos, installers, screenshots,
 *    "Copy of" files and empty documents, biggest first.
 * 2. Open the report and tick the rows you want gone.
 * 3. Run trashTicked. Ticked files move to the Drive trash (kept 30 days),
 *    never deleted for good.
 *
 * It reads file names, sizes and dates only, never file contents, and it only
 * looks at files you own.
 */

var DAY = 864e5;
var REPORT_NAME = 'Drive Sweep report';

function scanDrive() {
  var now = Date.now();
  var files = listMyFiles_();
  var rows = [];
  var seen = {};

  function add(reason, f) {
    var key = f.id + '|' + reason;
    if (seen[key]) return;
    seen[key] = true;
    rows.push([false, reason, f.name, +(f.size / 1048576).toFixed(1),
      f.viewed ? new Date(f.viewed) : 'never', new Date(f.modified),
      'https://drive.google.com/file/d/' + f.id + '/view', f.id]);
  }

  // Duplicates: same fingerprint and size. Keep the oldest copy.
  var groups = {};
  files.forEach(function (f) {
    if (f.md5 && f.size > 0) (groups[f.md5 + ':' + f.size] = groups[f.md5 + ':' + f.size] || []).push(f);
  });
  Object.keys(groups).forEach(function (k) {
    var g = groups[k];
    if (g.length < 2) return;
    g.sort(function (a, b) { return a.created - b.created; });
    g.slice(1).forEach(function (f) { add('Duplicate of "' + g[0].name + '"', f); });
  });

  files.forEach(function (f) {
    var last = Math.max(f.viewed || 0, f.modified);
    var ext = (/\.([a-z0-9]{1,5})$/i.exec(f.name) || [, ''])[1].toLowerCase();
    if (f.size >= 100 * 1048576 && last < now - 365 * DAY) add('Giant, not opened in a year', f);
    if (/^video\//.test(f.mime) && last < now - 182 * DAY) add('Old video', f);
    if (/^(exe|msi|dmg|pkg|apk|iso|zip|rar|7z|tar|gz|tgz|bin)$/.test(ext) && f.modified < now - 91 * DAY) add('Installer or archive', f);
    if (/screen ?shot|screen[ _-]?record/i.test(f.name) && f.created < now - 30 * DAY) add('Screenshot', f);
    if (/^copy of /i.test(f.name) || /\s\(\d+\)(\.[a-z0-9]+)?$/i.test(f.name)) add('"Copy of" file', f);
    if (f.size >= 5 * 1048576 && last < now - 730 * DAY) add('Forgotten for 2+ years', f);
    if ((f.size === 0 && !/google-apps/.test(f.mime)) ||
        (/^untitled (document|spreadsheet|presentation|form|drawing)$/i.test(f.name) && f.modified - f.created < 120000)) add('Empty or untitled', f);
  });

  rows.sort(function (a, b) { return b[3] - a[3]; });

  var ss = getReport_();
  var sh = ss.getSheets()[0];
  sh.clear();
  sh.setName('Sweep');
  var total = rows.reduce(function (s, r) { return s + r[3]; }, 0);
  sh.getRange(1, 1, 1, 3).setValues([['Drive Sweep', files.length + ' files scanned, ' + rows.length + ' worth a look',
    'About ' + (total / 1024).toFixed(2) + ' GB could be freed (counting each file once per reason)']]);
  sh.getRange(1, 1).setFontWeight('bold').setFontSize(14);
  sh.getRange(2, 1, 1, 8).setValues([['Trash?', 'Why', 'Name', 'Size (MB)', 'Last opened', 'Last changed', 'Open', 'File id']])
    .setFontWeight('bold').setBackground('#163a2e').setFontColor('#ffffff');
  if (rows.length) {
    sh.getRange(3, 1, rows.length, 8).setValues(rows);
    sh.getRange(3, 1, rows.length, 1).insertCheckboxes();
    sh.getRange(3, 5, rows.length, 2).setNumberFormat('d mmm yyyy');
  }
  sh.setFrozenRows(2);
  sh.setColumnWidth(2, 210); sh.setColumnWidth(3, 340); sh.setColumnWidth(7, 90); sh.hideColumns(8);
  Logger.log('Report ready: ' + ss.getUrl());
  return ss.getUrl();
}

function trashTicked() {
  var ss = getReport_();
  var sh = ss.getSheetByName('Sweep');
  var last = sh.getLastRow();
  if (last < 3) { Logger.log('Nothing to do. Run scanDrive first.'); return; }
  var data = sh.getRange(3, 1, last - 2, 8).getValues();
  var done = {}, moved = 0, failed = 0;
  for (var i = data.length - 1; i >= 0; i--) {
    if (data[i][0] !== true) continue;
    var id = data[i][7];
    if (!done[id]) {
      try { DriveApp.getFileById(id).setTrashed(true); moved++; done[id] = true; }
      catch (e) { failed++; continue; }
    }
    sh.deleteRow(i + 3);
  }
  Logger.log('Moved ' + moved + ' files to the trash' + (failed ? ', ' + failed + ' could not be moved' : '') +
    '. Empty the trash in Drive to get the space back.');
}

function listMyFiles_() {
  var out = [], page = '';
  var q = encodeURIComponent("trashed = false and 'me' in owners and mimeType != 'application/vnd.google-apps.folder'");
  var fields = encodeURIComponent('nextPageToken,files(id,name,mimeType,size,quotaBytesUsed,md5Checksum,createdTime,modifiedTime,viewedByMeTime)');
  do {
    var res = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files?pageSize=1000&q=' + q + '&fields=' + fields +
      (page ? '&pageToken=' + page : ''), { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } });
    var j = JSON.parse(res.getContentText());
    (j.files || []).forEach(function (f) {
      out.push({ id: f.id, name: f.name, mime: f.mimeType || '', size: +(f.quotaBytesUsed || f.size || 0), md5: f.md5Checksum || '',
        created: Date.parse(f.createdTime), modified: Date.parse(f.modifiedTime), viewed: f.viewedByMeTime ? Date.parse(f.viewedByMeTime) : 0 });
    });
    page = j.nextPageToken;
  } while (page);
  return out;
}

function getReport_() {
  var it = DriveApp.getFilesByName(REPORT_NAME);
  while (it.hasNext()) {
    var f = it.next();
    if (f.getMimeType() === MimeType.GOOGLE_SHEETS && !f.isTrashed()) return SpreadsheetApp.openById(f.getId());
  }
  return SpreadsheetApp.create(REPORT_NAME);
}
