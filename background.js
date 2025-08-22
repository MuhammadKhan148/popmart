// Background service worker to dispatch trusted clicks via Chrome DevTools Protocol (CDP)
// Requires "debugger" permission in manifest

// Keep mapping of attached tabs
const attachedTabs = new Set();

// Notification settings
let notificationSettings = {
	email: {
		enabled: false,
		provider: 'gmail', // gmail, outlook, sendgrid, mailgun
		to: '',
		from: '',
		apiKey: '',
		domain: '',
		webhookUrl: '', // Added for webhook notifications
		emailjsToEmail: '', // Added for EmailJS notifications
		emailjsServiceId: '', // Added for EmailJS service ID
		emailjsTemplateId: '' // Added for EmailJS template ID
	},
	push: {
		enabled: true
	},
	desktop: {
		enabled: true
	},
	sound: {
		enabled: true,
		volume: 0.7
	}
};

// ---- EmailJS constants (developer pre-configured) ----
// Service and Template IDs provided by developer
const EMAILJS_SERVICE_ID = 'service_6eek1ct';
const EMAILJS_TEMPLATE_ID = 'template_2h98wv6'; // Verify this matches your EmailJS dashboard
// REQUIRED: Public key from EmailJS dashboard (Account → API keys)
// Replace the placeholder below with your actual public key, e.g. 'QzXyAbc123...'
const EMAILJS_PUBLIC_KEY = 'whZD8U__9x_fn-8fU';

// Map notificationId -> target URL so clicks can open the page
const notificationUrlById = new Map();

// Handle notification click events
chrome.notifications.onClicked.addListener((notificationId) => {
  try {
    const url = notificationUrlById.get(notificationId);
    if (url) openOrFocusUrl(url);
  } catch {}
});

chrome.notifications.onButtonClicked.addListener((notificationId, buttonIndex) => {
  try {
    if (buttonIndex !== 0) return; // Only one button: Open Checkout
    const url = notificationUrlById.get(notificationId);
    if (url) openOrFocusUrl(url);
  } catch {}
});

chrome.notifications.onClosed.addListener((notificationId) => {
  notificationUrlById.delete(notificationId);
});

// Load settings on startup
chrome.storage.sync.get(['notificationSettings'], (result) => {
	if (result.notificationSettings) {
		notificationSettings = { ...notificationSettings, ...result.notificationSettings };
		console.log('Loaded settings from sync storage:', notificationSettings);
	}
	
	// Also check local storage as fallback
	chrome.storage.local.get(['popmart_notification_settings'], (localResult) => {
		if (localResult.popmart_notification_settings) {
			notificationSettings = { ...notificationSettings, ...localResult.popmart_notification_settings };
			console.log('Loaded settings from local storage:', notificationSettings);
		}
	});
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    try {
      if (message.action === 'get-tab-id') {
        // Best-effort: use sender.tab if present
        const tabId = sender?.tab?.id;
        sendResponse({ ok: true, tabId });
        return;
      }

      if (message.action === 'cdp-click') {
        const { tabId, x, y } = message || {};
        if (!tabId || typeof x !== 'number' || typeof y !== 'number') {
          sendResponse({ ok: false, error: 'invalid-params' });
          return;
        }

        // Attach debugger if not already
        if (!attachedTabs.has(tabId)) {
          await new Promise((resolve, reject) => {
            chrome.debugger.attach({ tabId }, '1.3', () => {
              if (chrome.runtime.lastError) reject(chrome.runtime.lastError);
              else resolve();
            });
          });
          attachedTabs.add(tabId);
          // Enable input domain
          await sendCommand(tabId, 'Input.enable', {});
        }

        // Move mouse with small jitter
        const jitter = (v) => v + (Math.random() - 0.5) * 3;
        const moveSteps = 6;
        for (let i = 0; i < moveSteps; i++) {
          await sendCommand(tabId, 'Input.dispatchMouseEvent', {
            type: 'mouseMoved',
            x: jitter(x + i * 0.8),
            y: jitter(y + i * 0.6),
            modifiers: 0,
            buttons: 0
          });
          await delay(12 + Math.floor(Math.random() * 18));
        }

        // Press and release
        await sendCommand(tabId, 'Input.dispatchMouseEvent', {
          type: 'mousePressed',
          button: 'left',
          clickCount: 1,
          x: jitter(x),
          y: jitter(y)
        });
        await delay(45 + Math.floor(Math.random() * 80));
        await sendCommand(tabId, 'Input.dispatchMouseEvent', {
          type: 'mouseReleased',
          button: 'left',
          clickCount: 1,
          x: jitter(x),
          y: jitter(y)
        });

        sendResponse({ ok: true });
        return;
      }

      if (message.action === 'paypal-stage-reached') {
        // Send multiple notifications when PayPal stage is reached
        await sendPayPalNotifications(message.data);
        sendResponse({ ok: true });
        return;
      }

      if (message.action === 'update-notification-settings') {
        notificationSettings = { ...notificationSettings, ...message.settings };
        console.log('Notification settings updated:', notificationSettings);
        chrome.storage.sync.set({ notificationSettings });
        sendResponse({ ok: true });
        return;
      }

      if (message.action === 'get-notification-settings') {
        sendResponse({ ok: true, settings: notificationSettings });
        return;
      }

    } catch (e) {
      console.error('background error', e);
      sendResponse({ ok: false, error: String(e?.message || e) });
    }
  })();

  // Keep message channel open for async
  return true;
});

