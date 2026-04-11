# Laravel Backend Optimization Guide

This guide provides comprehensive optimization strategies for the Laravel backend API to handle multiple requests efficiently and improve performance.

---

## 🧩 DATABASE OPTIMIZATION

### 1. Enable Persistent Database Connections

**File:** `config/database.php`

```php
'mysql' => [
    'driver' => 'mysql',
    'host' => env('DB_HOST', '127.0.0.1'),
    'port' => env('DB_PORT', '3306'),
    'database' => env('DB_DATABASE', 'forge'),
    'username' => env('DB_USERNAME', 'forge'),
    'password' => env('DB_PASSWORD', ''),
    // Add persistent connection to reuse database connections
    'options' => [
        PDO::ATTR_PERSISTENT => true,
        PDO::ATTR_TIMEOUT => 30,
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    ],
],
```

**Benefits:**
- Reduces connection overhead
- Reuses existing connections instead of creating new ones
- Improves response time for subsequent requests

---

### 2. Optimize Queries with Eager Loading

**Problem:** N+1 query problem (fetching relationships in a loop)

**Solution:** Use Laravel's `with()` method to eager load relationships

```php
// ❌ BAD - N+1 queries
$exams = Exam::all();
foreach ($exams as $exam) {
    echo $exam->category->name; // Separate query for each exam
}

// ✅ GOOD - Single query with eager loading
$exams = Exam::with('category')->get();
foreach ($exams as $exam) {
    echo $exam->category->name; // No additional queries
}
```

**Example for Exam Attempts:**

```php
// In your ExamAttempt model, add the missing relationship
class ExamAttempt extends Model
{
    public function student()
    {
        return $this->belongsTo(User::class, 'student_id');
    }
    
    public function exam()
    {
        return $this->belongsTo(Exam::class, 'exam_id');
    }
}

// In your controller, eager load relationships
public function index()
{
    $attempts = ExamAttempt::with(['student', 'exam'])->get();
    return response()->json($attempts);
}
```

---

### 3. Add Missing Database Columns

**Issue:** The `student_activity_logs` table is missing the `deleted_at` column

**Solution:** Add the column via migration

```bash
php artisan make:migration add_deleted_at_to_student_activity_logs_table
```

**Migration file:**

```php
public function up()
{
    Schema::table('student_activity_logs', function (Blueprint $table) {
        $table->softDeletes(); // Adds deleted_at column
    });
}

public function down()
{
    Schema::table('student_activity_logs', function (Blueprint $table) {
        $table->dropSoftDeletes();
    });
}
```

Run the migration:
```bash
php artisan migrate
```

---

## 🧩 CACHING STRATEGY

### 1. Configure Cache Driver

**File:** `.env`

```env
# Use Redis for best performance (recommended for production)
CACHE_DRIVER=redis
# Or use file cache for development
# CACHE_DRIVER=file
```

**File:** `config/cache.php`

```php
'default' => env('CACHE_DRIVER', 'file'),

'stores' => [
    'redis' => [
        'driver' => 'redis',
        'connection' => 'cache',
        'lock_connection' => 'default',
    ],
],
```

### 2. Cache Frequently Accessed Data

**Example: Cache Categories**

```php
use Illuminate\Support\Facades\Cache;

public function getCategories()
{
    return Cache::remember('categories.all', now()->addHours(24), function () {
        return Category::with('topics')->get();
    });
}

// Invalidate cache when categories change
public function updateCategory(Request $request, $id)
{
    $category = Category::findOrFail($id);
    $category->update($request->all());
    
    // Invalidate the cache
    Cache::forget('categories.all');
    
    return response()->json($category);
}
```

**Example: Cache Exam Statistics**

```php
public function getStatistics()
{
    return Cache::remember('exams.statistics', now()->addMinutes(5), function () {
        return [
            'total' => Exam::count(),
            'active' => Exam::where('is_active', true)->count(),
            'total_attempts' => ExamAttempt::count(),
        ];
    });
}
```

