// App shell dùng chung cho các trang trong pages/sv, pages/gv, pages/dn (theo bản mẫu sv/01_trang-chu.html):
// sidebar thu gọn / ngăn kéo trên mobile, hộp thoại đăng xuất, nút có data-href.
// Hiệu ứng nút (gợn sóng, lún nhẹ, công tắc) nằm ở ux-effects.js.

// ---------- Hộp thoại đăng xuất (gọi từ onclick trong HTML) ----------
function openLogoutModal() {
  var modal = document.getElementById('logout-modal');
  var card = document.getElementById('logout-modal-card');
  if (!modal || !card) return;
  modal.classList.remove('opacity-0', 'pointer-events-none');
  modal.classList.add('opacity-100');
  card.classList.remove('scale-95');
  card.classList.add('scale-100');
}

function closeLogoutModal() {
  var modal = document.getElementById('logout-modal');
  var card = document.getElementById('logout-modal-card');
  if (!modal || !card) return;
  modal.classList.add('opacity-0', 'pointer-events-none');
  modal.classList.remove('opacity-100');
  card.classList.add('scale-95');
  card.classList.remove('scale-100');
}

(function () {
  var sidebar = document.getElementById('sidebar');
  var toggleBtn = document.getElementById('hamburger-btn');
  var backdrop = document.getElementById('sidebar-backdrop');

  function isMobile() { return window.innerWidth < 768; }

  function setDrawer(open) {
    sidebar.classList.toggle('is-open', open);
    backdrop.classList.toggle('hidden', !open);
  }

  if (sidebar && toggleBtn && backdrop) {
    toggleBtn.addEventListener('click', function (e) {
      e.preventDefault();
      if (isMobile()) setDrawer(!sidebar.classList.contains('is-open'));
      else sidebar.classList.toggle('collapsed'); // desktop: 260px <-> 72px
    });

    backdrop.addEventListener('click', function () { setDrawer(false); });

    window.addEventListener('resize', function () {
      if (isMobile()) sidebar.classList.remove('collapsed');
      else setDrawer(false);
    });
  }

  // Nút (không phải thẻ <a>) cần chuyển trang: <button data-href="...">
  document.querySelectorAll('[data-href]').forEach(function (el) {
    el.addEventListener('click', function (e) {
      e.preventDefault();
      window.location.href = el.getAttribute('data-href');
    });
  });

  // Menu "Tạo mới" (Doanh nghiệp): bấm ra ngoài hoặc Esc thì đóng
  document.addEventListener('click', function (e) {
    document.querySelectorAll('.create-menu[open]').forEach(function (menu) {
      if (!menu.contains(e.target)) menu.removeAttribute('open');
    });
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    document.querySelectorAll('.create-menu[open]').forEach(function (menu) { menu.removeAttribute('open'); });
    closeLogoutModal();
    if (sidebar && backdrop && isMobile()) setDrawer(false);
  });
})();

// ---------- Chuông trên header: tổng việc cần xử lý + bảng từng loại kèm link ----------
// Trang / vai trò gọi UitChuong.dat([{ so, chu, href }]); dat(null) = chưa có số liệu (file://, hết phiên, GV chưa có API).
window.UitChuong = (function () {
  var o = document.querySelector('[data-chuong-so]');
  var nut = o && o.closest('button');
  if (!nut) return { dat: function () {} };

  var bang = document.createElement('div');
  bang.className = 'chuong-bang';
  bang.id = 'chuong-bang';
  bang.hidden = true;
  bang.innerHTML = '<h2>Việc cần xử lý</h2><div></div>';
  nut.after(bang);
  nut.setAttribute('aria-expanded', 'false');
  nut.setAttribute('aria-controls', 'chuong-bang');
  var ruot = bang.lastChild;
  var daVe = null;

  function dat(ds) {
    var khoa = JSON.stringify(ds);
    if (khoa === daVe) return; // hỏi lại mỗi 10 giây: không vẽ lại khi số không đổi, kẻo mất focus trong bảng
    daVe = khoa;
    var viec = (ds || []).filter(function (v) { return v.so > 0; });
    var tong = viec.reduce(function (t, v) { return t + v.so; }, 0);
    o.textContent = tong > 99 ? '99+' : String(tong);
    o.hidden = !tong;
    nut.setAttribute('aria-label', tong ? 'Thông báo: ' + tong + ' việc cần xử lý' : 'Thông báo');
    ruot.textContent = '';
    viec.forEach(function (v) {
      var a = document.createElement('a');
      a.href = v.href;
      a.innerHTML = '<span></span><span class="material-symbols-outlined" aria-hidden="true">chevron_right</span>';
      a.firstChild.textContent = v.so + ' ' + v.chu;
      ruot.appendChild(a);
    });
    if (!viec.length) {
      var p = document.createElement('p');
      p.textContent = ds ? 'Không có việc nào cần xử lý.' : 'Chưa có số liệu.';
      ruot.appendChild(p);
    }
  }

  function mo(co) {
    if (co) {
      var r = nut.getBoundingClientRect();
      bang.style.top = (r.bottom + 6) + 'px';
      bang.style.left = Math.max(8, Math.min(r.right - 300, window.innerWidth - 308)) + 'px';
    }
    bang.hidden = !co;
    nut.setAttribute('aria-expanded', String(co));
  }
  nut.addEventListener('click', function () { mo(bang.hidden); });
  document.addEventListener('click', function (e) {
    if (!bang.hidden && !bang.contains(e.target) && !nut.contains(e.target)) mo(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !bang.hidden) { mo(false); nut.focus(); }
  });
  window.addEventListener('resize', function () { mo(false); });

  dat(null);
  return { dat: dat };
})();