// Send multiple notification types when PayPal stage is reached
async function sendPayPalNotifications(data) {
  const { productName, price, url, timestamp } = data;
  
  // 1. Desktop Notification
  if (notificationSettings.desktop.enabled) {
    const encodedUrl = encodeURIComponent(url || '');
    const notificationId = `paypal|${encodedUrl}|${Date.now()}`; // encode URL in ID to survive SW restarts
    notificationUrlById.set(notificationId, url);
    chrome.notifications.create(notificationId, {
      type: 'basic',
      iconUrl: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDgiIGhlaWdodD0iNDgiIHZpZXdCb3g9IjAgMCA0OCA0OCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHBhdGggZD0iTTI0IDRDMTIuOTUgNCA0IDEyLjk1IDQgMjRDMCAyNy4zMTQgMjcuMzE0IDQ4IDI0IDQ4QzEyLjk1IDQ4IDQgMzUuMDUgNCAyNEM0IDEyLjk1IDEyLjk1IDQgMjQgNFoiIGZpbGw9IiMwMEY2NjYiLz4KPHBhdGggZD0iTTI0IDEyQzE3LjM3MyAxMiAxMiAxNy4zNzMgMTIgMjRIMzZDNDAgMjAuNjg2IDM2LjY4NiAxNyAzMyAxN0gyNFYxMloiIGZpbGw9IndoaXRlIi8+Cjwvc3ZnPgo=',
      title: '🎯 PayPal Stage Reached!',
      message: `${productName} - Click to open checkout`,
      priority: 2,
      requireInteraction: true,
      buttons: [{ title: 'Open Checkout' }]
    });
  }

  // 2. Push Notification
  if (notificationSettings.push.enabled) {
    // This would require a push service - for now just log
    console.log('Push notification would be sent:', data);
  }

  // 3. Sound Alert
  if (notificationSettings.sound.enabled) {
    playNotificationSound();
  }

  // 4. Email Notification
  if (notificationSettings.email.enabled) {
    await sendEmailNotification(data);
  }
}

// Play notification sound
function playNotificationSound() {
  try {
    const audio = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmwhBSuBzvLZiTYIG2m98OScTgwOUarm7blmGgU7k9n1unEiBC13yO/eizEIHWq+8+OWT');
    audio.volume = notificationSettings.sound.volume;
    audio.play().catch(() => {});
  } catch (e) {
    console.log('Sound notification failed:', e);
  }
}

// Open an URL by focusing existing tab or creating a new one
function openOrFocusUrl(url) {
  try {
    if (!url) return;
    chrome.tabs.query({}, (tabs) => {
      const base = url.split('#')[0];
      const hit = tabs && tabs.find(t => t && typeof t.url === 'string' && t.url.startsWith(base));
      if (hit) {
        chrome.windows.update(hit.windowId, { focused: true }, () => {
          chrome.tabs.update(hit.id, { active: true });
        });
      } else {
        chrome.tabs.create({ url });
      }
    });
  } catch (e) {
    try { chrome.tabs.create({ url }); } catch {}
  }
}

