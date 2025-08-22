# Popmart Extension - Super Simple Notification System

## 🎯 **Super Easy Email Notifications - No API Keys Needed!**

The Popmart extension now includes the **easiest email notification system ever** that triggers when you reach the PayPal payment stage. **No API keys, no complex setup!**

## **Option 1: EmailJS (EASIEST - 2 minutes setup!)**

### **Step-by-Step:**
1. **Visit [emailjs.com](https://www.emailjs.com/)**
2. **Sign up for FREE account**
3. **Create an Email Service** (Gmail, Outlook, etc.)
4. **Create an Email Template**
5. **Copy your Service ID and Template ID**
6. **Paste them in the extension** under "Option 1: EmailJS"
7. **Enter your email address** - That's it! 🎉

### **What happens:**
- When you reach PayPal stage, the extension automatically sends you an email
- Email includes product details, price, and direct link
- No API keys needed - EmailJS handles everything
- Works with Gmail, Outlook, Yahoo, and any email provider

### **Benefits:**
- ✅ **No API keys needed**
- ✅ **No complex setup**
- ✅ **Free forever (100 emails/month)**
- ✅ **Works with any email provider**
- ✅ **Professional email templates**
- ✅ **Instant delivery**

---

## **Option 2: Webhook (Also Easy)**

### **Step-by-Step:**
1. **Visit [webhook.site](https://webhook.site)**
2. **Copy your unique webhook URL**
3. **Paste it in the extension** under "Option 2: Webhook"
4. **Save settings** - That's it! 🎉

### **What happens:**
- When you reach PayPal stage, the extension sends a notification to your webhook
- You'll see the notification instantly on webhook.site
- You can forward webhooks to your email, Slack, Discord, etc.

---

## **Option 3: Traditional Email Services (Advanced)**

If you prefer direct email notifications with API keys:

### **SendGrid**
1. Sign up at [sendgrid.com](https://sendgrid.com)
2. Get your API key from Settings > API Keys
3. Use your verified sender email as "From Email"
4. Enter your email as "To Email"

### **Mailgun**
1. Sign up at [mailgun.com](https://mailgun.com)
2. Get your API key from Settings > API Keys
3. Use your domain (e.g., yourdomain.com)
4. Use your verified sender email as "From Email"

---

## **How to Configure EmailJS (Recommended)**

1. **Open the extension popup** by clicking the extension icon
2. **Click "🔔 Notifications"** to expand the settings
3. **Toggle "Email Notifications"** to enable
4. **Fill in EmailJS details:**
   - **Service ID**: From your EmailJS dashboard
   - **Template ID**: From your EmailJS dashboard  
   - **To Email**: Your email address
5. **Click "💾 Save Email Settings"**
6. **Test it** with the "🧪 Test Notifications" button

---

## **EmailJS Setup Guide**

### **Step 1: Create EmailJS Account**
1. Go to [emailjs.com](https://www.emailjs.com/)
2. Click "Sign Up" and create free account
3. Verify your email

### **Step 2: Create Email Service**
1. In dashboard, click "Email Services"
2. Click "Add New Service"
3. Choose your email provider (Gmail, Outlook, etc.)
4. Follow setup instructions
5. **Copy the Service ID**

### **Step 3: Create Email Template**
1. Click "Email Templates"
2. Click "Create New Template"
3. Design your email (or use default)
4. **Copy the Template ID**

### **Step 4: Configure Extension**
1. Paste Service ID and Template ID in extension
2. Enter your email address
3. Save and test!

---

## **When Notifications Trigger**

Notifications automatically trigger when:
- PayPal iframe is detected on the page
- PayPal-related elements are found
- PayPal text is detected in the page content
- You're at the payment confirmation stage

---

## **Notification Content**

Each notification includes:
- Product name
- Price (if available)
- Direct link to the product page
- Timestamp of when PayPal stage was reached
- Clear instruction to complete payment

---

## **Why EmailJS is the Best**

| Feature | EmailJS | Webhook | Traditional Email |
|---------|---------|---------|-------------------|
| Setup Time | 2 minutes | 30 seconds | 5-10 minutes |
| Cost | Free (100/month) | Free forever | May have limits |
| Reliability | 99.9% | 99.9% | Depends on service |
| Email Delivery | ✅ Direct to inbox | ❌ Manual forwarding | ✅ Direct to inbox |
| No API Keys | ✅ | ✅ | ❌ |
| Professional | ✅ Templates | ❌ Basic | ✅ Professional |

---

## **EmailJS Template Variables**

Your email template can use these variables:
- `{{to_email}}` - Recipient email
- `{{product_name}}` - Product name
- `{{price}}` - Product price
- `{{product_url}}` - Direct link to product
- `{{timestamp}}` - When notification was sent
- `{{message}}` - Custom message
- `{{action_required}}` - What user needs to do

---

## **Troubleshooting**

### **EmailJS not working?**
- Check that Service ID and Template ID are correct
- Ensure your email service is properly configured in EmailJS
- Check browser console for error messages
- Try the test button first

### **Webhook not working?**
- Check that the URL is correct
- Visit webhook.site to see if notifications arrive
- Ensure the extension has internet permissions

### **No notifications at all?**
- Check browser permissions for the extension
- Ensure notifications are enabled in your OS settings
- Try the test button first

---

## **Security Notes**

- EmailJS credentials are stored locally in your browser
- Never share your EmailJS credentials publicly
- The extension only sends notifications when you're on Popmart sites
- All communication is encrypted (HTTPS)

---

## **Support**

If you encounter issues:
1. **Try EmailJS first** - it's the most reliable and easiest
2. Check the browser console for error messages
3. Test with the test button
4. Ensure the extension has necessary permissions

---

## **Quick Start (Recommended)**

1. **Go to [emailjs.com](https://www.emailjs.com/)**
2. **Sign up for free account**
3. **Create email service & template**
4. **Copy Service ID & Template ID**
5. **Paste in extension**
6. **Enter your email & save**
7. **Test notifications**
8. **Done!** 🎉

**Total time: Less than 2 minutes!**

---

## **Cost Comparison**

| Service | Free Tier | Paid Plans |
|---------|-----------|------------|
| **EmailJS** | ✅ 100 emails/month | $15/month for 1000 emails |
| **Webhook** | ✅ Unlimited | Free forever |
| **SendGrid** | ✅ 100 emails/day | $14/month for 50k emails |
| **Mailgun** | ✅ 5k emails/month | $35/month for 50k emails |

**EmailJS gives you the best free tier for most users!** 🚀
