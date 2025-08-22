document.addEventListener('DOMContentLoaded', () => {
	const startBtn = document.getElementById('startBtn');
	const stopBtn = document.getElementById('stopBtn');
	const resetBtn = document.getElementById('resetBtn');
	const debugBtn = document.getElementById('debugBtn');
	const reportBtn = document.getElementById('reportBtn');
	const statusDiv = document.getElementById('status');
	const siteInfo = document.getElementById('siteInfo');

	function updateUI(running) {
		statusDiv.className = running ? 'status running' : 'status';
		statusDiv.querySelector('span').textContent = running ? 'Processing...' : 'Ready to start';
		startBtn.disabled = running;
		stopBtn.disabled = !running;
	}

	async function activeTab() {
		const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
		return tab;
	}

	startBtn.addEventListener('click', async () => {
		const tab = await activeTab();
		if (!tab) return;
		updateUI(true);
		try {
			await chrome.tabs.sendMessage(tab.id, { action: 'start' });
			siteInfo.textContent = 'Processing started...';
		} catch (e) {
			console.error(e);
			siteInfo.textContent = 'Error: Refresh page and try again';
			updateUI(false);
		}
	});

	stopBtn.addEventListener('click', async () => {
		const tab = await activeTab();
		if (!tab) return;
		try {
			await chrome.tabs.sendMessage(tab.id, { action: 'stop' });
			siteInfo.textContent = 'Processing stopped';
		} catch (e) { console.error(e); }
		updateUI(false);
	});

	resetBtn.addEventListener('click', async () => {
		const tab = await activeTab();
		if (!tab) return;
		try {
			await chrome.tabs.sendMessage(tab.id, { action: 'reset' });
			siteInfo.textContent = 'State reset';
			updateUI(false);
		} catch (e) { console.error(e); }
	});

	// Optional: toggle CDP trusted clicks from popup (for debugging)
	const siteConfig = document.createElement('div');
	siteConfig.style.cssText = 'font-size:12px;color:#6c757d;text-align:center;margin-top:8px';
	siteConfig.innerHTML = '<label><input type="checkbox" id="cdpToggle" checked /> Trusted click (CDP)</label>';
	document.body.appendChild(siteConfig);
	const cdpToggle = document.getElementById('cdpToggle');
	cdpToggle.addEventListener('change', async () => {
		try {
			const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
			await chrome.tabs.sendMessage(tab.id, { action: 'set-cdp', enabled: cdpToggle.checked });
		} catch (e) { console.error(e); }
	});

	debugBtn.addEventListener('click', async () => {
		const tab = await activeTab();
		if (!tab) return;
		try {
			await chrome.tabs.sendMessage(tab.id, { action: 'toggleDebug' });
			siteInfo.textContent = 'Debug toggled';
		} catch (e) { console.error(e); }
	});

	reportBtn.addEventListener('click', async () => {
		const tab = await activeTab();
		if (!tab) return;
		try {
			await chrome.tabs.sendMessage(tab.id, { action: 'diag-download' });
			siteInfo.textContent = 'Report downloaded';
		} catch (e) { console.error(e); }
	});

	(async function init() {
		const tab = await activeTab();
		if (!tab) return;
		const url = (tab.url || '').toLowerCase();
		siteInfo.textContent = url.includes('popmart') ? 'Detected: Popmart' : 'Unsupported page';
	})();

	// ---- Notification UI wiring (MV3-safe: no inline handlers) ----
	const notificationContent = document.getElementById('notificationContent');
	const notificationArrow = document.getElementById('notificationArrow');
	const desktopToggle = document.getElementById('desktopToggle');
	const soundToggle = document.getElementById('soundToggle');
	const emailToggle = document.getElementById('emailToggle');
	const emailSettings = document.getElementById('emailSettings');
	const emailService = document.getElementById('emailService');
	const sendgridFields = document.getElementById('sendgridFields');
	const mailgunFields = document.getElementById('mailgunFields');

	function showMessage(text, type) {
		const message = document.createElement('div');
		message.style.cssText = `
			position: fixed; top: 20px; left: 50%; transform: translateX(-50%);
			padding: 12px 20px; border-radius: 6px; color: white; font-weight: 500;
			z-index: 10000; font-size: 14px; background: ${type === 'success' ? '#28a745' : '#dc3545'};`;
		message.textContent = text;
		document.body.appendChild(message);
		setTimeout(() => message.remove(), 3000);
	}

	function readEmailInputs() {
		return {
			enabled: emailToggle?.classList.contains('active') || false,
			provider: 'emailjs',
			emailjsServiceId: 'service_6eek1ct', // Developer's pre-configured Service ID
			emailjsTemplateId: 'template_2h98wv6', // Developer's pre-configured Template ID
			emailjsToEmail: document.getElementById('emailjsToEmail')?.value || '',
			webhookUrl: document.getElementById('webhookUrl')?.value || '',
			to: '', // Not used for basic setup
			from: '', // Not used for basic setup
			apiKey: '', // Not used for basic setup
			domain: '' // Not used for basic setup
		};
	}

	function saveNotificationSettings() {
		const settings = {
			desktop: { enabled: desktopToggle?.classList.contains('active') || false },
			sound: { enabled: soundToggle?.classList.contains('active') || false },
			email: readEmailInputs()
		};
		
		console.log('Saving notification settings:', settings);
		
		chrome.runtime.sendMessage({ action: 'update-notification-settings', settings }, (response) => {
			if (response && response.ok) {
				showMessage('✅ Settings saved successfully!', 'success');
				// Also save to local storage for persistence
				chrome.storage.local.set({ popmart_notification_settings: settings });
				// Update status indicator
				updateSettingsStatus(settings);
			} else {
				showMessage('❌ Failed to save settings', 'error');
			}
		});
	}

	// Add event listeners for notification toggles
	if (desktopToggle) {
		desktopToggle.addEventListener('click', () => {
			desktopToggle.classList.toggle('active');
			saveNotificationSettings();
		});
	}
	
	if (soundToggle) {
		soundToggle.addEventListener('click', () => {
			soundToggle.classList.toggle('active');
			saveNotificationSettings();
		});
	}
	
	if (emailToggle) {
		emailToggle.addEventListener('click', () => {
			emailToggle.classList.toggle('active');
			if (emailSettings) {
				emailSettings.style.display = emailToggle.classList.contains('active') ? 'block' : 'none';
			}
			saveNotificationSettings();
		});
	}

	// Add event listener for collapsible header
	const collapsibleHeader = document.querySelector('.notifications-section h3');
	if (collapsibleHeader) {
		collapsibleHeader.addEventListener('click', () => {
			if (notificationContent) {
				notificationContent.classList.toggle('expanded');
			}
			if (notificationArrow) {
				notificationArrow.textContent = notificationContent?.classList.contains('expanded') ? '▲' : '▼';
			}
		});
	}

	// Provider fields show/hide
	emailService?.addEventListener('change', function() {
		if (!sendgridFields || !mailgunFields) return;
		if (this.value === 'sendgrid') { sendgridFields.style.display = 'block'; mailgunFields.style.display = 'none'; }
		else if (this.value === 'mailgun') { sendgridFields.style.display = 'none'; mailgunFields.style.display = 'block'; }
		else { sendgridFields.style.display = 'block'; mailgunFields.style.display = 'none'; }
	});

	// Save email settings buttons (both locations)
	document.getElementById('saveEmailBtn')?.addEventListener('click', saveNotificationSettings);
	document.getElementById('saveEmailBtnTop')?.addEventListener('click', saveNotificationSettings);

	// Test notifications
	document.getElementById('testNotificationBtn')?.addEventListener('click', async () => {
		const tab = await activeTab();
		if (!tab) return;
		
		// First verify settings are saved
		const currentSettings = {
			desktop: { enabled: desktopToggle?.classList.contains('active') || false },
			sound: { enabled: soundToggle?.classList.contains('active') || false },
			email: readEmailInputs()
		};
		
		console.log('Current settings for test:', currentSettings);
		
		if (!currentSettings.email.emailjsToEmail && !currentSettings.email.webhookUrl) {
			showMessage('❌ Please configure email or webhook settings first!', 'error');
			return;
		}
		
		try {
			await chrome.tabs.sendMessage(tab.id, { action: 'test-notification' });
			showMessage('🧪 Test sent', 'success');
		} catch (e) { 
			console.error(e); 
			showMessage('❌ Test failed', 'error'); 
		}
	});

	// Load settings initially
	chrome.runtime.sendMessage({ action: 'get-notification-settings' }, (response) => {
		if (!(response && response.ok)) {
			console.log('No sync settings found, checking local storage...');
			// Try local storage as fallback
			chrome.storage.local.get(['popmart_notification_settings'], (result) => {
				if (result.popmart_notification_settings) {
					loadSettingsFromData(result.popmart_notification_settings);
				} else {
					console.log('No settings found in any storage');
					showMessage('⚠️ No saved settings found. Configure and save your notification preferences.', 'warn');
				}
			});
			return;
		}
		loadSettingsFromData(response.settings || {});
	});
	
	// Helper function to load settings from data
	function loadSettingsFromData(s) {
		console.log('Loading settings from data:', s);
		
		if (s.desktop?.enabled) desktopToggle?.classList.add('active');
		if (s.sound?.enabled) soundToggle?.classList.add('active');
		if (s.email?.enabled) {
			emailToggle?.classList.add('active');
			if (emailSettings) emailSettings.style.display = 'block';
		}
		
		// Fill inputs for emailjs/webhook/providers
		document.getElementById('emailjsToEmail') && (document.getElementById('emailjsToEmail').value = s.email?.emailjsToEmail || '');
		document.getElementById('webhookUrl') && (document.getElementById('webhookUrl').value = s.email?.webhookUrl || '');
		
		// Update status indicator
		updateSettingsStatus(s);
	}
	
	// Function to update the settings status indicator
	function updateSettingsStatus(s) {
		const emailStatus = document.getElementById('emailStatus');
		const webhookStatus = document.getElementById('webhookStatus');
		
		if (emailStatus) {
			emailStatus.textContent = `📧 Email: ${s.email?.emailjsToEmail || 'Not set'}`;
			emailStatus.style.color = s.email?.emailjsToEmail ? '#28a745' : '#6c757d';
		}
		
		if (webhookStatus) {
			webhookStatus.textContent = `🔗 Webhook: ${s.email?.webhookUrl ? 'Set' : 'Not set'}`;
			webhookStatus.style.color = s.email?.webhookUrl ? '#28a745' : '#6c757d';
		}
	}

	// Debug function to show current settings
	function debugCurrentSettings() {
		const currentSettings = {
			desktop: { enabled: desktopToggle?.classList.contains('active') || false },
			sound: { enabled: soundToggle?.classList.contains('active') || false },
			email: readEmailInputs()
		};
		
		console.log('=== CURRENT POPUP SETTINGS ===');
		console.log('Desktop:', currentSettings.desktop);
		console.log('Sound:', currentSettings.sound);
		console.log('Email:', currentSettings.email);
		console.log('==============================');
		
		return currentSettings;
	}
	
	// Add debug function to global scope
	window.debugCurrentSettings = debugCurrentSettings;
});


