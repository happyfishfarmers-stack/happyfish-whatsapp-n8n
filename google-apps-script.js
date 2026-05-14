/**
 * HappyFish Farmers — Optional Google Apps Script
 *
 * Purpose: When a row in "HappyFish Bookings" is set to Status = "Pending",
 * send the customer a WhatsApp confirmation via WAHA.
 *
 * SETUP (Google Sheets):
 * 1. Extensions → Apps Script → paste this file.
 * 2. Project Settings → Script Properties → add:
 *    - WAHA_BASE_URL   (e.g. https://your-waha-host.example.com)
 *    - WAHA_API_KEY    (same as WAHA_API_KEY in your .env)
 *    - WAHA_SESSION    (default: default)
 * 3. Ensure your sheet has columns including: Customer Phone, Name, Service, Date, Status
 * 4. Install trigger: Edit → Current project's triggers → Add trigger
 *    - Function: onEdit
 *    - Event source: From spreadsheet
 *    - Event type: On edit
 *
 * SECURITY: Do not hardcode API keys in source — use Script Properties only.
 *
 * NOTE: This runs in Google's cloud, so WAHA must be reachable from the public internet
 * (not localhost). Prefer doing confirmations from n8n instead if WAHA is private.
 */

function onEdit(e) {
  try {
    var sheet = e.range.getSheet();
    if (sheet.getName() !== 'HappyFish Bookings') return;

    var row = e.range.getRow();
    if (row < 2) return; // header

    var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    var col = function (name) {
      var i = headers.indexOf(name);
      return i === -1 ? -1 : i + 1;
    };

    var cStatus = col('Status');
    var cPhone = col('Customer Phone');
    var cName = col('Name');
    var cService = col('Service');
    var cDate = col('Date');
    if (cStatus < 1 || cPhone < 1) return;

    var statusCell = sheet.getRange(row, cStatus);
    if (statusCell.getValue() !== 'Pending') return;

    // Avoid duplicate sends: use column "ScriptSent" (add if missing)
    var cSent = col('ScriptSent');
    if (cSent > 0 && sheet.getRange(row, cSent).getValue() === 'yes') return;

    var phone = String(sheet.getRange(row, cPhone).getValue() || '').replace(/@c\.us|@s\.whatsapp\.net/gi, '').replace(/\D/g, '');
    if (!phone) return;
    var chatId = phone + '@c.us';

    var name = cName > 0 ? sheet.getRange(row, cName).getValue() : '';
    var service = cService > 0 ? sheet.getRange(row, cService).getValue() : '';
    var when = cDate > 0 ? sheet.getRange(row, cDate).getValue() : '';

    var props = PropertiesService.getScriptProperties();
    var base = props.getProperty('WAHA_BASE_URL');
    var apiKey = props.getProperty('WAHA_API_KEY');
    var session = props.getProperty('WAHA_SESSION') || 'default';
    if (!base || !apiKey) throw new Error('Set WAHA_BASE_URL and WAHA_API_KEY in Script Properties');

    var text =
      'Hi' +
      (name ? ' ' + name : '') +
      "! 👋 This is HappyFish Farmers. We've received your booking request for *" +
      service +
      '*' +
      (when ? ' on *' + when + '*' : '') +
      '. Our team will confirm shortly. Reply HUMAN anytime to speak with someone. 🙏';

    var url = base.replace(/\/$/, '') + '/api/sendText';
    var payload = {
      session: session,
      chatId: chatId,
      text: text,
    };

    var res = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      muteHttpExceptions: true,
      headers: { 'X-Api-Key': apiKey },
      payload: JSON.stringify(payload),
    });

    if (res.getResponseCode() >= 300) {
      console.error('WAHA error', res.getResponseCode(), res.getContentText());
      return;
    }

    if (cSent > 0) {
      sheet.getRange(row, cSent).setValue('yes');
    }
  } catch (err) {
    console.error(err);
  }
}
