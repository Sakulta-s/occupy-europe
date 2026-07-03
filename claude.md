# HOI-Lite: Tarayıcı Tabanlı Avrupa Strateji Oyunu — Prototip İsteği

## Genel Amaç
Next.js (App Router) ile çalışan, tarayıcı tabanlı, Hearts of Iron 4'ten esinlenen ama çok daha basit bir gerçek-zamanlı strateji oyunu prototipi istiyorum. Harita sadece Avrupa'yı kapsayacak, 1936 döneminden esinlenilmiş ~20-25 ülke ile. Ülkeler tek parça poligon olacak, alt bölge bölünmesi OLMAYACAK.

## Teknoloji Yığını
- Next.js (App Router)
- Zustand (state yönetimi)
- SVG tabanlı harita render
- TypeScript

## Klasör Yapısı (bu iskeleti kullan)
```
app/
  page.tsx
  game/page.tsx
components/
  map/GameMap.tsx, CountryPolygon.tsx, MapControls.tsx
  ui/ResourcePanel.tsx, TimeControl.tsx, CountryPanel.tsx, ArmyPanel.tsx
  army/ArmyMarker.tsx
lib/
  game-engine/
    tick.ts          # ana oyun döngüsü
    economy.ts        # para/gelir hesaplama
    combat.ts          # ordu çatışma mantığı
    diplomacy.ts        # savaş/barış/ittifak durumları
    peace.ts             # barış anlaşması seçenekleri
    ai.ts                 # AI ülke karar mantığı
  types/
    game.types.ts
    army.types.ts
    diplomacy.types.ts
  data/
    initial-map.json    # ülke poligonları + occupation point'ler
store/
  gameStore.ts
```

## 1. Harita
- Sadece Avrupa, ~20-25 ülke (Almanya, Fransa, İngiltere, İtalya, SSCB'nin Avrupa kısmı, Polonya, İspanya, İskandinav ülkeleri, Balkanlar, Benelüks vb.)
- Her ülke TEK PARÇA poligon (alt bölge bölünmesi yok)
- Her ülkenin haritada görünen ama ayrı poligon olmayan bir dizi "işgal noktası" (occupation point) olacak — bunlar haritada küçük ikon/nokta olarak gösterilebilir, ayrı poligon çizilmesine gerek yok
- İşgal noktası SAYISI her oyun başlatıldığında RASTGELE belirlenir, AMA ülke büyüklüğüne göre bir ARALIK içinde rastgele olmalı (sabit sayı değil, dinamik ama orantılı):
  - Küçük ülkeler (Lüksemburg, Estonya gibi): 1-2 arası rastgele
  - Orta ülkeler (Polonya, İtalya, İspanya gibi): 2-4 arası rastgele
  - Büyük ülkeler (Almanya, SSCB, Fransa): 3-5 arası rastgele
  - Ülke büyüklüğü, ülkenin harita alanına (poligon büyüklüğüne) göre otomatik sınıflandırılabilir
- Bir ülkenin TÜM işgal noktaları düşman tarafından ele geçirilince o ülke işgal edilmiş/kapitüle olmuş sayılır

## 2. Ordu Sistemi
- Oyuncu "W" tuşuna basınca (veya bir UI butonuyla) yeni ordu oluşturabilir/asker basabilir
- Birden fazla ordu olabilir, her biri ayrı ayrı tıklanıp seçilebilir ve yönetilebilir
- Seçili orduya SAĞ TIK ile hedef gösterilir, ordu o yöne otomatik ilerler
- Ordu bir düşman ülke sınırına girdiğinde:
  - O bölgedeki en yakın işgal noktasına ilerler ve ele geçirmeye çalışır
  - Sayıca üstün olan taraf çatışmayı kazanır (basit sayısal karşılaştırma — en güçlü asker sayısı kazanır)
- Ordunun gücü, mensup olduğu ülkenin genel gücüne bağlı olacak (bkz. Ekonomi bölümü)

## 3. Diplomasi Sistemi (savaş / barış / ittifak)
Üç durum olacak, her ülke çifti arasında bu üç durumdan biri geçerli:
- **Barış**: Ordunuz bu ülkenin sınırlarına GİREMEZ (engellenir)
- **Savaş**: Ordunuz bu ülkenin sınırlarına girebilir ve işgal noktalarını ele geçirebilir
- **İttifak**: Ordunuz bu ülkenin sınırlarından geçebilir/içeri girebilir AMA işgal etmez, sadece geçiş yapar

## 4. Barış Anlaşması Seçenekleri
Bir savaş sona erdiğinde (bir taraf kapitüle olduğunda veya taraflar barış teklif ettiğinde) şu seçeneklerden biri (veya birkaçı) uygulanabilsin:
- **Savaş tazminatı**: Kaybeden taraf kazanana belirli miktarda para öder
- **Toprak alma**: Kazanan taraf, kaybedenin bazı işgal noktalarını/topraklarını kalıcı olarak alır
- **Vasallik**: Kaybeden ülke, kazananın vasalı olur (bağımsızlığını kaybeder ama tamamen silinmez, ekonomik/askeri olarak kazanana bağlı hale gelir)

## 5. Ekonomi Sistemi
- Her ülke oyuna **1000 birim para** ile başlar
- Her tur (tick), ülkenin gücüne bağlı olarak otomatik +para geliri eklenir
- Ülke gücü, şimdilik ÜLKENİN BOYUTUNA (harita alanına/poligon büyüklüğüne) endeksli olsun — büyük ülke = yüksek gelir = güçlü ordu
- Ülkenin askeri gücü de bu ülke gücüne bağlı olsun (büyük/güçlü ülke daha güçlü/daha fazla asker üretebilir)
- Asker üretim maliyeti: 1 asker = 10 para (yani 1000 başlangıç parasıyla ilk turda en fazla 100 asker üretilebilir, gelir arttıkça üretim de artar)

## 6. AI Oyuncular
- Oyuncu dışındaki tüm ülkeler AI tarafından yönetilecek
- AI ülkeler, oyuncunun kullanabildiği TÜM sistemleri (savaş ilanı, barış teklifi, ittifak teklifi, asker üretimi, ordu hareketi) belirli olasılıklarla kendiliğinden kullanabilecek
- AI karar döngüsü her tick'te değil, birkaç tick'te bir çalışsın (performans için)
- Başlangıç için basit olasılık tabanlı mantık yeterli: örn. "komşu ülkeyle güç farkı büyükse %X ihtimalle savaş ilan et", "ittifaksız komşuya %Y ihtimalle ittifak teklif et" gibi

## 7. Zaman Akışı
- Gerçek zamanlı, hız kontrolü olacak (1x / 2x / 4x / Pause)
- Gerçek geçen süreye göre oyun-içi gün hesaplansın (drift olmaması için delta-time mantığı kullan, sabit setInterval'a güvenme)

## Kapsam Notu
Bu bir PROTOTİP — amaç tüm sistemlerin ÇALIŞAN bir iskeletini kurmak, ince denge (asker maliyetleri, AI zeka seviyesi, gelir formülünün kesin katsayıları) sonradan elle ayarlanacak. Kodun okunabilir, modüler ve üzerine kolayca eklenebilir olması önceliklidir — gereksiz karmaşıklık veya aşırı mühendislik istemiyorum.