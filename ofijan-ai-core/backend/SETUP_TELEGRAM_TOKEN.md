# 🤖 Telegram Bot Token Setup

## 📋 Your Bot Token
```
TELEGRAM_BOT_TOKEN=8719377561:AAHASDn3g2uQwwmd2CpGMNqDhOqm8BGcETo
```

## 🔧 Manual Setup Steps

### 1. Update Your .env File
Add this line to your `ofijan-ai-core/backend/.env` file:

```env
TELEGRAM_BOT_TOKEN=8719377561:AAHASDn3g2uQwwmd2CpGMNqDhOqm8BGcETo
```

### 2. Set Webhook URL
Replace `yourdomain.com` with your actual domain:

```bash
curl -X POST "https://api.telegram.org/bot8719377561:AAHASDn3g2uQwwmd2CpGMNqDhOqm8BGcETo/setWebhook" \
     -H "Content-Type: application/json" \
     -d '{
       "url": "https://yourdomain.com/api/telegram/webhook",
       "allowed_updates": ["message"]
     }'
```

### 3. Test Your Bot
```bash
# Test bot info
curl https://api.telegram.org/bot8719377561:AAHASDn3g2uQwwmd2CpGMNqDhOqm8BGcETo/getMe

# Should return bot information
```

## 🎯 Next Steps

1. **Update .env** with your bot token
2. **Run migrations**: `php artisan migrate`
3. **Set webhook** using the curl command above
4. **Test bot** by sending `/start` to your bot

## 📱 Bot Commands Available

- `/start 12345` - Link your account with 5-digit code
- `/exam` - Get exam questions (based on premium status)
- Send answers like: `1:A`, `2:B`, `3:C`

---

**✅ Your Telegram bot is ready to go!**
