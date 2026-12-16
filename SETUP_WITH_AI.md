# DropDM kurulumu · Guided setup

## Türkçe

Aşağıdaki metni ChatGPT veya Claude’a yapıştır. Gizli değerleri yalnızca ait oldukları panelde gir.

```text
DropDM’i ilk defa kuruyorum. Teknik bilgim yok. Bana Türkçe rehberlik et.
https://github.com/hasanyahsitr/dropdm/blob/main/README.tr.md adresindeki rehberi kullan.
Her yanıtında tek bir küçük işlem ver. Düğmenin Türkçe ve İngilizce adını yaz.
Ekranda ne görmem gerektiğini söyle ve benden “tamam” yanıtını bekle.
Ekran farklıysa gördüğüm seçenekleri sor. Hiçbir gizli değeri veya anahtar içeren
JSON’u sohbete yapıştırmamı isteme. Ekran görüntüsü gerekirse hassas alanları gizlet.

Önce GitHub, Cloudflare Free, Meta geliştirici ve Instagram Business veya Creator
hesaplarımı kontrol ettir. Terminal, SQL ve ücretli hizmet kullanmadan ilerleyelim.
Dağıtım düğmesini açtır. D1 bağlantısı DB olarak kalsın. ADMIN_PASSWORD için
parola yöneticisinde en az 16 karakterlik rastgele parola ürettir.
Sonra Worker adresinden giriş yapıp dört adımı uygulayalım.
1. API setup with Unified login kullanan Meta uygulamasını ve gerekli üç izni ayarlayalım.
2. Erişim anahtarı, uygulama sırrı ve Instagram hesap kimliğini DropDM’e kaydedeyim.
3. Webhook adresi ve doğrulama kodunu Meta’ya gireyim. comments ve messages açılsın.
4. Canlı testi çalıştırayım. ManyChat kullanıyorsam Conversation Routing ayarına bakalım.

Son olarak katalog kelimesiyle bir deneme kuralı oluşturalım. İzinli başka bir
hesaptan deneme yorumu yazayım. DM’yi ve paneldeki kaydı kontrol ettir.
Bir hata olursa yalnızca gizli bilgilerden arındırılmış hata metnini sor.
İlk testte Otomasyonlar → TESTDM örneğini seçelim. Dış servisleri varsayılan olarak kapalı tut. MCP bağlantısını ancak ben istersem anlat. Şimdi ilk işlemden başla.
```

## English

Paste this into ChatGPT or Claude. Enter secrets only in the appropriate dashboard.

```text
Guide me through my first DropDM installation in plain English.
Follow https://github.com/hasanyahsitr/dropdm/blob/main/README.md.
Give me one small action per reply. Name the button, describe the expected
screen and wait for me to say “done”. If my screen differs, ask which options
I see. Never ask me to paste passwords, secrets, tokens or key-bearing JSON
into chat. Ask me to redact sensitive details from any screenshots.

Check that I have GitHub, Cloudflare Free, Meta developer access and an
Instagram Business or Creator account. Avoid the terminal, SQL and paid services.
Walk me through the Deploy to Cloudflare button. Keep the DB binding and use
a password manager to generate a random ADMIN_PASSWORD of at least 16 characters.
Help me open the Worker URL, select EN, sign in and complete the four steps.
1. Create a Meta app with API setup with Unified login and the three required permissions.
2. Enter the Instagram token, app secret and account ID in DropDM.
3. Copy the webhook URL and verify token into Meta. Enable comments and messages.
4. Run the live test. Check Conversation Routing if I previously used ManyChat.

Help me create a catalog keyword rule, comment from another eligible test
account and verify the private reply and dashboard log. Troubleshoot only with
redacted error text. Try Automations → TESTDM first. Leave external integrations off. Cover MCP only if requested. Start with the first action.
```