// Send email notification
async function sendEmailNotification(data) {
  const { productName, price, url, timestamp } = data;
  
  try {
    let emailSent = false;
    
    // Check if webhook URL is configured (easiest option - no accounts needed!)
    if (notificationSettings.email.webhookUrl) {
      emailSent = await sendWebhookNotification(data);
    }
    // Check if EmailJS is configured (requires user account)
    else if ((notificationSettings.email.emailjsServiceId || EMAILJS_SERVICE_ID) && (notificationSettings.email.emailjsTemplateId || EMAILJS_TEMPLATE_ID)) {
      emailSent = await sendEmailJSNotification(data);
    } else {
      // Fall back to email service
      switch (notificationSettings.email.provider) {
        case 'sendgrid':
          emailSent = await sendSendGridNotification(data);
          break;
        case 'mailgun':
          emailSent = await sendMailgunNotification(data);
          break;
        case 'gmail':
          emailSent = await sendGmailNotification(data);
          break;
        case 'outlook':
          emailSent = await sendOutlookNotification(data);
          break;
      }
    }
    
    if (emailSent) {
      console.log('Email notification sent successfully');
    } else {
      console.log('Email notification failed');
    }
  } catch (e) {
    console.error('Email notification error:', e);
  }
}

// EmailJS notification via REST API (works from background, no content CSP issues)
async function sendEmailJSNotification(data) {
  try {
    const toEmail = notificationSettings.email.emailjsToEmail;
    const serviceId = notificationSettings.email.emailjsServiceId || EMAILJS_SERVICE_ID;
    const templateId = notificationSettings.email.emailjsTemplateId || EMAILJS_TEMPLATE_ID;
    const publicKey = EMAILJS_PUBLIC_KEY; // MUST be set by developer
    
    console.log('EmailJS Debug - Settings:', {
      toEmail,
      serviceId,
      templateId,
      publicKey,
      emailEnabled: notificationSettings.email.enabled
    });
    
    if (!toEmail || !serviceId || !templateId || !publicKey) {
      console.warn('EmailJS missing config:', { toEmail, serviceId, templateId, publicKey });
      return false;
    }

    const body = {
      service_id: serviceId,
      template_id: templateId,
      user_id: publicKey,
      template_params: {
        to_email: toEmail,
        to_name: 'Customer', // Common EmailJS parameter
        from_name: 'Popmart Bot', // Common EmailJS parameter
        product_name: data.productName || 'Popmart Product',
        price: data.price || 'Price not available',
        product_url: data.url,
        timestamp: new Date(data.timestamp || Date.now()).toLocaleString(),
        message: `PayPal Stage Reached! Bot reached checkout for ${data.productName || 'a product'}.`,
        action_required: 'Please complete the payment confirmation on Popmart.',
        // Also try common variations
        'to_email': toEmail,
        'to_name': 'Customer',
        'from_name': 'Popmart Bot'
      }
    };

    console.log('EmailJS Debug - Request body:', body);

    const resp = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    console.log('EmailJS Debug - Response status:', resp.status);
    console.log('EmailJS Debug - Response headers:', Object.fromEntries(resp.headers.entries()));

    if (!resp.ok) {
      const text = await resp.text().catch(() => '');
      console.error('EmailJS REST failed', resp.status, text);
      return false;
    }
    
    const responseText = await resp.text().catch(() => '');
    console.log('EmailJS Debug - Success response:', responseText);
    return true;
  } catch (e) {
    console.error('EmailJS notification error:', e);
    return false;
  }
}

// Webhook notification (easiest option)
async function sendWebhookNotification(data) {
  try {
    const webhookUrl = notificationSettings.email.webhookUrl;
    if (!webhookUrl) return false;
    
    const payload = {
      event: 'paypal-stage-reached',
      timestamp: new Date().toISOString(),
      product: {
        name: data.productName,
        price: data.price,
        url: data.url
      },
      message: '🎯 PayPal Stage Reached! Please complete payment confirmation.',
      action: 'Please visit the product page and complete your PayPal payment.'
    };
    
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Popmart-Bot/1.0'
      },
      body: JSON.stringify(payload)
    });
    
    return response.ok;
  } catch (e) {
    console.error('Webhook notification error:', e);
    return false;
  }
}

// Gmail API notification
async function sendGmailNotification(data) {
  // This would require Gmail API setup
  // For now, return false to indicate not implemented
  return false;
}

