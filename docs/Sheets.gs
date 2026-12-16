// Assign SHEET_ID and EXPORT_KEY in Project Settings > Script properties.
// Use a dedicated spreadsheet. The first column holds the Instagram-scoped ID.
function doPost(e) {
  const settings = PropertiesService.getScriptProperties()
  const key = settings.getProperty('EXPORT_KEY')
  const input = JSON.parse(e.postData.contents)
  if (!key || key.length < 20 || input.key !== key || !Array.isArray(input.rows) || input.rows.length > 500)
    return ContentService.createTextOutput('Denied')
  const lock = LockService.getScriptLock()
  lock.waitLock(10000)
  try {
    const book = SpreadsheetApp.openById(settings.getProperty('SHEET_ID'))
    const sheet = book.getSheetByName('DropDM') || book.getSheetByName('OpenDM') || book.insertSheet('DropDM')
    if (!sheet.getLastRow()) sheet.appendRow(['ID','Username','Tags','Fields','Email','Consent UTC'])
    const count = sheet.getLastRow() - 1
    const rows = count ? sheet.getRange(2,1,count,6).getDisplayValues() : []
    const byId = new Map(rows.map((row,i) => [row[0],i]))
    const safe = value => {
      const s = String(value == null ? '' : value)
      return /^\s*[=+@\-]/.test(s) ? "'" + s : s
    }
    for (const item of input.rows) {
      if (!/^\d{1,40}$/.test(item.user_id)) continue
      const row = [item.user_id,item.username,item.tags,item.fields,item.email,
        item.consent_at ? new Date(item.consent_at * 1000).toISOString() : ''].map(safe)
      if (byId.has(item.user_id)) rows[byId.get(item.user_id)] = row
      else { byId.set(item.user_id,rows.length); rows.push(row) }
    }
    if (rows.length) {
      const extra = rows.length + 1 - sheet.getMaxRows()
      if (extra > 0) sheet.insertRowsAfter(sheet.getMaxRows(),extra)
      const range = sheet.getRange(2,1,rows.length,6)
      range.setNumberFormat('@')
      range.setValues(rows.map(row => row.map(safe)))
      SpreadsheetApp.flush()
    }
    return ContentService.createTextOutput('OK')
  } finally {
    lock.releaseLock()
  }
}
