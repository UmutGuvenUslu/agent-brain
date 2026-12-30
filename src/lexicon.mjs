// Word lists for search. Everything is written folded (lower case, no diacritics).
// This is general software vocabulary in English and Turkish, so a query in one
// language can find a note written in the other without any model or network.

export const STOP = new Set((
  // English
  'a about after all also am an and any are as at be because been before being but by can could did do does doing done ' +
  'each every few for from had has have he her here him his how i if in into is it its just like me more most my no nor not ' +
  'now of off on once only or other our out over own please same she should so some such than thanks that the their them then ' +
  'there these they this those through to too under until up us very via was we were what when where which while who why will ' +
  'with would you your instead vs versus every using used use uses let lets want wants need needs make makes made get gets got ' +
  'never always one two per without again still yet both many much added another around between inside less must since soon ' +
  // Turkish
  'acaba ama ancak artik asla ayni az bana bazi belki ben beni benim beri bi bile bir biraz birkac biz bize bizim boyle bu buna ' +
  'bunda bundan bunlar bunu bunun burada cok cunku da daha de degil diye dolayi en fakat falan gerek gibi gore hala hangi hani ' +
  'hatta hem henuz hep hepsi her hic icin ile ilgili ise iste kadar ki kim lutfen mi mu nasil ne neden nerede neyse niye o ' +
  'olan olarak oldu oldugu olmali olsun olur ona ondan onlar onu onun orada oyle sadece sen seni senin siz sonra su suan sunu tabi ' +
  'tamam tum uzere var ve veya ya yani yap yine yok yoksa zaten zira yerine karsi tek ayri kez kere simdi bugun hemen biri birini ' +
  'icinde icinden altinda ustunde uzerinde arasinda disinda yaninda eklendi kullaniliyor uzerinden sirasinda kendi hicbir bunlari ayrica yalniz yalnizca olacak iki uc ' +
  'yapalim yapar yapiyor yapiyoruz yapildi yapilir ediyor edilir edildi eder edelim ediyoruz oluyor olmuyor olmasin istiyorum isterim lazim olabilir'
).split(' '))

