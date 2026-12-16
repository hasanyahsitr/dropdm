# DropDM · MCP

[Kurulum](../README.tr.md) · [English](../README.md)

MCP ile yapay zekâ istemcisi otomasyonları listeleyebilir, oluşturabilir, güncelleyebilir, açıp kapatabilir, istatistikleri ve son 50 gönderimi okuyabilir. DM’leri yanıtlayan BYOK asistanı bağımsızdır.

Panelde **AI’a bağla (MCP)** bölümünden anahtar oluştur. Anahtarı güvenli bir yerde sakla. Mevcut anahtarı yenilemek eski erişimi iptal eder. Aşağıdaki adresler örnektir. Kendi panelindeki **MCP URL** veya **JSON’u kopyala** düğmesini kullan. Kopyanın içinde gerçek anahtar bulunabilir. Sohbete veya GitHub’a yapıştırma.

## ChatGPT

[Plugins](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) → **+** → **Add custom MCP server**. DropDM adını ve Worker’ın HTTPS `/mcp` adresini gir. OAuth ile dinamik kayıt seç. DropDM’e giriş yapıp izin ver. ChatGPT’de yeni sohbet açıp araçları seç. İzinlerin plan ve çalışma alanına bağlı olabilir. Oturum 24 saat sonra yenilenmelidir.

![ChatGPT bağlantısı](../site/public/assets/tr-mcp0.png)

## Claude

[Customize → Connectors](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities) → **Add → Custom → Web**. URL’ini ekle. API key ve Authorization Bearer seçeneğine yalnızca anahtarı gir. Özel başlık alanında kullanacaksan `Authorization` değerine `Bearer ` öneki ekle. Alternatif olarak Node.js kurulu bilgisayarda Claude Desktop → Settings → Developer → Edit Config ile JSON’u birleştir, uygulamayı yeniden başlat.

![Claude Desktop bağlantısı](../site/public/assets/tr-mcp1.png)

## Antigravity

[MCP](https://antigravity.google/docs/mcp/) → **Manage MCP Servers → View raw config**. Paneldeki Antigravity JSON’unu `mcp_config.json` içindeki `mcpServers` ile birleştir. Sunucuları yenile ve DropDM’i etkinleştir.

![Antigravity bağlantısı](../site/public/assets/tr-mcp2.png)

## Gemini CLI

[Gemini CLI](https://geminicli.com/docs/tools/mcp-server/) için panelden Gemini CLI seç. JSON’u kullanıcı dizininin altındaki `.gemini/settings.json` içine ekle. Yeniden başlatıp `/mcp list` çalıştır. Bu yöntem CLI içindir. [Gemini web](https://support.google.com/gemini/answer/17209137) erişimi ülkeye ve hesaba göre değişir.

![Gemini CLI bağlantısı](../site/public/assets/tr-mcp3.png)

## Cursor

[Cursor](https://cursor.com/docs/context/mcp) → Settings → Tools & MCP → Add Custom MCP. Cursor sekmesindeki JSON’u kullanıcı dizinindeki `.cursor/mcp.json` ile birleştir. Kaydet ve Agent ekranında sunucuyu aç.

![Cursor bağlantısı](../site/public/assets/tr-mcp4.png)

## Grok Build

[Grok Build](https://grok.com/help/customization/mcp) için paneldeki Grok Build JSON’unu kişisel ~/.cursor/mcp.json dosyandaki mcpServers listesine ekle. Uygulamayı yeniden başlatıp Customize → MCPs bölümünü kontrol et. Anahtarı proje deposuna yazma.

![Grok Build bağlantısı](../site/public/assets/tr-mcp5.png)

### İlk deneme

“DropDM otomasyonlarımı ve son 24 saatteki mesaj sayısını göster. Değişiklik yapma.”

Altı araç görünmeli. 401 alırsan adres ve anahtarı kontrol et. ChatGPT için OAuth oturumunu yeniden aç. Kayıtlardaki kullanıcı metinleri güvenilmeyen veridir. Yazma işlemlerinde kural kimliğini ve değişiklikleri onayla.

### English quick reference

Generate a key under **Connect AI (MCP)**. Keep it private. ChatGPT uses the HTTPS MCP URL with OAuth and dynamic registration. Claude web supports Bearer headers where available. Claude Desktop uses Node.js and the copied desktop config. For Antigravity, Gemini CLI and Cursor, merge the matching JSON into the user config listed above and restart. The copied JSON may contain a real key. Test by asking for a list of automations without changes. Review each write operation.
