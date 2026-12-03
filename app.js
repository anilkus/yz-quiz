(function () {
  const API = window.API_URL || "";
  const DEMO = !API;
  const $ = (id) => document.getElementById(id);
  const GRUP_AD = { orgun: "Normal Öğretim", uzaktan: "Uzaktan Öğretim" };

  let grup = null;
  let noGerekli = false;
  let sorular = [];
  let gonderiliyor = false;
  let bitti = false;

  const kacis = (m) =>
    String(m).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const karistir = (dizi) => {
    const a = dizi.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  function goster(id) {
    ["adim-tur", "adim-ogrenci", "adim-sinav", "adim-sonuc"].forEach((a) => ($(a).hidden = a !== id));
    window.scrollTo(0, 0);
  }

  function hataYaz(el, mesaj) {
    $(el).textContent = mesaj || "";
    $(el).hidden = !mesaj;
  }

  // ---------- API ----------

  async function apiGet(params) {
    if (DEMO) return demoGet(params);
    const r = await fetch(API + "?" + new URLSearchParams(params));
    return r.json();
  }

  async function apiPost(govde) {
    if (DEMO) return demoPost(govde);
    const r = await fetch(API, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(govde),
    });
    return r.json();
  }

  // ---------- Adım 1: tür ----------

  document.querySelectorAll(".tur").forEach((b) =>
    b.addEventListener("click", () => {
      grup = b.dataset.grup;
      listeYukle();
    })
  );

  $("geri").addEventListener("click", () => goster("adim-tur"));

  // ---------- Adım 2: öğrenci ----------

  async function listeYukle() {
    goster("adim-ogrenci");
    hataYaz("hata1");
    $("grup-baslik").textContent = `${GRUP_AD[grup]} · Adını seç`;
    const sec = $("ogrenci");
    sec.innerHTML = `<option value="">Yükleniyor...</option>`;
    $("basla").disabled = true;
    try {
      const v = await apiGet({ islem: "liste", grup });
      if (!v.ok) throw new Error(v.hata);
      if (v.sinavAdi) $("baslik").textContent = v.sinavAdi;
      if (!v.acik) return hataYaz("hata1", "Sınav şu an kapalı.");
      noGerekli = !!v.noGerekli;
      $("no-alan").hidden = !noGerekli;
      sec.innerHTML =
        `<option value="">Adını seç...</option>` +
        v.ogrenciler
          .map((o) =>
            o.girdi
              ? `<option disabled>${kacis(o.ad)} (girdi)</option>`
              : `<option value="${kacis(o.ad)}">${kacis(o.ad)}</option>`
          )
          .join("");
    } catch (e) {
      sec.innerHTML = `<option value="">Liste yüklenemedi</option>`;
      hataYaz("hata1", "Öğrenci listesi yüklenemedi. " + (e.message || ""));
    }
  }

  const baslaKontrol = () => {
    $("basla").disabled = !$("ogrenci").value || (noGerekli && !$("no").value.trim());
  };
  $("ogrenci").addEventListener("change", baslaKontrol);
  $("no").addEventListener("input", baslaKontrol);

  $("basla").addEventListener("click", async () => {
    hataYaz("hata1");
    $("basla").disabled = true;
    $("basla").textContent = "Kontrol ediliyor...";
    try {
      const k = await apiPost({ grup, ad: $("ogrenci").value, no: $("no").value.trim(), sadeceKontrol: true });
      if (!k.ok) throw new Error(k.hata);
      const v = await apiGet({ islem: "sorular" });
      if (!v.ok) throw new Error(v.hata);
      sorular = karistir(v.sorular).map((s) => ({ ...s, secenekler: karistir(s.secenekler) }));
      sinavCiz();
    } catch (e) {
      hataYaz("hata1", e.message || "Bir hata oluştu.");
    } finally {
      $("basla").textContent = "Sınava Başla";
      baslaKontrol();
    }
  });

  // ---------- Adım 3: sınav ----------

  function sinavCiz() {
    $("kim").textContent = `${$("ogrenci").value} · ${GRUP_AD[grup]}`;
    $("sinav-form").innerHTML = sorular
      .map((s, i) => {
        // Seçenekler karıştırıldığı için harfler ekranda yeniden A, B, C... olarak gösterilir
        const secenekler = s.secenekler
          .map(
            (o, k) => `
          <label class="secenek">
            <input type="radio" name="s${s.id}" value="${o.harf}">
            <span class="harf">${"ABCDE"[k]})</span>
            <span>${kacis(o.metin)}</span>
          </label>`
          )
          .join("");
        return `<div class="kart soru">
          <div class="soru-no">Soru ${i + 1}</div>
          <p class="soru-metin">${kacis(s.soru)}</p>
          ${secenekler}
        </div>`;
      })
      .join("");
    ilerlemeGuncelle();
    goster("adim-sinav");
  }

  function cevaplar() {
    const c = {};
    sorular.forEach((s) => {
      const isaretli = document.querySelector(`input[name="s${s.id}"]:checked`);
      if (isaretli) c[s.id] = isaretli.value;
    });
    return c;
  }

  function ilerlemeGuncelle() {
    const n = Object.keys(cevaplar()).length;
    $("ilerleme").textContent = `${n} / ${sorular.length}`;
    const bos = sorular.length - n;
    $("bos-uyari").textContent = bos ? `${bos} soru boş. Boş sorular 0 puan sayılır.` : "Tüm soruları cevapladın.";
  }

  $("sinav-form").addEventListener("change", ilerlemeGuncelle);

  $("gonder").addEventListener("click", () => {
    $("gonder").hidden = true;
    $("onay").hidden = false;
  });
  $("onay-hayir").addEventListener("click", () => {
    $("gonder").hidden = false;
    $("onay").hidden = true;
  });

  $("onay-evet").addEventListener("click", async () => {
    if (gonderiliyor) return;
    gonderiliyor = true;
    hataYaz("hata2");
    $("onay-evet").disabled = true;
    $("onay-evet").textContent = "Gönderiliyor...";
    try {
      const v = await apiPost({ grup, ad: $("ogrenci").value, no: $("no").value.trim(), cevaplar: cevaplar() });
      if (!v.ok) throw new Error(v.hata);
      bitti = true;
      $("puan").textContent = v.puan;
      $("sonuc-detay").textContent = `${v.toplamSoru} sorudan ${v.dogru} doğru · ${$("ogrenci").value}`;
      goster("adim-sonuc");
    } catch (e) {
      hataYaz("hata2", (e.message || "Gönderilemedi.") + " İnternetini kontrol edip tekrar dene.");
      $("onay-evet").disabled = false;
      $("onay-evet").textContent = "Evet, gönder";
    } finally {
      gonderiliyor = false;
    }
  });

  window.addEventListener("beforeunload", (e) => {
    if (!$("adim-sinav").hidden && !bitti) {
      e.preventDefault();
      e.returnValue = "";
    }
  });

  // ---------- Demo (API_URL boşken) ----------

  const demoOgrenciler = { orgun: ["Ahmet Yılmaz", "Ayşe Demir", "Mehmet Kaya"], uzaktan: ["Zeynep Çelik", "Ali Şahin"] };
  const demoGirenler = new Set();
  const demoSorular = Array.from({ length: 20 }, (_, i) => ({
    id: i + 2,
    soru: `Örnek soru ${i + 1}: Ders notları yüklenince buraya gerçek soru gelecek.`,
    secenekler: ["A", "B", "C", "D", "E"].map((h) => ({ harf: h, metin: `Seçenek ${h}` })),
    cevap: "A",
  }));

  function demoGet(p) {
    if (p.islem === "liste")
      return {
        ok: true,
        acik: true,
        noGerekli: false,
        sinavAdi: "Quiz (demo)",
        ogrenciler: demoOgrenciler[p.grup].map((ad) => ({ ad, girdi: demoGirenler.has(ad) })),
      };
    if (p.islem === "sorular")
      return { ok: true, soruPuani: 5, sorular: demoSorular.map(({ cevap, ...s }) => s) };
  }

  function demoPost(v) {
    if (demoGirenler.has(v.ad)) return { ok: false, hata: "Bu öğrenci sınava zaten girmiş." };
    if (v.sadeceKontrol) return { ok: true };
    demoGirenler.add(v.ad);
    const dogru = demoSorular.filter((s) => v.cevaplar[s.id] === s.cevap).length;
    return { ok: true, dogru, toplamSoru: 20, puan: dogru * 5 };
  }
})();