// One group per line. A word may appear in several groups.
const GROUPS = `
auth authentication authenticate login signin signon logon loggedin signedin oturum giris kimlik
logout signout loggedout signedout cikis
register registration signup kayit uyelik
session oturum
password passwd parola sifre
user kullanici account hesap uye member
permission yetki izin authorization authorize yetkilendirme access erisim
role rol
error hata bug fault sorun problem issue exception failure ariza
crash cokme cokuyor patlama
broken bozuk calismiyor fail failing
fix duzeltme duzelt cozum coz solve solution resolve patch yama onar
database db veritabani datastore
postgres postgresql pg
sql query sorgu
table tablo
column kolon sutun
row satir
index indeks indices
folder directory klasor dizin
file dosya
path yol
migration migrate migrasyon goc tasima
cache caching onbellek
queue kuyruk
job worker task gorev is
payment pay paying odeme ode
invoice fatura billing faturalama
checkout odeme kasa
cart basket sepet
order siparis
product urun item
price pricing fiyat ucret cost maliyet
discount indirim coupon kupon promo kampanya
shipping shipment kargo delivery teslimat gonderim
customer musteri
stock stok inventory envanter
refund iade geri
duplicate duplicated double twice replay replayed tekrar tekrarlanan mukerrer yinelenen cift ikikez ikikere ikidefa
email mail eposta posta
notification bildirim push
alert alarm uyari warning
message mesaj
sms mesaj
search arama ara
find bul
filter filtre
sort siralama sirala
list liste
page sayfa
button buton dugme
screen ekran
blank empty bos beyaz
image gorsel resim picture photo foto fotograf
icon ikon simge
color colour renk
font yazitipi
theme tema
dark koyu karanlik
style styling stil css
design tasarim
layout yerlesim duzen
language dil locale localization i18n
translation translate ceviri cevir
turkish turkce tr
english ingilizce
date tarih
time saat zaman clock hour
duration sure
timeout zamanasimi
timezone dilimi dst daylight utc
calendar takvim
day gun daily gunluk
week hafta weekly haftalik
month ay monthly aylik
appointment randevu booking reservation rezervasyon
cancel cancellation iptal
deploy deployment yayin yayina dagitim
release surum version yayinlama
production prod canli
staging test
build derleme derle compile
test testing deneme
server sunucu
backend sunucu
frontend onyuz client istemci
ui interface arayuz
endpoint route rota uc
service servis
request istek
response yanit cevap
config configuration configure ayar settings setting yapilandirma
environment env ortam
variable degisken
key anahtar
secret gizli sir credential
security secure guvenlik guvenli
encryption encrypt encrypted sifreleme sifreli kriptolu
hash ozet
backup yedek yedekleme
restore geri yukle
log logging logs gunluk kayit
audit denetim
performance performans speed hiz hizli fast
slow yavas yavaslik latency gecikme lag
memory bellek hafiza ram
leak sizinti kacak
network ag
connection connect baglanti baglan
offline cevrimdisi
online cevrimici
sync synchronize synchronization senkron senkronizasyon esitleme
download indirme indir
upload yukleme yukle
save store persist kaydet kaydetme sakla saklama storage depolama
delete remove sil silme kaldir kaldirma
update guncelle guncelleme upgrade yukseltme
create olustur olusturma
add ekle ekleme
new yeni
old eski legacy
edit duzenle duzenleme modify degistir
change degisiklik degisim
move tasi tasima
copy kopya kopyala
decision karar
rule kural convention standart standard policy
reason sebep gerekce
library kutuphane package paket dependency bagimlilik module modul
function fonksiyon method metod
class sinif
component bilesen
type tip tur
number sayi numara
count adet sayi
limit limiter sinir cap quota kota
ratelimit limiter throttle throttled throttling 429
maximum max azami
minimum min asgari
size boyut
report rapor reporting raporlama
chart grafik graph
dashboard panel pano
admin administrator yonetici yonetim
manager yonetici mudur
schedule scheduled scheduling zamanlama zamanlanmis cron
event olay etkinlik
state status durum
validation validate dogrulama dogrula verify verification
signature imza
retry tekrar yeniden
callback webhook
mobile mobil
phone telefon
browser tarayici
keyboard klavye
animation animasyon
sound audio ses
level seviye bolum
score skor puan
game oyun
player oyuncu
address adres
country ulke
city sehir
license licence lisans
documentation docs document dokuman belge dokumantasyon
comment yorum
branch dal
merge birlestir birlestirme
commit commitleme
rollback revert undo redo geri
export disa aktar
import ice aktar
print yazdir yazdirma baski
print yazici printer
device cihaz
sensor algilayici
lock kilit
conflict cakisma
concurrency concurrent parallel paralel eszamanli
race yaris
transaction islem
receipt fis makbuz dekont
subscription abonelik
free ucretsiz bedava
trial deneme
ad ads advert advertisement reklam
analytics analitik
tracking izleme takip
monitor monitoring izleme
privacy gizlilik
personal kisisel
consent onay riza
approve approval onay onayla
reject reddet red
send sending gonder gonderme gonderim
receive al alma
open ac acma acilis
close kapat kapatma
start baslat baslangic baslama startup
stop durdur durdurma
wait bekle bekleme
expire expiry expiration sona gecerlilik
abandoned terk
missing eksik kayip
wrong incorrect yanlis hatali
prevent engelle engelleme onle onleme avoid
round rounding yuvarlama yuvarla
decimal ondalik kurus cents
currency para doviz birim
tax vergi kdv vat
name isim ad
character karakter
encoding kodlama
line satir cizgi
template sablon
field alan
form formu
input girdi giris
output cikti
map harita
location konum
provider vendor supplier saglayici tedarikci
accessibility accessible a11y erisilebilirlik erisilebilir
reduce shrink decrease lower smaller kucult kucultme azalt azaltma dusur dusurme
increase raise grow larger bigger buyut buyutme artir artirma
purchase buy buying bought satin iap
sold sell selling sale satis satildi oversell
cheat cheating cheater hack hile hileyle fraud dolandiricilik
refresh reload renew yenile yenileme yenilenir tazele
random rastgele
share sharing paylas paylasim
compress compression sikistir sikistirma minify
archive arsiv arsivle arsivleme
permanent kalici
temporary temp tmp gecici
hide hidden gizle gizleme mask masking maskele maskeleme redact
show display goster gosterme gosterim visible gorunur gorunen
enable enabled etkinlestir etkin aktif active
disable disabled devredisi pasif inactive
choose choice select selection pick sec secim secildi secme
install installation setup kur kurulum
run execute calistir calistirma
check control kontrol
split separate bol bolme
combine join merge birlestir
convert conversion transform donustur donusturme cevirme
parse parser parsing ayristir ayristirma
first ilk
last latest son
code kod
data veri
info information bilgi
project proje
app application uygulama
web website site
team ekip takim
example sample ornek
feature ozellik
option secenek
default varsayilan
fake mock dummy sahte
friday cuma
weekend haftasonu
holiday tatil
night nightly gece
forbidden banned ban yasak yasakla
legal compliance yasal gdpr kvkk
total sum toplam
average ortalama
percent percentage yuzde
tag label etiket
category kategori
link url baglanti
tab sekme
modal dialog popup pencere window
scroll kaydir kaydirma
drag drop surukle birak
click tap tikla tiklama dokun dokunma
loading spinner yukleniyor
certificate cert ssl tls https sertifika
domain dns alanadi
container docker konteyner
cloud bulut
region bolge
batch bulk toplu
stream streaming akis
pagination paginate paging sayfalama
interval period aralik periyot siklik
reset sifirla sifirlama
cookie cookies cerez
websocket socket soket
microservice microservices mikroservis
process surec proses
thread iplik
array dizi
object nesne
loop dongu
string metin dize
null undefined
coverage kapsam
estimate estimation prediction predict forecast tahmin
deadline termin
contract agreement sozlesme
feedback geribildirim
screenshot goruntu
barcode barkod
qr karekod
employee staff personel calisan
salary payroll maas bordro
student ogrenci
teacher ogretmen
lesson course ders kurs
exam quiz sinav
school okul
patient hasta
doctor doktor hekim
clinic klinik
restaurant restoran
menu menuler
recipe tarif
food yemek
hotel otel
room oda
guest misafir konuk
ticket bilet
vehicle car arac araba
driver surucu sofor
bank banka
card kart
balance bakiye
debt borc
wallet cuzdan
loan credit kredi
installment instalment taksit
commission komisyon
profit kazanc
budget butce
revenue income gelir ciro
expense gider masraf
transfer havale
rent rental kira kiralama
insurance sigorta
marketing pazarlama
news haber
article makale
follow follower takip takipci
like begeni begen
temperature sicaklik
battery pil batarya
energy power enerji guc
water su
train training egitim
dataset veriseti
accuracy dogruluk
camera kamera
record recording kayit
title heading header baslik
footer altbilgi
sidebar kenar
rate oran kur
exchange doviz kur
proxy vekil
node dugum
tree agac
priority oncelik oncelikli
urgent acil
assign assignment ata atama
meeting toplanti
call cagri arama
candidate aday
apply application basvuru basvur
fill doldur doldurma
quantity amount miktar adet tutar
unit birim
weight agirlik
height yukseklik
width genislik
length uzunluk
distance mesafe uzaklik
compare comparison karsilastir karsilastirma
calculate calculation compute hesapla hesaplama hesap
optimize optimization optimizasyon improve improvement iyilestir iyilestirme
detect detection algila algilama tespit
recommend recommendation suggest suggestion oneri tavsiye
group grup
channel kanal
block engelle engelleme
crop kirp kirpma
rotate rotation dondur dondurme
overflow tasma tasiyor
align alignment hizala hizalama
spacing margin bosluk
automatic automatically auto automation otomatik otomasyon
manual manually manuel elle
delay delayed gecikme gecikmeli
postpone snooze ertele erteleme
early erken
late gec
expensive pahali
cheap ucuz
main primary ana birincil
local yerel lokal
remote uzak uzaktan
global kuresel
public herkese acik
private ozel gizli
custom ozel ozellestirme
optional opsiyonel istege
required mandatory zorunlu mecburi
support destek destekle
question soru
answer yanit cevap
step adim
phase stage asama faz
result sonuc
success successful basari basarili
quality kalite
format bicim bicimlendirme
exceed exceeded asim asildi asiyor
expired suresi doldu dolmus
nested icice
unique benzersiz essiz tekil
foreign yabanci
constraint kisit
trigger tetik tetikleme tetikle
listener dinleyici
polling yoklama
debounce throttle geciktir
snapshot anlik goruntu
seed tohum ornekveri
spam istenmeyen
bot robot
keyword kelime
summary summarize ozet ozetle
highlight vurgula vurgu
warehouse ambar depo
shelf raf
return returns iade
exchange degisim takas
gift hediye
loyalty sadakat
points puan
campaign kampanya
store shop magaza dukkan
branch sube
company firm sirket firma
department departman birim
contact iletisim
complaint sikayet
review inceleme degerlendirme yorum
rating puan yildiz
threshold esik
nightly gece
freeze frozen hang stuck dondu donma takildi takilma kilitlendi
flaky unstable kararsiz
order sequence sira
owner sahip
history gecmis
draft taslak
invite invitation davet
attachment ek
hour hourly saatlik
minute dakika
second saniye
protect protection protected guard koru koruma korumali
safe safety emniyet guvenli guvenlik
clean cleanup purge temiz temizle temizleme temizlik
dirty kirli
hot warm sicak ilik
cold soguk
heat heater heating isit isitici isitma isinma
cool cooling cooler sogut sogutma sogutucu
frost frozen ice buz ayaz don
wet humid humidity moisture nem nemli islak rutubet
dry kuru kurut kurutma
condensation dew yogusma bugu
light lighting lamp isik aydinlatma lamba
noise noisy gurultu gurultulu parazit
vibration vibrate titresim titre
pump pompa
valve vana
motor engine
relay role
tank reservoir depo hazne
pipe hose boru hortum
soil toprak
plant crop bitki ekin
irrigation irrigate watering sprinkler sulama sula
greenhouse sera
farm ciftlik tarla
harvest hasat
weather havadurumu
rain yagmur
wind ruzgar
storm firtina
solar sun gunes
voltage volt gerilim voltaj
circuit devre
wire cable kablo
switch salter anahtar
door gate kapi
floor zemin
wall duvar
ceiling tavan
roof cati
box kutu
machine makine
part piece parca
spare yedek
repair tamir onarim onar
maintenance bakim
wear worn asinma yipranma
corrosion corroded korozyon paslanma
pressure basinc
smoke duman
fire yangin
gas gaz
fuel yakit benzin
charger charging sarj
charge charged collect collection tahsil tahsilat cekim cekildi
brake fren
wheel tire tyre lastik tekerlek
road street sokak cadde
traffic trafik
route itinerary rota guzergah
trip journey travel seyahat yolculuk sefer
flight ucus
plane airplane aircraft ucak
airport havalimani havaalani
passenger yolcu
seat koltuk
luggage baggage bagaj
passport pasaport
customs gumruk
ship vessel gemi
truck lorry kamyon
bus otobus
bicycle bike bisiklet
motorcycle motosiklet
parking otopark
fleet filo
courier kurye
parcel package koli paket
pallet palet
load cargo freight yuk navlun
tender ihale
quote quotation offer teklif
accounting accountant bookkeeping muhasebe
ledger defter
interest faiz
cash nakit
coin token jeton
statement ekstre
overtime mesai
shift vardiya
vacation leave izin
hire hiring recruit recruitment ise alim
resume cv ozgecmis
interview mulakat gorusme
bonus prim
office ofis buro
hospital hastane
nurse hemsire
medicine medication drug ilac
prescription recete
diagnosis teshis tani
treatment therapy tedavi terapi
disease illness hastalik
symptom belirti semptom
blood kan
lab laboratory laboratuvar tahlil
surgery operation ameliyat
dose dosage doz
allergy alerji
vaccine vaccination asilama
health saglik
diet diyet beslenme nutrition
calorie calories kalori
exercise workout egzersiz antrenman idman
sleep uyku
heart pulse nabiz kalp
reportcard karne transcript
attendance absence absent devamsizlik yoklama
parent guardian veli ebeveyn
semester term donem yariyil
homework odev
classroom derslik sinif
graduate graduation mezun mezuniyet
enroll enrollment enrolment kayit
scholarship burs
principal headmaster mudur
book kitap
author writer yazar
publisher yayinevi yayinci
chapter section bolum
reader okuyucu okur
movie film sinema
episode bolum
season sezon mevsim
subtitle caption altyazi
music muzik
song track sarki
playlist calmalistesi
artist sanatci
live broadcast canli yayin
viewer audience izleyici seyirci
studio studyo
microphone mic mikrofon
volume loudness ses hacim
mute silent quiet sessiz sustur
preview thumbnail onizleme kucukresim
resize scale boyutlandir olcekle olceklendirme
resolution cozunurluk
frame kare cerceve
enemy dusman
weapon gun silah
damage hasar zarar
armor zirh
quest mission gorev
leaderboard ranking siralama liderlik
match matching eslesme eslestir eslestirme
lobby lobi
multiplayer cokoyunculu
move turn hamle
puzzle bulmaca
hint clue ipucu
gold altin
gem diamond elmas
reward prize odul
achievement badge basarim rozet
physics fizik
collision collide carpisma
gravity yercekimi
jump zipla ziplama
property estate emlak gayrimenkul mulk
apartment flat daire
house home ev konut
landlord evsahibi
tenant kiraci
mortgage ipotek
listing classified ilan
building bina yapi
construction insaat santiye
garden bahce
kitchen mutfak
chef cook asci pisir pisirme
waiter garson
table desk masa
dish meal tabak yemek ogun
drink beverage icecek
coffee kahve
ingredient malzeme icerik
portion serving porsiyon
takeaway paketservis
tip gratuity bahsis
law hukuk yasa kanun mevzuat regulation
lawyer attorney avukat
court mahkeme
case lawsuit dava
evidence proof delil kanit
petition dilekce
penalty fine ceza
municipality belediye
citizen vatandas
election vote voting oy oylama secim
vulnerability vulnerable exploit cve zafiyet guvenlikacigi
attack attacker saldiri saldirgan
unauthorized yetkisiz izinsiz idor forbidden 403
injection enjeksiyon
firewall guvenlikduvari
person people human kisi insan
child kid children cocuk
family aile
friend arkadas
neighbor komsu
animal pet hayvan
dog kopek
cat kedi
flower cicek
sea ocean deniz okyanus
mountain dag
world earth dunya
paper kagit
letter harf
word kelime sozcuk
sentence cumle
paragraph paragraf
text metin
envelope zarf
birthday dogumgunu
birth dogum
death olum vefat
age yas
gender sex cinsiyet
meter metre
kilometer kilometre km
kilogram kilo kg
liter litre
degree derece
ratio proportion oran
area surface yuzey bolge
depth derinlik
angle aci
radius yaricap
measure measurement measuring olc olcum olcme
calibrate calibration kalibre kalibrasyon
tolerance tolerans
median medyan ortanca
peak tepe zirve
trend egilim
anomaly outlier anomali aykiri
today bugun
tomorrow yarin
yesterday previousday dun oncekigun
morning sabah
noon ogle oglen
evening aksam
midnight geceyarisi
weekday haftaici
quarter quarterly ceyrek
year yearly annual annually yil yillik sene senelik
winter kis
spring bahar ilkbahar
autumn sonbahar
monday pazartesi
tuesday sali
wednesday carsamba
thursday persembe
saturday cumartesi
sunday pazar
often frequent frequently frequency sik siklik siklikla
rare rarely nadir nadiren
sudden suddenly ani aniden
read reading oku okuma
write writing written yazma yazmak yazdi yaziyor yazildi
listen listening dinle dinleme
watch izle izleme
speak talk speech konus konusma
learn learning ogren ogrenme
teach teaching ogret ogretme
remember hatirla
remind reminder hatirlat hatirlatma hatirlatici
forget forgot forgotten unut unutma unutulan
ask sor
win winner kazan kazanan galip
lose lost loss kaybet kaybol kayip kaybi
disappear vanish gone kaybol yokol
break kir kirilma kirik
cut truncate truncated kes kesik kesilme
paste yapistir
draw drawing ciz cizim
paint boya
press push bas basma
hold held keep kept tut
drop fall dus dusme
catch capture yakala yakalama
throw firlat
leave quit ayril terk
enter entry gir giris
exit cik cikis
wake uyan uyandir
burn yak yanma
melt eri
boil kayna
mix mixed mixup karis karistir karisim karisik
spend harca harcama
earn kazan
gather topla toplama
distribute distribution dagit dagitim
deliver teslim
unload flush drain bosalt bosaltma
lift kaldir
flip cevir
swap takas
replace replacement degistir degisim
insert insertion ekle ekleme
trim kirp
decode decoding coz
decrypt decryption sifrecoz
confirm confirmation onayla teyit
allow permit izin
revoke withdraw geri iptal
suspend suspended suspension askiya dondur
notify bildir
warn uyar
join katil katilim
subscribe subscriber abone
publish publishing yayinla yayimla
pin sabitle sabit
mark isaretle isaret
zoom yakinlastir
swipe kaydir
hover uzerine
focus odak odaklan
blur blurry bulanik flou
expand genislet genisleme
collapse daralt
toggle ackapa
increment artir
diff difference fark farkli different
unlock kilitac
allocate allocation ayir tahsis
mount bagla
attach tak
detach sok
disconnect disconnected disconnection kop kopma baglantikesildi drop
reconnect yenidenbaglan
accept kabul
forward ilet iletme
redirect redirection yonlendir yonlendirme
probe sonda prob
scan scanner scanning tara tarama tarayici
scrape scraping scraper crawl crawler kazima
classify classification siniflandir siniflandirma
cluster kume kumele
recognize recognition tani tanima
trace iz izleme
benchmark kiyaslama
tune tuning ayarla
scaling scalable olcekle olceklenebilir
partition shard bolumle
replicate replication replica cogalt kopya
recover recovery kurtar kurtarma
restart reboot yenidenbaslat yenidenbaslatma
shutdown kapanma
continue resume devam surdur
pause paused duraklat duraklatma
skip skipped atla atlama
ignore ignored yoksay gozardi
override overwrite overwritten uzerineyazma ezme eziyor ezdi
inherit inheritance miras devral
extend extension uzat genislet
implement implementation uygula gerceklestir
cursor imlec
pointer isaretci
stack yigin
heap yigin
scope kapsam
context baglam
interface arabirim
abstract soyut
integer int tamsayi
float floating kayannokta
precision hassasiyet hassas
byte bytes bayt
buffer buffering tampon
chunk parca
packet paket
signal sinyal
kernel core cekirdek
hardware donanim
software yazilim
embedded gomulu
firmware gomuluyazilim
chip cip yonga
processor cpu islemci
instance ornek
leader lider
bandwidth bantgenisligi
balancer balancing dengeleyici dengeleme
heartbeat kalpatisi
timer countdown sayac zamanlayici gerisayim
counter sayac
metric metrik olcut
incident olay
outage downtime interruption kesinti
experiment deney
variant varyant
funnel huni
retention elde tutma
churn kayip
plugin addon extension eklenti
macro makro
script betik
shell kabuk
console terminal konsol
command komut
argument arguman
parameter param parametre
flag bayrak
profile profil
organization org organisation organizasyon kurum kurulus
workspace calismaalani
plan tariff tarife
tier kademe
usage kullanim
dispute objection itiraz chargeback
correct dogru
exact precise tam kesin
approximate approximately yaklasik
equal esit
similar benzer
opposite inverse reverse ters zit
valid gecerli
invalid gecersiz
illegal yasadisi
available availability musait mevcut uygun
busy mesgul
idle bosta
pending bekleyen beklemede
complete completed finish finished tamamla tamamlandi bitir bitis bitti
incomplete unfinished partial partially yarim yarida kismi eksik
half yarim
multiple multi coklu birdenfazla
enough sufficient yeter yeterli
insufficient yetersiz
extra surplus fazla ekstra
used kullanilmis
unused kullanilmayan
stale outdated obsolete bayat eskimis eski
fresh taze
high yuksek
low dusuk
short kisa
long uzun
wide genis
narrow dar
bold thick kalin
thin ince
heavy agir
strong guclu
weak zayif
hard difficult zor
easy kolay
bright brightness parlak parlaklik
near nearby close yakin
far uzak
center centre middle orta merkez
corner kose
edge border kenar kenarlik
horizontal yatay
vertical dikey
red kirmizi
green yesil
blue mavi
yellow sari
black siyah
white beyaz
gray grey gri
orange turuncu
purple mor
pink pembe
brown kahverengi
zero sifir
thousand thousands binlerce
value deger
goal target objective hedef amac
pattern desen kalip
iphone ios ipad
macos osx mac
garbled mojibake corrupt corrupted bozuk
jank stutter stuttering lag laggy kasma kasiyor takilma takiliyor
freeze freezes froze donuyor dondu
oom outofmemory bellek
cycle circular recursion recursive ozyineleme
plot diagram diyagram cizge
pipeline workflow ci isakisi
flicker flickering blink titreme titriyor
overlap overlapping ustuste binme
offset shifted shift kayma kaymis kayiyor kaydi
jumpy spike spikes zipliyor sicrama dalgalanma
swallow swallowed sessizce silently yutuyor
arrive arrival gelis varis ulas
depart departure kalkis hareket
inside internal ic dahili
outside external dis harici
question query soru
opinion gorus fikir
note notes notlar
mistake yanlislik yanlis
goods merchandise mal emtia
producer manufacturer uretici
production manufacturing uretim imalat
consumer consume tuketici tuket tuketim
raw ham
speaker hoparlor konusmaci
headphone headset earphone kulaklik
keyboardlayout klavyeduzeni
fingerprint biometric biometrics parmakizi biyometrik
face yuz facial
voice ses
accent aksan
gps konum
nearby yakin
queue waitlist sira kuyruk bekleme
capacity kapasite
occupancy doluluk
utilization kullanim
reservation reserve ayirt rezerve
allergen alerjen
expirydate sonkullanma
shift nobet
supervisor amir sorumlu
responsible sorumlu
report bildir
appoint ata
resign resignation istifa
contract kontrat
signature imzala
stamp damga muhur kase
notary noter
inheritance miras
donation donate bagis
charity hayir yardim
club kulup dernek
concert konser
exhibition fair sergi fuar
museum muze
ticketing biletleme
lottery raffle cekilis piyango
survey poll anket
newsletter bulten
draft musvedde
editor duzenleyici editor
proofread duzelti
typo yazimhatasi
spelling yazim imla
grammar dilbilgisi
synonym esanlamli
dictionary sozluk
gesture hareket
timestamp zamandamgasi
homepage landing anasayfa
transition switching gecis
requirement gereksinim sart ihtiyac
simplify simplification simple sadelestir basitlestir basit sade
complex complicated karmasik
unclear ambiguous belirsiz
shared common ortak
independent bagimsiz
regression gerileme regresyon
workaround gecicicozum
client customer musteri
big large huge buyuk kocaman
small tiny little kucuk ufak
begin start basla baslat baslangic
end ending bitis son
gap hole bosluk
uninstall uninstalled kaldirma kaldirilan silen
appear appears gorun gorunuyor beliriyor
decline declined reddedildi reddet
`

