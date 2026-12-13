(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var rowsEl = $("rows"), titleEl = $("title"), stampEl = $("stamp");
  var STORE = "receiptMaker.records", THEME = "receiptMaker.theme";
  var frozenStamp = null; // null = live clock; ISO string = opened/saved record
  var openId = null;

  /* ---------- helpers ---------- */
  function store(key, val) { try { localStorage.setItem(key, val); } catch (e) {} }
  function load(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function naira(n) {
    return "\u20A6" + Number(n || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function fmtDate(iso) {
    return new Date(iso).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "medium" });
  }
  function say(text) {
    $("msg").textContent = text;
    setTimeout(function () { if ($("msg").textContent === text) $("msg").textContent = ""; }, 3500);
  }

  /* ---------- date and time ---------- */
  function tick() {
    stampEl.textContent = fmtDate(frozenStamp || new Date().toISOString());
  }
  setInterval(tick, 1000);

  /* ---------- theme ---------- */
  // function setTheme(t) {
  //   document.documentElement.setAttribute("data-theme", t);
  //   $("themeBtn").textContent = t === "dark" ? "Day mode" : "Night mode";
  //   store(THEME, t);
  // }
    function setTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    $("themeBtn").setAttribute("aria-checked", t === "dark");
    store(THEME, t);
  }
  
  setTheme(load(THEME) || (window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
  $("themeBtn").onclick = function () {
    setTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark");
  };

  /* ---------- rows ---------- */
  function addRow(d) {
    d = d || {};
    var tr = document.createElement("tr");
    tr.innerHTML =
      '<td><input class="item" type="text" placeholder="Item name" aria-label="Item"></td>' +
      '<td><input class="qty" type="number" min="0" step="any" aria-label="Quantity"></td>' +
      '<td><input class="price" type="number" min="0" step="any" aria-label="Unit price"></td>' +
      '<td class="line-total">\u20A60.00</td>' +
      '<td class="no-print"><button class="del" type="button" aria-label="Delete row">\u00D7</button></td>';
    tr.querySelector(".item").value = d.item || "";
    tr.querySelector(".qty").value = d.qty != null ? d.qty : 1;
    tr.querySelector(".price").value = d.price != null ? d.price : "";
    rowsEl.appendChild(tr);
    recalc();
    return tr;
  }

  function readRows() {
    return Array.prototype.map.call(rowsEl.children, function (tr) {
      var qty = parseFloat(tr.querySelector(".qty").value) || 0;
      var price = parseFloat(tr.querySelector(".price").value) || 0;
      return { item: tr.querySelector(".item").value.trim(), qty: qty, price: price, total: qty * price };
    });
  }

  function recalc() {
    var sum = 0;
    readRows().forEach(function (r, i) {
      sum += r.total;
      rowsEl.children[i].querySelector(".line-total").textContent = naira(r.total);
    });
    $("grand").textContent = naira(sum);
    return sum;
  }

  rowsEl.addEventListener("input", recalc);
  rowsEl.addEventListener("click", function (e) {
    if (!e.target.classList.contains("del")) return;
    e.target.closest("tr").remove();
    if (!rowsEl.children.length) addRow();
    recalc();
    filter();
  });
  $("addBtn").onclick = function () {
    $("search").value = "";
    filter();
    addRow().querySelector(".item").focus();
  };

  /* ---------- search ---------- */
  function filter() {
    var q = $("search").value.trim().toLowerCase(), shown = 0;
    Array.prototype.forEach.call(rowsEl.children, function (tr) {
      var hit = !q || tr.querySelector(".item").value.toLowerCase().indexOf(q) > -1;
      tr.hidden = !hit;
      if (hit) shown++;
    });
    $("noMatch").hidden = shown > 0;
  }
  $("search").addEventListener("input", filter);

  /* ---------- records ---------- */
  function getRecords() {
    try { return JSON.parse(load(STORE)) || []; } catch (e) { return []; }
  }
  function renderRecords() {
    var list = getRecords(), ul = $("recordList");
    ul.innerHTML = "";
    $("noRecords").hidden = list.length > 0;
    list.slice().reverse().forEach(function (rec) {
      var li = document.createElement("li");
      var info = document.createElement("div");
      info.className = "info";
      var b = document.createElement("strong"); b.textContent = rec.title;
      var s = document.createElement("small");
      s.textContent = fmtDate(rec.date) + " \u2022 " + rec.items.length + " item(s) \u2022 " + naira(rec.total);
      info.appendChild(b); info.appendChild(s);
      var btns = document.createElement("div");
      btns.className = "btns";
      var open = document.createElement("button");
      open.className = "btn"; open.type = "button"; open.textContent = "Open";
      open.onclick = function () { openRecord(rec.id); };
      var del = document.createElement("button");
      del.className = "btn"; del.type = "button"; del.textContent = "Delete";
      del.onclick = function () {
        if (!confirm("Delete this saved record?")) return;
        store(STORE, JSON.stringify(getRecords().filter(function (r) { return r.id !== rec.id; })));
        if (openId === rec.id) openId = null;
        renderRecords();
      };
      btns.appendChild(open); btns.appendChild(del);
      li.appendChild(info); li.appendChild(btns);
      ul.appendChild(li);
    });
  }

  $("saveBtn").onclick = function () {
    var items = readRows().filter(function (r) { return r.item || r.total; });
    if (!items.length) { say("Add at least one item before saving."); return; }
    var all = getRecords();
    var rec = { id: openId || String(Date.now()), title: titleEl.value.trim() || "Untitled",
                date: frozenStamp || new Date().toISOString(), items: items, total: recalc() };
    var idx = all.findIndex(function (r) { return r.id === rec.id; });
    if (idx > -1) all[idx] = rec; else all.push(rec);
    store(STORE, JSON.stringify(all));
    openId = rec.id; frozenStamp = rec.date; tick();
    renderRecords();
    say("Record saved.");
  };

  function openRecord(id) {
    var rec = getRecords().find(function (r) { return r.id === id; });
    if (!rec) return;
    titleEl.value = rec.title;
    rowsEl.innerHTML = "";
    rec.items.forEach(addRow);
    openId = rec.id; frozenStamp = rec.date;
    $("search").value = ""; filter(); tick();
    window.scrollTo({ top: 0, behavior: "smooth" });
    say("Record opened. Save record updates it.");
  }

  $("newBtn").onclick = function () {
    rowsEl.innerHTML = ""; addRow();
    openId = null; frozenStamp = null;
    $("search").value = ""; filter(); tick();
  };

  /* ---------- exports ---------- */
  function fileName() {
    return (titleEl.value.trim() || "receipt").replace(/[^\w\-]+/g, "_") + "_" + new Date().toISOString().slice(0, 10);
  }
  function money(n) { return Number(n).toLocaleString("en-NG", { minimumFractionDigits: 2 }); }
  function filled() { return readRows().filter(function (r) { return r.item || r.total; }); }

  $("pdfBtn").onclick = function () {
    if (!window.jspdf) { say("PDF tools did not load. Check your internet connection."); return; }
    var items = filled();
    if (!items.length) { say("Add at least one item first."); return; }
    var doc = new window.jspdf.jsPDF();
    doc.setFontSize(18); doc.text(titleEl.value.trim() || "Receipt", 105, 18, { align: "center" });
    doc.setFontSize(10); doc.text(stampEl.textContent, 105, 25, { align: "center" });
    doc.autoTable({
      startY: 32,
      head: [["Item", "Qty", "Unit price (NGN)", "Total (NGN)"]],
      body: items.map(function (r) { return [r.item, r.qty, money(r.price), money(r.total)]; }),
      foot: [["", "", "Grand total", "NGN " + money(recalc())]],
      headStyles: { fillColor: [31, 107, 69] },
      footStyles: { fillColor: [235, 240, 236], textColor: 20 },
      columnStyles: { 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" } }
    });
    doc.save(fileName() + ".pdf");
  };

  $("xlsBtn").onclick = function () {
    if (!window.XLSX) { say("Excel tools did not load. Check your internet connection."); return; }
    var items = filled();
    if (!items.length) { say("Add at least one item first."); return; }
    var data = [[titleEl.value.trim() || "Receipt"], [stampEl.textContent], [],
                ["Item", "Quantity", "Unit price (NGN)", "Total (NGN)"]];
    items.forEach(function (r) { data.push([r.item, r.qty, r.price, r.total]); });
    data.push([], ["", "", "Grand total", recalc()]);
    var ws = XLSX.utils.aoa_to_sheet(data);
    ws["!cols"] = [{ wch: 28 }, { wch: 10 }, { wch: 18 }, { wch: 16 }];
    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Receipt");
    XLSX.writeFile(wb, fileName() + ".xlsx");
  };

  $("printBtn").onclick = function () { window.print(); };

  /* ---------- start ---------- */
  addRow(); tick(); renderRecords();
})();
