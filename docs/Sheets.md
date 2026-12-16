# Google Sheets

## Türkçe

1. Kendine ait yeni, özel bir Google tablosu oluştur. Adresteki `/d/` ile `/edit` arasındaki tablo kimliğini kopyala.
2. **Uzantılar → Apps Script** üzerinden [Sheets.gs](Sheets.gs) içeriğini yapıştır. Proje ayarlarındaki komut dosyası özelliklerine `SHEET_ID` olarak tablo kimliğini, `EXPORT_KEY` olarak parola yöneticisiyle üretilmiş en az 32 karakterlik ayrı bir anahtar gir. Meta veya yönetici parolanı kullanma.
3. **Dağıt → Yeni dağıtım → Web uygulaması** seç. Kendi hesabınla çalıştır, yetkilendir ve kurum politikan izin veriyorsa erişimi herkes olarak ayarla. Komut dosyası her istekte aktarım anahtarını kontrol eder. Yalnızca sana ait `/exec` adresini kullan.
4. OpenDM → Gelen kutusu → Google Sheets’e aktar bölümünde adresi ve anahtarı girip aktarımı onayla. Aktarım tek seferliktir. Yeniden çalıştırınca aynı kimliğin satırı güncellenir. OpenDM sekmesini elle düzenleme.

Mesaj gövdeleri gönderilmez. STOP diyenler yeni aktarıma katılmaz. Önceki dışa aktarımlar kendiliğinden silinmez. Tabloyu paylaşırken izinleri ve saklama süresini kontrol et.

## English

1. Create a private spreadsheet. Copy its ID between `/d/` and `/edit` in the URL.
2. Under **Extensions → Apps Script**, paste [Sheets.gs](Sheets.gs). In project settings, set script properties `SHEET_ID` to the spreadsheet ID and `EXPORT_KEY` to a separate random password of at least 32 characters. Never use a Meta or admin credential.
3. Deploy a [web app](https://developers.google.com/apps-script/guides/web) running as you. Authorize it and, where allowed, grant anyone access. The script checks the key on each request. Use only your own deployment's `/exec` URL.
4. In **Inbox → Export to Google Sheets**, enter the URL and key and confirm the export. This is a manual upsert keyed by user ID. Reserve the OpenDM tab for this script.

Messages are excluded. Opted-out contacts are skipped. Earlier exports are not deleted automatically. Review access and retention before sharing.
