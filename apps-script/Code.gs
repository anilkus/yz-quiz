/**
 * Quiz backend - Google Apps Script (Google Sheet'e bağlı)
 *
 * Sekmeler:
 *   Orgun, Uzaktan : OBS şablonu aynen
 *                    OgrenciNo_StudentNo | Ad_Name | Soyad_Surname | S1 | S2
 *   Sorular        : Soru | A | B | C | D | E | Cevap
 *   Kayitlar       : (otomatik oluşur) her gönderimin tarihi ve cevap dökümü
 *
 * Puan, PUAN_SUTUNU'na (S2) metin olarak yazılır. Şablona sütun eklenmez.
 * Cevap anahtarı yalnızca Sheet'te durur, siteye hiç gönderilmez.
 */

var AYAR = {
  SINAV_ACIK: true,       // false yaparsan kimse giremez
  SORU_PUANI: 5,          // 20 soru x 5 = 100
  PUAN_SUTUNU: "S2",      // puanın yazılacağı sütun başlığı
  GIRMEDI_DEGERI: "-1",   // menüden girmeyenlere yazılan değer
  SINAV_ADI: "Yapay Zekâya Giriş Quiz"
};

var GRUPLAR = {
  orgun: { adaylar: ["orgun", "örgün", "normal"], etiket: "Örgün" },
  uzaktan: { adaylar: ["uzaktan"], etiket: "Uzaktan" }
};

// ---------- Yardımcılar ----------

function norm_(s) {
  return String(s == null ? "" : s).trim().toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i").replace(/ö/g, "o").replace(/ü/g, "u")
    .replace(/ş/g, "s").replace(/ç/g, "c").replace(/ğ/g, "g")
    .replace(/\s+/g, " ");
}

function cevapla_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function sayfaBul_(adaylar) {
  var hedef = adaylar.map(norm_);
  var sayfalar = SpreadsheetApp.getActiveSpreadsheet().getSheets();
  for (var i = 0; i < sayfalar.length; i++) {
    if (hedef.indexOf(norm_(sayfalar[i].getName())) !== -1) return sayfalar[i];
  }
  return null;
}

function grupSayfasi_(grup) {
  var g = GRUPLAR[grup];
  if (!g) throw new Error("Geçersiz grup.");
  var sh = sayfaBul_(g.adaylar);
  if (!sh) throw new Error("'" + g.etiket + "' sekmesi bulunamadı.");
  return sh;
}

// Başlık satırından sütun numaralarını bulur (1 tabanlı, yoksa 0)
function sutunlar_(sh) {
  var basliklar = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0].map(norm_);
  function bul(liste) {
    for (var i = 0; i < basliklar.length; i++) if (liste.indexOf(basliklar[i]) !== -1) return i + 1;
    return 0;
  }
  var c = {
    no: bul(["ogrencino_studentno", "ogrenci no", "no", "numara"]),
    ad: bul(["ad_name", "ad", "adi", "ad soyad", "adi soyadi"]),
    soyad: bul(["soyad_surname", "soyad", "soyadi"]),
    puan: bul([norm_(AYAR.PUAN_SUTUNU)])
  };
  if (!c.ad) throw new Error("Ad sütunu bulunamadı.");
  if (!c.puan) throw new Error("'" + AYAR.PUAN_SUTUNU + "' sütunu bulunamadı.");
  return c;
}

function ogrenciler_(sh, c) {
  var son = sh.getLastRow();
  if (son < 2) return [];
  var veri = sh.getRange(2, 1, son - 1, sh.getLastColumn()).getDisplayValues();
  var liste = [];
  veri.forEach(function (r, i) {
    var ad = String(r[c.ad - 1] || "").trim();
    if (c.soyad) ad = (ad + " " + String(r[c.soyad - 1] || "").trim()).trim();
    if (!ad) return;
    liste.push({
      satir: i + 2,
      ad: ad,
      no: c.no ? String(r[c.no - 1] || "").trim() : "",
      girdi: String(r[c.puan - 1] || "").trim() !== ""
    });
  });
  return liste;
}

