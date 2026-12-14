/* catalog-basic: отрисовка каталога из data.json + меню + форма заявки */
(function () {
  "use strict";

  var grid = document.getElementById("products-grid");
  var form = document.querySelector("[data-lead-form]");
  var statusEl = document.querySelector("[data-form-status]");

  /* ---------- Утилиты ---------- */
  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatPrice(value) {
    var raw = String(value == null ? "" : value).trim();
    if (!raw) return "";
    /* Сохраняем слова вокруг числа: «от 590», «1 200 ₽», «по запросу» */
    var match = raw.match(/^(\D*?)([\d\s]+)(.*)$/);
    if (!match) return raw;
    var number = Number(match[2].replace(/\s/g, ""));
    if (!number && number !== 0) return raw;
    return match[1] + number.toLocaleString("ru-RU") + match[3];
  }

  /* ---------- Каталог ---------- */
  function renderProducts(items) {
    if (!grid) return;

    var visible = (items || []).filter(function (item) {
      return item && item.visible !== false && item.name;
    });

    if (!visible.length) {
      grid.innerHTML = '<p class="notice">Каталог временно обновляется. Позвоните нам — подберём вариант и назовём цену.</p>';
      return;
    }

    grid.innerHTML = visible.map(function (item) {
      var price = formatPrice(item.price);
      var unit = esc(item.unit || "");
      var badge = item.badge ? '<span class="product__badge">' + esc(item.badge) + "</span>" : "";
      return (
        '<article class="card product">' +
          '<div class="product__media">' +
            photo(item) +
            badge +
          "</div>" +
          '<div class="product__body">' +
            "<h3>" + esc(item.name) + "</h3>" +
            '<p class="product__desc">' + esc(item.desc || "") + "</p>" +
            '<div class="product__foot">' +
              '<div class="product__price">' +
                "<strong>" + esc(price) + "</strong>" +
                "<span>" + unit + "</span>" +
              "</div>" +
              '<button class="btn btn--ghost btn--sm" type="button" data-order="' + esc(item.name) + '">Выбрать</button>' +
            "</div>" +
          "</div>" +
        "</article>"
      );
    }).join("");

    /* Кнопка «Заказать» подставляет услугу в форму */
    grid.addEventListener("click", function (event) {
      var button = event.target.closest("[data-order]");
      if (!button) return;
      var target = document.getElementById("zayavka");
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      if (form) {
        var field = form.querySelector('[name="product"]');
        if (field) field.value = button.getAttribute("data-order");
      }
      var nameInput = document.getElementById("name");
      if (nameInput) setTimeout(function () { nameInput.focus({ preventScroll: true }); }, 500);
    });
  }

  function renderSchema(items) {
    if (!items || !items.length) return;
    var data = {
      "@context": "https://schema.org",
      "@type": "ItemList",
      "itemListElement": items.filter(function (i) { return i.visible !== false; }).map(function (item, index) {
        return {
          "@type": "ListItem",
          "position": index + 1,
          "item": {
            "@type": "Product",
            "name": item.name,
            "description": item.desc || "",
            "image": item.image || ""
          }
        };
      })
    };
    var script = document.createElement("script");
    script.type = "application/ld+json";
    script.textContent = JSON.stringify(data);
    document.head.appendChild(script);
  }

  /* ---------- Контакты из data.json ---------- */
  function applySite(site) {
    if (!site) return;

    Object.keys(site).forEach(function (key) {
      var value = site[key];
      if (!value) return;

      document.querySelectorAll('[data-site="' + key + '"]').forEach(function (el) {
        if (el.hasAttribute("data-site-href")) {
          if (key === "phone") {
            el.href = "tel:" + String(value).replace(/[^\d+]/g, "");
          } else if (key === "email") {
            el.href = "mailto:" + value;
          } else if (key === "whatsapp") {
            el.href = "https://wa.me/" + String(value).replace(/\D/g, "") +
              "?text=" + encodeURIComponent("Здравствуйте! Хочу узнать цены.");
          }
        }
        /* Текст обновляем только у простых элементов, чтобы не затереть иконки */
        if (!el.children.length) el.textContent = value;
      });
    });

    var digits = String(site.phone || "").replace(/[^\d+]/g, "");
    if (digits) {
      document.querySelectorAll('a[href^="tel:"]').forEach(function (link) {
        link.href = "tel:" + digits;
      });
    }
  }

  function loadCatalog() {
    if (!grid) return;

    /* При открытии файла напрямую (file://) fetch к data.json блокируется браузером */
    (location.protocol==="file:" ? Promise.resolve({ok:true,json:()=>offline}) : fetch("data.json?t=" + Date.now(), { cache: "no-store" }))
      .then(function (response) {
        if (!response.ok) throw new Error("HTTP " + response.status);
        return response.json();
      })
      .then(function (data) {
        applySite(data.site || {});
        var items = Array.isArray(data.items) ? data.items : [];
        renderProducts(items);
        renderSchema(items); init(items.filter(x=>x.visible!==false));
      })
      .catch(function (error) {
        console.error("Не удалось загрузить data.json:", error);
        grid.innerHTML =
          '<p class="notice">Не удалось загрузить каталог. ' +
          "Если открываете сайт локально — запустите <b>preview.cmd</b> и зайдите на " +
          '<a href="http://localhost:8080/">http://localhost:8080/</a>. ' +
          "Или позвоните нам — назовём цены по телефону.</p>";
      });
  }

  /* ---------- Мобильное меню ---------- */
  var burger = document.querySelector("[data-burger]");
  var nav = document.getElementById("nav");
  if (burger && nav) {
    burger.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      burger.setAttribute("aria-expanded", open ? "true" : "false");
      burger.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
    });
    nav.addEventListener("click", function (event) {
      if (event.target.closest("a")) {
        nav.classList.remove("is-open");
        burger.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* ---------- Год в подвале ---------- */
  document.querySelectorAll("[data-year]").forEach(function (el) {
    el.textContent = String(new Date().getFullYear());
  });

  /* ---------- Форма заявки ---------- */
  function setStatus(text, kind) {
    if (!statusEl) return;
    statusEl.textContent = text;
    statusEl.className = "form__status" + (kind ? " form__status--" + kind : "");
  }


  function photo(item){
    let n=item.tile,x=n%2,y=Math.floor(n/2)
    return '<div class="photo" style="--x:'+(-2-100*x)+'%;--y:'+(-2-100*y)+'%;--ox:'+(25+50*x)+'%;--oy:'+(16.67+33.33*y)+'%"><img alt="'+esc(item.name)+'" src="'+esc(item.image)+'"></div>'
  }
  function init(items){
    const $=id=>document.getElementById(id),s=$('service'),f=$('factor'),field=form.elements.product
    $('cover').innerHTML=photo(items[0])
    if($('comparison')){let c=$('comparison');c.innerHTML=photo(items[0])+'<div class="before">'+photo(items[0])+'</div><input aria-label="Сравнение покрытия" type="range">';c.lastChild.oninput=e=>c.children[1].style.clipPath='inset(0 '+(100-e.target.value)+'% 0 0)'};items.forEach((v,j)=>s.add(new Option(v.name,j)))
    function update(){
      let v=items[s.value],price=Math.round(+v.price*(f?+f.value:1))
      $('result').textContent=formatPrice(price)+' ₽'
      field.value=v.name+(f?' · '+f.selectedOptions[0].text:'')
    }
    s.onchange=update;if(f)f.onchange=update;update()
    let modal=document.querySelector('dialog'),index=0
    function show(j){index=j; $('large').innerHTML=photo(items[j]);modal.showModal()}
    $('closePhoto').onclick=()=>modal.close()
    $('next').onclick=()=>show((index+1)%items.length)
    grid.querySelectorAll('article').forEach((a,j)=>{
      let media=a.querySelector('.product__media')
      media.tabIndex=0;media.role='button';media.style.cursor='zoom-in'
      media.onclick=()=>show(j);media.onkeydown=e=>{if(e.key==='Enter')show(j)}
    })
    grid.addEventListener('click',e=>{let b=e.target.closest('[data-order]');if(b){s.value=items.findIndex(v=>v.name===b.dataset.order);update()}})
  }
  form.onsubmit=e=>{e.preventDefault();setStatus('Форма заполнена верно. В демоверсии заявка не отправляется.','ok')}
  loadCatalog()
})();
