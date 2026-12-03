/**
 * Quiz backend - Google Apps Script (Google Sheet'e bağlı)
 *
 * Sheet sekmeleri:
 *   Orgun    : Ad Soyad | Öğrenci No (opsiyonel) | Puan | Tarih
 *   Uzaktan  : Ad Soyad | Öğrenci No (opsiyonel) | Puan | Tarih
 *   Sorular  : Soru | A | B | C | D | E | Cevap
 *   Kayitlar : (otomatik oluşur) her gönderimin cevap dökümü
 *
 * Puan ve Tarih sütunları yoksa script kendisi ekler.
 * Cevap anahtarı sadece burada (Sheet'te) durur, siteye hiç gitmez.
 */

var AYAR = {
  SINAV_ACIK: true,      // false yaparsan kimse giremez
  SORU_PUANI: 5,         // 20 soru x 5 = 100
  SINAV_ADI: "Quiz"
};

var GRUPLAR = { orgun: ["orgun", "örgün", "normal"], uzaktan: ["uzaktan", "uzaktan ogretim", "uzaktan öğretim"] };

function norm_(s) {
  return String(s || "").trim().toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i").replace(/ö/g, "o").replace(/ü/g, "u")
    .replace(/ş/g, "s").replace(/ç/g, "c").replace(/ğ/g, "g")
    .replace(/\s+/g, " ");
}

function cevapla_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function sayfaBul_(adaylar) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var hedef = adaylar.map(norm_);
  var sayfalar = ss.getSheets();
  for (var i = 0; i < sayfalar.length; i++) {
    if (hedef.indexOf(norm_(sayfalar[i].getName())) !== -1) return sayfalar[i];
  }
  return null;
}

function grupSayfasi_(grup) {
  var adaylar = GRUPLAR[grup];
  if (!adaylar) throw new Error("Geçersiz grup.");
  var sh = sayfaBul_(adaylar);
  if (!sh) throw new Error("'" + grup + "' sekmesi bulunamadı.");
  return sh;
}

// Başlık satırından sütunları bulur, Puan/Tarih yoksa ekler
function sutunlar_(sh) {
  var sonSutun = Math.max(sh.getLastColumn(), 1);
  var basliklar = sh.getRange(1, 1, 1, sonSutun).getValues()[0].map(norm_);
  function bul(testler) {
    for (var i = 0; i < basliklar.length; i++) {
      for (var j = 0; j < testler.length; j++) if (testler[j](basliklar[i])) return i + 1;
    }
    return 0;
  }
  var c = {
    ad: bul([function (b) { return b === "ad soyad" || b === "adi soyadi" || b === "ad-soyad" || b === "isim" || b === "ogrenci adi"; },
             function (b) { return b.indexOf("ad") === 0 && b.indexOf("soyad") !== -1; }]),
    no: bul([function (b) { return b === "no" || b === "ogrenci no" || b === "numara" || b === "ogrenci numarasi"; },
             function (b) { return b.indexOf("numara") !== -1 || /(^| )no$/.test(b); }]),
    puan: bul([function (b) { return b === "puan" || b === "not" || b === "quiz puani"; }]),
    tarih: bul([function (b) { return b === "tarih" || b === "giris tarihi"; }])
  };
  if (!c.ad) c.ad = 1; // başlık tanınmazsa ilk sütun isim kabul edilir
  if (!c.puan) { c.puan = sh.getLastColumn() + 1; sh.getRange(1, c.puan).setValue("Puan"); }
  if (!c.tarih) { c.tarih = sh.getLastColumn() + 1; sh.getRange(1, c.tarih).setValue("Tarih"); }
  return c;
}

function ogrenciler_(sh, c) {
  var son = sh.getLastRow();
  if (son < 2) return [];
  var veri = sh.getRange(2, 1, son - 1, sh.getLastColumn()).getValues();
  var liste = [];
  veri.forEach(function (r, i) {
    var ad = String(r[c.ad - 1] || "").trim();
    if (!ad) return;
    liste.push({
      satir: i + 2,
      ad: ad,
      no: c.no ? String(r[c.no - 1] || "").trim() : "",
      girdi: String(r[c.puan - 1]).trim() !== ""
    });
  });
  return liste;
}

function sorular_() {
  var sh = sayfaBul_(["sorular"]);
  if (!sh) throw new Error("'Sorular' sekmesi bulunamadı.");
  var son = sh.getLastRow();
  if (son < 2) return [];
  var veri = sh.getRange(2, 1, son - 1, 7).getValues();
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
    var ogr = ogrenciler_(sh, c).filter(function (o) { return o.ad === String(v.ad || "").trim(); })[0];
    if (!ogr) return cevapla_({ ok: false, hata: "Öğrenci listede bulunamadı." });
    if (c.no && norm_(ogr.no) !== norm_(v.no)) return cevapla_({ ok: false, hata: "Öğrenci numarası eşleşmedi." });
    if (ogr.girdi) return cevapla_({ ok: false, hata: "Bu öğrenci sınava zaten girmiş. Tek giriş hakkı var." });

    // Sadece numara kontrolü istenirse (sınava başlamadan önce)
    if (v.sadeceKontrol) return cevapla_({ ok: true });

    var sorular = sorular_();
    var cevaplar = v.cevaplar || {};
    var dogru = 0;
    var dokum = sorular.map(function (s, i) {
      var verilen = String(cevaplar[s.id] || "").toUpperCase();
      if (verilen && verilen === s.cevap) dogru++;
      return (i + 1) + ":" + (verilen || "-");
    });
    var puan = dogru * AYAR.SORU_PUANI;
    var simdi = new Date();

    sh.getRange(ogr.satir, c.puan).setValue(puan);
    sh.getRange(ogr.satir, c.tarih).setValue(simdi);

    var kayit = sayfaBul_(["kayitlar"]);
    if (!kayit) {
      kayit = SpreadsheetApp.getActiveSpreadsheet().insertSheet("Kayitlar");
      kayit.appendRow(["Tarih", "Grup", "Ad Soyad", "Doğru", "Puan", "Cevaplar"]);
    }
    kayit.appendRow([simdi, v.grup, ogr.ad, dogru, puan, dokum.join("  ")]);

    return cevapla_({ ok: true, dogru: dogru, toplamSoru: sorular.length, puan: puan });
  } catch (err) {
    return cevapla_({ ok: false, hata: err.message });
  } finally {
    kilit.releaseLock();
  }
}
