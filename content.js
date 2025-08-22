// Popmart-only autobuy content script (modeled after Lazada version)
const PopmartAutoBuy = {
	isRunning: false,
	debugMode: true,
	debugElement: null,
	debugState: { stage: '', target: '', attempts: 0, lastMsg: '' },
	lastCursorX: null,
	lastCursorY: null,
	pollingIntervalMs: 4000,
	maxPollingAttempts: 1200,
	useMutationObserver: true,
	enableAutoReload: true,
	finalConfirmManual: false,
	diagnostics: null,
	cdpClicksEnabled: true,
	paypalNotificationsSent: false,
	lastUrl: null,

	selectors: {
		buyNow: [
			'button:contains("Buy Now")',
			'[data-qa-locator="pdp-buy-now"]',
			'.buy-now',
			// Popmart hashed-class div CTAs
			'div:contains("BUY NOW")',
			'div[class*="index_euBtn__"][class*="index_red__"]',
			'div[class*="index_actionContainer__"] div[class*="index_euBtn__"][class*="index_red__"]',
			// Alternate hashed family observed in final extension
			'div[class*="index_usBtn__"][class*="index_red__"]',
			'div[class*="index_usBtn__"][class*="index_btnFull__"]:contains("BUY NOW")'
		],
		addToCart: [
			'button:contains("ADD TO BAG")',
			'button:contains("Add to Bag")',
			'.add-to-bag, .add-to-cart, .btn-add-to-bag',
			// Previous hashed classes
			'div[class*="index_usBtn__"][class*="index_btnFull__"]',
			// New hashed-class and text variants observed
			'div:contains("ADD TO CART")',
			'div:contains("Add to Cart")',
			'div:contains("ADD TO BAG")',
			'div:contains("Add to Bag")',
			'div[class*="index_euBtn__"][class*="index_black__"]',
			'div[class*="index_actionContainer__"] div[class*="index_euBtn__"][class*="index_black__"]',
			// Alternate hashed family observed in final extension
			'div[class*="index_usBtn__"][class*="index_black__"]',
			'div[class*="index_actionContainer__"] div[class*="index_usBtn__"][class*="index_black__"]',
			'a:contains("ADD TO BAG")',
			'a:contains("Add to Bag")'
		],
		viewBag: [
			'button:contains("View Bag")',
			'a:contains("View Bag")'
		],
		availability: [
			'.stock, .pdp-stock, .status',
			'.coming-soon, .sold-out, .notify-me',
			'button:contains("Notify Me")',
			'span:contains("NOTIFY ME WHEN AVAILABLE")',
			'span:contains("Notify me when available")',
			'div:contains("Notify me when available")',
			'[class*="notify"]',
			'div:contains("Out of Stock")',
			'div:contains("Sold Out")',
			'div:contains("Unavailable")',
			'div:contains("In Stock")'
		],
		miniCartCheckout: ['.mini-cart .checkout', '.cart-popup .checkout'],
		headerCart: [
			'a[href="/cart"]',
			'a[href*="/cart"]',
			'button[aria-label*="cart" i]',
			'a[aria-label*="cart" i]',
			'img[src*="/bag"], img[src*="bag.png"], img[alt*="bag" i]'
		],
		selectAll: [
			'label:contains("Select all")',
			'input[type="checkbox"][name*="select"][name*="all" i]',
			'input[type="checkbox"][id*="select"][id*="all" i]',
			'span:contains("Select all")',
			'div:contains("Select all")',
			'button:contains("Select all")',
			'div[class*="index_checkboxLeft__"]',
			'div[class*="index_checkbox__"]'
		],
		proceedToCheckout: [
			'button:contains("CHECK OUT")',
			'a:contains("CHECK OUT")',
			'button:contains("Checkout")',
			'a:contains("Checkout")',
			'div[class*="index_usBtn__"][class*="index_btnFull__"]:contains("CHECK OUT")',
			'div[class*="index_usBtn__"][class*="index_btnFull__"]:contains("Checkout")',
			'button.index_checkout__V9YPC',
			'button[class*="index_checkout__"]',
			'.ant-btn.ant-btn-primary[class*="index_checkout__"]',
			'div[class*="index_checkoutContainer__"] button'
		],
		placeOrder: [
			'button:contains("PROCEED TO PAY")',
			'button:contains("Proceed to Pay")',
			'button[class*="index_placeOrderBtn__"]',
			'button.ant-btn-dangerous:contains("PROCEED TO PAY")',
			'button.ant-btn.ant-btn-primary.ant-btn-dangerous',
			'button:contains("Place Order")',
			'button:contains("Pay Now")',
			// PayPal confirm & pay
			'button:contains("CONFIRM AND PAY")',
			'button[class*="index_paypalBtn__"]',
			'div[class*="index_payBtnContainer__"] button',
			// Some locales render as div-based CTA
			'button:contains("PLACE ORDER NOW")',
			'div:contains("PLACE ORDER NOW")'
		],
		paymentConfirm: [
			'.modal .btn:contains("Confirm")',
			'button:contains("Confirm")',
			'button:contains("CONFIRM AND PAY")',
			'button[class*="index_paypalBtn__"]',
			'.dialog .btn:contains("Confirm")'
		],
		paypalMethod: [
			// Direct labels/buttons
			'button:contains("PayPal")', 'a:contains("PayPal")', 'div:contains("PayPal")', 'span:contains("PayPal")',
			// Images/logos
			'img[alt*="PayPal" i]', 'img[src*="paypal" i]', 'img[src*="pp_cc_mark" i]',
			// Accessibility/data attributes
			'[aria-label*="PayPal" i]', '[data-method*="paypal" i]', '[data-payment*="paypal" i]', '[data-testid*="paypal" i]',
			// Ant Design wrappers
			'.ant-radio-wrapper:contains("PayPal")', '.ant-card:contains("PayPal")', '.ant-list-item:contains("PayPal")', '.ant-collapse-item:contains("PayPal")',
			// Adyen classes
			'.adyen-checkout__paypal', '.adyen-checkout__payment-method--paypal', '.payment-method-paypal', '.pm-paypal',
			// Generic payment method wrappers
			'.payment-option:contains("PayPal")', '.payment-method:contains("PayPal")', '[class*="payment"]:contains("PayPal")'
		],
		declineUpsell: ['button:contains("No Thanks")', '.modal .btn-secondary']
	},

	init() {
		this.createDebugUI();
		this.log('Popmart AutoBuy initialized', 'info');
		this.installDiagnostics();
		this.resumeIfNeeded();
		// Handle messages from popup
		chrome.runtime.onMessage.addListener((req, sender, sendResponse) => {
			if (req.action === 'start') { this.start(); sendResponse({ ok: true }); }
			else if (req.action === 'stop') { this.stop(); sendResponse({ ok: true }); }
			else if (req.action === 'toggleDebug') { this.toggleDebugUI(); sendResponse({ ok: true }); }
			else if (req.action === 'reset') { this.stop(); sendResponse({ ok: true }); }
			else if (req.action === 'diag-download') { try { this.diagnostics?.download(); } catch {}; sendResponse({ ok: true }); }
			else if (req.action === 'set-cdp') { this.cdpClicksEnabled = !!req.enabled; sendResponse({ ok: true }); }
			else if (req.action === 'test-notification') { 
				this.triggerPayPalNotifications(); 
				sendResponse({ ok: true }); 
			}
		});
	},

	start(resumed = false) {
		if (this.isRunning) return;
		this.isRunning = true;
		if (this.debugElement) this.debugElement.style.display = 'block';
		try { this.diagnostics?.start(); } catch {}
		this.log(resumed ? 'Resumed' : 'Started', 'success');
		this.persistRunning(true);
		// Reset notification flag when starting
		this.paypalNotificationsSent = false;
		this.monitorAndBuy();
	},

	stop() {
		this.isRunning = false;
		if (this.debugElement) this.debugElement.style.display = 'none';
		try { this.diagnostics?.stop(); } catch {}
		this.log('Stopped', 'info');
		this.persistRunning(false);
		// Reset notification flag when stopping
		this.paypalNotificationsSent = false;
		try { if (this._availabilityObserver) this._availabilityObserver.disconnect(); } catch {}
		this._availabilityObserver = null;
		if (this._pollTimerId) { try { clearTimeout(this._pollTimerId); } catch {} this._pollTimerId = null; }
	},

	async monitorAndBuy() {
		try {
			if (!this.isRunning) return;
			const url = location.href.toLowerCase();
			
			// Check if URL changed (new page) and reset notification flag
			if (this.lastUrl !== url) {
				this.lastUrl = url;
				this.paypalNotificationsSent = false; // Reset for new page
			}
			
			let stage = 'unknown';
			if (this.isProductPage(url)) stage = 'pdp';
			else if (url.includes('/cart') || url.includes('/largeshoppingcart')) stage = 'cart';
			else if (this.isCheckoutLikeUrl(url)) stage = 'checkout';
			this.persistStage(stage);
			// If user provided a force selector, try it immediately for first try success
			try {
				const cfg = await new Promise(res=>chrome.storage?.local?.get(['popmart_force_selector'],res));
				const forceSel = cfg?.popmart_force_selector;
					if (forceSel) {
						const forceEl = this.find(forceSel);
					if (forceEl) {
						this.highlight(forceEl, '#cc00ff');
						await this.bringIntoSafeView(forceEl);
						this.dismissOverlaysIfPresent();
						await this.waitForIdlePaint();
						const pre = location.href;
							if (await this.forceClickCascade(forceEl, 'proceed-to-pay')) {
							const ok = await this.validatePostClick(forceEl, pre, 3500);
							if (ok) return this.monitorAndBuy();
						}
					}
				}
			} catch {}
			if (this.isProductPage(url)) {
				const available = await this.isAvailable();
				this.log(`Availability on PDP: ${available ? 'yes' : 'no'}`, available ? 'success' : 'warn');
				if (!available) {
					this.log('Not available, waiting...', 'warn');
					await this.waitForAvailability();
				}
				const buyNow = await this.clickBuyNow();
				if (!buyNow) {
					const added = await this.clickAddToCart();
					if (added) {
						await this.handleUpsell();
						// Pop Mart: try View Bag first, then header cart, then navigate
						if (!(await this.clickFirst(this.selectors.viewBag))) {
							if (!(await this.clickFirst(this.selectors.headerCart))) {
								try { location.href = '/cart'; } catch {}
							}
						}
					}
				}
				await this.waitMs(600);
				return this.monitorAndBuy();
			}
			if (url.includes('/cart') || url.includes('/largeshoppingcart')) {
			// Ensure Select all is checked on Pop Mart BEFORE checkout
			await this.clickFirst(this.selectors.selectAll);
			await this.waitMs(250);
			await this.clickFirst(this.selectors.proceedToCheckout);
			await this.waitMs(1200);
			return this.monitorAndBuy();
		}
		if (this.isCheckoutLikeUrl(url)) {
			const outcome = await this.scrollSweepForCheckout();
			if (outcome) { if (this.checkCheckoutSuccess()) return; await this.waitMs(800); return this.monitorAndBuy(); }
			await this.waitMs(1000); return this.monitorAndBuy();
		}
		await this.clickFirst(this.selectors.headerCart);
		await this.waitMs(800);
		return this.monitorAndBuy();
		} catch (e) {
			this.log(`Error in monitor loop: ${e && e.message}`, 'error');
			await this.waitMs(600);
			return this.monitorAndBuy();
		}
	},

	isProductPage(url) { return url.includes('/product/') || url.includes('/products/') || url.endsWith('.html'); },
	isCheckoutLikeUrl(url) { return url.includes('/checkout') || url.includes('/payment') || url.includes('/order'); },

	// Only select PayPal if not already selected; otherwise do not touch payment method
	isPaypalSelected() {
		try {
			const nodes = Array.from(document.querySelectorAll('label, div, li, section'));
			for (const el of nodes) {
				const txt = (el.textContent || '').toLowerCase();
				if (!/paypal/.test(txt)) continue;
				if (el.querySelector?.('.ant-radio-checked, .ant-radio-wrapper-checked')) return true;
				const input = el.querySelector?.('input[type="radio"]');
				if (input && input.checked) return true;
				const aria = el.getAttribute?.('aria-checked');
				if (aria === 'true') return true;
			}
			return false;
		} catch { return false; }
	},
	async selectPaypalIfNeeded() {
		try {
			if (this.isPaypalSelected()) return true;
			const paypal = this.findFirst(this.selectors.paypalMethod);
			if (!paypal) return false;
			this.highlight(paypal, '#00b3ff');
			paypal.scrollIntoView({ behavior: 'smooth', block: 'center' });
			await this.waitMs(120);
			await this.humanClick(paypal);
			await this.waitMs(200);
			return this.isPaypalSelected();
		} catch { return false; }
	},

	async isAvailable() {
		// If an Add to Cart/Bag or Buy Now CTA is present and interactable, treat as available.
		try {
			const atc = this.findButton(this.selectors.addToCart, ['add to cart','add to bag','add'], ['notify','wishlist']);
			if (this.isInteractable(atc)) return true;
			const buyNow = this.findButton(this.selectors.buyNow, ['buy now','buy'], []);
			if (this.isInteractable(buyNow)) return true;
			// Robust fallback: detect action container and inner CTAs directly
			const container = document.querySelector('div[class*="index_actionContainer__"]');
			if (container) {
				const inner = container.querySelector('div[class*="index_euBtn__"], div[class*="index_usBtn__"], button');
				if (this.isInteractable(inner)) return true;
			}
		} catch {}
		// Otherwise check textual stock cues; only mark unavailable on explicit negatives that are visible.
		for (const sel of this.selectors.availability) {
			const el = this.find(sel);
			if (!el) continue;
			const style = el && window.getComputedStyle ? window.getComputedStyle(el) : null;
			const visible = !!el && el.offsetParent !== null && style && style.visibility !== 'hidden' && style.display !== 'none';
			if (!visible) continue;
			const txt = (el.textContent || '').toLowerCase();
			if (/notify\s*me|notify\s*me\s*when\s*available|coming\s*soon|sold\s*out|out\s*of\s*stock|unavailable/.test(txt)) return false;
		}
		return false;
	},

	async waitForAvailability() {
		if (!this.isRunning) return;
		const tryNow = async () => await this.isAvailable();
		const explicitlyOOS = () => {
			try {
				for (const sel of this.selectors.availability) {
					const el = this.find(sel);
					if (!el) continue;
					const style = el && window.getComputedStyle ? window.getComputedStyle(el) : null;
					const visible = !!el && el.offsetParent !== null && style && style.visibility !== 'hidden' && style.display !== 'none';
					if (!visible) continue;
					const txt = (el.textContent || '').toLowerCase();
					if (/notify\s*me|notify\s*me\s*when\s*available|coming\s*soon|sold\s*out|out\s*of\s*stock|unavailable/.test(txt)) return true;
				}
			} catch {}
			return false;
		};
		if (this.useMutationObserver) {
			const container = document.querySelector('.pdp') || document.body;
			let resolved = false;
			let resolver; const p = new Promise(r => { resolver = r; });
			const done = v => { resolved = true; cleanup(); resolver(v); };
			const observer = new MutationObserver(async () => { if (!this.isRunning) return; if (await tryNow()) done(true); });
			const cleanup = () => { try { observer.disconnect(); } catch {}; this._availabilityObserver = null; };
			observer.observe(container, { attributes:true, childList:true, subtree:true, characterData:true });
			this._availabilityObserver = observer;
			let attempts = 0;
			const tick = async () => {
				if (resolved || !this.isRunning) return;
				attempts++;
				if (await tryNow()) return done(true);
				if (this.enableAutoReload && this.isRunning && explicitlyOOS()) {
					this.log('Reloading (visible OOS/Notify Me detected)', 'warn');
					location.reload();
				}
				if (attempts >= this.maxPollingAttempts) return done(false);
				this._pollTimerId = setTimeout(tick, this.jitter(this.pollingIntervalMs));
			};
			this._pollTimerId = setTimeout(tick, this.jitter(this.pollingIntervalMs));
			return p;
		}
		for (let i = 0; i < this.maxPollingAttempts && this.isRunning; i++) {
			if (await tryNow()) return true;
			if (this.enableAutoReload && this.isRunning && explicitlyOOS()) {
				this.log('Reloading (visible OOS/Notify Me detected)', 'warn');
				location.reload();
			}
			await this.waitMs(this.jitter(this.pollingIntervalMs));
		}
		return false;
	},

	async handleUpsell() {
		const decline = await this.waitForFirst(this.selectors.declineUpsell, 2500);
		if (decline) { this.highlight(decline, '#ffff00'); try { decline.click(); } catch {}; await this.waitMs(500); return true; }
		return false;
	},

	// Utilities
	jitter(base) { return base + Math.floor(Math.random() * 1200) - 600; },
	waitMs(ms) { return new Promise(r => setTimeout(r, ms)); },

	// Guard helper: detect credit-card option elements we must never click
	isCreditCardElement(node) {
		try {
			if (!node) return false;
			// If the element sits inside the known credit card option container
			if (node.closest && node.closest('div.index_optionItem__yLztv')) return true;
			// Heuristic: text/classes indicating credit card
			const txt = (node.textContent || '').toLowerCase();
			const cls = (node.className || '').toString().toLowerCase();
			if (/credit\s*card|\bvisa\b|\bmastercard\b|\bamex\b|card/.test(txt + ' ' + cls)) return true;
			// Heuristic: credit card icon <img alt> or src containing credit
			const img = (node.tagName === 'IMG' ? node : node.querySelector?.('img'));
			const alt = (img && img.getAttribute?.('alt')) ? img.getAttribute('alt').toLowerCase() : '';
			const src = (img && (img.getAttribute?.('src') || img.currentSrc || '')).toLowerCase();
			if (/credit|visa|mastercard|amex/.test(alt + ' ' + src)) return true;
			return false;
		} catch { return false; }
	},

	async scrollSweepForCheckout() {
		try {
			const doc = document.documentElement || document.body;
			const heights = [1.0, 0.75, 0.55, 0.35, 0.15, 0];
			for (const frac of heights) {
				const y = Math.max(0, Math.floor((doc.scrollHeight - window.innerHeight) * frac));
				window.scrollTo({ top: y, behavior: 'instant' });
				await this.waitMs(300 + Math.random()*150);
				// Attach an audit snapshot for diagnostics at each sweep step
				try { this.diagnostics?.push?.('cta-audit', this.auditCtas()); } catch {}
				
				// Check if we've reached PayPal stage and trigger notifications
				if (this.checkPayPalStage()) {
					await this.triggerPayPalNotifications();
				}
				
				// Only select PayPal if not already selected
				try { if (!this.isPaypalSelected()) { await this.selectPaypalIfNeeded(); } } catch {}
				// Try confirm (CONFIRM AND PAY) unless manual mode is enabled
				let confirmed = false;
				if (!this.finalConfirmManual) {
					this.debugState.stage = 'checkout'; this.debugState.target = 'confirm'; this.debugState.attempts = 0;
					confirmed = await this.clickClickableWithRetry(this.selectors.paymentConfirm, 'confirm', 3);
					if (!confirmed) {
						confirmed = await this.manualPress(this.selectors.paymentConfirm, 'confirm');
					}
					if (!confirmed) {
						// Strictly click the merchant confirm button within the pay container
						confirmed = await this.clickConfirmStrict();
					}
					if (confirmed) return 'confirmed';
				}
				// Try proceed to pay with retries (also try more direct selectors)
				this.debugState.stage = 'checkout'; this.debugState.target = 'proceed-to-pay'; this.debugState.attempts = 0;
				let clicked = await this.clickClickableWithRetry(this.selectors.placeOrder, 'proceed-to-pay', 3);
				if (!clicked) {
					const dangerousSel = ['button.ant-btn.ant-btn-primary.ant-btn-dangerous', 'button[class*="index_placeOrderBtn__"]', 'div[class*="index_payBtnContainer__"] button'];
					clicked = await this.clickClickableWithRetry(dangerousSel, 'dangerous-pay', 2);
					if (!clicked) {
						// Direct manual press fallback for proceed CTA
						clicked = await this.manualPress(this.selectors.placeOrder, 'proceed-to-pay') || await this.manualPress(dangerousSel, 'dangerous-pay');
					}
					if (!clicked) {
						// As last resort, use generic text/aria fallback (wallets filtered out)
						const gen = this.findGenericCtaFallback();
						if (gen) clicked = await this.clickElementWithRetry(gen, 'generic-cta', 2);
					}
				}
				if (clicked) return 'placed';
				// If we reached here and manual final confirm is enabled, guide the user
				if (this.finalConfirmManual) {
					const assisted = await this.assistManualConfirm();
					if (assisted) return 'assisted-confirm';
				}
			}
			window.scrollTo({ top: doc.scrollHeight, behavior: 'instant' });
			return null;
		} catch { return null; }
	},

	// Manual assist: highlight and guide user to click CONFIRM AND PAY
	async assistManualConfirm(timeoutMs = 20000) {
		try {
			this.log('Manual assist: please click CONFIRM AND PAY', 'warn');
			const btn = this.find('div[class*="index_payBtnContainer__"] button') || this.find('button[class*="index_paypalBtn__"]') || this.find('button:contains("CONFIRM AND PAY")');
			if (!btn) return false;
			await this.bringIntoSafeView(btn);
			this.highlight(btn, '#ff3366');
			// CDP fallback: try trusted click via background
			if (this.cdpClicksEnabled) {
				const ok = await this.tryCdpClick(btn);
				if (ok) return true;
			}
			const overlay = document.createElement('div');
			overlay.style.cssText = 'position:fixed;left:0;right:0;bottom:0;padding:10px 14px;background:rgba(0,0,0,.8);color:#fff;z-index:999999;font:14px/1.4 sans-serif;display:flex;justify-content:space-between;align-items:center;';
			overlay.innerHTML = '<div>Action required: Click <b>CONFIRM AND PAY</b> to continue.</div><button id="pm-hide" style="margin-left:12px;padding:6px 10px;border:0;border-radius:6px;background:#0d6efd;color:#fff;cursor:pointer;">Got it</button>';
			document.body.appendChild(overlay);
			const hide = () => { try { overlay.remove(); } catch {} };
			overlay.querySelector('#pm-hide')?.addEventListener('click', hide, { once: true });
			const start = Date.now();
			while (Date.now() - start < timeoutMs) {
				if (this.checkCheckoutSuccess()) { hide(); return true; }
				if (location.href.includes('/order') || document.querySelector('iframe[src*="paypal"], .adyen-checkout')) { hide(); return true; }
				await this.waitMs(250);
			}
			hide();
			return false;
		} catch { return false; }
	},

	async tryCdpClick(el) {
		try {
			const r = el.getBoundingClientRect();
			// Pick an uncovered point if possible
			let pt = null;
			const pts = [
				{ x: r.left + r.width * 0.5, y: r.top + r.height * 0.6 },
				{ x: r.left + r.width * 0.2, y: r.top + r.height * 0.5 },
				{ x: r.right - r.width * 0.2, y: r.top + r.height * 0.5 },
				{ x: r.left + r.width * 0.5, y: r.top + 8 },
				{ x: r.left + r.width * 0.5, y: r.bottom - 6 }
			];
			for (const p of pts) {
				const hit = document.elementFromPoint(p.x, p.y);
				if (hit && (hit === el || el.contains(hit) || hit.contains?.(el))) { pt = { x: Math.floor(p.x), y: Math.floor(p.y) }; break; }
			}
			if (!pt) pt = { x: Math.floor(r.left + r.width/2), y: Math.floor(r.top + r.height/2) };
			const { x, y } = pt;
			const tabId = await this.getCurrentTabId();
			if (!tabId) return false;
			const res = await chrome.runtime.sendMessage({ action: 'cdp-click', x, y, tabId });
			return !!(res && res.ok);
		} catch { return false; }
	},

	async getCurrentTabId() {
		try {
			// content scripts cannot directly query tabs; ask background
			const res = await chrome.runtime.sendMessage({ action: 'get-tab-id' });
			return res && res.tabId;
		} catch { return null; }
	},

	isInteractable(el) {
		if (!el) return false;
		const style = window.getComputedStyle(el);
		const visible = el.offsetParent !== null && style.visibility !== 'hidden' && style.display !== 'none';
		const sizeOk = (el.offsetWidth > 0 && el.offsetHeight > 0);
		const ariaDis = el.getAttribute && (el.getAttribute('aria-disabled') === 'true' || el.getAttribute('disabled') === '');
		return visible && sizeOk && !ariaDis && !el.disabled;
	},

	find(selector, root = document) {
		try {
			if (selector.includes(':contains(')) {
				const m = selector.match(/^(.*?)\:contains\("([^"]+)"\)/);
				const tag = (m?.[1] || '*').trim() || '*';
				const needle = (m?.[2] || '').toLowerCase();
				const nodes = (root.querySelectorAll ? root.querySelectorAll(tag) : document.querySelectorAll(tag));
				for (const n of nodes) {
					const t = (n.textContent || n.getAttribute?.('aria-label') || '').toLowerCase();
					if (t.includes(needle)) return n;
				}
				return null;
			}
			return root.querySelector(selector);
		} catch { return null; }
	},

	findFirst(selectors) { for (const s of selectors) { const el = this.find(s); if (this.isInteractable(el)) return el; } return null; },
	findFirstUnsafe(selectors) { for (const s of selectors) { const el = this.find(s); if (el) return el; } return null; },

	// Security gate: ensure element is likely the intended CTA before force clicking
	isSafeCta(el, expectedLabel = '') {
		try {
			if (!el) return false;
			const txt = ((el.textContent || el.getAttribute?.('aria-label') || '') + '').toLowerCase().trim();
			const cls = (el.className || '').toString();
			const tag = (el.tagName || '').toLowerCase();
			const r = el.getBoundingClientRect();
			// Basic visibility/size
			if (r.width < 60 || r.height < 28) return false;
			if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return false;
			// Exclusions
			const blocked = ['wishlist','remove','apply','coupon','promo','code','chat','share','help','address','terms','policy'];
			if (blocked.some(b => txt.includes(b))) return false;
			// Expected patterns
			const allow = ['proceed to pay','confirm and pay','place order','pay now','checkout','confirm','place order now'];
			const looksButton = tag === 'button' || el.getAttribute?.('role') === 'button' || /ant-btn|btn|button|index_paypalBtn__|index_placeOrderBtn__/i.test(cls);
			const inActionZone = r.bottom > innerHeight * 0.45;
			const hasAllowedText = allow.some(k => txt.includes(k));
			if (!looksButton && !hasAllowedText) return false;
			// Disabled/loading classes
			if (el.disabled || el.getAttribute?.('aria-disabled') === 'true' || /disabled|ant-btn-loading|is-loading|loading/i.test(cls)) return false;
			// Not in obvious header/nav
			const headerLike = el.closest?.('header, .ant-layout-header, .site-header, .navbar, .nav, [role="navigation"]');
			if (headerLike) return false;
			// Coverage check
			const cx = Math.min(Math.max(8, r.left + r.width*0.5), innerWidth-8);
			const cy = Math.min(Math.max(8, r.top + r.height*0.5), innerHeight-8);
			const hit = document.elementFromPoint(cx, cy);
			if (hit && !(hit === el || el.contains(hit) || hit.contains?.(el))) return false;
			// Stage guard: only allow on checkout-like
			if (!this.isCheckoutLikeUrl(location.href.toLowerCase())) return false;
			// If label is provided, require a loose match
			if (expectedLabel) {
				const want = expectedLabel.toLowerCase();
				if (want.includes('confirm') && !(txt.includes('confirm') || txt.includes('pay'))) return false;
				if (want.includes('pay') && !(txt.includes('pay') || txt.includes('order'))) return false;
			}
			// Everything looks safe
			return inActionZone;
		} catch { return false; }
	},
	async waitForFirst(selectors, timeout = 2000) {
		try {
			const start = Date.now();
			while (Date.now() - start < timeout) {
				const el = this.findFirst(selectors);
				if (el) return el;
				await this.waitMs(100);
			}
		} catch {}
		return null;
	},
	async waitForClickable(selectors, timeout = 6000) {
		const start = Date.now();
		while (Date.now() - start < timeout) {
			const el = this.findFirst(selectors);
			if (el) {
				// Ensure not loading/disabled and not covered
				const cls = (el.className || '').toString();
				const disabled = el.disabled || el.getAttribute?.('aria-disabled') === 'true' || /ant-btn-loading|ant-btn-disabled|is-loading|loading/i.test(cls);
				if (!disabled) {
					const r = el.getBoundingClientRect();
					const testPoints = [
						{ x: r.left + r.width*0.5, y: r.top + r.height*0.5 },
						{ x: r.left + r.width*0.2, y: r.top + r.height*0.3 },
						{ x: r.right - r.width*0.2, y: r.top + r.height*0.3 },
						{ x: r.left + r.width*0.5, y: r.bottom - r.height*0.2 }
					];
					let uncovered = 0;
					for (const p of testPoints) {
						const hit = document.elementFromPoint(p.x, p.y);
						if (hit && (hit === el || el.contains(hit) || hit.contains?.(el))) uncovered++;
					}
					if (uncovered >= 2) return el;
				}
			}
			await this.waitMs(120);
		}
		return null;
	},

	// Dismiss common overlays/masks that may block clicks
	dismissOverlaysIfPresent() {
		try {
			const sel = ['.ant-modal-mask', '.ant-drawer-mask', '.modal-backdrop', '.overlay'];
			let dismissed = false;
			for (const s of sel) {
				const ov = document.querySelector(s);
				if (!ov) continue;
				const closeBtn = ov.querySelector('.ant-modal-close, .close, [aria-label*="close" i]');
				if (closeBtn) { try { closeBtn.click(); dismissed = true; } catch {} continue; }
				// click near top-left outside content if possible
				const content = ov.querySelector('.ant-modal-content, .modal-content');
				if (content) {
					const r = content.getBoundingClientRect();
					const x = Math.max(10, r.left - 20); const y = Math.max(10, r.top + 10);
					document.elementFromPoint(x, y)?.dispatchEvent(new MouseEvent('click', {bubbles:true, clientX:x, clientY:y}));
					dismissed = true;
				}
			}
			return dismissed;
		} catch { return false; }
	},

	// Generic text/aria fallback for primary CTA, excluding other wallets/cards
	findGenericCtaFallback() {
		const phrases = ['proceed to pay','confirm and pay','place order','pay now','checkout','continue'];
		const candidates = document.querySelectorAll('button, [role="button"], a[role="button"], div[role="button"]');
		let best = null; let bestScore = -1;
		for (const el of candidates) {
			if (!this.isInteractable(el)) continue;
			const text = (el.textContent || el.getAttribute?.('aria-label') || '').toLowerCase();
			const cls = (el.className || '').toString().toLowerCase();
			// Exclude google pay / credit card or wallet selectors
			if (/gpay|google\s*pay|apple\s*pay|visa|mastercard|amex|card|credit/.test(text + ' ' + cls)) continue;
			// Exclude specific credit card option container to avoid misclick
			if (el.closest && el.closest('div.index_optionItem__yLztv')) continue;
			// Prefer within the pay button container
			const inPayContainer = !!el.closest?.('div[class*="index_payBtnContainer__"]');
			let score = 0;
			for (const p of phrases) if (text.includes(p)) score += 3;
			if (/primary|dangerous|btn-primary|ant-btn-primary/.test(cls)) score += 2;
			if (inPayContainer) score += 3;
			const r = el.getBoundingClientRect();
			if (r.bottom > innerHeight*0.6) score += 1; // near bottom
			if (score > bestScore) { bestScore = score; best = el; }
		}
		return best;
	},

	// Diagnostics: gather candidate CTAs with reasons and clickability checks
	auditCtas() {
		const selSets = {
			confirm: this.selectors.paymentConfirm || [],
			place: this.selectors.placeOrder || []
		};
		const inspect = (el) => {
			if (!el) return null;
			const r = el.getBoundingClientRect();
			const cls = (el.className || '').toString();
			const text = (el.textContent || el.getAttribute?.('aria-label') || '').trim();
			const style = window.getComputedStyle(el);
			const disabled = !!(el.disabled || el.getAttribute?.('aria-disabled') === 'true' || /ant-btn-loading|ant-btn-disabled/i.test(cls));
			const at = document.elementFromPoint(Math.min(Math.max(2, r.left + Math.min(r.width-4, Math.max(4, r.width*0.5))), innerWidth-2), Math.min(Math.max(2, r.top + Math.min(r.height-4, Math.max(4, r.height*0.5))), innerHeight-2));
			const covered = at && !(at === el || el.contains(at) || at.contains?.(el));
			return { text, tag: el.tagName, classes: cls, rect: {x:r.left,y:r.top,w:r.width,h:r.height}, visible: style.display !== 'none' && style.visibility !== 'hidden', disabled, covered };
		};
		const res = { stage: 'audit-ctas', url: location.href, confirm: [], place: [], generic: null };
		for (const s of selSets.confirm) { const el = this.find(s); if (el) res.confirm.push(inspect(el)); }
		for (const s of selSets.place) { const el = this.find(s); if (el) res.place.push(inspect(el)); }
		res.generic = inspect(this.findGenericCtaFallback());
		return res;
	},

	async clickElementWithRetry(el, label='element', attempts=3) {
		for (let i=0;i<attempts;i++){
			if (!el) return false;
			this.debugState.stage='click'; this.debugState.target=label; this.debugState.attempts=i+1;
			el.scrollIntoView({behavior:'smooth', block:'center'});
			await this.waitMs(100);
			const ok = await this.humanClick(el) || await this.clickWithOffsets(el) || this.strongClick(el) || this.pressEnterSpace(el) || this.submitClosestForm(el);
			if (ok) { this.log(`Clicked ${label} on retry ${i+1}`, 'success'); return true; }
			await this.waitMs(160 + i*140);
		}
		return false;
	},

	async clickClickableWithRetry(selectors, label = 'button', attempts = 3) {
		for (let i = 0; i < attempts; i++) {
			this.debugState.stage = 'click'; this.debugState.target = label; this.debugState.attempts = i+1;
			let el = await this.waitForClickable(selectors, 2500);
			if (el) {
				// Guard: avoid credit card option containers or elements
				try {
					const textL = (el.textContent || '').toLowerCase();
					const clsL = (el.className || '').toString().toLowerCase();
					if (/(?:^|\s)credit(?:\s|$)|card/.test(textL + ' ' + clsL) || el.closest?.('div.index_optionItem__yLztv')) {
						this.log('Guarded: skipping potential Credit Card element', 'warn');
						return false;
					}
				} catch {}
				this.highlight(el, '#0077ff');
				await this.bringIntoSafeView(el);
				this.dismissOverlaysIfPresent();
				await this.waitForIdlePaint();
				const preUrl = location.href;
				const ok = await this.humanClick(el) || await this.clickWithOffsets(el) || this.strongClick(el) || this.pressEnterSpace(el) || this.submitClosestForm(el);
				if (ok) {
					const validated = await this.validatePostClick(el, preUrl, 3500);
					if (validated) { this.log(`Clicked ${label} on retry ${i+1} (validated)`, 'success'); return true; }
					this.log(`Click on ${label} did not validate, retrying`, 'warn');
					try { this.diagnostics?.push?.('cta-audit', this.auditCtas()); } catch {}
					// Trusted CDP click fallback
					if (this.cdpClicksEnabled && await this.cdpTrustedClick(el)) return true;
				}
			} else {
				// Unsafe fallback when filtered out as non-interactable
				el = this.findFirstUnsafe(selectors);
				if (el) {
					this.highlight(el, '#ff00aa');
					await this.bringIntoSafeView(el);
					this.dismissOverlaysIfPresent();
					await this.waitForIdlePaint();
					const preUrl2 = location.href;
					const forced = await this.forceClickCascade(el, label);
					if (forced) {
						const validated2 = await this.validatePostClick(el, preUrl2, 3500);
						if (validated2) { this.log(`Forced ${label} on retry ${i+1} (validated)`, 'success'); return true; }
						// Trusted CDP click fallback
						if (this.cdpClicksEnabled && await this.cdpTrustedClick(el)) return true;
					}
				}
			}
			this.log(`Retry ${i+1} failed for ${label}`, 'warn');
			await this.waitMs(180 + i * 140);
		}
		// Final fallback: if any element exists at all, try trusted click once
		try {
			const anyEl = this.findFirstUnsafe(selectors);
			if (anyEl && this.cdpClicksEnabled && await this.cdpTrustedClick(anyEl)) return true;
		} catch {}
		return false;
	},

	// Manual press fallback: reproduce console `.click()`
	async manualPress(selectors, label = 'manual-press', validateMs = 3500) {
		const list = Array.isArray(selectors) ? selectors : [selectors];
		for (const sel of list) {
			let el = null;
			try { el = this.find(sel) || document.querySelector(sel); } catch {}
			if (!el) continue;
			try { this.highlight(el, '#cc00ff'); } catch {}
			try { el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' }); } catch {}
			await this.waitMs(120 + Math.floor(Math.random()*220));
			const preUrl = location.href;
			try { el.click(); } catch {}
			try { this.diagnostics?.push?.('manual-press', { label, sel }); } catch {}
			const ok = await this.validatePostClick(el, preUrl, validateMs);
			if (ok) { this.log(`Manual press succeeded for ${label}`, 'success'); return true; }
		}
		return false;
	},

	async forceClickCascade(el, expectedLabel = '') {
		try {
			if (!this.isSafeCta(el, expectedLabel)) return false;
			let target = this.getClickableTarget(el) || el;
			try { target.click?.(); } catch {}
			await this.waitMs(60);
			const r = target.getBoundingClientRect();
			const x = r.left + r.width * 0.5; const y = r.top + r.height * 0.5;
			const ev = (t, extra={}) => new MouseEvent(t, { bubbles:true, cancelable:true, clientX:x, clientY:y, ...extra });
			const pev = (t, extra={}) => new PointerEvent(t, { bubbles:true, cancelable:true, clientX:x, clientY:y, pointerId:1, pointerType:'mouse', ...extra });
			try { target.dispatchEvent(pev('pointerover')); target.dispatchEvent(ev('mouseover')); target.dispatchEvent(pev('pointerdown', { buttons:1 })); target.dispatchEvent(ev('mousedown', { buttons:1 })); target.dispatchEvent(pev('pointerup')); target.dispatchEvent(ev('mouseup')); target.dispatchEvent(ev('click')); } catch {}
			await this.waitMs(90);
			const parent = target.parentElement;
			if (parent) {
				try { parent.click?.(); } catch {}
				await this.waitMs(60);
				try { parent.dispatchEvent(ev('click')); } catch {}
			}
			this.pressEnterSpace(target);
			this.submitClosestForm(target);
			return true;
		} catch { return false; }
	},

	// Strictly prefer merchant "CONFIRM AND PAY" inside the pay button container; do not touch other wallets
	async clickConfirmStrict() {
		try {
			const containerBtn = this.find('div[class*="index_payBtnContainer__"] button') || this.find('button[class*="index_paypalBtn__"]') || this.find('button:contains("CONFIRM AND PAY")');
			if (!containerBtn) return false;
			this.highlight(containerBtn, '#ff3366');
			await this.bringIntoSafeView(containerBtn);
			await this.waitForIdlePaint();
			const pre = location.href;
			try { containerBtn.click(); } catch {}
			const ok = await this.validatePostClick(containerBtn, pre, 3500);
			if (ok) { this.log('Strict confirm click succeeded', 'success'); return true; }
			// Try trusted CDP click if regular click didn't validate
			if (this.cdpClicksEnabled && await this.cdpTrustedClick(containerBtn)) return true;
			return false;
		} catch { return false; }
	},

	// CDP trusted click fallback
	async cdpTrustedClick(el) {
		try {
			if (!this.cdpClicksEnabled) return false;
			const r = el.getBoundingClientRect();
			// Pick an uncovered point if possible
			let pt = null;
			const pts = [
				{ x: r.left + r.width * 0.5, y: r.top + r.height * 0.6 },
				{ x: r.left + r.width * 0.2, y: r.top + r.height * 0.5 },
				{ x: r.right - r.width * 0.2, y: r.top + r.height * 0.5 },
				{ x: r.left + r.width * 0.5, y: r.top + 8 },
				{ x: r.left + r.width * 0.5, y: r.bottom - 6 }
			];
			for (const p of pts) {
				const hit = document.elementFromPoint(p.x, p.y);
				if (hit && (hit === el || el.contains(hit) || hit.contains?.(el))) { pt = { x: Math.floor(p.x), y: Math.floor(p.y) }; break; }
			}
			if (!pt) pt = { x: Math.floor(r.left + r.width/2), y: Math.floor(r.top + r.height/2) };
			const { x, y } = pt;
			const tabId = await this.getCurrentTabId();
			if (!tabId) return false;
			const res = await chrome.runtime.sendMessage({ action: 'cdp-click', x, y, tabId });
			return !!(res && res.ok);
		} catch { return false; }
	},

	// Ensure element is not under sticky headers/footers and is centered safely
	async bringIntoSafeView(el) {
		try {
			const r = el.getBoundingClientRect();
			const targetY = Math.max(0, window.scrollY + r.top - Math.round(window.innerHeight * 0.4));
			window.scrollTo({ top: targetY, behavior: 'instant' });
			await this.waitMs(80);
			// If still covered by sticky bars, nudge a bit
			const center = { x: Math.min(Math.max(8, r.left + r.width*0.5), innerWidth-8), y: Math.min(Math.max(8, r.top + r.height*0.5), innerHeight-8) };
			let hit = document.elementFromPoint(center.x, center.y);
			if (hit && !(hit === el || el.contains(hit) || hit.contains?.(el))) {
				window.scrollTo({ top: Math.max(0, targetY - 60), behavior: 'instant' });
				await this.waitMs(80);
			}
			el.scrollIntoView({ behavior: 'smooth', block: 'center' });
			await this.waitMs(100);
			return true;
		} catch { return false; }
	},

	async waitForIdlePaint() {
		return new Promise(res => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(res, 0))));
	},

	async validatePostClick(el, preUrl, timeoutMs = 2000) {
		const start = Date.now();
		while (Date.now() - start < timeoutMs) {
			if (location.href !== preUrl) return true;
			if (document.querySelector('iframe[src*="paypal"], iframe[name*="paypal"], .adyen-checkout, .adyen-checkout__dropin, .ant-message-notice, .ant-notification-notice')) return true;
			try {
				const cls = (el.className || '').toString();
				if (el.disabled || el.getAttribute?.('aria-disabled') === 'true' || /ant-btn-loading|is-loading|loading/.test(cls)) return true;
			} catch {}
			const rect = el.getBoundingClientRect();
			if (rect.width <= 1 || rect.height <= 1) return true;
			await this.waitMs(120);
		}
		return false;
	},
	findButton(selectors, include = [], exclude = []) {
		for (const s of selectors) {
			const el = this.find(s);
			if (!el) continue;
			const txt = (el.textContent || el.getAttribute?.('aria-label') || '').toLowerCase();
			if (exclude.some(k => txt.includes(k))) continue;
			if (include.length === 0 || include.some(k => txt.includes(k))) return el;
		}
		return null;
	},
	getClickableTarget(el) {
		try {
			let node = el; let d = 0;
			while (node && d++ < 6) {
				const tag = (node.tagName || '').toLowerCase();
				const role = node.getAttribute?.('role');
				const txt = (node.textContent || '').toLowerCase();
				const looksButton = tag === 'button' || tag === 'a' || /btn|button|next-btn|checkout|submit|place-order/i.test(node.className || '') || role === 'button';
				if (looksButton && this.isInteractable(node)) return node;
				if ((tag === 'div' || tag === 'span') && /place order|pay now|submit order|buy now/i.test(txt)) {
					const parent = node.parentElement; if (parent && this.isInteractable(parent)) return parent;
				}
				node = node.parentElement;
			}
			return el;
		} catch { return el; }
	},
	strongClick(el) { try { const r = el.getBoundingClientRect(); const e = { bubbles:true, cancelable:true, clientX:r.left + r.width/2, clientY:r.top + r.height/2 }; el.dispatchEvent(new MouseEvent('pointerdown', e)); el.dispatchEvent(new MouseEvent('mousedown', e)); el.dispatchEvent(new MouseEvent('pointerup', e)); el.dispatchEvent(new MouseEvent('mouseup', e)); el.dispatchEvent(new MouseEvent('click', e)); if (typeof el.click === 'function') el.click(); return true; } catch { try { el.click(); return true; } catch { return false; } } },
	pressEnterSpace(el) { try { el.focus?.(); const o={bubbles:true,cancelable:true}; el.dispatchEvent(new KeyboardEvent('keydown',{...o,key:'Enter',code:'Enter'})); el.dispatchEvent(new KeyboardEvent('keyup',{...o,key:'Enter',code:'Enter'})); el.dispatchEvent(new KeyboardEvent('keydown',{...o,key:' ',code:'Space'})); el.dispatchEvent(new KeyboardEvent('keyup',{...o,key:' ',code:'Space'})); return true; } catch { return false; } },
	submitClosestForm(el) { try { const form = el.closest?.('form'); if (form) { if (typeof form.requestSubmit==='function') form.requestSubmit(); else if (typeof form.submit==='function') form.submit(); return true; } } catch {} return false; },
	async humanClick(el) {
		try {
			if (!el) return false;
			// Guard: do not attempt clicks on credit card elements
			if (this.isCreditCardElement(el)) { this.log('Guarded: humanClick prevented on credit-card element', 'warn'); return false; }
			// Hover with small random moves
			const r = el.getBoundingClientRect();
			// Start point: previous cursor or random top-left area
			let sx = this.lastCursorX ?? (Math.random() * (innerWidth * 0.3));
			let sy = this.lastCursorY ?? (Math.random() * (innerHeight * 0.3));
			// End point: within element with slight randomness
			const ex = r.left + r.width * (0.35 + Math.random()*0.3);
			const ey = r.top + r.height * (0.45 + Math.random()*0.2);
			// Generate curved path using quadratic bezier
			const cxp = (sx + ex)/2 + (Math.random()-0.5) * 180;
			const cyp = (sy + ey)/2 + (Math.random()-0.5) * 180;
			const steps = 6 + Math.floor(Math.random()*4);
			for (let i=0;i<=steps;i++){
				const t = i/steps;
				const x = (1-t)*(1-t)*sx + 2*(1-t)*t*cxp + t*t*ex;
				const y = (1-t)*(1-t)*sy + 2*(1-t)*t*cyp + t*t*ey;
				const node = document.elementFromPoint(x, y) || el;
				node.dispatchEvent(new PointerEvent('pointermove', { bubbles:true, clientX:x, clientY:y, pointerId:1, pointerType:'mouse' }));
				node.dispatchEvent(new MouseEvent('mousemove', { bubbles:true, clientX:x, clientY:y }));
				await this.waitMs(8 + Math.random()*18);
			}
			// Save last cursor pos
			this.lastCursorX = ex; this.lastCursorY = ey;
			await this.waitMs(90 + Math.random()*220);
			// Click sequence at target
			let target = document.elementFromPoint(ex, ey) || el;
			if (this.isCreditCardElement(target)) {
				this.log('Guarded: mouse sequence target is credit-card element, aborting', 'warn');
				return false;
			}
			target.dispatchEvent(new PointerEvent('pointerover', { bubbles:true, clientX:ex, clientY:ey, pointerId:1, pointerType:'mouse' }));
			target.dispatchEvent(new MouseEvent('mouseover', { bubbles:true, clientX:ex, clientY:ey }));
			target.dispatchEvent(new PointerEvent('pointerdown', { bubbles:true, cancelable:true, clientX:ex, clientY:ey, pointerId:1, pointerType:'mouse', buttons:1 }));
			target.dispatchEvent(new MouseEvent('mousedown', { bubbles:true, cancelable:true, clientX:ex, clientY:ey, buttons:1 }));
			await this.waitMs(35 + Math.random()*65);
			target.dispatchEvent(new PointerEvent('pointerup', { bubbles:true, cancelable:true, clientX:ex, clientY:ey, pointerId:1, pointerType:'mouse' }));
			target.dispatchEvent(new MouseEvent('mouseup', { bubbles:true, cancelable:true, clientX:ex, clientY:ey }));
			target.dispatchEvent(new MouseEvent('click', { bubbles:true, cancelable:true, clientX:ex, clientY:ey, detail:1 }));
			return true;
		} catch { return false; }
	},
	async humanClickFirst(selectors) {
		const el = this.findFirst(selectors);
		if (!el) return false;
		this.highlight(el, '#ff5d00');
		el.scrollIntoView({ behavior: 'smooth', block: 'center' });
		await this.waitMs(120);
		// Guard: avoid credit card option
		try {
			const txt = (el.textContent || '').toLowerCase();
			const cls = (el.className || '').toString().toLowerCase();
			if (/(?:^|\s)credit(?:\s|$)|card/.test(txt + ' ' + cls) || el.closest?.('div.index_optionItem__yLztv')) {
				this.log('Guarded: skipping credit card option (humanClickFirst)', 'warn');
				return false;
			}
		} catch {}
		return (await this.humanClick(el)) || this.strongClick(el) || this.pressEnterSpace(el) || this.submitClosestForm(el);
	},
	async clickWithOffsets(el) {
		if (!el) return false;
		const r = el.getBoundingClientRect();
		const pts = [
			{ x: r.left + r.width * 0.5, y: r.top + r.height * 0.7 },
			{ x: r.left + r.width * 0.8, y: r.bottom - 6 },
			{ x: r.left + r.width * 0.2, y: r.top + r.height * 0.5 },
			{ x: r.left + r.width * 0.5, y: r.top + 8 },
		];
		for (const p of pts) {
			const at = document.elementFromPoint(p.x, p.y);
			if (!at) continue;
			if (!(at === el || el.contains(at) || at.contains?.(el))) continue;
			// Guard: if hit-test target is credit card area, skip that point
			if (this.isCreditCardElement(at)) { this.log('Guarded: skipping offset point over credit-card element', 'warn'); continue; }
			const ev = (type, extra={}) => new MouseEvent(type, { bubbles:true, cancelable:true, clientX:p.x, clientY:p.y, ...extra });
			const pev = (type, extra={}) => new PointerEvent(type, { bubbles:true, cancelable:true, pointerId:1, pointerType:'mouse', clientX:p.x, clientY:p.y, ...extra });
			try {
				at.dispatchEvent(pev('pointerover'));
				at.dispatchEvent(new MouseEvent('mouseover', { bubbles:true, clientX:p.x, clientY:p.y }));
				at.dispatchEvent(pev('pointermove'));
				at.dispatchEvent(new MouseEvent('mousemove', { bubbles:true, clientX:p.x, clientY:p.y }));
				await this.waitMs(35 + Math.floor(Math.random()*25));
				at.dispatchEvent(pev('pointerdown', { buttons:1 }));
				at.dispatchEvent(ev('mousedown', { buttons:1 }));
				await this.waitMs(40);
				at.dispatchEvent(pev('pointerup'));
				at.dispatchEvent(ev('mouseup'));
				await this.waitMs(30);
				at.dispatchEvent(ev('click'));
				try { this.diagnostics?.push?.('cta-click-attempt', { x:p.x, y:p.y, tag: at.tagName, classes: at.className||'' }); } catch {}
				await this.waitMs(120);
				return true;
			} catch {}
		}
		return false;
	},

	async clickFirst(selectors) {
		const el = this.findFirst(selectors);
		if (!el) return false;
		let target = this.getClickableTarget(el);
		// If container is the action container, descend to inner CTA if present
		try {
			if (target && /index_actionContainer__/.test(target.className || '')) {
				const inner = target.querySelector('div[class*="index_euBtn__"], div[class*="index_usBtn__"], button');
				if (inner) target = inner;
			}
		} catch {}
		// Guard: never click credit card option containers
		if (target && (/(?:^|\s)credit(?:\s|$)|card/i.test(target.textContent || '') || /credit|card/i.test(target.className || '') || target.closest?.('div.index_optionItem__yLztv'))) {
			this.log('Guarded: skipping credit card option', 'warn');
			return false;
		}
		this.highlight(target, '#00ff88');
		target.scrollIntoView({ behavior: 'smooth', block: 'center' });
		await this.waitMs(100);
		let ok = await this.clickWithOffsets(target) || this.strongClick(target) || this.pressEnterSpace(target) || this.submitClosestForm(target);
		if (ok) { this.log(`Clicked: ${selectors[0]}`, 'success'); return true; }
		return false;
	},
    async clickBuyNow() { 
		// Strategy 1: direct red CTA patterns
		const redSelectors = [
			'div[class*="index_euBtn__"][class*="index_red__"]',
			'div[class*="index_usBtn__"][class*="index_red__"]',
			'div[class*="index_"][class*="Btn__"][class*="red__"]',
			'div[class*="index_"][class*="red__"]'
		];
		let btn = this.findFirst(redSelectors);
		// Strategy 2: container-first descendant search
		if (!btn) {
			const containers = document.querySelectorAll('div[class*="index_actionContainer__"], div[class*="index_"][class*="Container__"]');
			for (const container of containers) {
				const redChild = container.querySelector('div[class*="red__"], div[style*="background" i], div[style*="color: red" i]');
				if (redChild && this.isInteractable(redChild)) { btn = redChild; break; }
				const buyChild = Array.from(container.children).find(c => /buy\s*now/i.test(c.textContent || '') && !/black__/.test(c.className || ''));
				if (buyChild && this.isInteractable(buyChild)) { btn = buyChild; break; }
			}
		}
		// Strategy 3: viewport-aware scan
		if (!btn) {
			const allDivs = document.querySelectorAll('div[class*="index_"]');
			for (const div of allDivs) {
				const rect = div.getBoundingClientRect();
				const text = (div.textContent || '').toLowerCase();
				if (rect.width > 80 && rect.height > 30 && rect.top >= 0 && rect.bottom <= innerHeight && (/(^|\s)buy(\s|$)|buy now/.test(text) || /red__/.test(div.className))) { btn = div; break; }
			}
		}
        if (!btn) return false; 
        this.highlight(btn, '#00ff00'); 
        btn.scrollIntoView({ behavior: 'smooth', block: 'center' }); 
        await this.waitMs(100); 
		let ok = await this.clickWithOffsets(btn) || this.strongClick(btn);
		if (!ok && btn.parentElement) {
			ok = await this.clickWithOffsets(btn.parentElement);
		}
		if (!ok) { ok = this.pressEnterSpace(btn) || this.submitClosestForm(btn); }
        if (ok) { this.log('Clicked: Buy Now', 'success'); return true; } 
        return false; 
    },
    async clickAddToCart() {
        let btn = this.findButton(this.selectors.addToCart, ['add to bag','add to cart','add'], ['wishlist','notify']);
        if (btn && btn.className && /index_actionContainer__/.test(btn.className)) {
            const inner = btn.querySelector('div[class*="index_euBtn__"][class*="index_black__"]');
            if (inner) btn = inner;
        }
        if (!btn) return false;
        this.highlight(btn, '#00ff00');
        btn.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await this.waitMs(100);
        let ok = await this.clickWithOffsets(btn) || this.strongClick(btn) || this.pressEnterSpace(btn) || this.submitClosestForm(btn);
        if (ok) { this.log('Clicked: Add to Bag', 'success'); return true; } 
        return false; 
    },

	checkCheckoutSuccess() { try { const url = location.href.toLowerCase(); if (/\/payment|\/order|\/success/.test(url)) return true; if (document.querySelector('.order-success,[data-spm*="order"]')) return true; } catch {} return false; },

	// Debug UI and logging
	createDebugUI() { try { const el = document.createElement('div'); el.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:999999;font:12px/1.35 monospace;color:#fff;background:rgba(0,0,0,.78);padding:10px;border-radius:8px;max-width:380px;max-height:55vh;overflow:auto;box-shadow:0 6px 24px rgba(0,0,0,.35)'; el.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><div style="font-weight:700">Popmart AutoBuy</div><div id="pm-stat" style="font-size:10px;opacity:.85"></div></div><div id="pm-last" style="font-size:11px;margin-bottom:6px;opacity:.9"></div><div id="pm-log"></div>'; document.body.appendChild(el); this.debugElement = el; } catch {} },
	toggleDebugUI() { if (!this.debugElement) return; this.debugElement.style.display = this.debugElement.style.display === 'none' ? 'block' : 'none'; },
	highlight(element, color = '#ff0000') {
		try {
			if (!element) return;
			const rect = element.getBoundingClientRect();
			const outline = document.createElement('div');
			outline.style.cssText = `position:absolute;left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px;border:3px solid ${color};background:rgba(255,0,0,0.12);pointer-events:none;z-index:999998;`;
			document.body.appendChild(outline);
			setTimeout(() => { try { outline.remove(); } catch {} }, 1500);
		} catch {}
	},
	log(msg, level='info') { const stamp = new Date().toLocaleTimeString(); const line = `[${stamp}] ${msg}`; if (level==='error') console.error(line); else if (level==='warn') console.warn(line); else console.log(line); if (this.debugElement){ const logBox = this.debugElement.querySelector('#pm-log') || this.debugElement; const row = document.createElement('div'); row.style.cssText='border-bottom:1px solid rgba(255,255,255,.12);padding:2px 0;margin:2px 0;white-space:pre-wrap;'; row.textContent=line; logBox.appendChild(row); const last = this.debugElement.querySelector('#pm-last'); if (last) last.textContent = msg; const stat = this.debugElement.querySelector('#pm-stat'); if (stat) stat.textContent = `stage:${this.debugState.stage} target:${this.debugState.target} attempts:${this.debugState.attempts}`; this.debugElement.scrollTop=this.debugElement.scrollHeight; } },
	persistRunning(r) { try { chrome.storage?.local?.set({ popmart_running: r, popmart_lastUrl: location.href, popmart_ts: Date.now() }); } catch {} },
	persistStage(stage) { try { chrome.storage?.local?.set({ popmart_stage: stage, popmart_stage_ts: Date.now() }); } catch {} },
	async resumeIfNeeded() { try { const data = await new Promise(res=>chrome.storage?.local?.get(['popmart_running'],res)); if (data && data.popmart_running) setTimeout(()=>this.start(true), 200); } catch {} },

	// Diagnostics (reusing Lazada approach)
	installDiagnostics() {
		if (this.diagnostics) return;
		const self = this;
		const DIAG = {
			enabled:false, events:[],
			push(type, data={}){ try{ this.events.push({ t:new Date().toISOString(), type, ...data }); } catch{} },
			start(){ if (this.enabled) return; this.enabled=true; this.events=[]; this.push('page-info', { url: location.href, ua: navigator.userAgent }); this.snapshot('initial'); this.intervalId=setInterval(()=>this.snapshot('interval'), 5000); },
			stop(){ if(!this.enabled) return; this.enabled=false; if(this.intervalId) clearInterval(this.intervalId); },
			snapshot(tag='snapshot'){
				const pickText = (el) => (el?.textContent || el?.innerText || el?.getAttribute?.('aria-label') || '').trim();
				const inViewport = (el) => { try { const r = el.getBoundingClientRect(); return r.width>0 && r.height>0 && r.bottom>=0 && r.right>=0 && r.top<= (innerHeight+5) && r.left<= (innerWidth+5);} catch { return null; } };
				const hardSel = [
					'div[class*="index_actionContainer__"]',
					'div[class*="index_euBtn__"]',
					'div[class*="index_usBtn__"]',
					'.add-to-cart', '.add-to-bag', '.btn-add-to-bag',
					'button', 'a'
				];
				let candidates = [];
				for (const s of hardSel) {
					try { candidates = candidates.concat(Array.from(document.querySelectorAll(s))); } catch {}
				}
				// Unique filter
				candidates = Array.from(new Set(candidates));
				const wanted = ['add to cart','add to bag','buy now','checkout','check out','place order','pay now'];
				let hit = null;
				for (const el of candidates) {
					const t = pickText(el).toLowerCase();
					if (!t) continue;
					if (wanted.some(w => t.includes(w))) { hit = el; break; }
				}
				if (!hit) {
					// Fallback: scan visible divs/buttons for text
					const all = document.querySelectorAll('div,button,a,span');
					for (const el of all) {
						const t = pickText(el).toLowerCase();
						if (!t) continue;
						if (wanted.some(w => t.includes(w))) { hit = el; break; }
					}
				}
				this.push('snapshot', {
					tag,
					url: location.href,
					cta: hit ? {
						text: pickText(hit).slice(0,120),
						classes: hit.className || '',
						tag: hit.tagName,
						inViewport: inViewport(hit)
					} : null,
					actionContainerHtml: (document.querySelector('div[class*="index_actionContainer__"]')?.innerHTML || '').slice(0, 1200)
				});
			},
			download(){ try { const blob=new Blob([JSON.stringify({ events:this.events },null,2)],{type:'application/json'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=`popmart_diag_${Date.now()}.json`; a.click(); } catch{} }
		};
		this.diagnostics = DIAG;
	},

	// Check if we've reached the PayPal stage
	checkPayPalStage() {
		try {
			// Look for PayPal-specific elements that indicate we're at payment stage
			const paypalIndicators = [
				'iframe[src*="paypal"]',
				'iframe[id*="paypal"]',
				'[class*="paypal"]',
				'[id*="paypal"]',
				'.paypal-checkout',
				'[data-payment-method="paypal"]'
			];
			
			for (const selector of paypalIndicators) {
				const el = document.querySelector(selector);
				if (el) {
					this.log('PayPal stage detected', 'info');
					return true;
				}
			}
			
			// Also check for PayPal text in the page
			const paypalText = document.querySelector('*:contains("PayPal"), *:contains("paypal")');
			if (paypalText && paypalText.textContent.toLowerCase().includes('paypal')) {
				this.log('PayPal text detected', 'info');
				return true;
			}
			
			return false;
		} catch (e) {
			this.log(`PayPal stage check error: ${e.message}`, 'warn');
			return false;
		}
	},

	// Trigger notifications when PayPal stage is reached (only once per session)
	async triggerPayPalNotifications() {
		// Check if we've already sent notifications for this session
		if (this.paypalNotificationsSent) {
			return; // Already sent, don't spam
		}
		
		try {
			// Get product information
			const productName = this.getProductName();
			const price = this.getProductPrice();
			const url = location.href;
			const timestamp = Date.now();
			
			const notificationData = {
				productName,
				price,
				url,
				timestamp
			};
			
			// Send notification to background script
			chrome.runtime.sendMessage({
				action: 'paypal-stage-reached',
				data: notificationData
			}, (response) => {
				if (response && response.ok) {
					this.log('PayPal notifications triggered successfully', 'success');
					// Mark as sent for this session
					this.paypalNotificationsSent = true;
				} else {
					this.log('Failed to trigger PayPal notifications', 'warn');
				}
			});
			
			// Also show on-page notification (clickable to open checkout)
			this.showOnPageNotification('🎯 PayPal Stage Reached! Click to open checkout.', url);
			
		} catch (e) {
			this.log(`Notification trigger error: ${e.message}`, 'warn');
		}
	},

	// Get product name from the page
	getProductName() {
		try {
			const selectors = [
				'h1[class*="title"]',
				'h1[class*="product"]',
				'[class*="product-title"]',
				'[class*="item-title"]',
				'h1',
				'.product-name',
				'.item-name'
			];
			
			for (const selector of selectors) {
				const el = document.querySelector(selector);
				if (el && el.textContent.trim()) {
					return el.textContent.trim();
				}
			}
			
			return 'Popmart Product';
		} catch (e) {
			return 'Popmart Product';
		}
	},

	// Get product price from the page
	getProductPrice() {
		try {
			const selectors = [
				'[class*="price"]',
				'[class*="Price"]',
				'.price',
				'.Price',
				'[data-price]',
				'[data-testid*="price"]'
			];
			
			for (const selector of selectors) {
				const el = document.querySelector(selector);
				if (el && el.textContent.trim()) {
					const price = el.textContent.trim();
					if (/\$|\€|\£|\¥|\d/.test(price)) {
						return price;
					}
				}
			}
			
			return 'Price not available';
		} catch (e) {
			return 'Price not available';
		}
	},

	// Show on-page notification banner (clickable)
	showOnPageNotification(message, targetUrl) {
		try {
			// Remove existing notification
			const existing = document.getElementById('popmart-notification');
			if (existing) existing.remove();
			
			const notification = document.createElement('div');
			notification.id = 'popmart-notification';
			notification.style.cssText = `
				position: fixed;
				top: 20px;
				right: 20px;
				background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
				color: white;
				padding: 16px 20px;
				border-radius: 12px;
				box-shadow: 0 8px 32px rgba(0,0,0,0.3);
				z-index: 999999;
				font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
				font-size: 14px;
				font-weight: 500;
				max-width: 300px;
				animation: slideIn 0.5s ease-out;
				cursor: pointer;
			`;
			
			notification.innerHTML = `
				<div style="display: flex; align-items: center; gap: 12px;">
					<div style="font-size: 20px;">🎯</div>
					<div>${message}</div>
					<button id="popmart-notification-close" style="
						background: none; border: none; color: white; cursor: pointer; 
						font-size: 18px; padding: 0; margin-left: 8px;
					">×</button>
				</div>
			`;
			
			// Add CSS animation
			const style = document.createElement('style');
			style.textContent = `
				@keyframes slideIn {
					from { transform: translateX(100%); opacity: 0; }
					to { transform: translateX(0); opacity: 1; }
				}
			`;
			document.head.appendChild(style);
			
			document.body.appendChild(notification);
			
			// Click to open checkout URL
			if (targetUrl) {
				notification.addEventListener('click', (ev) => {
					const target = ev.target;
					if (target && target.id === 'popmart-notification-close') return; // ignore close button
					try { window.open(targetUrl, '_blank'); } catch {}
				});
			}
			
			// Auto-hide after 10 seconds
			setTimeout(() => {
				if (notification.parentNode) {
					notification.style.animation = 'slideOut 0.5s ease-in';
					setTimeout(() => notification.remove(), 500);
				}
			}, 10000);
			
			// Close button
			notification.querySelector('#popmart-notification-close').addEventListener('click', () => {
				notification.remove();
			});
			
		} catch (e) {
			console.log('On-page notification failed:', e);
		}
	},
};

PopmartAutoBuy.init = PopmartAutoBuy.init.bind(PopmartAutoBuy);
PopmartAutoBuy.start = PopmartAutoBuy.start.bind(PopmartAutoBuy);
PopmartAutoBuy.stop = PopmartAutoBuy.stop.bind(PopmartAutoBuy);

PopmartAutoBuy.init();

// Listen for messages from background script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
	if (message.action === 'send-emailjs-notification') {
		sendEmailJSNotification(message.data);
		sendResponse({ ok: true });
	}
});

// Load EmailJS library dynamically
async function loadEmailJS() {
	return new Promise((resolve, reject) => {
		// Check if already loaded
		if (typeof emailjs !== 'undefined') {
			resolve();
			return;
		}
		
		// Load EmailJS script
		const script = document.createElement('script');
		script.src = 'https://cdn.jsdelivr.net/npm/@emailjs/browser@3/dist/email.min.js';
		script.onload = () => {
			// Initialize EmailJS with your public key (if you have one)
			// For now, we'll use the default initialization
			emailjs.init();
			resolve();
		};
		script.onerror = reject;
		document.head.appendChild(script);
	});
}

// Send email notification using EmailJS (with developer's pre-configured account)
async function sendEmailJSNotification(data) {
	try {
		// Load EmailJS if not already loaded
		if (typeof emailjs === 'undefined') {
			await loadEmailJS();
		}
		
		// Get customer's email from saved settings (not hardcoded!)
		const settings = await new Promise(resolve => {
			chrome.storage.sync.get(['notificationSettings'], (result) => {
				resolve(result.notificationSettings || {});
			});
		});
		
		const toEmail = settings.email?.emailjsToEmail;
		if (!toEmail) {
			console.warn('No customer email configured for notifications');
			showNotificationBanner('❌ No email configured. Please set email in extension popup.', 'error');
			return;
		}
		
		// Use developer's pre-configured EmailJS credentials
		const serviceId = 'service_6eek1ct'; // Developer's Service ID
		const templateId = 'template_2h98wv6'; // Developer's Template ID
		
		// Send email using EmailJS
		const result = await emailjs.send(serviceId, templateId, {
			to_email: toEmail,
			product_name: data.productName || 'Popmart Product',
			price: data.price || 'Price not available',
			product_url: data.url,
			timestamp: new Date(data.timestamp).toLocaleString(),
			message: `🎯 PayPal Stage Reached! Bot has reached the checkout page for ${data.productName || 'a product'}!`,
			action_required: 'Please complete the payment confirmation on the Popmart website.'
		});
		
		console.log('EmailJS notification sent successfully:', result);
		
		// Show success message on page
		showNotificationBanner('✅ Email notification sent successfully!', 'success');
		
	} catch (error) {
		console.error('EmailJS notification failed:', error);
		showNotificationBanner('❌ Email notification failed. Check console for details.', 'error');
	}
}

// Show notification banner on the page
function showNotificationBanner(message, type = 'info') {
	// Remove existing banner
	const existingBanner = document.getElementById('popmart-notification-banner');
	if (existingBanner) existingBanner.remove();
	
	// Create new banner
	const banner = document.createElement('div');
	banner.id = 'popmart-notification-banner';
	banner.style.cssText = `
		position: fixed; top: 20px; right: 20px; z-index: 10000;
		padding: 12px 20px; border-radius: 8px; color: white; font-weight: 500;
		background: ${type === 'success' ? '#28a745' : type === 'error' ? '#dc3545' : '#17a2b8'};
		box-shadow: 0 4px 12px rgba(0,0,0,0.15); font-size: 14px;
		max-width: 300px; word-wrap: break-word;
	`;
	banner.textContent = message;
	
	document.body.appendChild(banner);
	
	// Auto-remove after 5 seconds
	setTimeout(() => {
		if (banner.parentNode) {
			banner.remove();
		}
	}, 5000);
}


