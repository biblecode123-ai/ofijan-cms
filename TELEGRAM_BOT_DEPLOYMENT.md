# 🤖 Telegram Bot Deployment Guide

## 📋 Prerequisites

1. **Laravel Project Setup**
   - PHP 8.1+
   - MySQL/MariaDB database
   - Composer installed

2. **Telegram Bot**
   - Create bot via @BotFather
   - Get bot token
   - Set webhook URL

## 🚀 Deployment Steps

### 1. Database Migration

```bash
# Run migrations to create tables
php artisan migrate

# Tables created:
# - channels_tak (for Telegram channels)
# - users (updated with telegram_id, telegram_code, is_premium)
# - telegram_answers_tak (for user answers)
```

### 2. Environment Configuration

Update your `.env` file:

```env
TELEGRAM_BOT_TOKEN=123456789:ABCdefGHIjklMNOpqrs
TELEGRAM_WEBHOOK_URL=https://yourdomain.com/api/telegram/webhook
```

### 3. Set Webhook

```bash
# Set Telegram webhook (replace YOUR_BOT_TOKEN)
curl -X POST "https://api.telegram.org/botYOUR_BOT_TOKEN/setWebhook" \
     -H "Content-Type: application/json" \
     -d '{
       "url": "https://yourdomain.com/api/telegram/webhook",
       "allowed_updates": ["message"]
     }'
```

### 4. cPanel Considerations

#### **Public Webhook URL**
- Must be publicly accessible
- Use HTTPS (required by Telegram)
- Example: `https://yourdomain.com/api/telegram/webhook`

#### **File Permissions**
```bash
# Set proper permissions
chmod -R 755 storage/
chmod -R 755 bootstrap/cache/
```

#### **Apache/Nginx Configuration**
Ensure your web server allows POST requests to webhook URL.

## 🎯 Features Implemented

### ✅ Blog Auto-Distribution
- **Trigger**: When blog post is created with `status = published`
- **Logic**: Find channel by `category_id` in `channels_tak`
- **Format**: Title + truncated content + link

### ✅ User Authentication
- **Flow**: User clicks "Connect Telegram" → Generate 5-digit code → User sends `/start 12345`
- **Storage**: Code saved in `users.telegram_code`
- **Linking**: On successful match, save `telegram_id`, clear code

### ✅ Exam Bot
- **Command**: `/exam`
- **Logic**: Check `is_premium` field → fetch appropriate exam type
- **Types**: `premium` users get `premium` exams, others get `free` exams
- **Delivery**: Questions sent via Telegram with proper formatting

### ✅ Answer Collection
- **Capture**: All user messages (non-commands)
- **Storage**: `telegram_answers_tak` table with `telegram_id`, `question_id`, `answer`
- **Format**: Simple parsing (e.g., "1:A" or "A")

## 📡 API Endpoints

### Public Routes
```php
POST /api/telegram/webhook          # Telegram webhook (no auth)
```

### Authenticated Routes
```php
POST /api/telegram/connect        # Generate auth code
POST /api/telegram/distribute/{blog} # Distribute blog
```

## 🔧 Testing

### Test Webhook
```bash
# Test webhook endpoint
curl -X POST "https://yourdomain.com/api/telegram/webhook" \
     -H "Content-Type: application/json" \
     -d '{
       "message": {
         "chat": {"id": 12345},
         "text": "/start 12345"
       }
     }'
```

### Test Bot Commands
1. **Authentication**: `/start 12345`
2. **Get Exam**: `/exam`
3. **Answer Questions**: Send "1:A", "2:B", etc.

## 📊 Database Schema

### channels_tak
```sql
- id (primary)
- name (string)
- channel_id (string, unique)
- description (text, nullable)
- category_id (string, nullable)
- is_active (boolean, default true)
- timestamps
```

### users (updated)
```sql
- telegram_id (bigInteger, nullable)
- telegram_code (string, 5, nullable)
- is_premium (boolean, default false)
```

### telegram_answers_tak
```sql
- id (primary)
- telegram_id (foreign → users.id)
- question_id (foreign → questions.id)
- answer (text)
- timestamps
```

## 🛡️ Security Notes

1. **Webhook Security**
   - Validate incoming updates (check Telegram signature if needed)
   - Rate limiting implementation recommended

2. **Code Security**
   - One-time use codes
   - 5-digit format (100,000 combinations)
   - Codes expire after linking

3. **Data Validation**
   - Sanitize all user inputs
   - Validate question IDs exist
   - Escape special characters

## 🚨 Troubleshooting

### Webhook Not Working
1. Check URL is accessible: `curl -I https://yourdomain.com/api/telegram/webhook`
2. Verify SSL certificate (Telegram requires HTTPS)
3. Check Laravel logs: `tail -f storage/logs/laravel.log`

### Bot Not Responding
1. Verify bot token in `.env`
2. Check Telegram API status: `curl https://api.telegram.org/botTOKEN/getMe`
3. Review Laravel error logs

### Database Issues
1. Run migrations: `php artisan migrate:status`
2. Check table structure in database
3. Verify foreign key constraints

## 📱 cPanel Specific

### Setting Up Webhook in cPanel
1. Go to **Setup > Cron Jobs**
2. Add webhook URL to **Telegram Bot Integration**
3. Ensure **PHP Version** is compatible
4. Set **File Permissions** for Laravel storage

### SSL Certificate
- cPanel usually provides free SSL
- Use Let's Encrypt if needed
- Telegram requires valid SSL certificate

---

**🎉 Your Telegram bot system is now ready for deployment!**
