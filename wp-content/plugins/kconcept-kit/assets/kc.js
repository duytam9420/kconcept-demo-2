/* K concept Kit — front-end behaviour (K Concept 2, no dependencies).
 *  - sticky header / tab bar offsets, "Thanh tab mục" (jump + active tab follows the scroll)
 *  - "Dòng chữ chạy" (marquee), "Banner trượt" (arrows, dots, swipe, autoplay)
 *  - "Lưới concept" filter, "Lưới trang phục" AJAX filter + load more
 *  - "Bảng chọn gói & đặt lịch" (bottom sheet / centred panel) opened by concept cards, costume cards and "#dat-lich…" links
 *  - Zalo buttons: zalo.me/<number>, number picker when two numbers, message copied to the clipboard + toast
 */
(function () {
	'use strict';

	var KC = window.KCKit || {};
	var ajaxUrl = KC.ajax || '/wp-admin/admin-ajax.php';
	var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	var root = document.documentElement;

	function $(sel, ctx) { return (ctx || document).querySelector(sel); }
	function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
	function fill(tpl, vars) {
		return String(tpl || '').replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null && vars[k] !== '' ? vars[k] : ''; })
			.replace(/,\s*$/, '').replace(/\s+–\s*$/, '').replace(/\(\s*\)/g, '').replace(/\s{2,}/g, ' ').trim();
	}
	function setActive(tabs, btn) {
		tabs.forEach(function (t) {
			var on = t === btn;
			t.classList.toggle('is-active', on);
			if (t.tagName === 'BUTTON') t.setAttribute('aria-pressed', on ? 'true' : 'false');
		});
	}

	/* ================= sticky header + offsets ================= */
	var masthead = null, ticker = null;
	function headerBottom() {
		// bottom edge of everything stuck to the top (header bar + sticky tab bar), in viewport px
		var b = 0;
		$$('#masthead, .e-con.kc-sticky-yes').forEach(function (el) {
			var cs = getComputedStyle(el);
			if (cs.position !== 'sticky' && cs.position !== 'fixed') return;
			var r = el.getBoundingClientRect();
			var top = parseFloat(cs.top) || 0;
			// counts when it is (or will be) pinned: its top sits at its sticky offset
			if (r.height > 0 && r.top <= top + 1) b = Math.max(b, r.bottom);
		});
		return b;
	}
	function stuckHeight() {
		// height the sticky bars will take once the page is scrolled past the top
		var h = 0;
		if (masthead && getComputedStyle(masthead).position === 'sticky') h += masthead.offsetHeight - (ticker ? ticker.offsetHeight : 0);
		$$('.e-con.kc-sticky-yes').forEach(function (el) {
			if (masthead && masthead.contains(el)) return;
			if (getComputedStyle(el).position === 'sticky') h += el.offsetHeight;
		});
		return h;
	}
	function measure() {
		masthead = document.getElementById('masthead');
		ticker = masthead ? $('.kc-ticker', masthead) : null;
		var tick = ticker ? ticker.closest('.e-con') || ticker : null;
		var tickH = tick && masthead && masthead.contains(tick) && tick !== masthead ? tick.offsetHeight : 0;
		var headH = masthead ? masthead.offsetHeight - tickH : 0;
		root.style.setProperty('--kc-ticker-h', tickH + 'px');
		root.style.setProperty('--kc-head-h', Math.max(0, headH) + 'px');
		root.style.setProperty('--kc-stuck-h', stuckHeight() + 'px');
	}
	function initSticky() {
		measure();
		if (window.ResizeObserver && masthead) new ResizeObserver(measure).observe(masthead);
		window.addEventListener('resize', measure, { passive: true });
		window.addEventListener('load', measure);
		var on = false;
		function check() {
			var y = window.scrollY > 8;
			if (y !== on) { on = y; if (masthead) masthead.classList.toggle('kc-is-stuck', on); }
		}
		window.addEventListener('scroll', check, { passive: true });
		check();
	}

	/** Scroll so the element with this id sits just under the sticky bars. Returns false when it is not on this page. */
	function scrollToId(id, smooth, extra) {
		var el = id && document.getElementById(id);
		if (!el) return false;
		measure();
		var top = el.getBoundingClientRect().top + window.scrollY - stuckHeight() - (extra == null ? 8 : extra);
		window.scrollTo({ top: Math.max(0, top), behavior: smooth && !reduce ? 'smooth' : 'auto' });
		return true;
	}

	/* ================= Thanh tab mục ================= */
	function initAnchorNav(nav) {
		if (nav.dataset.kcReady) return;
		nav.dataset.kcReady = '1';
		var list = $('.kc-anav__list', nav);
		var links = $$('.kc-anav__link', nav);
		var extra = parseInt(nav.dataset.offset, 10) || 0;
		var current = null;
		var lockUntil = 0;

		function reveal(a) {
			if (!list || !a) return;
			var l = a.offsetLeft, r = l + a.offsetWidth;
			if (l < list.scrollLeft + 8 || r > list.scrollLeft + list.clientWidth - 8) {
				list.scrollTo({ left: Math.max(0, l - (list.clientWidth - a.offsetWidth) / 2), behavior: reduce ? 'auto' : 'smooth' });
			}
		}
		function activate(a) {
			if (a === current) return;
			current = a;
			links.forEach(function (x) {
				var on = x === a;
				x.classList.toggle('is-active', on);
				if (on) x.setAttribute('aria-current', 'true'); else x.removeAttribute('aria-current');
			});
			reveal(a);
		}
		links.forEach(function (a) {
			a.addEventListener('click', function (e) {
				var id = a.dataset.target;
				if (!document.getElementById(id)) return; // not on this page: let the link work
				e.preventDefault();
				activate(a);
				lockUntil = Date.now() + 900; // keep the clicked tab while the smooth scroll runs
				scrollToId(id, nav.dataset.smooth === '1', extra);
				try { history.replaceState(history.state, '', '#' + id); } catch (err) {}
			});
		});
		if (nav.dataset.spy !== '1') return;
		var ticking = false;
		function spy() {
			ticking = false;
			if (Date.now() < lockUntil) return;
			var line = stuckHeight() + extra + 24;
			var pick = links[0];
			links.forEach(function (a) {
				var el = document.getElementById(a.dataset.target);
				if (el && el.getBoundingClientRect().top <= line) pick = a;
			});
			if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
				// at the very bottom the last sections can never reach the line
				var last = null;
				links.forEach(function (a) { var el = document.getElementById(a.dataset.target); if (el && el.getBoundingClientRect().top < window.innerHeight) last = a; });
				if (last) pick = last;
			}
			activate(pick);
		}
		window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(spy); } }, { passive: true });
		window.addEventListener('resize', spy, { passive: true });
		spy();
	}

	/* ================= Dòng chữ chạy ================= */
	function initTicker(el) {
		if (el.dataset.kcReady) return;
		el.dataset.kcReady = '1';
		if (!el.classList.contains('kc-ticker--run')) return;
		var track = $('.kc-ticker__track', el);
		var groups = $$('.kc-ticker__group', el);
		if (!track || groups.length < 2) return;
		var base = groups[0].innerHTML;
		function setup() {
			// repeat the items until one group is wider than the bar, so the loop never shows a gap
			groups.forEach(function (g) { g.innerHTML = base; });
			var guard = 0;
			while (groups[0].scrollWidth < el.clientWidth && guard++ < 20) groups.forEach(function (g) { g.insertAdjacentHTML('beforeend', base); });
			var speed = parseFloat(el.dataset.speed) || 45;
			el.style.setProperty('--kc-ticker-dur', Math.max(4, groups[0].scrollWidth / speed) + 's');
		}
		setup();
		if (window.ResizeObserver) new ResizeObserver(function () { setup(); }).observe(el);
	}

	/* ================= Banner trượt ================= */
	function initSlider(el) {
		if (el.dataset.kcReady) return;
		el.dataset.kcReady = '1';
		var track = $('.kc-slider__track', el);
		var slides = $$('.kc-slide', el);
		var dots = $$('.kc-slider__dot', el);
		var n = slides.length;
		if (n < 2) return;
		var fade = el.classList.contains('kc-slider--fade');
		var i = 0, timer = null, paused = false;
		var interval = parseInt(el.dataset.interval, 10) || 5000;

		function go(k, instant) {
			i = (k % n + n) % n;
			if (!fade) {
				track.style.transition = instant ? 'none' : '';
				track.style.transform = 'translateX(' + (-i * 100) + '%)';
			}
			slides.forEach(function (s, j) {
				var on = j === i;
				s.classList.toggle('is-active', on);
				if (on) s.removeAttribute('aria-hidden'); else s.setAttribute('aria-hidden', 'true');
				$$('a, button', s).forEach(function (b) { if (on) b.removeAttribute('tabindex'); else b.setAttribute('tabindex', '-1'); });
			});
			dots.forEach(function (d, j) {
				d.classList.toggle('is-active', j === i);
				if (j === i) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current');
			});
			el.dataset.index = String(i);
		}
		function stop() { clearInterval(timer); timer = null; }
		function play() {
			stop();
			if (el.dataset.autoplay !== '1' || reduce || paused || document.hidden) return;
			timer = setInterval(function () { go(i + 1); }, interval);
		}
		$$('.kc-slider__arrow', el).forEach(function (b) {
			b.addEventListener('click', function () { go(i + parseInt(b.dataset.dir, 10)); play(); });
		});
		dots.forEach(function (d) { d.addEventListener('click', function () { go(parseInt(d.dataset.index, 10)); play(); }); });
		if (el.dataset.pause === '1') {
			el.addEventListener('mouseenter', function () { paused = true; stop(); });
			el.addEventListener('mouseleave', function () { paused = false; play(); });
		}
		el.addEventListener('focusin', function () { paused = true; stop(); });
		el.addEventListener('focusout', function () { paused = false; play(); });
		document.addEventListener('visibilitychange', play);
		el.addEventListener('keydown', function (e) {
			if (e.key === 'ArrowLeft') { go(i - 1); play(); }
			if (e.key === 'ArrowRight') { go(i + 1); play(); }
		});

		if (el.dataset.swipe === '1') {
			var x0 = null, y0 = 0, dx = 0, drag = false, moved = false, w = 1, pid = null;
			el.addEventListener('pointerdown', function (e) {
				if (e.pointerType === 'mouse' && e.button !== 0) return;
				if (e.target.closest('.kc-slider__arrow, .kc-slider__dot')) return;
				x0 = e.clientX; y0 = e.clientY; dx = 0; drag = false; moved = false; w = el.clientWidth || 1; pid = e.pointerId;
			});
			el.addEventListener('pointermove', function (e) {
				if (x0 === null || e.pointerId !== pid) return;
				dx = e.clientX - x0;
				var dy = e.clientY - y0;
				if (!drag && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
					drag = true; stop();
					try { el.setPointerCapture(pid); } catch (err) {}
					if (!fade) track.style.transition = 'none';
				}
				if (drag) { moved = true; if (!fade) track.style.transform = 'translateX(' + (-i * w + dx) + 'px)'; }
			});
			function end() {
				if (x0 === null) return;
				x0 = null;
				if (!drag) return;
				drag = false;
				track.style.transition = '';
				if (Math.abs(dx) > w * 0.15) go(i + (dx < 0 ? 1 : -1)); else go(i);
				play();
				// a mouse drag is followed by a click that must not follow the slide's link; a touch swipe is not,
				// so the flag must not outlive this gesture (it would swallow the next tap)
				setTimeout(function () { moved = false; }, 0);
			}
			el.addEventListener('pointerup', end);
			el.addEventListener('pointercancel', end);
			el.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
			el.addEventListener('dragstart', function (e) { e.preventDefault(); });
		}
		go(0, true);
		play();
	}

	/* ================= Lưới concept: client-side filter ================= */
	function initConceptGrid(rootEl) {
		if (rootEl.dataset.kcReady) return;
		rootEl.dataset.kcReady = '1';
		var tabs = $$('.kc-tab', rootEl);
		var items = $$('.kc-item', rootEl);
		tabs.forEach(function (btn) {
			btn.addEventListener('click', function () {
				var f = btn.getAttribute('data-filter');
				setActive(tabs, btn);
				items.forEach(function (it) { it.hidden = !(f === '*' || it.getAttribute('data-group') === f); });
			});
		});
	}

	/* ================= Lưới trang phục: AJAX filter + load more ================= */
	function initProductGrid(rootEl) {
		if (rootEl.dataset.kcReady) return;
		rootEl.dataset.kcReady = '1';
		var grid = $('.kc-grid', rootEl);
		var more = $('.kc-more__button', rootEl);
		var count = $('.kc-more__count', rootEl);
		var tabs = $$('.kc-tab', rootEl);
		var counterTpl = rootEl.getAttribute('data-counter') || '';
		var busy = false;

		function load(cat, page, append) {
			if (busy) return;
			busy = true;
			rootEl.classList.add('is-loading');
			if (more) more.disabled = true;
			var url = ajaxUrl + '?action=kc_products&post=' + encodeURIComponent(rootEl.dataset.post) +
				'&widget=' + encodeURIComponent(rootEl.dataset.widget) + '&cat=' + encodeURIComponent(cat) + '&page=' + page;
			(window.kcPreviewFetch || fetch)(url, { credentials: 'same-origin' })
				.then(function (r) { return r.json(); })
				.then(function (res) {
					if (!res || !res.success) throw new Error('load failed');
					var d = res.data;
					if (append) grid.insertAdjacentHTML('beforeend', d.html); else grid.innerHTML = d.html;
					rootEl.dataset.page = String(d.page);
					rootEl.dataset.cat = cat;
					if (more) more.hidden = !d.has_more;
					if (count && counterTpl) count.textContent = counterTpl.replace('{shown}', d.shown).replace('{total}', d.total);
				})
				.catch(function () { if (count) count.textContent = 'Chưa tải được, vui lòng thử lại.'; })
				.then(function () {
					busy = false;
					rootEl.classList.remove('is-loading');
					if (more) more.disabled = false;
				});
		}
		tabs.forEach(function (btn) {
			btn.addEventListener('click', function () {
				var cat = btn.getAttribute('data-cat') || '';
				setActive(tabs, btn);
				load(cat, 1, false);
				try {
					var u = new URL(window.location.href);
					if (cat) u.searchParams.set('danh-muc', cat); else u.searchParams.delete('danh-muc');
					history.replaceState(history.state, '', u.toString());
				} catch (e) {}
			});
		});
		if (more) more.addEventListener('click', function () { load(rootEl.dataset.cat || '', (parseInt(rootEl.dataset.page, 10) || 1) + 1, true); });
	}

	/* ================= toast + clipboard ================= */
	var toastTimer = null;
	function toast(msg) {
		var t = $('.kc-toast');
		if (!t) {
			t = document.createElement('div');
			t.className = 'kc-toast kc-toast--bare';
			t.setAttribute('role', 'status');
			t.setAttribute('aria-live', 'polite');
			document.body.appendChild(t);
		}
		t.textContent = msg;
		t.classList.add('is-on');
		clearTimeout(toastTimer);
		toastTimer = setTimeout(function () { t.classList.remove('is-on'); }, 3200);
	}
	function copy(text) {
		if (!text) return Promise.resolve(false);
		function legacy() {
			var ta = document.createElement('textarea');
			ta.value = text;
			ta.setAttribute('readonly', '');
			ta.style.cssText = 'position:fixed;top:0;left:-9999px;opacity:0';
			document.body.appendChild(ta);
			ta.select();
			var ok = false;
			try { ok = document.execCommand('copy'); } catch (e) {}
			document.body.removeChild(ta);
			return ok;
		}
		if (navigator.clipboard && window.isSecureContext) {
			return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacy(); });
		}
		return Promise.resolve(legacy());
	}

	/* ================= Zalo ================= */
	var zalo = (KC.zalo || []).filter(function (z) { return z && z.url; });
	var sheetText = {};

	/** Keep every Zalo button in line with the numbers of this request (HTML could come from a cache). */
	function syncZalo() {
		$$('[data-kc-zalo]').forEach(function (a) {
			var ph = $('.kc-zalo__ph', a);
			if (zalo.length) {
				a.href = zalo[0].url;
				a.classList.remove('is-placeholder');
				if (ph) ph.remove();
			} else {
				a.href = (KC.isHome ? '' : (KC.home || '/')) + '#' + (sheet && sheet.contact || 'lien-he');
				a.classList.add('is-placeholder');
			}
		});
	}

	var picker = null, pickerReturn = null;
	function openPicker(from) {
		picker = picker || $('.kc-zpick');
		if (!picker) {
			picker = document.createElement('div');
			picker.className = 'kc-zpick kc-zpick--bare';
			picker.setAttribute('role', 'dialog');
			picker.setAttribute('aria-modal', 'true');
			picker.innerHTML = '<div class="kc-zpick__backdrop" data-kc-zpick-close></div><div class="kc-zpick__panel" tabindex="-1"><h2 class="kc-zpick__title"></h2><div class="kc-zpick__links"></div><button type="button" class="kc-zpick__close" data-kc-zpick-close>Đóng</button></div>';
			$('.kc-zpick__title', picker).textContent = sheetText.pickerTitle || 'Chọn số Zalo để nhắn';
			document.body.appendChild(picker);
		}
		var links = $('.kc-zpick__links', picker);
		links.innerHTML = '';
		zalo.forEach(function (z) {
			var a = document.createElement('a');
			a.className = 'kc-btn kc-zpick__link';
			a.href = z.url;
			a.target = '_blank';
			a.rel = 'noopener';
			if (z.label) {
				var lb = document.createElement('span');
				lb.className = 'kc-zpick__label';
				lb.textContent = z.label;
				a.appendChild(lb);
			}
			var nb = document.createElement('span');
			nb.className = 'kc-zpick__number';
			nb.textContent = z.display;
			a.appendChild(nb);
			a.addEventListener('click', function () { setTimeout(closePicker, 50); });
			links.appendChild(a);
		});
		pickerReturn = from || document.activeElement;
		picker.hidden = false;
		requestAnimationFrame(function () { picker.classList.add('is-open'); });
		var first = $('.kc-zpick__link', picker);
		if (first) first.focus({ preventScroll: true });
	}
	function closePicker() {
		if (!picker || picker.hidden) return false;
		picker.classList.remove('is-open');
		picker.hidden = true;
		if (pickerReturn && pickerReturn.focus) pickerReturn.focus({ preventScroll: true });
		return true;
	}

	/** Message for a Zalo button, from the sheet state or the button's own data-kc-msg. */
	function zaloMessage(a) {
		var kind = a.dataset.kcZalo;
		if (sheet && sheet.el.contains(a)) {
			var st = sheet.state;
			if (kind === 'costume' && st.costume) return fill(sheetText.msgCostume, { ma: st.costume.sku, ten: st.costume.name });
			var g = a.closest('.kc-sheet__group');
			var groupName = g ? g.dataset.groupName : '';
			if (kind === 'no-price') return fill(sheetText.msgNoPrice, { concept: st.concept ? st.concept.name : groupName });
			var pk = a.closest('.kc-pk');
			var tier = pk ? pk.dataset.tier : '';
			return st.concept ? fill(sheetText.msgPackage, { goi: tier, nhom: groupName, concept: st.concept.name })
				: fill(sheetText.msgGeneric, { goi: tier, nhom: groupName });
		}
		return a.dataset.kcMsg || '';
	}

	function onZaloClick(e, a) {
		var msg = zaloMessage(a);
		if (!zalo.length) {
			// no number saved yet: lead to the contact section
			e.preventDefault();
			copy(msg);
			toast(sheetText.noNumber || 'Số Zalo: [placeholder]');
			var id = (sheet && sheet.contact) || 'lien-he';
			if (sheet && sheet.isOpen()) sheet.close(function () { goToId(id); });
			else goToId(id);
			return;
		}
		copy(msg).then(function (ok) { if (msg && ok) toast(sheetText.copied || 'Đã chép tin nhắn, dán vào Zalo'); });
		if (zalo.length > 1) { e.preventDefault(); openPicker(a); }
		// one number: the link opens zalo.me in a new tab
	}

	function goToId(id) {
		if (!scrollToId(id, true)) window.location.href = (KC.home || '/') + '#' + id;
	}

	/* ================= Bảng chọn gói & đặt lịch ================= */
	var sheet = null;

	function Sheet(rootEl) {
		var self = this;
		var dataEl = $('.kc-sheet__data', rootEl);
		var data = {};
		try { data = JSON.parse(dataEl ? dataEl.textContent : '{}'); } catch (e) {}
		this.data = data;
		this.contact = data.contact || 'lien-he';
		sheetText = data.text || {};
		this.el = $('.kc-sheet', rootEl);
		this.panel = $('.kc-sheet__panel', rootEl);
		this.body = $('.kc-sheet__body', rootEl);
		this.state = { mode: 'generic', concept: null, group: null, costume: null };
		this.pushed = false;
		this.returnFocus = null;
		this.afterClose = null;

		$$('[data-kc-close]', this.el).forEach(function (b) { b.addEventListener('click', function () { self.close(); }); });
		$$('.kc-sheet__tab', this.el).forEach(function (t) {
			t.addEventListener('click', function () { self.showGroup(t.dataset.group); });
		});
		$$('[data-kc-goto]', this.el).forEach(function (a) {
			a.addEventListener('click', function (e) {
				e.preventDefault();
				var id = a.dataset.kcGoto;
				self.close(function () { goToId(id); });
			});
		});
		var zoom = $('.kc-sheet__zoom', this.el);
		if (zoom) zoom.addEventListener('click', function () { self.toggleZoom(); });
		this.el.addEventListener('keydown', function (e) { self.onKey(e); });
		this.initDrag();
	}

	Sheet.prototype.isOpen = function () { return this.el.classList.contains('is-open') && !this.el.classList.contains('is-preview'); };

	Sheet.prototype.setTitle = function (t) { var h = $('.kc-sheet__title', this.el); if (h) h.textContent = t; };

	Sheet.prototype.showGroup = function (slug) {
		var groups = $$('.kc-sheet__group', this.el);
		var found = groups.some(function (g) { return g.dataset.group === slug; });
		if (!found) slug = (groups[0] || {}).dataset ? groups[0].dataset.group : null;
		groups.forEach(function (g) { g.hidden = g.dataset.group !== slug; });
		this.state.group = slug;
		var tabs = $$('.kc-sheet__tab', this.el);
		var tab = null;
		tabs.forEach(function (t) { if (t.dataset.group === slug) tab = t; });
		if (tab) {
			setActive(tabs, tab);
			var bar = tab.parentNode;
			if (bar.scrollWidth > bar.clientWidth) bar.scrollLeft = Math.max(0, tab.offsetLeft - 16);
		}
		this.body.scrollTop = 0;
		this.el.dataset.group = slug || '';
	};

	Sheet.prototype.render = function () {
		var st = this.state, el = this.el, d = this.data;
		el.dataset.mode = st.mode;
		var head = $('.kc-sheet__head', el), intro = $('.kc-sheet__intro', el), tabs = $('.kc-sheet__tabs', el), costume = $('.kc-sheet__costume', el);
		if (head) head.hidden = st.mode !== 'concept';
		if (intro) intro.hidden = st.mode !== 'generic';
		if (tabs) tabs.hidden = st.mode !== 'generic';
		if (costume) costume.hidden = st.mode !== 'costume';
		if (st.mode === 'costume') {
			$$('.kc-sheet__group', el).forEach(function (g) { g.hidden = true; });
			var c = st.costume;
			this.setTitle(sheetText.costumeTitle || '');
			var img = $('.kc-sheet__zoom img', el);
			img.src = c.img || c.full || '';
			img.alt = c.name || '';
			img.dataset.full = c.full || c.img || '';
			$('.kc-sheet__costume-name', el).textContent = c.name || '';
			$$('.kc-sheet__meta dd', el).forEach(function (dd) { dd.textContent = c[dd.dataset.f] || '—'; });
			this.setZoom(false);
			this.body.scrollTop = 0;
			return;
		}
		this.setTitle(sheetText.title || '');
		if (st.mode === 'concept') {
			var cpt = st.concept;
			var im = $('.kc-sheet__thumb img', el);
			im.src = cpt.img || '';
			im.alt = cpt.name || '';
			$('.kc-sheet__name', el).textContent = cpt.name;
			var sub = $('.kc-sheet__sub', el);
			var al = $('.kc-sheet__album', el);
			al.href = cpt.album;
			al.hidden = !cpt.album;
			this.showGroup(cpt.group || d.other);
			if (sub) {
				// A concept whose group has no price yet gets its own line (there are no packages to choose).
				var noPrice = !!$('.kc-sheet__group:not([hidden]) .kc-pk--noprice', el);
				var line = (noPrice && sub.dataset.noprice) ? sub.dataset.noprice : (sub.dataset.base || '');
				sub.textContent = (cpt.count ? cpt.count + ' ' + (sheetText.countSuffix || 'ảnh') + (line ? ' · ' : '') : '') + line;
			}
		} else {
			this.showGroup(st.group || null);
		}
	};

	Sheet.prototype.openConcept = function (slug, from) {
		var c = this.data.concepts && this.data.concepts[slug];
		if (!c) return this.openGeneric(null, from);
		this.state = { mode: 'concept', concept: c, group: c.group, costume: null };
		this.open(from);
	};
	Sheet.prototype.openGeneric = function (group, from) {
		this.state = { mode: 'generic', concept: null, group: group || null, costume: null };
		this.open(from);
	};
	Sheet.prototype.openCostume = function (c, from) {
		this.state = { mode: 'costume', concept: null, group: null, costume: c };
		this.open(from);
	};

	Sheet.prototype.open = function (from) {
		var el = this.el, self = this;
		this.render();
		if (!this.isOpen()) {
			this.returnFocus = from || document.activeElement;
			var sbw = window.innerWidth - document.documentElement.clientWidth;
			root.style.setProperty('--kc-sbw', sbw + 'px');
			root.classList.add('kc-sheet-open');
			el.removeAttribute('inert');
			el.removeAttribute('aria-hidden');
			el.classList.remove('is-closing');
			// next frame so the slide-up / fade-in transition runs
			// is-open makes the sheet visible; focus can only move into it after that
			el.classList.add('is-opening');
			requestAnimationFrame(function () { requestAnimationFrame(function () {
				el.classList.remove('is-opening');
				el.classList.add('is-open');
				(self.panel || el).focus({ preventScroll: true });
			}); });
			// browser Back closes the sheet
			try { history.pushState({ kcSheet: 1 }, '', window.location.href); this.pushed = true; } catch (e) { this.pushed = false; }
		} else {
			(self.panel || el).focus({ preventScroll: true });
		}
	};

	/** Close; cb runs after the sheet is closed (and the history entry it added is gone). */
	Sheet.prototype.close = function (cb) {
		if (!this.isOpen()) { if (cb) cb(); return; }
		this.afterClose = cb || null;
		if (this.pushed) {
			this.pushed = false;
			this.closingByUi = true;
			history.back(); // → popstate → finishClose
			var self = this;
			setTimeout(function () { if (self.isOpen()) self.finishClose(); }, 400); // in case popstate never fires
		} else {
			this.finishClose();
		}
	};

	Sheet.prototype.finishClose = function () {
		var el = this.el, self = this;
		if (!el.classList.contains('is-open')) return;
		el.classList.remove('is-open');
		el.classList.add('is-closing');
		el.setAttribute('aria-hidden', 'true');
		el.setAttribute('inert', '');
		root.classList.remove('kc-sheet-open');
		this.panel.style.transform = '';
		this.setZoom(false);
		closePicker();
		setTimeout(function () { el.classList.remove('is-closing'); }, 320);
		var cb = this.afterClose;
		this.afterClose = null;
		// focus goes back to the control that opened the sheet (a callback that scrolls elsewhere wins)
		if (cb) setTimeout(cb, 30);
		else if (this.returnFocus && this.returnFocus.focus) this.returnFocus.focus({ preventScroll: true });
		this.closingByUi = false;
	};

	Sheet.prototype.onKey = function (e) {
		if (e.key === 'Escape') {
			e.preventDefault();
			if (!closePicker()) this.close();
			return;
		}
		if (e.key !== 'Tab') return;
		var f = $$('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])', this.panel).filter(function (x) {
			return !x.closest('[hidden]') && x.offsetParent !== null;
		});
		if (!f.length) return;
		var first = f[0], last = f[f.length - 1];
		if (e.shiftKey && (document.activeElement === first || document.activeElement === this.panel)) { e.preventDefault(); last.focus(); }
		else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
	};

	Sheet.prototype.setZoom = function (on) {
		var z = $('.kc-sheet__zoom', this.el);
		if (!z) return;
		var img = $('img', z);
		z.classList.toggle('is-zoomed', !!on);
		z.setAttribute('aria-pressed', on ? 'true' : 'false');
		if (on && img.dataset.full && img.src !== img.dataset.full) img.src = img.dataset.full;
		if (on) { z.scrollLeft = (z.scrollWidth - z.clientWidth) / 2; z.scrollTop = (z.scrollHeight - z.clientHeight) / 3; }
	};
	Sheet.prototype.toggleZoom = function () {
		var z = $('.kc-sheet__zoom', this.el);
		this.setZoom(!(z && z.classList.contains('is-zoomed')));
	};

	/** Phone: drag the top bar down to close. */
	Sheet.prototype.initDrag = function () {
		var self = this, top = $('.kc-sheet__top', this.el), y0 = null, dy = 0, t0 = 0;
		if (!top) return;
		top.addEventListener('pointerdown', function (e) {
			if (getComputedStyle(self.el).getPropertyValue('--kc-sheet-bottom').trim() !== '1') return;
			if (e.target.closest('.kc-sheet__close')) return;
			y0 = e.clientY; dy = 0; t0 = Date.now();
			try { top.setPointerCapture(e.pointerId); } catch (err) {}
			self.panel.style.transition = 'none';
		});
		top.addEventListener('pointermove', function (e) {
			if (y0 === null) return;
			dy = Math.max(0, e.clientY - y0);
			self.panel.style.transform = 'translateY(' + dy + 'px)';
		});
		function end() {
			if (y0 === null) return;
			y0 = null;
			self.panel.style.transition = '';
			var fast = dy > 40 && Date.now() - t0 < 250;
			if (dy > Math.min(140, self.panel.offsetHeight * 0.25) || fast) self.close();
			else self.panel.style.transform = '';
		}
		top.addEventListener('pointerup', end);
		top.addEventListener('pointercancel', end);
	};

	/** "#dat-lich", "#dat-lich=<concept>", "#dat-lich-nhom=<group>" → open the sheet. Returns true when handled. */
	function openFromHash(hash, from) {
		if (!sheet) return false;
		var m = /^#dat-lich(?:(-nhom)?=([\w-]+))?$/.exec(hash || '');
		if (!m) return false;
		if (m[2] && !m[1]) sheet.openConcept(m[2], from);
		else sheet.openGeneric(m[2] || null, from);
		return true;
	}

	function costumeData(card) {
		var d = card.dataset;
		return { sku: d.sku, name: d.name, cat: d.cat, size: d.size, price: d.price, img: d.img, full: d.full };
	}

	function initSheet() {
		var r = $('[data-kc-sheet-root]');
		if (!r || r.dataset.kcReady) return;
		r.dataset.kcReady = '1';
		var s = new Sheet(r);
		if (s.el.classList.contains('is-preview')) return; // Elementor editor preview: static
		sheet = s;
		window.addEventListener('popstate', function () {
			if (sheet.isOpen()) { sheet.pushed = false; sheet.finishClose(); }
		});
		// opened by a link on load, e.g. /#dat-lich=giao-sac
		if (/^#dat-lich/.test(window.location.hash)) {
			var h = window.location.hash;
			try { history.replaceState(history.state, '', window.location.pathname + window.location.search); } catch (e) {}
			openFromHash(h);
		}
	}

	/* ================= one click handler for the whole page ================= */
	document.addEventListener('click', function (e) {
		if (e.defaultPrevented || e.button > 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
		var t = e.target;
		var z = t.closest && t.closest('[data-kc-zalo]');
		if (z) { onZaloClick(e, z); return; }
		if (t.closest && t.closest('[data-kc-zpick-close]')) { e.preventDefault(); closePicker(); return; }
		if (!sheet) return;
		var c = t.closest && t.closest('[data-kc-concept]');
		if (c) { e.preventDefault(); sheet.openConcept(c.dataset.kcConcept, c); return; }
		var cos = t.closest && t.closest('[data-kc-costume]');
		if (cos) { var card = cos.closest('.kc-product'); if (card) { e.preventDefault(); sheet.openCostume(costumeData(card), cos); } return; }
		var a = t.closest && t.closest('a[href*="#dat-lich"]');
		if (a) {
			var href = a.getAttribute('href') || '';
			var hash = href.slice(href.indexOf('#'));
			var path = href.slice(0, href.indexOf('#'));
			// same page (bare hash or this page's URL): open here
			if (!path || path === window.location.pathname || path === window.location.href.split('#')[0]) {
				if (openFromHash(hash, a)) e.preventDefault();
			}
		}
	}, true);

	document.addEventListener('keydown', function (e) {
		if (e.key === 'Escape' && picker && !picker.hidden) { closePicker(); }
	});

	/* ================= anchors from other pages land under the sticky bars ================= */
	function fixInitialAnchor() {
		var id = decodeURIComponent((window.location.hash || '').slice(1));
		if (!id || /^dat-lich/.test(id) || !document.getElementById(id)) return;
		setTimeout(function () { scrollToId(id, false); }, 60);
		window.addEventListener('load', function () { setTimeout(function () { scrollToId(id, false); }, 60); });
	}

	function initAll(scope) {
		scope = scope || document;
		$$('[data-kc-ticker]', scope).forEach(initTicker);
		$$('[data-kc-slider]', scope).forEach(initSlider);
		$$('[data-kc-anav]', scope).forEach(initAnchorNav);
		$$('.kc-concept-grid', scope).forEach(initConceptGrid);
		$$('[data-kc-products]', scope).forEach(initProductGrid);
	}

	function boot() {
		initSticky();
		initSheet();
		syncZalo();
		initAll();
		fixInitialAnchor();
	}
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

	// Elementor editor preview re-renders widgets: re-bind them.
	window.addEventListener('elementor/frontend/init', function () {
		if (!window.elementorFrontend || !window.elementorFrontend.hooks) return;
		['kc-ticker', 'kc-slider', 'kc-anchor-nav', 'kc-concept-grid', 'kc-product-grid'].forEach(function (name) {
			window.elementorFrontend.hooks.addAction('frontend/element_ready/' + name + '.default', function ($el) { initAll($el[0]); });
		});
	});
})();
