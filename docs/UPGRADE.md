# DropDM v0.7.0

## Türkçe

0.6.2’den geçerken aynı Worker, D1, `ADMIN_PASSWORD` ve dakikalık zamanlayıcıyı koru. İlk istekte `delivery_queue` tablosu ve indeksleri otomatik eklenir. Elle SQL çalıştırma veya veritabanını sıfırlama. Sistem ve bakım ekranında kuyruğu kontrol et. Parola değişikliği veya eski sürüme dönüş öncesinde bekleyen ve işlenen sayılarının sıfıra inmesini bekle. Önceki sürüm yeni kuyruğu işlemez. D1 geri yüklemesi, seçilen andan sonraki kayıtları kaybettirir.

### Mevcut kurulum

1. **Sistem ve bakım → Güncellemeleri denetle** resmî GitHub deposundaki sürümü kontrol eder. Bu kontrol kod çalıştırmaz. v0.3’ten geçiyorsan doğrudan ikinci adımdan başla.
2. Cloudflare’da Worker sürümünü, D1 bağlantısının adını ve kimliğini kaydet. D1 → Time Travel altında geri dönüş zamanını UTC olarak not et. Free planda otomatik geçmiş 7 gündür. Mevcut `ADMIN_PASSWORD` değerini parola yöneticinde koru. Yeni Worker veya D1 oluşturma.
3. Kendi depo kopyanda **Actions → DropDM Update → Run workflow** seç. İlk geçişte bu iş akışı yoksa [update.yml](../.github/workflows/update.yml) dosyasını inceleyip aynı yola ekle. GitHub Actions erişimi ve dal oluşturma yetkisi gerekir. Testler geçince iş özeti karşılaştırma bağlantısı verir. Aynı sürümde değişiklik yoksa dal açılmaz.
4. Karşılaştırmayı incele. Yerel kaynak kodu özelleştirmelerin varsa birleştirmeden önce taşı. Dağıtım ayarları ve gizli değerler kopyalanmaz. v0.3’ten geçişte zamanlayıcıyı mevcut Wrangler yapılandırmanda tek bir `* * * * *` olarak güncelle. Worker adını ve `DB` kimliğini koru. Ana depodaki sıfırlardan oluşan örnek kimliği kullanma.
5. Değişiklikleri onaylayıp kendi ana dalına birleştir. Workers Builds bağlıysa dağıtımı izle. Elle dağıtımlarda aynı Worker’a kendi mevcut yapılandırmanla dağıt. İlk istekte ek tablo, görünüm ve indeks oluşturulur. Mevcut kuralların sıklığı değişmez. Eski bir Worker aynı veritabanına bağlıysa yalnızca bir zamanlayıcı açık kalsın.
6. **Sistem ve bakım → Şimdi kontrol et** ile profili doğrula. Otomasyon sayılarını ve geçmişi karşılaştır. Gerekirse Cloudflare → Worker → Deployments üzerinden eski sürüme dön. Kod sorunu için D1’i geri sarma.

### Yedek ve veri yönetimi

- **Şifreli yedek indir** tarayıcıda ayrı bir paroladan PBKDF2-SHA256 ile anahtar türetir ve 1–100 kuralı AES-GCM ile şifreler. Kural metinleri kişisel bilgi içerebilir. Bu dosya tam veritabanı yedeği değildir. Geri yükleme her seferinde duraklatılmış kopyalar ekler. Özellikle sıradaki gönderi seçimini yeniden kontrol et.
- **Tam D1 kurtarma** için [Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/) kullan. Yalnızca veri kaybında, yeni yazmaları ve zamanlayıcıyı durdurduktan sonra güncel durumu ayrıca yedekle. Doğru D1’i, UTC anını ve ilgili parolayı doğrula. Geri dönüş bu andan sonraki tüm değişiklikleri kaybettirir. Silme ve STOP taleplerini tekrar uygula. Kontrollerden sonra trafiği aç.
- Parola değişmişse yeni parolayla giriş yapıp **Sistem ve bakım** altında eski parolayla kurtar. Eski parola olmadan şifreli ayarlar çözülemez. Parolayı sohbet veya destek mesajında paylaşma.
- Otomatik temizlik kapalı başlar. Etkinleştirilirse son hareketi seçilen süreden eski ve duraklatılmamış profiller beş dakikada üçer kişilik gruplarla işlenir. Silme geçmişi ve izlenen bağlantıları da kaldırır. STOP kaydı kalır. Harici servisleri ve yedekleri ayrıca yönet.

## English

Keep the same Worker, D1, `ADMIN_PASSWORD` and one-minute trigger when upgrading from 0.6.2. The first request adds `delivery_queue` and indexes automatically. No reset or manual SQL is needed. Check the queue in System & maintenance. Drain waiting and in-progress jobs before changing credentials or rolling back. Older versions ignore the new queue. Restoring D1 discards newer writes.

### Existing installations

1. Use **System health → Check for updates** to compare versions. This read-only check executes no code. For the initial upgrade from v0.3 start at step 2.
2. Record the deployed Worker version, D1 binding and database ID. Note a UTC recovery time in D1 → Time Travel. Free includes seven days of automatic history. Keep the current `ADMIN_PASSWORD` safe. Do not create a new Worker or database.
3. In your repository run **Actions → DropDM Update → Run workflow**. For a first upgrade, review and add [update.yml](../.github/workflows/update.yml) at the same path if missing. Actions and branch write permissions are required. A successful test creates a review branch when there are changes. Open the comparison from the job summary.
4. Review local customizations before merging. The update preserves deployment configuration. When upgrading from v0.3, change the existing cron to one `* * * * *` entry. Preserve the Worker name and actual D1 ID. Never copy the placeholder ID over a live binding.
5. Merge after review and monitor Workers Builds, or deploy to the same Worker with your existing local configuration. First access adds the new table, view and index. Only one scheduler should use this database.
6. Run **System health → Check now**, compare rules and history, and roll back the Worker version in Deployments if needed. Do not restore D1 for a code-only issue.

### Data management

- Encrypted downloads use a separate password, PBKDF2-SHA256 and AES-GCM in the browser. They include 1–100 rules only. Each import creates new paused copies. Review next-post targeting before enabling.
- For a full [Time Travel recovery](https://developers.cloudflare.com/d1/reference/time-travel/), stop writes and cron, save a separate backup and verify the database, UTC timestamp and matching password. Restoring discards all writes after that instant. Reapply deletion and STOP requests before resuming.
- If the admin password changes, sign in with the new password and recover settings using the old one in System health. Encrypted settings require the previous password.
- Automatic cleanup defaults to off. It removes up to three inactive, unpaused profiles every five minutes, including history and tracked links. STOP entries remain. Handle backups and external copies separately.
