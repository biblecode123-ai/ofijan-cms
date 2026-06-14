# Referrals System Database Schema

## Overview
This document defines the database schema for the comprehensive Referrals system that replaces the Gamification feature.

## Tables

### 1. referral_settings
Stores all point configuration rules and settings.

```sql
CREATE TABLE referral_settings (
    id INT PRIMARY KEY AUTO_INCREMENT,
    setting_key VARCHAR(100) UNIQUE NOT NULL,
    setting_value TEXT NOT NULL,
    setting_type ENUM('integer', 'boolean', 'string', 'json') DEFAULT 'string',
    description TEXT,
    category VARCHAR(50) DEFAULT 'general',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

**Default Settings:**
- `referral_points_per_signup`: Points awarded when a referred user signs up (default: 100)
- `referral_points_per_premium_conversion`: Points awarded when referred user upgrades to premium (default: 500)
- `learning_points_per_minute`: Points awarded per minute of study time (default: 1)
- `session_points_cap`: Maximum points per study session (default: 100)
- `daily_points_cap`: Maximum points a user can earn per day (default: 500)
- `social_media_share_points`: Points for sharing on social media (default: 25)
- `social_media_follow_points`: Points for following on social media (default: 10)
- `max_referrals_per_user`: Maximum referrals a user can make (default: 50)
- `points_expiry_days`: Days before points expire (default: 365)

### 2. referrals
Tracks referral relationships between users.

```sql
CREATE TABLE referrals (
    id INT PRIMARY KEY AUTO_INCREMENT,
    referrer_id INT NOT NULL,
    referred_user_id INT NOT NULL,
    referral_code VARCHAR(20) UNIQUE NOT NULL,
    status ENUM('pending', 'completed', 'cancelled') DEFAULT 'pending',
    points_awarded INT DEFAULT 0,
    completed_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (referrer_id) REFERENCES users(id),
    FOREIGN KEY (referred_user_id) REFERENCES users(id),
    INDEX idx_referrer (referrer_id),
    INDEX idx_referred (referred_user_id),
    INDEX idx_code (referral_code),
    INDEX idx_status (status)
);
```

### 3. user_points
Tracks user point balances.

```sql
CREATE TABLE user_points (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL UNIQUE,
    total_points INT DEFAULT 0,
    available_points INT DEFAULT 0,
    redeemed_points INT DEFAULT 0,
    referral_points INT DEFAULT 0,
    learning_points INT DEFAULT 0,
    social_points INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    INDEX idx_user (user_id),
    INDEX idx_total (total_points DESC)
);
```

### 4. points_ledger
Complete history of all point transactions.

```sql
CREATE TABLE points_ledger (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    points_change INT NOT NULL,
    balance_after INT NOT NULL,
    source_type ENUM('referral', 'learning', 'social', 'admin_adjustment', 'reward_redemption', 'expiry') NOT NULL,
    source_id INT NULL,
    description TEXT,
    reference_type VARCHAR(50) NULL,
    reference_id INT NULL,
    created_by INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NULL,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (created_by) REFERENCES users(id),
    INDEX idx_user (user_id),
    INDEX idx_source (source_type),
    INDEX idx_created (created_at),
    INDEX idx_expires (expires_at)
);
```

### 5. fraud_alerts
Tracks suspicious activity and fraud detection.

```sql
CREATE TABLE fraud_alerts (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    alert_type ENUM('fake_referral', 'session_abuse', 'multiple_accounts', 'suspicious_pattern') NOT NULL,
    severity ENUM('low', 'medium', 'high', 'critical') DEFAULT 'medium',
    description TEXT,
    evidence JSON,
    status ENUM('pending', 'under_review', 'confirmed', 'dismissed') DEFAULT 'pending',
    action_taken ENUM('none', 'points_reduced', 'account_blocked', 'account_suspended', 'warning_issued') DEFAULT 'none',
    points_adjusted INT DEFAULT 0,
    reviewed_by INT NULL,
    reviewed_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (reviewed_by) REFERENCES users(id),
    INDEX idx_user (user_id),
    INDEX idx_status (status),
    INDEX idx_severity (severity),
    INDEX idx_type (alert_type)
);
```

### 6. premium_subscriptions
Tracks premium user status and auto-unlock rules.

```sql
CREATE TABLE premium_subscriptions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL UNIQUE,
    is_premium BOOLEAN DEFAULT FALSE,
    subscription_type ENUM('trial', 'monthly', 'yearly', 'lifetime', 'points_unlocked') DEFAULT 'trial',
    start_date TIMESTAMP NULL,
    end_date TIMESTAMP NULL,
    auto_renew BOOLEAN DEFAULT FALSE,
    points_used_for_unlock INT DEFAULT 0,
    unlock_threshold INT DEFAULT 10000,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    INDEX idx_user (user_id),
    INDEX idx_status (is_premium),
    INDEX idx_expiry (end_date)
);
```

### 7. rewards
Defines available rewards that can be redeemed with points.

```sql
CREATE TABLE rewards (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    reward_type ENUM('premium_access', 'badge', 'coupon', 'custom') NOT NULL,
    points_required INT NOT NULL,
    value TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    stock INT DEFAULT NULL,
    expiry_date TIMESTAMP NULL,
    image_url VARCHAR(500),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_active (is_active),
    INDEX idx_type (reward_type)
);
```

### 8. reward_redemptions
Tracks reward redemption history.

```sql
CREATE TABLE reward_redemptions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    reward_id INT NOT NULL,
    points_spent INT NOT NULL,
    status ENUM('pending', 'approved', 'delivered', 'cancelled') DEFAULT 'pending',
    coupon_code VARCHAR(50) NULL,
    delivery_details JSON,
    redeemed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    processed_at TIMESTAMP NULL,
    processed_by INT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (reward_id) REFERENCES rewards(id),
    FOREIGN KEY (processed_by) REFERENCES users(id),
    INDEX idx_user (user_id),
    INDEX idx_reward (reward_id),
    INDEX idx_status (status)
);
```

### 9. social_shares
Tracks social media sharing activity.

```sql
CREATE TABLE social_shares (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    platform ENUM('facebook', 'twitter', 'telegram', 'whatsapp', 'linkedin', 'instagram') NOT NULL,
    share_type ENUM('referral_link', 'achievement', 'content', 'custom') NOT NULL,
    share_url VARCHAR(500),
    points_awarded INT DEFAULT 0,
    click_count INT DEFAULT 0,
    conversion_count INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    INDEX idx_user (user_id),
    INDEX idx_platform (platform),
    INDEX idx_created (created_at)
);
```

### 10. social_follows
Tracks social media follow activity.

```sql
CREATE TABLE social_follows (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    platform ENUM('facebook', 'twitter', 'telegram', 'instagram', 'youtube') NOT NULL,
    username VARCHAR(100),
    follow_status ENUM('pending', 'verified', 'rejected') DEFAULT 'pending',
    points_awarded INT DEFAULT 0,
    verified_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    INDEX idx_user (user_id),
    INDEX idx_platform (platform),
    INDEX idx_status (follow_status)
);
```

### 11. referral_clicks
Tracks clicks on referral links.

```sql
CREATE TABLE referral_clicks (
    id INT PRIMARY KEY AUTO_INCREMENT,
    referral_id INT NOT NULL,
    click_ip VARCHAR(45),
    click_user_agent TEXT,
    click_timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    converted BOOLEAN DEFAULT FALSE,
    converted_user_id INT NULL,
    FOREIGN KEY (referral_id) REFERENCES referrals(id),
    INDEX idx_referral (referral_id),
    INDEX idx_converted (converted),
    INDEX idx_timestamp (click_timestamp)
);
```

## Indexes Summary
- All tables have appropriate indexes for common query patterns
- Foreign key constraints ensure data integrity
- Timestamps for tracking creation and updates

## Relationships
- Users → Referrals (one-to-many as referrer)
- Users → Referrals (one-to-many as referred)
- Users → User Points (one-to-one)
- Users → Points Ledger (one-to-many)
- Users → Fraud Alerts (one-to-many)
- Users → Premium Subscriptions (one-to-one)
- Users → Reward Redemptions (one-to-many)
- Users → Social Shares (one-to-many)
- Users → Social Follows (one-to-many)
- Rewards → Reward Redemptions (one-to-many)
- Referrals → Referral Clicks (one-to-many)