// Outlook API notification
async function sendOutlookNotification(data) {
  // This would require Microsoft Graph API setup
  return false;
}

// SendGrid notification
async function sendSendGridNotification(data) {
  if (!notificationSettings.email.apiKey || !notificationSettings.email.to) {
    return false;
  }
  
  try {
    const response = await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${notificationSettings.email.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        personalizations: [{
          to: [{ email: notificationSettings.email.to }]
        }],
        from: { email: notificationSettings.email.from || 'noreply@popmart-bot.com' },
        subject: '🎯 PayPal Stage Reached - Action Required',
        content: [{
          type: 'text/html',
          value: `
            <h2>PayPal Payment Stage Reached!</h2>
            <p><strong>Product:</strong> ${data.productName}</p>
            <p><strong>Price:</strong> ${data.price}</p>
            <p><strong>URL:</strong> <a href="${data.url}">${data.url}</a></p>
            <p><strong>Time:</strong> ${new Date(data.timestamp).toLocaleString()}</p>
            <br>
            <p>Please complete the payment confirmation on the Popmart website.</p>
          `
        }]
      })
    });
    
    return response.ok;
  } catch (e) {
    console.error('SendGrid error:', e);
    return false;
  }
}

// Mailgun notification
async function sendMailgunNotification(data) {
  if (!notificationSettings.email.apiKey || !notificationSettings.email.domain || !notificationSettings.email.to) {
    return false;
  }
  
  try {
    const formData = new FormData();
    formData.append('from', notificationSettings.email.from || 'Popmart Bot <noreply@popmart-bot.com>');
    formData.append('to', notificationSettings.email.to);
    formData.append('subject', '🎯 PayPal Stage Reached - Action Required');
    formData.append('html', `
      <h2>PayPal Payment Stage Reached!</h2>
      <p><strong>Product:</strong> ${data.productName}</p>
      <p><strong>Price:</strong> ${data.price}</p>
      <p><strong>URL:</strong> <a href="${data.url}">${data.url}</a></p>
      <p><strong>Time:</strong> ${new Date(data.timestamp).toLocaleString()}</p>
      <br>
      <p>Please complete the payment confirmation on the Popmart website.</p>
    `);
    
    const response = await fetch(`https://api.mailgun.net/v3/${notificationSettings.email.domain}/messages`, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${btoa(`api:${notificationSettings.email.apiKey}`)}`
      },
      body: formData
    });
    
    return response.ok;
  } catch (e) {
    console.error('Mailgun error:', e);
    return false;
  }
}

// Test EmailJS function (for debugging)
async function testEmailJS() {
  console.log('Testing EmailJS setup...');
  
  // Check service status first
  try {
    const serviceCheck = await fetch(`https://api.emailjs.com/api/v1.0/email/send`, {
      method: 'OPTIONS'
    });
    console.log('EmailJS service check:', serviceCheck.status);
  } catch (e) {
    console.log('EmailJS service check failed:', e);
  }
  
  const testData = {
    productName: 'Test Product',
    price: '$19.99',
    url: 'https://example.com',
    timestamp: Date.now()
  };
  
  // Temporarily enable email notifications
  const originalEnabled = notificationSettings.email.enabled;
  notificationSettings.email.enabled = true;
  notificationSettings.email.emailjsToEmail = 'test@example.com'; // Use a test email
  
  try {
    const result = await sendEmailJSNotification(testData);
    console.log('EmailJS test result:', result);
  } finally {
    // Restore original settings
    notificationSettings.email.enabled = originalEnabled;
  }
}

// Add test function to global scope for debugging
if (typeof window !== 'undefined') {
  window.testEmailJS = testEmailJS;
}

chrome.runtime.onSuspend.addListener(() => {
  // Detach from all tabs when SW suspends
  for (const tabId of attachedTabs) {
    try { chrome.debugger.detach({ tabId }); } catch {}
  }
  attachedTabs.clear();
});

async function sendCommand(tabId, method, params) {
  return new Promise((resolve, reject) => {
    chrome.debugger.sendCommand({ tabId }, method, params, (result) => {
      if (chrome.runtime.lastError) reject(chrome.runtime.lastError);
      else resolve(result);
    });
  });
}

const delay = (ms) => new Promise(res => setTimeout(res, ms));


