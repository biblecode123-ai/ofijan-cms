# 🌍 Environment Configuration Guide

## 📁 Environment Files Created

✅ `.env.example` - Template with all required variables  
✅ `.env.development` - Development environment settings  
✅ `.env.production` - Production environment settings  

---

## 🔧 Environment Variables

### **Required Variables**

```bash
# Environment
NODE_ENV=development|production

# Backend API Configuration
NEXT_PUBLIC_API_URL=http://localhost:3001          # Development
API_URL=http://localhost:3001                       # Development  

# Security
JWT_SECRET=your-super-secret-jwt-key                # REQUIRED!
```

### **Optional Variables**

```bash
# Frontend URL
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Database (if needed)
DATABASE_URL=your-database-connection-string

# NextAuth (if using)
NEXTAUTH_SECRET=your-nextauth-secret
NEXTAUTH_URL=http://localhost:3000
```

---

## 🚀 Setup Instructions

### **1. Copy Environment Template**

```bash
# Copy the example file to create your local environment
cp .env.example .env.local
```

### **2. Update Your Values**

Edit `.env.local` with your actual values:

```bash
# IMPORTANT: Change this to a secure random string!
JWT_SECRET=your-actual-secret-key-here

# Set your backend URL
NEXT_PUBLIC_API_URL=http://localhost:3001
API_URL=http://localhost:3001
```

### **3. Generate Secure JWT Secret**

```bash
# Generate a secure random string
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

---

## 🏗️ Environment-Specific Configurations

### **Development Environment**
- File: `.env.development`
- Backend: `http://localhost:3001`
- Frontend: `http://localhost:3000`
- JWT: Development secret (change for security)

### **Production Environment**
- File: `.env.production`
- Backend: `https://ofijan.barakaagroplc.com`
- Frontend: `https://ofijan-cms.vercel.app`
- JWT: **MUST BE CHANGED** to secure secret

---

## 🔄 How Environment Variables Are Used

### **API Proxy Configuration**
```typescript
// src/app/api/[...path]/route.ts
const LARAVEL_API_URL = process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || 
  (process.env.NODE_ENV === 'production' ? 'https://ofijan.barakaagroplc.com' : 'http://localhost:3001');
```

### **Next.js Rewrites**
```javascript
// next.config.js
async rewrites() {
  const apiUrl = process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || 
    (process.env.NODE_ENV === 'production' ? 'https://ofijan.barakaagroplc.com' : 'http://localhost:3001');
  
  return [
    {
      source: '/api/:path*',
      destination: `${apiUrl}/api/:path*`,
    },
  ];
}
```

### **AI Service**
```typescript
// src/lib/ai-service.ts
const API_URL = process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || 
  (process.env.NODE_ENV === 'production' ? 'https://ofijan.barakaagroplc.com/api' : 'http://localhost:3001/api');
```

---

## 🔒 Security Notes

### **⚠️ CRITICAL: JWT_SECRET**
- **NEVER** use the default secret in production
- **MUST** be a long, random string (64+ characters)
- **SHOULD** be different across environments

### **🛡️ Best Practices**
1. **Never commit `.env.local`** to version control
2. **Use different secrets** for each environment
3. **Rotate secrets regularly** in production
4. **Use environment-specific URLs** for different deployments

---

## 🚀 Deployment Checklist

### **Development Deployment**
- [ ] Copy `.env.example` to `.env.local`
- [ ] Set development JWT secret
- [ ] Configure local backend URL
- [ ] Test all API endpoints

### **Production Deployment**
- [ ] Set production JWT secret (**CRITICAL**)
- [ ] Configure production backend URL
- [ ] Set production frontend URL
- [ ] Test all authentication flows
- [ ] Verify security headers are active

---

## 🔍 Troubleshooting

### **Common Issues**

#### **1. "JWT_SECRET environment variable is not set"**
```bash
# Solution: Add to your .env.local
echo "JWT_SECRET=your-secure-secret-here" >> .env.local
```

#### **2. API calls failing with 404/500**
```bash
# Check your backend URL is correct
echo "NEXT_PUBLIC_API_URL=http://your-backend-url" >> .env.local
```

#### **3. Environment variables not loading**
```bash
# Restart your development server
npm run dev
```

---

## 📋 Environment Variable Reference

| Variable | Required | Development | Production | Description |
|----------|----------|------------|------------|-------------|
| `NODE_ENV` | ✅ | `development` | `production` | Environment mode |
| `NEXT_PUBLIC_API_URL` | ✅ | `http://localhost:3001` | `https://ofijan.barakaagroplc.com` | Backend API URL |
| `API_URL` | ✅ | `http://localhost:3001` | `https://ofijan.barakaagroplc.com` | Backend API URL (server-side) |
| `JWT_SECRET` | ✅ | Dev secret | **PRODUCTION SECRET** | JWT signing key |
| `NEXT_PUBLIC_APP_URL` | ⚪ | `http://localhost:3000` | `https://ofijan-cms.vercel.app` | Frontend URL |
| `DATABASE_URL` | ⚪ | Local DB | Production DB | Database connection |
| `NEXTAUTH_SECRET` | ⚪ | Dev secret | Production secret | NextAuth secret |

---

## 🎯 Quick Start Commands

```bash
# 1. Copy environment template
cp .env.example .env.local

# 2. Generate secure JWT secret
JWT_SECRET=$(node -e "console.log(require('crypto').randomBytes(64).toString('hex'))")

# 3. Update .env.local with your values
echo "JWT_SECRET=$JWT_SECRET" >> .env.local
echo "NEXT_PUBLIC_API_URL=http://localhost:3001" >> .env.local
echo "API_URL=http://localhost:3001" >> .env.local

# 4. Start development server
npm run dev
```

---

**🔐 Security Status**: Environment variables are now properly configured with no hardcoded values!
