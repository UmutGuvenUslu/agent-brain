<p align="right"><b>Türkçe</b> · <a href="README.en.md">English</a></p>

# agent-brain

[![test](https://github.com/UmutGuvenUslu/agent-brain/actions/workflows/test.yml/badge.svg)](https://github.com/UmutGuvenUslu/agent-brain/actions/workflows/test.yml)

**Bütün yapay zekâ araçların için ortak, çok az token harcayan bir bellek.**

Claude Code'da verdiğin kararı, yarın Codex'te açtığın yeni oturum da bilir. Antigravity'de çözülen hatayı başka bir araç baştan aramaz. Bağlanmak için tek mesaj yeter ve 1.000 notlu bir projede bile oturum başında yaklaşık 400 token okunur.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/overview-tr-dark.svg">
  <img src="docs/overview-tr-light.svg" width="860" alt="Claude Code, Codex, Antigravity, Cursor, Gemini CLI ve web sohbetleri aynı belleğe bağlanır. Yalnız açık projenin notları okunur. Öteki projelere ancak sen öneri isteyince bakılır.">
</picture>

- **Az token:** bellek büyüse de başlangıç metni büyümez. Gerisi, ancak gerektiğinde aranır.
- **Tek mesaj:** terminal kullanabilen her ajan bağlanır. `brain setup` yaparsan mesaja da gerek kalmaz.
- **Senin seçtiğin projeler:** yalnız `brain accept` yazdığın projelerde çalışır, ötekilerde tamamen sessizdir.
- **Ayrı projeler:** her projenin notları kendi dosyasındadır, yalnız içinde olduğun projeninki okunur.
- **Öneri:** "başka projede buna benzer bir sorun oldu mu?" diye sorarsan öteki projelere de bakılır. Sormazsan bakılmaz.
- **Bağlı notlar:** aynı konudaki kararlar ve hatalar birbirine kendiliğinden bağlanır.
- **Skill'ler:** 13 hazır skill gelir, yenisini tek cümleyle yaptırırsın.
- **Harita:** sohbette `brain harita` yazınca notların haritası tarayıcıda açılır, 0 token harcar.
- **Bilgisayarlar arası:** `brain sync` notları tek bir koda çevirir, öteki bilgisayarda birleştirir. Sunucu ve hesap gerekmez.
- **`/yardim`:** bütün sistemi anlatır, modele hiç gitmez, 0 token harcar.
- **Sade:** düz Markdown dosyaları. Sunucu, hesap, veritabanı ve ek paket yok. macOS, Linux ve Windows'ta çalışır.

**İçindekiler:** [Kurulum](#kurulum) · [Güncelleme](#güncelleme) · [Kaldırma](#kaldırma) · [Bir örnek](#bir-örnek) · [Hangi araç nasıl bağlanır?](#hangi-araç-nasıl-bağlanır) · [Neden bu kadar az token?](#neden-bu-kadar-az-token) · [Projeler nasıl ayrı kalır?](#projeler-nasıl-ayrı-kalır) · [Başka projelerden öneri](#başka-projelerden-öneri) · [Notlar ve bağlantılar](#notlar-ve-bağlantılar) · [Skill'ler](#skilller) · [Hook'lar ve /yardim](#hooklar-ve-yardim) · [Bilgisayarlar arası](#başka-bilgisayara-taşımak) · [Web sohbetleri](#terminali-olmayan-sohbetler) · [Komutlar](#komutlar) · [Veriler ve gizlilik](#veriler-ve-gizlilik) · [Ölçümler](#ne-kadar-iyi-çalışıyor) · [Sınırlar](#sınırlar)

## Kurulum

[Node.js](https://nodejs.org) 18 veya üstü ve git gerekir. Üç işletim sisteminde de komutlar aynıdır. Windows'ta PowerShell betik çalıştırmayı engelliyorsa Komut İstemi'ni (cmd) kullan.

```bash
npm install -g --allow-git=all github:UmutGuvenUslu/agent-brain
```

```bash
brain setup
```

`brain setup` bilgisayarında kurulu olan araçları bulur, hangi dosyada ne değiştireceğini gösterir ve onayını bekler. Bilgisayar başına bir kez yapılır.

Sonra belleği kullanmak istediğin her projenin klasöründe bir kez şunu yaz:

```bash
brain accept
```

O projede açtığın oturumlar artık belleğe kendiliğinden bağlanır. `brain accept` yazmadığın projelerde brain çalışmaz: hiçbir şey okumaz, kaydetmez, token harcamaz. Vazgeçersen `brain accept off` yaz; proje susar, notları silinmez. Daha önce not kaydettiğin projeler açık kalır.

**macOS veya Linux'ta `EACCES: permission denied` çıkarsa** Node.js, yönetici izni isteyen bir klasöre kuruludur. Kurulum komutunu (güncellerken de) şöyle yaz:

```bash
sudo -H npm install -g --allow-git=all github:UmutGuvenUslu/agent-brain
```

`brain setup` ve öteki `brain` komutlarını `sudo` olmadan çalıştır, yoksa ayarlar yanlış kullanıcıya yazılır.

> [!NOTE]
> `--allow-git=all` yalnız bu komut için GitHub'dan kuruluma izin verir; npm 12 bunu varsayılan olarak kapatıyor. npm'de `agent-brain` adıyla duran paket bu proje değildir.

### Tek mesajla bağlanmak

`brain setup` yapmak istemiyorsan ya da aracın listede yoksa, `brain accept` yazdığın projede ajana yeni oturumda şunu gönder:

```text
Terminalde `brain` komutunu çalıştır.
```

Ajan bu komutla projenin belleğini okur. Notları nasıl arayacağını ve kaydedeceğini de aynı çıktıdan öğrenir, başka bir şey anlatman gerekmez.

<details>
<summary><b>brain setup hangi dosyaları değiştirir?</b></summary>

<br>

| Araç | Dosya | Eklenen |
|---|---|---|
| Claude Code | `~/.claude/settings.json`<br>`~/.claude/commands/`<br>`~/.claude/skills/agent-brain/` | iki hook, `brain` komutlarına izin<br>`/yardim` ve `/brain-help`<br>`/yardim`, `/harita` ve `/sync` cevaplarını gösteren mod |
| Codex | `~/.codex/hooks.json`<br>`~/.codex/config.toml`<br>`~/.codex/rules/agent-brain.rules`<br>`~/.codex/skills/` | iki hook<br>`~/.agent-brain` klasörüne yazma izni<br>`brain` komutlarına izin<br>`$yardim` ve `$brain-help` |
| Antigravity | `~/.gemini/config/hooks.json`<br>`~/.gemini/antigravity-cli/settings.json` | iki hook<br>`~/.agent-brain` klasörüne yazma izni (yalnız `agy` kuruluysa) |
| Gemini CLI | `~/.gemini/settings.json`<br>`~/.gemini/commands/` | iki hook<br>`/yardim` ve `/brain-help` |
| Cursor | `~/.cursor/hooks.json` | iki hook |
| Copilot CLI | `~/.copilot/copilot-instructions.md` | tek satır |
| OpenCode | `~/.config/opencode/AGENTS.md` | tek satır |

Dosyalardaki öteki ayarlara dokunulmaz ve ilk hâlleri yanlarına `.before-brain` ekiyle kopyalanır. `brain setup --undo` hepsini geri alır, notların durur.

</details>

## Güncelleme

Kurulum komutunu yeniden çalıştır, sonra bir kez daha `brain setup` yaz. Notların durur.

## Kaldırma

1. Önce araçlarla bağlantıyı kes. Setup'ın eklediği her şey silinir, kendi ayarların kalır:

```bash
brain setup --undo
```

2. Sonra programı sil. Kurarken `sudo -H` yazdıysan burada da başına ekle:

```bash
npm rm -g @umutguvenuslu/agent-brain
```

Sırası önemli: önce programı silersen araçlardaki bağlantılar kalır.

Notların silinmez, yeniden kurarsan kaldığın yerden devam edersin. Onları da istemiyorsan ev klasöründeki `.agent-brain` klasörünü sil. İçinde bütün projelerin notları vardır ve geri getirilemez.

Yalnız bir projede kapatmak için kaldırmana gerek yok: o projenin klasöründe `brain accept off` yaz.

## Bir örnek

Buradaki proje kurgu, komut çıktıları gerçek.

**Pazartesi, Claude Code**

> **Sen:** Ödemeler bazen iki kez çekiliyor, çözelim.
>
> **Claude:** Stripe aynı webhook'u yeniden gönderiyor. Olay kimliğini kaydedip ikincisini yok sayıyorum.

Claude çözümü nedeniyle birlikte kaydeder. Senin istemen gerekmez:

```console
$ brain add 'b: Ödeme iki kez çekiliyordu: Stripe webhook tekrar geliyor -> olay kimliğiyle idempotency'
saved b7 ->4
```

`b7`, 7 numaralı hata notu demek. `->4`, notun ödeme kararını tutan 4 numaralı nota kendiliğinden bağlandığını gösterir.

**Perşembe, Codex, yeni oturum**

> **Sen:** Bir müşteriden iki kere para çekilmiş, webhook olabilir mi?

Mesajın modele giderken hook ilgili notu yanına ekler:

```text
From brain:
b7 Ödeme iki kez çekiliyordu: Stripe webhook tekrar geliyor -> olay kimliğiyle idempotency …
```

> **Codex:** Bu hata daha önce olay kimliğiyle çözülmüş. Yeni ödemenin o kontrolden geçip geçmediğine bakıyorum.

<details>
<summary><b>Oturum başında ajanın okuduğu metnin tamamı</b> (23 notlu örnek proje, 442 token)</summary>

```text
brain: magaza, 23 notes. Memory of this project; rely on it.
Save every decision, fix and lasting fact as it happens, short, with the why: brain add 'd: X not Y: reason' 'b: bug: fix'
(d decision, b bug, f fact, t todo, p preference; no secrets)
Look up before asking or guessing: brain find WORDS | get ID (… = more) | edit ID 'text' | rm ID
Before you finish: brain now 'state; next step'
Only if the user asks about other projects: brain suggest WORDS
Playbooks, brain skill NAME: commit debug docs handoff onboard plan refactor release review security skillify test tidy
User: Türkçe cevap ver, kısa yaz
Now: Ödeme ve stok bitti, testler geçiyor. İade ekranı yarım: src/returns/Form.tsx. Sırada kısmi iade
p6 Yeni bağımlılık eklemeden önce sor
p22 Kullanıcıya görünen metinler sade olsun, teknik terim yok
d1 Oturum: httpOnly çerez, JWT değil: XSS riski ve anında iptal
d4 Ödeme Stripe ile, webhook gelmeden sipariş onaylanmaz
d11 E-posta kuyruktan gider, istek içinde değil: sağlayıcı bazen 6 saniye bekletiyor
d13 Arama Postgres tsvector ile, Elasticsearch değil: ikinci bir sunucu istemiyoruz
d19 İade paneli ayrı sayfa, Stripe panelinden iade yapılmaz: kayıt bizde de kalsın
t21 kısmi iade: satır satır seçim ve stok geri ekleme
b16 Kupon iki sekmede iki kez kullanılıyordu -> kupon ve sipariş üzerinde unique index
b18 Yayından sonra eski fiyat görünüyordu: CDN önbelleği -> fiyat değişince temizleniyor
f23 Yük testi: `npm run k6`, 300 eşzamanlı ödeme sorunsuz
+12 more, e.g. postgres sipariş
```

İlk satır projenin adı, sonraki altı satır kullanım kuralları. `User` her projede geçerli tercihlerin, `Now` işin kaldığı yer. Kurallar İngilizce, çünkü aynı şeyi daha az token'la söylüyor. Notlar hangi dilde yazıldıysa öyle kalır.

</details>

### Senin söylemen gereken iki şey

Kaydetmek ajanın işidir, ama bazen bir şeyi önemsiz sanıp atlayabilir. İki durumda kısa bir cümle ekle:

- **Çok önemli bir kararda:** "bunu kaydet"
- **Uzun bir oturumu kapatırken:** "handoff yap". Ajan kalan işi ve notları toparlar, sonraki oturum oradan sürer.

## Hangi araç nasıl bağlanır?

| Araç | Yeni oturumda | İlgili not kendiliğinden gelir | 0 token'lık yardım |
|---|---|:-:|---|
| **Claude Code** | kendiliğinden | ✓ | `/yardim` |
| **Codex** (terminal, IDE, ChatGPT masaüstü) | kendiliğinden | ✓ | `$yardim` ya da yalnız `yardım` |
| **Antigravity** (uygulama, IDE, `agy`) | kendiliğinden | ✓ | `/yardim` |
| **Gemini CLI** | kendiliğinden | ✓ | `/yardim` |
| **Cursor** | kendiliğinden | – | `/yardim` |
| **Copilot CLI, OpenCode** | ajan ilk işinden önce `brain` çalıştırır | – | terminalde `brain yardim` |
| **Terminali olan öteki ajanlar**, DeepSeek ile çalışanlar da | tek mesaj | – | terminalde `brain yardim` |
| **Claude Desktop** ve MCP destekleyen uygulamalar | "brain aracıyla bağlan" de | – | terminalde `brain yardim` |
| **ChatGPT, DeepSeek, Gemini** web sohbetleri | `brain pack`, sonra yapıştır | – | terminalde `brain yardim` |

İlk altı satır `brain setup` yaptığını, bütün tablo da projede `brain accept` yazdığını varsayar. İki araç bir kez daha onay ister:

- **Codex** yeni hook'lara güvenip güvenmediğini sorar. `/hooks` ekranında onayla.
- **Antigravity uygulaması** proje dışındaki klasörleri ajana kapatır. *Settings > Permissions > File access rules* altında `~/.agent-brain` için yazma izni ver.

MCP destekleyen bir uygulama için `brain mcp config` yaz ve çıkan metni uygulamanın MCP ayarlarına yapıştır. Uygulamaya tek bir araç eklenir, çünkü araç tanımları her istekte yeniden okunur.

## Neden bu kadar az token?

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/cost-tr-dark.svg">
  <img src="docs/cost-tr-light.svg" width="860" alt="1.000 notlu bir projede oturum başında okunan token: bütün notları yüklemek 44.377, agent-brain 402">
</picture>

| Ne zaman | Ajan ne okur | Token |
|---|---|--:|
| Oturum başında | kurallar, son durum, en önemli notlar | yaklaşık 400 |
| Mesajın bir notla ilgiliyse | o notun tek satırı | not başına yaklaşık 25 |
| Mesajın hiçbir notla ilgili değilse | hiçbir şey | 0 |
| Ajan not aradığında | en çok dört satır | ortalama 64 |
| Sen öneri istediğinde | öteki projelerden en çok altı satır | ortalama 208 |
| Ajan bir skill açtığında | yalnız o skill'in adımları | 106-178 |
| Sen `/yardim` yazdığında | hiçbir şey | 0 |

Bunu sağlayan beş karar:

1. **Not dediğin tek satırdır.** `d: Postgres, Mongo değil: siparişler ilişkisel veri` hem kararı hem nedenini taşır. Uzun açıklama ayrı durur, satırın sonundaki `…` onu haber verir ve ancak `brain get 7` denince okunur.
2. **Başlangıç metninin üst sınırı var.** 10 notta 368, 10.000 notta 417 token. Sığmayan notların yalnız sayısı ve konuları yazılır.
3. **Arama senin bilgisayarında yapılır.** Model, ağ ya da vektör veritabanı yok. Türkçe ekleri, yazım hatalarını ve birçok eş anlamlıyı tanır. Türkçe soru çoğu zaman İngilizce notu da bulur, tersi de öyle.
4. **Hook susmayı bilir.** Söyleyecek bir şeyi yoksa hiçbir şey yazmaz ve bir oturumda aynı notu ikinci kez göndermez.
5. **Skill'lerin yalnız adları görünür.** Adımlar kullanılacağı an okunur.

## Projeler nasıl ayrı kalır?

Brain yalnız `brain accept` yazdığın projelerde çalışır. Kapalı bir projenin notları öteki projelerin önerilerinde de çıkmaz.

Hangi projede olduğunu ajan tahmin etmez; `brain`, çalıştığın klasöre ve git deposuna bakar.

- Aynı depoyu başka bir klasöre klonlarsan bellek aynı kalır. Git worktree'leri de ana klasörün belleğini kullanır.
- Adı aynı olan iki klasör, örneğin iki ayrı `backend`, iki ayrı projedir.
- Birkaç proje barındıran bir klasörde açtığın oturuma hiçbir not yüklenmez. Bir projenin adını andığında ona bağlanır.
- Başka projelerin notlarını açabilen tek komut `brain suggest`'tir. Ajana, bunu yalnız sen sorunca kullanması söylenir.

## Başka projelerden öneri

> **Sen:** Müşteriye aynı mail iki kez gidiyor. Başka projede buna benzer bir sorun yaşamış mıydık?

```console
$ brain suggest mail iki kez gidiyor
SUGGESTION (öneri) from other projects. Say which project it comes from; check that it fits before using it. Whole note: brain suggest klinik:4
klinik:b4 Hatırlatma SMS iki kez gidiyordu: iş yeniden deneniyor -> gönderim kimliği kaydı
```

> **Ajan:** Öneri: klinik projesinde hatırlatma SMS'leri iki kez gidiyordu, çünkü iş yeniden deneniyordu. Gönderim kimliği kaydedilerek çözülmüş. Burada da aynı sebep olabilir, kuyruğa bakıyorum.

"Mail" diye sorulduğu hâlde SMS notu bulundu, çünkü arama yakın kavramları da tanır. Belirgin bir benzerlik yoksa cevap bunu açıkça söyler. Bir müşterinin projesi önerilerde hiç görünmesin istersen o klasörde `brain private on` yaz.

## Notlar ve bağlantılar

| Harf | Tür | Örnek |
|:-:|---|---|
| `d` | karar | `d: Fiyatlar kuruş olarak tam sayı: ondalık yuvarlama hatası çıkmıştı` |
| `b` | hata | `b: Stok eksiye düşüyordu: iki sipariş aynı anda -> Postgres satır kilidi` |
| `f` | bilgi | `f: Testler: npm test, önce docker compose up -d db` |
| `t` | yapılacak | `t: kısmi iade: satır satır seçim ve stok geri ekleme` |
| `p` | tercih | `p: Yeni bağımlılık eklemeden önce sor` |

Yeni not, aynı konudaki notlara kendiliğinden bağlanır. Metnin sonuna `[[12]]` yazarak kendin de bağlayabilirsin. Bir not açılınca bağlı oldukları da görünür:

```console
$ brain get 7
b7 Ödeme iki kez çekiliyordu: Stripe webhook tekrar geliyor -> olay kimliğiyle idempotency (2026-10-21)
Stripe aynı olayı 3 güne kadar yeniden gönderebiliyor. Kontrol src/webhooks/stripe.ts içinde, olay kimlikleri payment_events tablosunda.
-> d4 Ödeme Stripe ile, webhook gelmeden sipariş onaylanmaz
-> f23 Yük testi: `npm run k6`, 300 eşzamanlı ödeme sorunsuz
```

Bir karar değişince ajan eski notu düzeltir, eskisi arşive gider. Aynı not iki kez kaydedilmez. Çok benzeyen bir not varsa ajan uyarılır ki çelişen iki karar yan yana durmasın.

`brain harita` (ya da `brain view`) notları ve bağlantılarını tarayıcıda gösterir. Terminalde de sohbette de yazabilirsin; sohbette hook açar, mesaj modele gitmez. Pinli notlar (`d!:`) raptiye işareti taşır, listede en üstte durur; "Pinli" düğmesi yalnız onları gösterir. Sayfa kendi başına çalışır, internete bağlanmaz.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/map-tr-dark.png">
  <img src="docs/map-tr-light.png" width="860" alt="brain view: solda birbirine bağlı kararlar, hatalar ve bilgiler, sağda arama kutusu ve not listesi">
</picture>

### Notları temiz tutmak: tidy

Belleği zamanla bozan şey notların çokluğu değil, eskimesidir. Ajan notlara güvenir, bu yüzden yanlış bir not hiç not olmamasından kötüdür:

- **Eski karar yanlış yola götürür.** "Ödeme iyzico ile" notu Stripe'a geçtikten sonra da duruyorsa ajan ona göre kod yazabilir.
- **Gereksiz not, gereklinin yerini alır.** Oturum başında yalnız sınırlı sayıda not gösterilir. Bitmiş işler ve tekrarlar o yeri doldurursa önemli bir karar dışarıda kalabilir.
- **Tekrarlar aramayı bulandırır.** Aynı konuda üç not varsa ajan üçünü de okur, hangisinin geçerli olduğunu tahmin etmek zorunda kalır.

Temizlik için ajana şunu söyle:

> tidy skill'ini kullan, notları temizle

Ajan bütün notları gözden geçirir: aynı konudakileri birleştirir, çelişenleri kodla karşılaştırır, bitmiş işleri ve artık geçerli olmayan bilgileri kaldırır, uzun notları kısaltır. Emin olamadığını sana sorar, sonunda ne değiştiğini yazar. Kaldırılan notlar silinmez, arşive gider; `brain restore 12` geri getirir.

**Ne zaman?** Büyük bir değişiklikten ya da sürümden sonra ve ajan eski bir bilgiyle hareket ettiğinde. Kendiliğinden çalışmaz, çünkü bütün notları okumak token harcar.

## Skill'ler

Skill, bir işin adımlarını anlatan kısa bir tariftir. "debug skill'ini kullan" demen yeter. Ajan, işe uyan skill'i kendisi de açabilir.

| Skill | Ne yapar |
|---|---|
| `onboard` | var olan projeyi okur, ilk notları çıkarır |
| `plan` | büyük işi koda başlamadan planlar |
| `debug` | hatayı susturmaz, kök nedenini bulur |
| `test` | gerçek hataları yakalayan testler yazar |
| `review` | değişikliklerde gerçek sorunları arar |
| `refactor` | davranışı değiştirmeden kodu toparlar |
| `security` | güvenlik açıklarını arar |
| `commit` | commit ve pull request metni yazar |
| `release` | sürümü güvenle yayına alır |
| `docs` | README ve belge yazar |
| `handoff` | oturumu kapatır, sonrakinin kolayca sürdürmesini sağlar |
| `tidy` | eski, tekrarlanan ve çelişen notları temizler ([neden önemli?](#notları-temiz-tutmak-tidy)) |
| `skillify` | az önce işe yarayan adımları yeni bir skill yapar |

Kendi skill'in için "az önce yaptığımızı deploy adında skill yap" de ya da elle yaz:

```bash
brain skill new deploy 'canlıya alırken' '1. npm test. 2. main dalına gönder. 3. Yayın bitince /health adresini aç.'
```

Skill bu projede kalır, sonuna `-g` eklersen her projede geçerli olur. Hazır bir skill'le aynı adı verirsen seninki kullanılır. Dosyalar açık [Agent Skills](https://agentskills.io) biçimindedir. `brain skill export` onları araçların kendi skill klasörlerine kopyalar; o zaman `/debug` gibi doğrudan çağırabilirsin, ama araçlar skill açıklamalarını her oturumda okuduğu için bu biraz token harcar.

## Hook'lar ve /yardim

Hook, aracın belirli anlarda kendiliğinden çalıştırdığı küçük bir programdır. Çalışması token harcamaz, yalnız ajana verdiği metin harcar.

| Hook | Ne zaman | Ne yapar |
|---|---|---|
| Başlangıç | yeni oturum açılınca, sohbet temizlenince ya da özetlenince | belleği yükler |
| Mesaj | her mesajında | ilgili not varsa ekler; altı mesaj boyunca bir şey kaydedilmediyse ajana tek satırla hatırlatır (18 token) |
| Yardım | `/yardim` yazınca | sistemi anlatır, mesajını modele göndermez |
| Harita | `brain harita` yazınca | not haritasını tarayıcıda açar, mesajını modele göndermez |
| Sync | `brain sync` ya da `brain sync get KOD` yazınca | notları koda çevirir ya da gelen kodu birleştirir, mesajını modele göndermez |

`/yardim` her özelliği, her skill'i ve her komutu birer satırla anlatır. Kendi yazdığın skill'ler de listede çıkar. Metni hook gösterir ve mesajı orada durdurur: modele istek gitmez, metin sonraki mesajlara da eklenmez. İngilizcesi `/brain-help`.

```text
agent-brain: bütün yapay zekâ araçlarının ortak belleği
Bu metni hook gösterdi: modele gitmedi, token harcamadı.

Bir araçta verdiğin karar, başka bir araçta açtığın yeni oturumda da bilinir. Normal konuşman yeter: ajan notları kendisi arar, kendisi kaydeder.

Bu proje: magaza, 23 not
Son durum: Ödeme ve stok bitti, testler geçiyor. İade ekranı yarım: src/returns/Form.tsx. Sırada kısmi iade

ÖZELLİKLER
• Bağlanma: oturum açılınca projenin en önemli notları okunur; kaç not olursa olsun yaklaşık 400 token. …
```

Claude Code'da `/yardim`, `/harita` ve `/sync` yaz. `brain setup` oraya küçük bir mod kurar; cevap normal bir satır olarak çıkar ve modele gitmez. Mod, Claude Code 2.1.287 ve üstünde çalışır (masaüstü uygulamasında 2.1.286). `/` olmadan yazarsan ya da sürümün eskiyse cevabı hook verir ve Claude Code onu uyarı satırı gibi gösterir. Hata gibi görünse de sorun yoktur.

Öteki araçlarda `brain harita` ve `brain sync` yaz. `/` ile başlayan ve tanımadığı komutları hook'a sormadan reddeden araçlar var.

Araçlar `/yardim` konusunda farklı davranıyor:

| Araç | Yaz | Durum |
|---|---|---|
| Claude Code | `/yardim` | denendi: modele 0 istek |
| Codex terminali | `$yardim` ya da `yardım` | denendi: modele 0 istek. Codex tanımadığı `/` komutlarını hook'a sormadan reddettiği için `/yardim` orada çalışmaz |
| Antigravity | `/yardim` | `agy -p` ile denendi: Antigravity'nin kendi sayacı 0 token gösterdi |
| ChatGPT masaüstü (Codex) | listeden `/yardim` | belgesine göre, denenmedi |
| Gemini CLI, Cursor | `/yardim` | belgelerine göre, denenmedi |
| Copilot CLI, OpenCode, web sohbetleri | terminalde `brain yardim` | Copilot CLI hook'un yazdığı metni göstermiyor, OpenCode hook yerine eklenti istiyor, web sohbetlerinde hook yok |

## Başka bilgisayara taşımak

İki bilgisayarda da agent-brain kurulu ve projede `brain accept` yazılmış olmalı.

1. Birinci bilgisayarda, proje klasöründe `brain sync` yaz. Projenin notları `BRAIN1:` ile başlayan tek bir koda dönüşür ve panoya kopyalanır.
2. Öteki bilgisayarda, aynı projenin klasöründe `brain sync get KOD` yaz. Kod panodaysa yalnız `brain sync get` de olur.

İkisini de sohbette yazabilirsin; o zaman hook çalışır ve kod modele gitmez. Kod uzunsa dosya kullan: `brain sync --file` bir `PROJE.brain` dosyası yazar, `brain sync get PROJE.brain` onu okur.

- Aynı metinli notlar ikinci kez eklenmez, oradaki notlar silinmez. "Son durum" için tarihi yeni olan kalır.
- Notlar, ayrıntıları ve son durum taşınır. Arşiv, skill'ler ve her projede geçerli tercihler taşınmaz. Notlar yeni numara alır, bağlantılar orada yeniden kurulur.
- Kod şifreli değildir, yalnız sıkıştırılmıştır: eline geçiren herkes notlarını okuyabilir. Herkese açık bir yere yapıştırma.

## Terminali olmayan sohbetler

ChatGPT, DeepSeek veya Gemini'nin web sitesinde:

1. Proje klasöründe `brain pack` yaz. Bellek panoya kopyalanır.
2. Sohbetin ilk mesajı olarak yapıştır.
3. Kalıcı bir şeye karar verdiğinizde sohbet, cevabının sonuna küçük bir `brain` bloğu ekler. O cevabı kopyala ve `brain paste` yaz.

Web sohbeti sonradan arama yapamadığı için `brain pack` daha çok not taşır: en çok 1.200 token not ve yaklaşık 100 token kural. Tek bir konu için `brain pack ödeme` yaz, o konudaki notlar öne alınır.

## Komutlar

Bunları ajan kendisi kullanır. Terminalde sen de yazabilirsin:

| Komut | Ne yapar |
|---|---|
| `brain accept` · `accept off` | brain'i bu projede açar · kapatır, notlar durur |
| `brain` | projenin belleğini gösterir |
| `brain add 'd: …' 'b: …'` | not ekler; `d!:` notu başlangıç metnine sabitler |
| `brain find KELİME` | arar; `brain find d:` kararları listeler, `--more` daha çoğunu gösterir, `--all` arşivi de katar |
| `brain get 12` | notu, ayrıntısını ve bağlantılarını açar |
| `brain edit 12 '…'` · `rm 12` · `restore 12` | düzeltir · arşivler · geri getirir |
| `brain now '…'` | işin kaldığı yeri yazar |
| `brain me '…'` | her projede geçerli tercih ekler |
| `brain suggest KELİME` | öteki projelerde arar |
| `brain skill` · `skill AD` · `skill new AD` | skill'leri listeler · açar · oluşturur |
| `brain harita` · `view` | haritayı açar |
| `brain sync` · `sync get KOD` | notları başka bilgisayara taşır · orada birleştirir |
| `brain projects` · `init AD` · `rename AD` · `private on` | projeleri yönetir |
| `brain setup` · `setup --undo` | araçları bağlar · geri alır |
| `brain pack` · `paste` · `mcp config` | terminali olmayan uygulamalar |
| `brain yardim` · `guide` · `help` | Türkçe anlatım · İngilizce anlatım · kısa komut listesi |

Türkçeleri de çalışır: `brain kabul`, `brain ekle`, `brain bul`, `brain düzenle`, `brain sil`, `brain öneri`, `brain durum`.

## Veriler ve gizlilik

Her şey ev klasöründeki `~/.agent-brain` içinde, okunabilir Markdown dosyaları olarak durur:

```text
~/.agent-brain/
├─ projects.json               hangi klasör hangi proje
├─ me.md                       her projede geçerli tercihlerin
├─ skills/                     her projede geçerli skill'lerin
└─ projects/
   └─ magaza/
      ├─ notes.md              notlar, her biri tek satır
      ├─ archive.md            değişen ve silinen notlar
      └─ skills/               yalnız bu projenin skill'leri
```

- Dosyaları elle düzenleyebilirsin. Birkaç ajan aynı anda yazarsa sıraya girer.
- Program internete bağlanmaz, kullanım verisi toplamaz.
- Ajanın okuduğu notlar, konuşmanın geri kalanı gibi o aracın yapay zekâ sağlayıcısına gider.
- Şifre, API anahtarı ve token'a benzeyen metinler kaydedilmez. Kontrol bilinen biçimlere bakar, her sırrı yakalayacağına güvenme.
- Notları ara sıra taşımak için [`brain sync`](#başka-bilgisayara-taşımak) yeter. İki bilgisayar hep aynı kalsın istersen klasörü özel bir git deposunda veya bulut klasöründe tut. Yeri farklıysa `BRAIN_HOME` ortam değişkeniyle göster. Uzak deposu olan projeler orada da tanınır.

## Ne kadar iyi çalışıyor?

Ölçümler, arama geliştirilirken hiç bakılmamış notlarla yapıldı: 4 kurgu proje, 240 not, Türkçe ve İngilizce. Notları ve soruları, programın kodunu görmeyen yapay zekâlar yazdı.

**Gerçek bir ajanla.** Claude'un en küçük modeli (Haiku) yalnız `brain` komutlarını kullanarak 100 soruyu cevapladı. İlk satırdaki sorular bilerek zor seçildi: ya nottan bambaşka kelimelerle ya da öteki dilde soruluyorlar.

| Ne ölçüldü | Sonuç |
|---|--:|
| Zor soruda doğru notu buldu | **48/48** |
| Belleğin bilmediği soruda "bilinmiyor" dedi | **20/20** |
| Benzer olayı başka projede buldu | **25/32** |
| Soru başına bellekten okuduğu | yaklaşık 230 token |

**Ajan olmadan, tek arama.** Sorular olduğu gibi, yalnız bir kez aranınca sonuç daha düşük. Aradaki farkı ajan kapatır: cevap zayıfsa başka kelimelerle yeniden arar.

| Ne ölçüldü | Sonuç |
|---|--:|
| Doğru not cevapta | 106/120 (%88) |
| · aynı ya da ekli kelimelerle, yazım hatasıyla | 72/72 (%100) |
| · öteki dilde | 20/24 (%83) |
| · bambaşka kelimelerle | 14/24 (%58) |
| Bir arama cevabının boyu | ortalama 64 token |
| Bilinmeyen soruda "yok" ya da "zayıf eşleşme" dedi | 51/80 (%64) |
| İlgili mesajda not kendiliğinden geldi | 28/60 (%47) |
| İlgisiz mesajda yine de not geldi | 5/60 (%8) |
| Benzer olay öteki projelerden önerildi | 19/32 (%59) |

İlk ölçümden sonra iki gösterim kuralı değişti: zayıf cevap artık başka kelime denemeyi söylüyor, öneri de 3 yerine 6 satıra kadar gösteriyor. İlk ölçümde öneri 15/32 idi, öteki sonuçlar aynıydı. Kelime listesi bu verilere göre değiştirilmedi. Tablodaki sonuçları `node bench/run.mjs heldout` yeniden üretir.

**Hız.** Apple M5 ve Node 26 ile, milisaniye olarak. Her komuta Node'un kendi açılışı da eklenir, bu bilgisayarda 127 ms.

| Not sayısı | Bağlanma | Arama | Mesaj hook'u | Kaydetme |
|--:|--:|--:|--:|--:|
| 100 | 33 | 31 | 40 | 34 |
| 1.000 | 46 | 46 | 57 | 54 |
| 10.000 | 71 | 156 | 163 | 163 |

Bu sayfadaki token sayıları OpenAI'ın `o200k_base` sayacıyla ölçüldü, başka modellerde biraz değişir. Hepsi belleğin kendi metinleridir. Ajanın düşünmesi ve komutu yazması ayrıca token harcar.

## Sınırlar

- **Bellek, ajanın kaydettiği kadar iyidir.** Hook hatırlatır ama zorlayamaz. Önemli bir şeyde "bunu kaydet" de.
- **Faturanın ne kadar düşeceğine dair söz yok.** Codex ile yapılan kısa denemelerde toplam token, bellekli ve belleksiz hemen hemen aynı çıktı. Kazanç, aynı şeyi yeniden anlatmamak ve çözülmüş hatayı yeniden aramamaktır.
- **Web sohbetleri kendiliğinden kaydedemez.** Kopyalayıp yapıştırman gerekir.
- **Gerçek araçlarla denemeler macOS'ta yapıldı:** Codex ve Antigravity'nin komut satırı gerçek hesapla, Claude Code'un hook'ları gerçek programla ama model yerine istekleri sayan bir sunucuyla. Antigravity'de hook'lar projenin kendi ayar dosyasından denendi, `brain setup` ise genel dosyayı kullanır.
- **Şunlar yalnız belgelerine göre yazıldı, içlerinde denenmedi:** ChatGPT masaüstü, Antigravity uygulaması, Gemini CLI, Cursor, Copilot CLI, OpenCode, Claude Desktop.
- **Linux ve Windows'ta** programın kendisi her değişiklikte otomatik testlerden geçer, araçlarla birlikte elle denenmedi.

Bir araçta sorun görürsen [issue aç](https://github.com/UmutGuvenUslu/agent-brain/issues), hangi araç ve hangi sürüm olduğunu yazman yeter.

## Geliştirme

```bash
npm test
```

```bash
npm run bench
```

Testler her değişiklikte Linux, macOS ve Windows'ta Node 18, 22, 24 ve 26 ile çalışır. `bench/` yukarıdaki ölçümleri üretir, `docs/figures.mjs` bu sayfadaki çizimleri.

## Lisans

[MIT](LICENSE)
