(() => {
	'use strict';

	let hasClickedPurchase = false;

	function log(...args) {
		try { console.log('[Popmart→PayPal]', ...args); } catch {}
	}

	function isElementVisible(element) {
		if (!element) return false;
		const style = window.getComputedStyle(element);
		if (style.visibility === 'hidden' || style.display === 'none' || style.pointerEvents === 'none') return false;
		const rect = element.getBoundingClientRect();
		return rect.width > 2 && rect.height > 2 && rect.bottom > 0 && rect.right > 0 && rect.top < window.innerHeight && rect.left < window.innerWidth;
	}

	function isEnabled(element) {
		if (!element) return false;
		if (element.disabled) return false;
		const ariaDisabled = element.getAttribute('aria-disabled');
		if (ariaDisabled && ariaDisabled.toString().toLowerCase() === 'true') return false;
		const dataDisabled = element.getAttribute('data-disabled');
		if (dataDisabled && dataDisabled.toString().toLowerCase() === 'true') return false;
		return true;
	}

	function textIncludes(el, ...needles) {
		const txt = (el?.innerText || el?.textContent || '').trim().toLowerCase();
		return needles.some(n => txt.includes(n.toLowerCase()));
	}

	function findPurchaseButton() {
		// Prefer explicit data attributes from snippet
		const candidates = [
			'div[role="dialog"] button[data-testid="submit-button-initial"]',
			'button[data-testid="submit-button-initial"]',
			'button[data-id="payment-submit-btn"]',
			'[data-id="payment-submit-btn"]',
			'button[data-testid*="submit"][data-id*="payment"]',
			'button.xo-member-c72rwi-button_base-text_button_lg-btn_full_width',
			'button.Buttons_base_2xi07',
		];
		for (const sel of candidates) {
			const list = document.querySelectorAll(sel);
			for (const el of list) {
				if (!el || !isElementVisible(el) || !isEnabled(el)) continue;
				if (textIncludes(el, 'purchase completed', 'complete purchase', 'pay now', 'continue', 'agree & continue', '구매 완료', '결제 완료', '계속하기', '동의하고 계속하기')) {
					return el;
				}
			}
		}
		// Fallback: any visible enabled button inside PayPal checkout container that contains purchase-ish wording
		const anyButtons = document.querySelectorAll('div[role="dialog"] button, button');
		for (const el of anyButtons) {
			if (!el || !isElementVisible(el) || !isEnabled(el)) continue;
			if (textIncludes(el, 'purchase completed', 'complete purchase', 'pay now', 'continue', 'agree & continue', '구매 완료', '결제 완료', '계속하기', '동의하고 계속하기')) {
				return el;
			}
		}
		return null;
	}

	async function gentleClick(el) {
		try {
			if (!el) return false;
			// Hover-ish move
			const r = el.getBoundingClientRect();
			const cx = r.left + Math.min(Math.max(r.width * 0.5, 6), r.width - 6);
			const cy = r.top + Math.min(Math.max(r.height * 0.6, 6), r.height - 6);
			const move = (type) => document.elementFromPoint(cx, cy)?.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: cx, clientY: cy }));
			move('mouseover');
			move('mousemove');
			await new Promise(r => setTimeout(r, 40));
			el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', clientX: cx, clientY: cy, buttons: 1 }));
			el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, clientX: cx, clientY: cy, buttons: 1 }));
			await new Promise(r => setTimeout(r, 35));
			el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', clientX: cx, clientY: cy }));
			el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, clientX: cx, clientY: cy }));
			await new Promise(r => setTimeout(r, 25));
			el.click();
			return true;
		} catch (e) {
			try { el.click(); return true; } catch {}
			return false;
		}
	}

	async function attemptClickPurchase() {
		if (hasClickedPurchase) return false;
		const btn = findPurchaseButton();
		if (!btn) return false;
		log('Found PayPal purchase button, attempting click');
		const ok = await gentleClick(btn);
		if (ok) {
			hasClickedPurchase = true;
			log('Clicked PayPal purchase button');
			return true;
		}
		return false;
	}

	function init() {
		// Quick retries for dynamic render
		let tries = 0;
		const timer = setInterval(async () => {
			tries += 1;
			if (await attemptClickPurchase()) {
				clearInterval(timer);
				return;
			}
			if (tries > 50) clearInterval(timer);
		}, 200);

		// Observe for SPA/React changes
		const obs = new MutationObserver(() => {
			if (!hasClickedPurchase) attemptClickPurchase();
		});
		obs.observe(document.documentElement, { subtree: true, childList: true });
		setTimeout(() => { try { obs.disconnect(); } catch {} }, 30000);
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', init, { once: true });
	} else {
		init();
	}
})();