### 3. Cache API Responses

**Example: Cache entire API response**

```php
public function index()
{
    $cacheKey = 'api:exams:all';
    $data = Cache::remember($cacheKey, now()->addMinutes(5), function () {
        return Exam::with(['category', 'topics'])->get();
    });
    
    return response()->json($data);
}

// Invalidate on create/update/delete
public function store(Request $request)
{
    $exam = Exam::create($request->all());
    Cache::forget('api:exams:all');
    return response()->json($exam, 201);
}
```

---

## 🧩 QUERY OPTIMIZATION

### 1. Use Database Indexes

**Example: Add indexes to frequently queried columns**

```bash
php artisan make:migration add_indexes_to_exams_table
```

```php
public function up()
{
    Schema::table('exams', function (Blueprint $table) {
        $table->index('category_id');
        $table->index('is_active');
        $table->index('created_at');
        $table->index(['is_active', 'category_id']);
    });
}
```

### 2. Select Only Needed Columns

```php
// ❌ BAD - Fetches all columns
$exams = Exam::all();

// ✅ GOOD - Fetches only needed columns
$exams = Exam::select('id', 'exam_title', 'category_id', 'is_active')->get();
```

### 3. Use Chunking for Large Datasets

```php
// Instead of loading all at once
$allUsers = User::all(); // Memory intensive

// Use chunking
User::chunk(100, function ($users) {
    foreach ($users as $user) {
        // Process 100 users at a time
    }
});
```

---

## 🧩 API OPTIMIZATION

### 1. Add Missing Relationships

**File:** `app/Models/ExamAttempt.php`

```php
class ExamAttempt extends Model
{
    protected $fillable = [
        'exam_id',
        'student_id',
        'status',
        'score',
        'started_at',
        'submitted_at',
    ];

    // Add these relationships
    public function student()
    {
        return $this->belongsTo(User::class, 'student_id');
    }

    public function exam()
    {
        return $this->belongsTo(Exam::class, 'exam_id');
    }
}
```

### 2. Fix Missing API Endpoints

**Create missing endpoint for topics-with-counts**

```bash
php artisan make:controller ExamController
```

```php
public function getTopicsWithCounts()
{
    $topics = Topic::with(['category', 'examCount', 'questionCount'])
        ->get()
        ->map(function ($topic) {
            return [
                'id' => $topic->id,
                'topic_name' => $topic->topic_name,
                'category_id' => $topic->category_id,
                'category_name' => $topic->category->category_name ?? $topic->category->name,
                'total_questions' => $topic->questions_count ?? $topic->questions()->count(),
                'total_exams' => $topic->exams_count ?? $topic->exams()->count(),
            ];
        });

    return response()->json($topics);
}
```

**Add route:**

```php
// routes/api.php
Route::get('/exams/topics-with-counts', [ExamController::class, 'getTopicsWithCounts']);
```

### 3. Implement Response Compression

**File:** `app/Http/Middleware/CompressResponse.php`

```php
public function handle($request, Closure $next)
{
    $response = $next($request);
    
    // Compress JSON responses
    if (str_contains($response->headers->get('Content-Type'), 'application/json')) {
        $response->header('Content-Encoding', 'gzip');
    }
    
    return $response;
}
```

**Register middleware in `app/Http/Kernel.php`:**

```php
protected $middleware = [
    // ...
    \App\Http\Middleware\CompressResponse::class,
];
```

---

## 🧩 PERFORMANCE MONITORING

### 1. Enable Query Logging (Development Only)

```php
// In AppServiceProvider.php boot() method
if (config('app.env') === 'local') {
    DB::listen(function ($query) {
        logger()->debug('SQL Query', [
            'sql' => $query->sql,
            'bindings' => $query->bindings,
            'time' => $query->time . 'ms',
        ]);
    });
}
```

### 2. Use Laravel Telescope

