# Ofijan CMS - API Integration Guide

## Overview

This guide explains how the Next.js frontend connects to the Laravel backend API, including CORS configuration, error handling, and troubleshooting.

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│  Next.js Frontend (ofijan-cms)                              │
│  - localhost:3000 (development)                             │
│  - ofijan-cms.vercel.app (production)                       │
└─────────────────────────────────────────────────────────────┘
                            │
                            │ CORS-enabled requests
                            │ (credentials: include)
                            ▼
┌─────────────────────────────────────────────────────────────┐
│  Laravel Backend (ofijan-backend)                             │
│  - https://ofijan.barakaagroplc.com                           │
└─────────────────────────────────────────────────────────────┘
```

## Changes Made

### 1. Laravel CORS Configuration (`config/cors.php`)

Updated to allow requests from all frontend origins:

```php
'paths' => ['api/*', 'sanctum/csrf-cookie', '*'],
'allowed_methods' => ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
'allowed_origins' => [
    'http://localhost:3000',
    'http://localhost:3001',
    'https://ofijan-cms.vercel.app',
    'https://ofijan-cms.barakaagroplc.com',
    env('FRONTEND_URL', '*'),
],
'supports_credentials' => true,
```

### 2. Frontend API Configuration (`src/lib/api.ts`)

**Key improvements:**
- **Direct API calls**: Frontend now calls Laravel backend directly, avoiding 502 proxy errors
- **Retry logic**: Automatic retry for 502/503/504 gateway errors and network failures
- **CORS mode**: All requests use `mode: 'cors'` with `credentials: 'include'`
- **Better error handling**: Specific error messages for different status codes
- **Auth redirect**: Automatic redirect to login on 401 errors

**API URL Configuration:**
```typescript
// Client-side uses direct API calls
const DIRECT_API_URL = process.env.NEXT_PUBLIC_API_URL || 
                       'https://ofijan.barakaagroplc.com/api';
const API_URL = isServer ? process.env.API_URL : DIRECT_API_URL;
```

### 3. Environment Variables

**Development (`.env.development`):**
```env
NEXT_PUBLIC_API_URL=https://ofijan.barakaagroplc.com/api
API_URL=https://ofijan.barakaagroplc.com/api
FRONTEND_URL=http://localhost:3000
```

**Production (`.env.production`):**
```env
NEXT_PUBLIC_API_URL=https://ofijan.barakaagroplc.com/api
API_URL=https://ofijan.barakaagroplc.com/api
FRONTEND_URL=https://ofijan-cms.vercel.app
```

## Usage

### Making API Calls

```typescript
import { fetchApi, authApi, userApi } from '@/lib/api';

// GET request with automatic error handling
const users = await fetchApi<User[]>('/users');

// POST request
const newUser = await fetchApi<User>('/users', {
  method: 'POST',
  body: JSON.stringify({ name: 'John', email: 'john@example.com' })
});

// Authentication
const { user, token } = await authApi.login({ 
  email: 'user@example.com', 
  password: 'password' 
});
```

### Error Handling

The API client automatically handles:

| Status | Behavior |
|--------|----------|
| 401 | Clears token, redirects to `/login` |
| 403 | Throws permission error |
| 404 | Throws not found error |
| 422 | Extracts validation errors from Laravel |
| 502/503/504 | Retries up to 2 times, then throws error |
| Network Error | Retries up to 2 times with exponential backoff |

### Using with React Query

```typescript
import { useQuery, useMutation } from '@tanstack/react-query';
import { fetchApi } from '@/lib/api';

// Fetch data
const { data, error, isLoading } = useQuery({
  queryKey: ['users'],
  queryFn: () => fetchApi<User[]>('/users'),
});

// Mutate data
const mutation = useMutation({
  mutationFn: (userData: Partial<User>) => 
    fetchApi<User>('/users', {
      method: 'POST',
      body: JSON.stringify(userData)
    }),
});
```

## Troubleshooting

### 502 Bad Gateway Error

**Cause**: The Next.js proxy couldn't connect to the Laravel backend.

**Solution**: 
- Frontend now uses direct API calls to avoid proxy issues
- Check that `NEXT_PUBLIC_API_URL` is set correctly
- Verify the Laravel backend is accessible: `curl https://ofijan.barakaagroplc.com/api/user`

### 401 Unauthorized Error

**Cause**: Missing or invalid Bearer token.

**Solution**:
- Ensure user is logged in (token stored in localStorage)
- Check that the token is being sent in the Authorization header
- The API client will auto-redirect to login on 401

### CORS Errors

**Cause**: Laravel CORS configuration doesn't allow the frontend origin.

**Solution**:
1. Check Laravel CORS config matches your frontend URL:
   ```php
   'allowed_origins' => ['http://localhost:3000', 'https://yourdomain.com']
   ```

2. Clear Laravel config cache:
   ```bash
   php artisan config:clear
   php artisan cache:clear
   ```

3. Verify CORS headers are being sent:
   ```bash
   curl -I -H "Origin: http://localhost:3000" \
        https://ofijan.barakaagroplc.com/api/user
   ```

### Network Errors

**Cause**: Cannot connect to API server.

**Solution**:
- Check internet connection
- Verify `NEXT_PUBLIC_API_URL` is correct
- Ensure the Laravel server is running
- Check firewall/proxy settings

### 422 Validation Errors

**Cause**: Laravel validation failed.

**Solution**:
- The API client automatically extracts validation messages
- Check the error message for specific field errors
- Ensure all required fields are provided

## API Response Format

### Success Response
```json
{
  "success": true,
  "data": { ... },
  "message": "Operation successful"
}
```

### Error Response
```json
{
  "success": false,
  "error": "Error Type",
  "message": "Human-readable error message",
  "errors": {         // For validation errors
    "field": ["error message"]
  }
}
```

## Security Considerations

1. **Always use HTTPS** in production
2. **Store JWT securely** - currently using localStorage (consider httpOnly cookies for better security)
3. **Validate CORS origins** - don't use `*` in production
4. **Rate limiting** - implement on Laravel backend
5. **Token expiration** - handle expired tokens gracefully

## Deployment Checklist

- [ ] Update `FRONTEND_URL` in Laravel `.env`
- [ ] Update `NEXT_PUBLIC_API_URL` in frontend `.env.production`
- [ ] Clear Laravel config cache
- [ ] Test CORS from production domain
- [ ] Verify SSL certificates are valid
- [ ] Test authentication flow end-to-end

## Support

For issues with:
- **Frontend**: Check browser console and Network tab
- **Backend**: Check Laravel logs at `storage/logs/laravel.log`
- **CORS**: Use browser dev tools to inspect preflight requests