/** Words that name a kind of note rather than its subject: "auth bug", "ödeme kararı". */
export const KIND = new Map(Object.entries({
  b: 'bug bugs hata hatasi bugfix fix fixed', d: 'decision decisions decided karar karari kararlar kararimiz',
  t: 'todo todos yapilacak yapilacaklar', p: 'rule rules preference preferences kural kurali kurallar tercih',
}).flatMap(([k, v]) => v.split(' ').map(w => [w, k])))

export const CONCEPT = new Map()
let id = 0
for (const line of GROUPS.trim().split('\n')) {
  id++
  for (const w of line.split(' ')) {
    const g = CONCEPT.get(w)
    if (g) { if (!g.includes(id)) g.push(id) } else CONCEPT.set(w, [id])
  }
}

// Words that appear in nearly every request to an agent ("add a test for this
// file"). They support a match but never cause one.
export const GENERIC = new Set((
  'add ekle write yaz yazma read oku fix duzelt change degistir edit duzenle update guncelle create olustur new yeni remove delete sil ' +
  'kaldir move tasi copy rename open ac close kapat start baslat stop run calistir check kontrol show goster make yap put koy test ' +
  'testing deneme file dosya code kod function fonksiyon method metod class sinif variable degisken component bilesen type tip line satir ' +
  'block blok name isim ad text yazi comment yorum commit push pull merge branch git build derle format formatla refactor clean temizle ' +
  'page sayfa screen ekran button buton list liste table tablo data veri value deger number sayi error hata bug problem sorun issue work ' +
  'works calis calisiyor calismiyor thanks tesekkur tesekkurler help yardim look bak good iyi guzel great better daha old eski last son ' +
  'first ilk little biraz big buyuk buyut small kucuk kucult up yukari down asagi left sol right sag explain acikla anlat readable okunur ' +
  'project proje app uygulama user kullanici time zaman day gun use kullan set ayarla see gor think dusun try dene ready hazir part kisim ' +
  'api endpoint handler verify kontrolu way yol thing sey issue feature ozellik continue devam idea fikir simple basit same whole butun side yan top ust bottom alt ' +
  'setting ayar config mode mod option plan sketch taslak adi adini adlari'
).split(' '))

// Pairs that look like inflections of each other but are different words.
export const DISTINCT = new Set([
  'product|production', 'log|login', 'react|reaction', 'app|apple', 'port|portal', 'form|format',
  'test|testimonial', 'note|notice', 'part|party', 'port|portable', 'sign|signal',
])