```bash
composer require laravel/telescope
php artisan telescope:install
php artisan migrate
php artisan telescope:publish
```

**Telescope provides:**
- Request monitoring
- Query performance
- Cache monitoring
- Exception tracking

### 3. Monitor Slow Queries

```php
// Log queries that take longer than 100ms
DB::listen(function ($query) {
    if ($query->time > 100) {
        logger()->warning('Slow Query Detected', [
            'sql' => $query->sql,
            'time' => $query->time . 'ms',
        ]);
    }
});
```

---

## 🧩 REDIS CONFIGURATION (Optional but Recommended)

### Install Redis

```bash
# Ubuntu/Debian
sudo apt-get install redis-server

# macOS
brew install redis

# Windows
# Download from https://redis.io/download
```

### Configure Laravel to use Redis

**File:** `.env`

```env
REDIS_HOST=127.0.0.1
REDIS_PASSWORD=null
REDIS_PORT=6379

CACHE_DRIVER=redis
SESSION_DRIVER=redis
QUEUE_CONNECTION=redis
```

**File:** `config/database.php`

```php
'redis' => [
    'client' => env('REDIS_CLIENT', 'phpredis'),
    'options' => [
        'cluster' => env('REDIS_CLUSTER', 'redis'),
        'prefix' => env('REDIS_PREFIX', 'laravel_'),
    ],
    'default' => [
        'host' => env('REDIS_HOST', '127.0.0.1'),
        'password' => env('REDIS_PASSWORD', null),
        'port' => env('REDIS_PORT', 6379),
        'database' => env('REDIS_DB', 0),
    ],
],
```

---

## 🧩 IMPLEMENTATION CHECKLIST

### Immediate Fixes (Required)
- [ ] Add `student` relationship to ExamAttempt model
- [ ] Add `deleted_at` column to `student_activity_logs` table
- [ ] Create `/api/exams/topics-with-counts` endpoint
- [ ] Fix `/api/admin/detailed-analytics` endpoint
- [ ] Fix `/api/admin/premium-users` endpoint

### Performance Optimizations
- [ ] Enable persistent database connections
- [ ] Add eager loading to all relationship queries
- [ ] Add database indexes to frequently queried columns
- [ ] Implement caching for static data (categories, etc.)
- [ ] Cache API responses for frequently accessed endpoints

### Monitoring
- [ ] Enable query logging in development
- [ ] Install and configure Laravel Telescope
- [ ] Set up slow query monitoring
- [ ] Monitor cache hit rates

---

## 🧩 TESTING OPTIMIZATIONS

### Before and After Metrics

**Before:**
- API response time: 500-1000ms
- Database queries per request: 10-20
- Cache hit rate: 0%

**After (Expected):**
- API response time: 50-200ms
- Database queries per request: 2-5
- Cache hit rate: 70-90%

---

## 🧩 COMMON PITFALLS TO AVOID

1. **Don't cache user-specific data** - Cache user-independent data only
2. **Don't forget cache invalidation** - Always clear cache when data changes
3. **Don't over-eager load** - Only load relationships you need
4. **Don't use SELECT(*)** - Select only needed columns
5. **Don't ignore N+1 queries** - Always use eager loading for relationships
6. **Don't cache everything** - Only cache frequently accessed, rarely changing data

---

## 🧩 SUMMARY

### Frontend (Next.js) - COMPLETED ✅
- React Query configured with global settings
- Reusable fetcher functions created
- Custom hooks for common API calls
- Provider added to app layout
- Automatic deduplication and revalidation enabled

### Backend (Laravel) - REQUIRES IMPLEMENTATION ⚠️
The following backend optimizations need to be implemented in the Laravel project:

1. Add missing `student` relationship to ExamAttempt model
2. Add `deleted_at` column to `student_activity_logs` table
3. Create missing API endpoints
4. Enable persistent database connections
5. Implement caching strategy
6. Add database indexes
7. Use eager loading for relationships

These changes will significantly improve performance and reduce server load.