function sorular_() {
  var sh = sayfaBul_(["sorular"]);
  if (!sh) throw new Error("'Sorular' sekmesi bulunamadı.");
  var son = sh.getLastRow();
  if (son < 2) return [];
  var veri = sh.getRange(2, 1, son - 1, 7).getDisplayValues();
  var liste = [];
  veri.forEach(function (r, i) {
    var metin = String(r[0] || "").trim();
    if (!metin) return;
    var secenekler = [];
    ["A", "B", "C", "D", "E"].forEach(function (h, k) {
      var s = String(r[k + 1] || "").trim();
      if (s) secenekler.push({ harf: h, metin: s });
    });
    liste.push({ id: i + 2, soru: metin, secenekler: secenekler, cevap: String(r[6] || "").trim().toUpperCase() });
  });
  return liste;
}

// ---------- Web uygulaması ----------

function doGet(e) {
  try {
    var p = (e && e.parameter) || {};
    if (p.islem === "liste") {
      var sh = grupSayfasi_(p.grup);
      var c = sutunlar_(sh);
      var liste = ogrenciler_(sh, c).map(function (o) { return { ad: o.ad, girdi: o.girdi }; });
      liste.sort(function (a, b) { return a.ad.localeCompare(b.ad, "tr"); });
      return cevapla_({ ok: true, acik: AYAR.SINAV_ACIK, noGerekli: !!c.no, ogrenciler: liste, sinavAdi: AYAR.SINAV_ADI });
    }
    if (p.islem === "sorular") {
      if (!AYAR.SINAV_ACIK) return cevapla_({ ok: false, hata: "Sınav şu an kapalı." });
      var sorular = sorular_().map(function (s) { return { id: s.id, soru: s.soru, secenekler: s.secenekler }; });
      return cevapla_({ ok: true, sorular: sorular, soruPuani: AYAR.SORU_PUANI });
    }
    return cevapla_({ ok: true, acik: AYAR.SINAV_ACIK, sinavAdi: AYAR.SINAV_ADI });
  } catch (err) {
    return cevapla_({ ok: false, hata: err.message });
  }
}

function doPost(e) {
  var kilit = LockService.getScriptLock();
  kilit.waitLock(20000);
  try {
    if (!AYAR.SINAV_ACIK) return cevapla_({ ok: false, hata: "Sınav şu an kapalı." });
    var v = JSON.parse(e.postData.contents);
    var sh = grupSayfasi_(v.grup);
    var c = sutunlar_(sh);
    var adaylar = ogrenciler_(sh, c).filter(function (o) { return o.ad === String(v.ad || "").trim(); });
    if (!adaylar.length) return cevapla_({ ok: false, hata: "Öğrenci listede bulunamadı." });
    var ogr = adaylar[0];
    if (c.no) {
      ogr = adaylar.filter(function (o) { return norm_(o.no) === norm_(v.no); })[0];
      if (!ogr) return cevapla_({ ok: false, hata: "Öğrenci numarası eşleşmedi." });
    }
    if (ogr.girdi) return cevapla_({ ok: false, hata: "Bu öğrenci sınava zaten girmiş. Tek giriş hakkı var." });

    if (v.sadeceKontrol) return cevapla_({ ok: true });

    var sorular = sorular_();
    if (!sorular.length) return cevapla_({ ok: false, hata: "Sorular henüz yüklenmemiş." });
    var cevaplar = v.cevaplar || {};
    var dogru = 0;
    var dokum = sorular.map(function (s, i) {
      var verilen = String(cevaplar[s.id] || "").toUpperCase();
      if (verilen && verilen === s.cevap) dogru++;
      return (i + 1) + ":" + (verilen || "-");
    });
    var puan = dogru * AYAR.SORU_PUANI;

    // Şablondaki gibi metin olarak yaz
    var hucre = sh.getRange(ogr.satir, c.puan);
    hucre.setNumberFormat("@");
    hucre.setValue(String(puan));

    var kayit = sayfaBul_(["kayitlar"]);
    if (!kayit) {
      kayit = SpreadsheetApp.getActiveSpreadsheet().insertSheet("Kayitlar");
      kayit.appendRow(["Tarih", "Grup", "Öğrenci No", "Ad Soyad", "Doğru", "Puan", "Cevaplar"]);
    }
    kayit.appendRow([new Date(), GRUPLAR[v.grup].etiket, "'" + ogr.no, ogr.ad, dogru, puan, dokum.join("  ")]);

    return cevapla_({ ok: true, dogru: dogru, toplamSoru: sorular.length, puan: puan });
  } catch (err) {
    return cevapla_({ ok: false, hata: err.message });
  } finally {
    kilit.releaseLock();
  }
}

