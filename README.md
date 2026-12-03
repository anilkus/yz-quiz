# Quiz

Bilgisayar Programcılığı öğrencileri için tek girişlik online quiz. 20 soru, her biri 5 puan. Normal ve uzaktan öğretim ayrı listeler.

Site GitHub Pages'te çalışır, öğrenci listesi, sorular ve puanlar bir Google Sheet'te durur. Cevap anahtarı siteye hiç gönderilmez, puan sunucuda hesaplanır.

## Kurulum

1. **Google Sheet:** Öğrenci Excel'ini Google Drive'a yükle, Google E-Tablolar olarak aç. Sekmeler:
   - `Orgun` ve `Uzaktan`: OBS şablonu aynen (`OgrenciNo_StudentNo | Ad_Name | Soyad_Surname | S1 | S2`). Öğrenci girişte numarasını da yazar. Puan `S2`'ye metin olarak yazılır, şablona sütun eklenmez.
   - `Sorular`: `Soru | A | B | C | D | E | Cevap` (Cevap sütununa harf: A, B...).
2. **Apps Script:** Sheet'te Uzantılar > Apps Script. `apps-script/Code.gs` içeriğini yapıştır, kaydet.
3. **Dağıt:** Dağıt > Yeni dağıtım > Web uygulaması. "Şu kullanıcı olarak çalıştır: Ben", "Erişimi olanlar: Herkes". Çıkan `/exec` adresini kopyala.
4. `config.js` içindeki `window.API_URL` değerine yapıştır.
5. Repo Settings > Pages > Branch: `main` / root.

## Kullanım

- Sınavı kapatmak için `Code.gs` içinde `SINAV_ACIK: false` yapıp yeni sürüm dağıt.
- Sınav bitince Sheet'teki **Quiz** menüsünden: "girmeyenlere -1 yaz", ardından "OBS Excel'i hazırla". Sadece o grubun `Ogrenciler` sayfasını içeren .xlsx indirilir.
- `Kayitlar` sekmesinde her gönderimin tarihi ve cevapları durur (itiraz için).
- Bir öğrenciye tekrar hak vermek için o satırdaki `S2` hücresini sil.

`API_URL` boşken site demo modda açılır, hiçbir şey kaydedilmez.