// ---------- Hoca menüsü (Sheet açılınca "Quiz" menüsü çıkar) ----------

function onOpen() {
  SpreadsheetApp.getUi().createMenu("Quiz")
    .addItem("Örgün: girmeyenlere -1 yaz", "girmeyenOrgun")
    .addItem("Uzaktan: girmeyenlere -1 yaz", "girmeyenUzaktan")
    .addSeparator()
    .addItem("Örgün: OBS Excel'i hazırla", "excelOrgun")
    .addItem("Uzaktan: OBS Excel'i hazırla", "excelUzaktan")
    .addToUi();
}

function girmeyenOrgun() { girmeyenlereYaz_("orgun"); }
function girmeyenUzaktan() { girmeyenlereYaz_("uzaktan"); }
function excelOrgun() { excelHazirla_("orgun"); }
function excelUzaktan() { excelHazirla_("uzaktan"); }

function girmeyenlereYaz_(grup) {
  var ui = SpreadsheetApp.getUi();
  var cevap = ui.alert("Sınava girmeyen herkesin " + AYAR.PUAN_SUTUNU + " hücresine " + AYAR.GIRMEDI_DEGERI +
    " yazılacak. Sınav bittiyse devam et.", ui.ButtonSet.OK_CANCEL);
  if (cevap !== ui.Button.OK) return;
  var sh = grupSayfasi_(grup);
  var c = sutunlar_(sh);
  var n = 0;
  ogrenciler_(sh, c).forEach(function (o) {
    if (!o.girdi) {
      var h = sh.getRange(o.satir, c.puan);
      h.setNumberFormat("@");
      h.setValue(AYAR.GIRMEDI_DEGERI);
      n++;
    }
  });
  ui.alert(n + " öğrenciye " + AYAR.GIRMEDI_DEGERI + " yazıldı.");
}

// Sadece o grubun sekmesini "Ogrenciler" adıyla ayrı bir dosyaya kopyalar, indirme linki verir
function excelHazirla_(grup) {
  var sh = grupSayfasi_(grup);
  var veri = sh.getDataRange().getDisplayValues();
  var ad = "Sablon_" + GRUPLAR[grup].etiket + "_" + Utilities.formatDate(new Date(), "Europe/Istanbul", "yyyy-MM-dd");
  var yeni = SpreadsheetApp.create(ad);
  var hedef = yeni.getSheets()[0];
  hedef.setName("Ogrenciler");
  var alan = hedef.getRange(1, 1, veri.length, veri[0].length);
  alan.setNumberFormat("@");
  alan.setValues(veri);
  SpreadsheetApp.flush();
  var link = "https://docs.google.com/spreadsheets/d/" + yeni.getId() + "/export?format=xlsx";
  var html = HtmlService.createHtmlOutput(
    '<p style="font-family:sans-serif">' + ad + ' hazır.</p>' +
    '<p style="font-family:sans-serif"><a href="' + link + '" target="_blank">Excel olarak indir (.xlsx)</a></p>'
  ).setWidth(320).setHeight(120);
  SpreadsheetApp.getUi().showModalDialog(html, "OBS Excel");
}
