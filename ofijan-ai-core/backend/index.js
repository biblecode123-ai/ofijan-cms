require('dotenv').config();
const express = require('express');
const cors = require('cors');
const axios = require('axios');

const app = express();
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  credentials: true
}));
app.use(express.json());

// Handle preflight requests explicitly
app.options('*', (req, res) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
  res.sendStatus(200);
});

const PORT = process.env.PORT || 3001;

// Import seeders
const { 
    scholarshipTypesSeeder, 
    scholarshipPreferencesSeeder,
    allPaymentRequests,
    paymentPlansSeeder
} = require('./seeders');

// ============ MOCK DATA FOR ADMIN DASHBOARD ============

// Mock Users
const mockAllUsers = [
    { id: 1, name: "Admin User", email: "admin@ofijan.com", role: "admin", created_at: "2024-01-01T00:00:00Z" },
    { id: 2, name: "Teacher 1", email: "teacher1@ofijan.com", role: "teacher", created_at: "2024-01-05T00:00:00Z" },
    { id: 3, name: "Teacher 2", email: "teacher2@ofijan.com", role: "teacher", created_at: "2024-01-10T00:00:00Z" },
    { id: 4, name: "Student 1", email: "student1@email.com", role: "student", created_at: "2024-02-01T00:00:00Z" },
    { id: 5, name: "Student 2", email: "student2@email.com", role: "student", created_at: "2024-02-05T00:00:00Z" },
    { id: 6, name: "Student 3", email: "student3@email.com", role: "student", created_at: "2024-02-10T00:00:00Z" },
    { id: 7, name: "Student 4", email: "student4@email.com", role: "student", created_at: "2024-02-15T00:00:00Z" },
    { id: 8, name: "Student 5", email: "student5@email.com", role: "student", created_at: "2024-02-20T00:00:00Z" },
    { id: 9, name: "Student 6", email: "student6@email.com", role: "student", created_at: "2024-03-01T00:00:00Z" },
    { id: 10, name: "Student 7", email: "student7@email.com", role: "student", created_at: "2024-03-05T00:00:00Z" },
    { id: 11, name: "Student 8", email: "student8@email.com", role: "student", created_at: "2024-03-10T00:00:00Z" },
    { id: 12, name: "Student 9", email: "student9@email.com", role: "student", created_at: "2024-03-15T00:00:00Z" },
    { id: 13, name: "Student 10", email: "student10@email.com", role: "student", created_at: "2024-03-20T00:00:00Z" },
    { id: 14, name: "Student 11", email: "student11@email.com", role: "student", created_at: "2024-04-01T00:00:00Z" },
    { id: 15, name: "Student 12", email: "student12@email.com", role: "student", created_at: "2024-04-05T00:00:00Z" },
    { id: 16, name: "Student 13", email: "student13@email.com", role: "student", created_at: "2024-04-10T00:00:00Z" },
    { id: 17, name: "Student 14", email: "student14@email.com", role: "student", created_at: "2024-04-15T00:00:00Z" },
    { id: 18, name: "Student 15", email: "student15@email.com", role: "student", created_at: "2024-04-20T00:00:00Z" },
    { id: 19, name: "Student 16", email: "student16@email.com", role: "student", created_at: "2024-05-01T00:00:00Z" },
    { id: 20, name: "Student 17", email: "student17@email.com", role: "student", created_at: "2024-05-05T00:00:00Z" },
];

// Mock Questions
const mockAllQuestions = [
    { id: 1, question_text: "What is the capital of Ethiopia?", topic_id: 1, created_at: "2024-01-15T00:00:00Z" },
    { id: 2, question_text: "Solve: 2x + 5 = 15", topic_id: 2, created_at: "2024-01-16T00:00:00Z" },
    { id: 3, question_text: "What is photosynthesis?", topic_id: 3, created_at: "2024-01-17T00:00:00Z" },
    { id: 4, question_text: "Define acceleration", topic_id: 4, created_at: "2024-01-18T00:00:00Z" },
    { id: 5, question_text: "What is the chemical formula for water?", topic_id: 5, created_at: "2024-01-19T00:00:00Z" },
    { id: 6, question_text: "Explain Newton's first law", topic_id: 4, created_at: "2024-01-20T00:00:00Z" },
    { id: 7, question_text: "What is the square root of 144?", topic_id: 2, created_at: "2024-01-21T00:00:00Z" },
    { id: 8, question_text: "What are the parts of a cell?", topic_id: 3, created_at: "2024-01-22T00:00:00Z" },
    { id: 9, question_text: "What is the speed of light?", topic_id: 4, created_at: "2024-01-23T00:00:00Z" },
    { id: 10, question_text: "What is the atomic number of Carbon?", topic_id: 5, created_at: "2024-01-24T00:00:00Z" },
    { id: 11, question_text: "Simplify: 3(x + 2) = 12", topic_id: 2, created_at: "2024-01-25T00:00:00Z" },
    { id: 12, question_text: "What is the mitochondria?", topic_id: 3, created_at: "2024-01-26T00:00:00Z" },
    { id: 13, question_text: "Define velocity", topic_id: 4, created_at: "2024-01-27T00:00:00Z" },
    { id: 14, question_text: "What is H2O?", topic_id: 5, created_at: "2024-01-28T00:00:00Z" },
    { id: 15, question_text: "What is the capital of Kenya?", topic_id: 1, created_at: "2024-01-29T00:00:00Z" },
    { id: 16, question_text: "Calculate: 15 * 4", topic_id: 2, created_at: "2024-01-30T00:00:00Z" },
    { id: 17, question_text: "What is DNA?", topic_id: 3, created_at: "2024-01-31T00:00:00Z" },
    { id: 18, question_text: "What is force?", topic_id: 4, created_at: "2024-02-01T00:00:00Z" },
    { id: 19, question_text: "What is the periodic table?", topic_id: 5, created_at: "2024-02-02T00:00:00Z" },
    { id: 20, question_text: "What is Addis Ababa in Amharic?", topic_id: 1, created_at: "2024-02-03T00:00:00Z" },
];

// Define system instructions
const languageSetting = process.env.AI_DEFAULT_LANGUAGE || 'english_amharic';
const SYSTEM_PROMPT = languageSetting === 'english_amharic' 
    ? "You must respond to the user's prompt in both English and Amharic."
    : "You must respond to the user's prompt.";

/**
 * Provider API Callers
 */
async function callGemini(prompt) {
    if (!process.env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY missing");
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`;
    
    // Convert generic chat to Gemini's format if needed, but here we just take the simple string prompt
    const payload = {
        system_instruction: {
            parts: [{ text: SYSTEM_PROMPT }]
        },
        contents: [{
            parts: [{ text: prompt }]
        }]
    };

    const response = await axios.post(url, payload, {
        headers: { 'Content-Type': 'application/json' }
    });

    return response.data.candidates[0].content.parts[0].text;
}

async function callOpenAI(prompt) {
    if (!process.env.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY missing");
    const url = `https://api.openai.com/v1/chat/completions`;
    
    const payload = {
        model: 'gpt-4o-mini',
        messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: prompt }
        ]
    };

    const response = await axios.post(url, payload, {
        headers: { 
            'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
            'Content-Type': 'application/json'
        }
    });

    return response.data.choices[0].message.content;
}

async function callGroq(prompt) {
    if (!process.env.GROQ_API_KEY) throw new Error("GROQ_API_KEY missing");
    const url = `https://api.groq.com/openai/v1/chat/completions`;
    
    // Alternatively llama3-8b-8192
    const payload = {
        model: 'llama3-70b-8192',
        messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: prompt }
        ]
    };

    const response = await axios.post(url, payload, {
        headers: { 
            'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
            'Content-Type': 'application/json'
        }
    });

    return response.data.choices[0].message.content;
}

async function callMistral(prompt) {
    if (!process.env.MISTRAL_API_KEY) throw new Error("MISTRAL_API_KEY missing");
    const url = `https://api.mistral.ai/v1/chat/completions`;
    
    const payload = {
        model: 'mistral-small-latest',
        messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: prompt }
        ]
    };

    const response = await axios.post(url, payload, {
        headers: { 
            'Authorization': `Bearer ${process.env.MISTRAL_API_KEY}`,
            'Content-Type': 'application/json'
        }
    });

    return response.data.choices[0].message.content;
}

/**
 * Endpoint to handle Chat 
 * @param { mode: 'exam' | 'blog', prompt: string } req.body
 */
app.post('/api/chat', async (req, res) => {
    try {
        const { mode, prompt, forceFailIndex } = req.body;
        
        if (!prompt) {
            return res.status(400).json({ error: 'Prompt is required' });
        }

        // Available providers and their handlers
        const providers = {
            gemini: { call: callGemini, name: 'Gemini 1.5 Flash' },
            openai: { call: callOpenAI, name: 'OpenAI GPT-4o-Mini' },
            groq: { call: callGroq, name: 'Groq Llama 3' },
            mistral: { call: callMistral, name: 'Mistral Small' }
        };

        // Priority Logic Priority Array
        let failoverOrder = [];
        const examModel = process.env.EXAM_EXPLAINER_MODEL || 'gemini';
        const blogModel = process.env.BLOG_GENERATOR_MODEL || 'groq';

        if (mode === 'exam') {
            failoverOrder = [examModel, 'openai', 'groq', 'mistral'].filter((v, i, a) => a.indexOf(v) === i);
        } else if (mode === 'blog') {
            failoverOrder = [blogModel, 'gemini', 'openai', 'mistral'].filter((v, i, a) => a.indexOf(v) === i);
        } else {
            // Default fallback
            failoverOrder = ['gemini', 'openai', 'groq', 'mistral'];
        }

        let bestResponse = null;
        let successfulProvider = null;
        let errors = [];

        for (let i = 0; i < failoverOrder.length; i++) {
            const providerKey = failoverOrder[i];
            const provider = providers[providerKey];
            
            try {
                console.log(`[AI Core] Attempting provider: ${provider.name}`);
                
                // For testing purposes, simulate a failure if front-end requests it
                if (forceFailIndex !== undefined && i < forceFailIndex) {
                     console.log(`[AI Core] Simulating 429 for ${provider.name}`);
                     throw new Error('Simulated 429 Error');
                }

                bestResponse = await provider.call(prompt);
                successfulProvider = provider.name;
                break; // Exit loop on success
            } catch (err) {
                const isRateLimit = err.response?.status === 429;
                const isServerError = err.response?.status >= 500;
                const errMsg = err.response ? `${err.response.status} ${err.response.statusText}` : err.message;
                
                console.error(`[AI Core] Provider ${provider.name} failed: ${errMsg}`);
                errors.push({ provider: provider.name, error: errMsg });
                
                // Continue to next provider in loop
            }
        }

        if (!bestResponse) {
            console.error('[AI Core] All providers failed.');
            return res.status(503).json({ 
                error: 'All AI providers are currently unavailable.',
                details: errors 
            });
        }

        return res.json({
            success: true,
            source: successfulProvider,
            data: bestResponse
        });

    } catch (error) {
        console.error('Server error:', error);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// ============ PROXY HELPER ============

const LARAVEL_API_URL = process.env.LARAVEL_API_URL || 'https://ofijan.barakaagroplc.com/api';

async function proxyToLaravel(req, res, laravelPath) {
    try {
        const url = `${LARAVEL_API_URL}${laravelPath}`;
        const headers = { 'Content-Type': 'application/json', 'Accept': 'application/json' };
        
        // Forward auth header
        if (req.headers.authorization) {
            headers['Authorization'] = req.headers.authorization;
        }
        
        const config = { method: req.method, url, headers };
        
        if (['POST', 'PUT', 'PATCH'].includes(req.method) && req.body) {
            config.data = req.body;
        }
        
        const response = await axios(config);
        return res.status(response.status).json(response.data);
    } catch (error) {
        const status = error.response?.status || 500;
        const data = error.response?.data || { error: 'Proxy request failed', message: error.message };
        console.error(`[Proxy] Error proxying to ${laravelPath}:`, error.message);
        return res.status(status).json(data);
    }
}

// ============ QUESTION TOPIC ANALYTICS API ============

/**
 * Get all exam categories - use mock data when Laravel is down
 * GET /api/exam-categories
 */
app.get('/api/exam-categories', async (req, res) => {
    try {
        // Check if Laravel is available first
        const axios = require('axios');
        const healthCheck = await axios.get(`${LARAVEL_API_URL}/exam-categories`, {
            timeout: 3000,
            headers: { 'Accept': 'application/json' }
        }).catch(() => null);
        
        if (healthCheck) {
            // Laravel is available, proxy the request
            return proxyToLaravel(req, res, '/exam-categories');
        }
    } catch (error) {
        // Laravel unavailable, fall through to mock data
    }
    
    // Fallback to mock data
    console.log('[Exam Categories] Using mock data (Laravel unavailable)');
    return res.json({
        success: true,
        data: mockAllCategories,
        total: mockAllCategories.length,
        message: null
    });
});

// GET /api/exam-categories/dashboard - Get exam categories dashboard data
app.get('/api/exam-categories/dashboard', (req, res) => {
    try {
        const dashboardData = {
            active_exams: mockAdminExams.filter(e => e.is_active).length,
            total_categories: mockAllCategories.length,
            total_exams: mockAdminExams.length,
            total_students: mockAllUsers.filter(u => u.role === 'student').length,
            recent_activity: []
        };
        return res.json(dashboardData);
    } catch (error) {
        console.error('Exam categories dashboard error:', error);
        res.status(500).json({ error: 'Failed to fetch dashboard data' });
    }
});

// GET /api/exam-categories/distribution - Get exam categories distribution
app.get('/api/exam-categories/distribution', (req, res) => {
    try {
        const distribution = mockAllCategories.map(cat => ({
            id: cat.id,
            name: cat.name,
            exam_count: mockAdminExams.filter(e => e.category_id === cat.id).length,
            question_count: 0
        }));
        return res.json(distribution);
    } catch (error) {
        console.error('Exam categories distribution error:', error);
        res.status(500).json({ error: 'Failed to fetch distribution' });
    }
});

// GET /api/exam-categories/statistics - Get exam categories statistics
app.get('/api/exam-categories/statistics', (req, res) => {
    try {
        const statistics = mockAllCategories.map(cat => ({
            ...cat,
            exams_count: mockAdminExams.filter(e => e.category_id === cat.id).length,
            questions_count: 0,
            topics_count: 0
        }));
        return res.json(statistics);
    } catch (error) {
        console.error('Exam categories statistics error:', error);
        res.status(500).json({ error: 'Failed to fetch statistics' });
    }
});

// GET /api/exam-categories/topics-questions - Get topics and questions per category
app.get('/api/exam-categories/topics-questions', (req, res) => proxyToLaravel(req, res, '/exam-categories/topics-questions'));

// PUT /api/exam-categories/:id - Update exam category
app.put('/api/exam-categories/:id', (req, res) => {
    try {
        const categoryId = parseInt(req.params.id);
        const { name, description, is_active } = req.body;
        
        const categoryIndex = mockAllCategories.findIndex(c => c.id === categoryId);
        if (categoryIndex === -1) {
            return res.status(404).json({ error: 'Category not found' });
        }
        
        mockAllCategories[categoryIndex] = {
            ...mockAllCategories[categoryIndex],
            name: name || mockAllCategories[categoryIndex].name,
            description: description !== undefined ? description : mockAllCategories[categoryIndex].description,
            is_active: is_active !== undefined ? is_active : mockAllCategories[categoryIndex].is_active
        };
        
        return res.json({
            success: true,
            data: mockAllCategories[categoryIndex]
        });
    } catch (error) {
        console.error('Update exam category error:', error);
        res.status(500).json({ error: 'Failed to update category' });
    }
});

// DELETE /api/exam-categories/:id - Delete exam category
app.delete('/api/exam-categories/:id', (req, res) => {
    try {
        const categoryId = parseInt(req.params.id);
        
        const categoryIndex = mockAllCategories.findIndex(c => c.id === categoryId);
        if (categoryIndex === -1) {
            return res.status(404).json({ error: 'Category not found' });
        }
        
        mockAllCategories.splice(categoryIndex, 1);
        
        return res.json({
            success: true,
            message: 'Category deleted successfully'
        });
    } catch (error) {
        console.error('Delete exam category error:', error);
        res.status(500).json({ error: 'Failed to delete category' });
    }
});

/**
 * Get questions grouped by topic with analytics - proxy to Laravel
 * GET /api/admin/questions/by-topic-analytics
 */
app.get('/api/admin/questions/by-topic-analytics', (req, res) => proxyToLaravel(req, res, '/admin/questions/by-topic-analytics'));

/**
 * Get questions for a specific topic - proxy to Laravel
 * GET /api/admin/questions/topic/:topicId
 */
app.get('/api/admin/questions/topic/:topicId', (req, res) => proxyToLaravel(req, res, `/admin/questions/topic/${req.params.topicId}`));

/**
 * Create exam from topic - proxy to Laravel
 * POST /api/admin/topics/:topicId/create-exam
 */
app.post('/api/admin/topics/:topicId/create-exam', (req, res) => proxyToLaravel(req, res, `/admin/topics/${req.params.topicId}/create-exam`));

// Blog API endpoints - proxy to Laravel

// GET /api/posts - Get all posts
app.get('/api/posts', (req, res) => proxyToLaravel(req, res, '/posts'));

// GET /api/posts/:id - Get single post
app.get('/api/posts/:id', (req, res) => proxyToLaravel(req, res, `/posts/${req.params.id}`));

// POST /api/posts - Create new post
app.post('/api/posts', (req, res) => proxyToLaravel(req, res, '/posts'));

// PUT /api/posts/:id - Update post
app.put('/api/posts/:id', (req, res) => proxyToLaravel(req, res, `/posts/${req.params.id}`));

// DELETE /api/posts/:id - Delete post
app.delete('/api/posts/:id', (req, res) => proxyToLaravel(req, res, `/posts/${req.params.id}`));

// GET /api/categories - Get all blog categories (from mock data)
const mockBlogCategories = [
    { id: 1, name: "Academics", slug: "academics", description: "Academic content and educational materials", is_active: true },
    { id: 2, name: "English Language", slug: "english-language", description: "English language learning content", is_active: true },
    { id: 3, name: "Exam Tips", slug: "exam-tips", description: "Tips and strategies for exam preparation", is_active: true },
    { id: 4, name: "Exit Exam Tips", slug: "exit-exam-tips", description: "Exit exam preparation guides", is_active: true },
    { id: 5, name: "Finance", slug: "finance", description: "Financial education and tips", is_active: true },
    { id: 6, name: "Grade 12 Study Materials", slug: "grade-12-study-materials", description: "Study materials for Grade 12 students", is_active: true },
    { id: 7, name: "Healthy", slug: "healthy", description: "Health and wellness content", is_active: true },
    { id: 8, name: "Jobs", slug: "jobs", description: "Job opportunities and career advice", is_active: true },
    { id: 9, name: "Mathematics", slug: "mathematics", description: "Mathematics content and tutorials", is_active: true },
    { id: 10, name: "News", slug: "news", description: "Latest news and updates", is_active: true },
    { id: 11, name: "Past Exam Questions", slug: "past-exam-questions", description: "Previous exam questions and answers", is_active: true },
    { id: 12, name: "Scholarship Opportunities", slug: "scholarship-opportunities", description: "Scholarship information and applications", is_active: true },
    { id: 13, name: "Science", slug: "science", description: "Science content and discoveries", is_active: true },
    { id: 14, name: "Science Subjects", slug: "science-subjects", description: "Science subject-specific content", is_active: true },
    { id: 15, name: "Sport", slug: "sport", description: "Sports news and training tips", is_active: true }
];

app.get('/api/categories', (req, res) => {
    try {
        return res.json(mockBlogCategories);
    } catch (error) {
        console.error('Categories error:', error);
        res.status(500).json({ error: 'Failed to fetch categories' });
    }
});

// GET /api/categories/:id - Get single category
app.get('/api/categories/:id', (req, res) => {
    try {
        const category = mockBlogCategories.find(c => c.id === parseInt(req.params.id));
        if (!category) {
            return res.status(404).json({ error: 'Category not found' });
        }
        return res.json(category);
    } catch (error) {
        console.error('Category error:', error);
        res.status(500).json({ error: 'Failed to fetch category' });
    }
});

// GET /api/categories/slug/:slug - Get category by slug
app.get('/api/categories/slug/:slug', (req, res) => {
    try {
        const category = mockBlogCategories.find(c => c.slug === req.params.slug);
        if (!category) {
            return res.status(404).json({ error: 'Category not found' });
        }
        return res.json(category);
    } catch (error) {
        console.error('Category error:', error);
        res.status(500).json({ error: 'Failed to fetch category' });
    }
});

// GET /api/categories/search - Search categories
app.get('/api/categories/search', (req, res) => {
    try {
        const { q } = req.query;
        if (!q) return res.json(mockBlogCategories);
        
        const searchTerm = q.toString().toLowerCase();
        const results = mockBlogCategories.filter(c => 
            c.name.toLowerCase().includes(searchTerm) || 
            c.description.toLowerCase().includes(searchTerm)
        );
        return res.json(results);
    } catch (error) {
        console.error('Search error:', error);
        res.status(500).json({ error: 'Failed to search categories' });
    }
});

// GET /api/categories/name/:name - Get category by name
app.get('/api/categories/name/:name', (req, res) => {
    try {
        const category = mockBlogCategories.find(c => 
            c.name.toLowerCase() === req.params.name.toLowerCase()
        );
        if (!category) {
            return res.status(404).json({ error: 'Category not found' });
        }
        return res.json(category);
    } catch (error) {
        console.error('Category error:', error);
        res.status(500).json({ error: 'Failed to fetch category' });
    }
});

// GET /api/categories/distribution - Get category distribution
app.get('/api/categories/distribution', (req, res) => {
    try {
        const distribution = mockBlogCategories.map(c => ({
            name: c.name,
            count: 0
        }));
        return res.json(distribution);
    } catch (error) {
        console.error('Distribution error:', error);
        res.status(500).json({ error: 'Failed to fetch distribution' });
    }
});

// GET /api/categories/statistics - Get categories with stats
app.get('/api/categories/statistics', (req, res) => {
    try {
        const categoriesWithStats = mockBlogCategories.map(c => ({
            ...c,
            posts_count: 0,
            latest_post: null
        }));
        return res.json(categoriesWithStats);
    } catch (error) {
        console.error('Categories statistics error:', error);
        res.status(500).json({ error: 'Failed to fetch categories statistics' });
    }
});

// GET /api/categories/topics-questions - Get categories with topics and questions
app.get('/api/categories/topics-questions', (req, res) => {
    try {
        const categoriesWithTopics = mockBlogCategories.map(c => ({
            ...c,
            topics: [],
            questions_count: 0
        }));
        return res.json(categoriesWithTopics);
    } catch (error) {
        console.error('Categories topics-questions error:', error);
        res.status(500).json({ error: 'Failed to fetch categories with topics and questions' });
    }
});

// ============ BLOG CATEGORIES CRUD ENDPOINTS ============

let nextCategoryId = 16;

// POST /api/categories - Create new category
app.post('/api/categories', (req, res) => {
    try {
        const { name, description, telegram_channel_id, telegram_channel_username } = req.body;
        
        if (!name || !name.trim()) {
            return res.status(400).json({ error: 'Category name is required' });
        }
        
        const newCategory = {
            id: nextCategoryId++,
            name: name.trim(),
            slug: name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
            description: description || '',
            telegram_channel_id: telegram_channel_id || '',
            telegram_channel_username: telegram_channel_username || '',
            is_active: true
        };
        
        mockBlogCategories.push(newCategory);
        return res.status(201).json(newCategory);
    } catch (error) {
        console.error('Create category error:', error);
        res.status(500).json({ error: 'Failed to create category' });
    }
});

// PUT /api/categories/:id - Update category
app.put('/api/categories/:id', (req, res) => {
    try {
        const categoryId = parseInt(req.params.id);
        const categoryIndex = mockBlogCategories.findIndex(c => c.id === categoryId);
        
        if (categoryIndex === -1) {
            return res.status(404).json({ error: 'Category not found' });
        }
        
        const { name, description, telegram_channel_id, telegram_channel_username, is_active } = req.body;
        
        const updatedCategory = {
            ...mockBlogCategories[categoryIndex],
            ...(name && { name: name.trim(), slug: name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') }),
            ...(description !== undefined && { description }),
            ...(telegram_channel_id !== undefined && { telegram_channel_id }),
            ...(telegram_channel_username !== undefined && { telegram_channel_username }),
            ...(is_active !== undefined && { is_active })
        };
        
        mockBlogCategories[categoryIndex] = updatedCategory;
        return res.json(updatedCategory);
    } catch (error) {
        console.error('Update category error:', error);
        res.status(500).json({ error: 'Failed to update category' });
    }
});

// DELETE /api/categories/:id - Delete category
app.delete('/api/categories/:id', (req, res) => {
    try {
        const categoryId = parseInt(req.params.id);
        const categoryIndex = mockBlogCategories.findIndex(c => c.id === categoryId);
        
        if (categoryIndex === -1) {
            return res.status(404).json({ error: 'Category not found' });
        }
        
        mockBlogCategories.splice(categoryIndex, 1);
        return res.json({ success: true, message: 'Category deleted successfully' });
    } catch (error) {
        console.error('Delete category error:', error);
        res.status(500).json({ error: 'Failed to delete category' });
    }
});

// ============ TAGS ENDPOINTS ============

const mockBlogTags = [
    { id: 1, name: "Education", slug: "education" },
    { id: 2, name: "Learning", slug: "learning" },
    { id: 3, name: "Exam", slug: "exam" },
    { id: 4, name: "Scholarship", slug: "scholarship" },
    { id: 5, name: "Career", slug: "career" },
    { id: 6, name: "Health", slug: "health" },
    { id: 7, name: "Science", slug: "science" },
    { id: 8, name: "Mathematics", slug: "mathematics" }
];

// GET /api/tags - Get all tags
app.get('/api/tags', (req, res) => {
    try {
        return res.json(mockBlogTags);
    } catch (error) {
        console.error('Tags error:', error);
        res.status(500).json({ error: 'Failed to fetch tags' });
    }
});

// GET /api/tags/:id - Get single tag
app.get('/api/tags/:id', (req, res) => {
    try {
        const tag = mockBlogTags.find(t => t.id === parseInt(req.params.id));
        if (!tag) {
            return res.status(404).json({ error: 'Tag not found' });
        }
        return res.json(tag);
    } catch (error) {
        console.error('Tag error:', error);
        res.status(500).json({ error: 'Failed to fetch tag' });
    }
});

// GET /api/users - Get all users
app.get('/api/users', (req, res) => {
  try {
    // Return mock users with proper structure
    const usersWithPremium = mockAllUsers.map(user => ({
      ...user,
      is_premium: Math.random() > 0.8, // Add premium flag to some users
    }));
    return res.json(usersWithPremium);
  } catch (error) {
    console.error('Users API error:', error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// GET /api/admin/settings - Proxy to Laravel
app.get('/api/admin/settings', (req, res) => proxyToLaravel(req, res, '/admin/settings'));

// PUT /api/admin/settings - Proxy to Laravel
app.put('/api/admin/settings', (req, res) => proxyToLaravel(req, res, '/admin/settings'));

// Import seeders from database structure
const DatabaseSeeder = require('./database/seeders/DatabaseSeeder');
const dbSeeder = new DatabaseSeeder();

// Get seeded data
const { paymentPlans, paymentRequests } = dbSeeder.getAllData();

// ============ TOPICS API ============

// ============ MOCK DATA FOR TOPICS WITH EXAMS AND QUESTIONS ============

// Link exams to topics
const mockExamTopics = [
    { exam_id: 1, topic_id: 1 }, // Math Final Exam -> Geography
    { exam_id: 1, topic_id: 2 }, // Math Final Exam -> Algebra
    { exam_id: 2, topic_id: 1 }, // Physics Midterm -> Geography
    { exam_id: 2, topic_id: 4 }, // Physics Midterm -> Physics
    { exam_id: 2, topic_id: 5 }, // Physics Midterm -> Chemistry
    { exam_id: 3, topic_id: 2 }, // Practice Quiz -> Algebra
    { exam_id: 3, topic_id: 6 }, // Practice Quiz -> Geometry
];

// Mock topics with exam associations
const mockTopics = [
    { id: 1, topic_name: "Geography", category_id: 1, is_active: true, 
      exam_ids: [1, 2], // Associated with Math Final Exam and Physics Midterm
      difficulty: "medium" },
    { id: 2, topic_name: "Algebra", category_id: 2, is_active: true, 
      exam_ids: [1, 3], // Associated with Math Final Exam and Practice Quiz
      difficulty: "medium" },
    { id: 3, topic_name: "Biology", category_id: 3, is_active: true, 
      exam_ids: [], // No exams yet
      difficulty: "easy" },
    { id: 4, topic_name: "Physics", category_id: 4, is_active: true, 
      exam_ids: [2], // Associated with Physics Midterm
      difficulty: "hard" },
    { id: 5, topic_name: "Chemistry", category_id: 5, is_active: true, 
      exam_ids: [2], // Associated with Physics Midterm
      difficulty: "medium" },
    { id: 6, topic_name: "Geometry", category_id: 2, is_active: true, 
      exam_ids: [3], // Associated with Practice Quiz
      difficulty: "medium" },
    { id: 7, topic_name: "History", category_id: 1, is_active: true, 
      exam_ids: [], // No exams yet
      difficulty: "easy" },
    { id: 8, topic_name: "Calculus", category_id: 2, is_active: true, 
      exam_ids: [], // No exams yet
      difficulty: "hard" },
];

// Calculate actual question counts per topic from mock questions
const getTopicQuestionCounts = () => {
    const counts = {};
    for (const q of mockAllQuestions) {
        const topicId = q.topic_id;
        counts[topicId] = (counts[topicId] || 0) + 1;
    }
    return counts;
};

const questionCounts = getTopicQuestionCounts();

// GET /api/topics - Get all topics
app.get('/api/topics', (req, res) => {
    try {
        const { category_id } = req.query;
        let topics = mockTopics.map(t => ({
            ...t,
            question_count: questionCounts[t.id] || 0,
            exam_count: t.exam_ids.length
        }));
        
        if (category_id) {
            topics = topics.filter(t => t.category_id === parseInt(category_id));
        }
        
        return res.json(topics);
    } catch (error) {
        console.error('Topics error:', error);
        res.status(500).json({ error: 'Failed to fetch topics' });
    }
});

// GET /api/topics/with-questions-count - Get topics with question counts
app.get('/api/topics/with-questions-count', (req, res) => {
    try {
        const { category_id } = req.query;
        let topics = mockTopics.map(t => ({
            ...t,
            questions_count: questionCounts[t.id] || 0,
            exams_count: t.exam_ids.length,
            total_questions: questionCounts[t.id] || 0,
            exam_details: t.exam_ids.map(eid => {
                const exam = mockAdminExams.find(e => e.id === eid);
                return exam ? { id: exam.id, exam_title: exam.exam_title, category_id: exam.category_id } : null;
            }).filter(Boolean)
        })); // Show all topics including those without questions
        
        if (category_id) {
            topics = topics.filter(t => t.category_id === parseInt(category_id));
        }
        
        return res.json(topics);
    } catch (error) {
        console.error('Topics with counts error:', error);
        res.status(500).json({ error: 'Failed to fetch topics' });
    }
});

// GET /api/topics/with-many-questions - Get topics with at least minQuestions
app.get('/api/topics/with-many-questions', (req, res) => {
    try {
        const { min_questions, category_id } = req.query;
        const minQuestions = parseInt(min_questions) || 3;
        
        let topics = mockTopics.map(t => ({
            ...t,
            questions_count: questionCounts[t.id] || 0,
            exams_count: t.exam_ids.length,
            total_questions: questionCounts[t.id] || 0,
            exam_details: t.exam_ids.map(eid => {
                const exam = mockAdminExams.find(e => e.id === eid);
                return exam ? { id: exam.id, exam_title: exam.exam_title, category_id: exam.category_id } : null;
            }).filter(Boolean)
        }));
        
        // Filter to only topics with at least minQuestions
        topics = topics.filter(t => (questionCounts[t.id] || 0) >= minQuestions);
        
        if (category_id) {
            topics = topics.filter(t => t.category_id === parseInt(category_id));
        }
        
        return res.json({
            success: true,
            data: topics || [],
            total: topics.length,
            message: null
        });
    } catch (error) {
        console.error('Topics with many questions error:', error);
        res.status(500).json({ 
            success: false,
            message: 'Failed to fetch topics' 
        });
    }
});

// GET /api/topics/grouped - Get topics grouped by category
app.get('/api/topics/grouped', (req, res) => {
    try {
        const { category_id } = req.query;
        let topics = mockTopics.map(t => ({
            id: t.id,
            topic_id: t.id,
            topic_name: t.topic_name,
            category_id: t.category_id,
            category_name: mockAllCategories.find(c => c.id === t.category_id)?.name || "Unknown",
            difficulty: t.difficulty,
            is_active: t.is_active,
            total_questions: questionCounts[t.id] || 0,
            question_count: questionCounts[t.id] || 0,
            exam_count: t.exam_ids.length,
            exams: t.exam_ids.map(eid => {
                const exam = mockAdminExams.find(e => e.id === eid);
                return exam ? { id: exam.id, exam_title: exam.exam_title } : null;
            }).filter(Boolean)
        }));
        
        if (category_id) {
            topics = topics.filter(t => t.category_id === parseInt(category_id));
        }
        
        return res.json(topics);
    } catch (error) {
        console.error('Topics grouped error:', error);
        res.status(500).json({ error: 'Failed to fetch topics' });
    }
});

// GET /api/admin/topics/with-questions-count - Get topics with question counts for admin
app.get('/api/admin/topics/with-questions-count', (req, res) => {
    try {
        const { category_id } = req.query;
        let topics = mockTopics.map(t => ({
            ...t,
            questions_count: questionCounts[t.id] || 0,
            exams_count: t.exam_ids.length,
            total_questions: questionCounts[t.id] || 0,
            exam_details: t.exam_ids.map(eid => {
                const exam = mockAdminExams.find(e => e.id === eid);
                return exam ? { id: exam.id, exam_title: exam.exam_title, category_id: exam.category_id } : null;
            }).filter(Boolean)
        }));
        
        if (category_id) {
            topics = topics.filter(t => t.category_id === parseInt(category_id));
        }
        
        return res.json(topics);
    } catch (error) {
        console.error('Admin topics with counts error:', error);
        res.status(500).json({ error: 'Failed to fetch topics' });
    }
});

// GET /api/admin/topics/:id - Get single topic with analytics
app.get('/api/admin/topics/:id', (req, res) => {
    try {
        const topicId = parseInt(req.params.id);
        const topic = mockTopics.find(t => t.id === topicId);
        
        if (!topic) {
            return res.status(404).json({ error: 'Topic not found' });
        }
        
        const questions = mockAllQuestions.filter(q => q.topic_id === topicId);
        const exams = topic.exam_ids.map(eid => mockAdminExams.find(e => e.id === eid)).filter(Boolean);
        
        return res.json({
            ...topic,
            question_count: questions.length,
            questions: questions,
            exams: exams,
            category: mockAllCategories.find(c => c.id === topic.category_id)
        });
    } catch (error) {
        console.error('Topic error:', error);
        res.status(500).json({ error: 'Failed to fetch topic' });
    }
});

// GET /api/admin/topics/:id/questions - Get questions for a topic
app.get('/api/admin/topics/:id/questions', (req, res) => {
    try {
        const topicId = parseInt(req.params.id);
        const { page = 1, per_page = 15 } = req.query;
        const pageNum = parseInt(page);
        const perPageNum = parseInt(per_page);
        
        const questions = mockAllQuestions.filter(q => q.topic_id === topicId);
        
        const startIndex = (pageNum - 1) * perPageNum;
        const endIndex = startIndex + perPageNum;
        
        const paginatedQuestions = questions.slice(startIndex, endIndex);
        
        return res.json({
            data: {
                questions: paginatedQuestions,
                total: questions.length,
                current_page: pageNum,
                per_page: perPageNum
            }
        });
    } catch (error) {
        console.error('Topic questions error:', error);
        res.status(500).json({ error: 'Failed to fetch topic questions' });
    }
});

// POST /api/admin/topics - Create a new topic - use mock data when Laravel is down
app.post('/api/admin/topics', async (req, res) => {
    try {
        // Check if Laravel is available first
        const axios = require('axios');
        const healthCheck = await axios.post(`${LARAVEL_API_URL}/admin/topics`, req.body, {
            timeout: 3000,
            headers: { 
                'Content-Type': 'application/json', 
                'Accept': 'application/json',
                'Authorization': req.headers.authorization || ''
            }
        }).catch(() => null);
        
        if (healthCheck) {
            // Laravel is available, proxy the request
            return proxyToLaravel(req, res, '/admin/topics');
        }
    } catch (error) {
        // Laravel unavailable, fall through to mock data
    }
    
    // Fallback to mock data - create topic locally
    try {
        const { topic_name, name, category_id, difficulty, is_active } = req.body;
        
        // Validate required fields
        const errors = {};
        if (!topic_name && !name) {
            errors.topic_name = ['Topic name is required'];
        }
        
        if (Object.keys(errors).length > 0) {
            return res.status(422).json({
                success: false,
                message: 'Validation failed',
                errors: errors
            });
        }
        
        const newTopic = {
            id: mockTopics.length + 1,
            topic_name: topic_name || name,
            name: topic_name || name,
            category_id: category_id || 1,
            difficulty: difficulty || "medium",
            is_active: is_active !== undefined ? is_active : true,
            exam_ids: [],
            question_count: 0
        };
        
        mockTopics.push(newTopic);
        
        console.log('[Topics] Created topic with mock data:', newTopic.id);
        return res.status(201).json({
            success: true,
            data: newTopic,
            message: 'Topic created successfully'
        });
    } catch (error) {
        console.error('Create topic error:', error);
        res.status(500).json({ 
            success: false,
            message: 'Failed to create topic' 
        });
    }
});

// ============ QUESTIONS API ============

// GET /api/content/questions - Get all questions (for admin dashboard) - use mock data when Laravel is down
app.get('/api/content/questions', async (req, res) => {
    try {
        // Check if Laravel is available first
        const axios = require('axios');
        const healthCheck = await axios.get(`${LARAVEL_API_URL}/content/questions`, {
            timeout: 3000,
            headers: { 'Accept': 'application/json' }
        }).catch(() => null);
        
        if (healthCheck) {
            // Laravel is available, proxy the request
            return proxyToLaravel(req, res, '/content/questions');
        }
    } catch (error) {
        // Laravel unavailable, fall through to mock data
    }
    
    // Fallback to mock data
    console.log('[Questions] Using mock data (Laravel unavailable)');
    return res.json({
        success: true,
        data: mockAllQuestions,
        total: mockAllQuestions.length,
        current_page: 1,
        per_page: 15,
        last_page: 1,
        message: null
    });
});

// GET /api/questions - Get all questions
app.get('/api/questions', (req, res) => {
    try {
        return res.json(mockAllQuestions);
    } catch (error) {
        console.error('Questions error:', error);
        res.status(500).json({ error: 'Failed to fetch questions' });
    }
});

// POST /api/questions - Create a new question - use mock data when Laravel is down
app.post('/api/questions', async (req, res) => {
    try {
        // Check if Laravel is available first
        const axios = require('axios');
        const healthCheck = await axios.post(`${LARAVEL_API_URL}/questions`, req.body, {
            timeout: 3000,
            headers: { 
                'Content-Type': 'application/json', 
                'Accept': 'application/json',
                'Authorization': req.headers.authorization || ''
            }
        }).catch(() => null);
        
        if (healthCheck) {
            // Laravel is available, proxy the request
            return proxyToLaravel(req, res, '/questions');
        }
    } catch (error) {
        // Laravel unavailable, fall through to mock data
    }
    
    // Fallback to mock data - create question locally
    try {
        const { 
            question_text, 
            instruction, 
            question_type, 
            exam_id, 
            topic_id, 
            topic_name,
            created_by,
            points, 
            explanation, 
            approved,
            question_image,
            options,
            answer
        } = req.body;
        
        if (!question_text) {
            return res.status(400).json({ error: 'Question text is required' });
        }
        
        const newQuestion = {
            id: mockAllQuestions.length + 1,
            question_text,
            instruction: instruction || null,
            question_type: question_type || "multiple_choice",
            exam_id: exam_id || null,
            topic_id: topic_id || null,
            topic_name: topic_name || null,
            created_by: created_by || 1,
            points: points || 1,
            explanation: explanation || null,
            approved: approved !== undefined ? approved : true,
            question_image: question_image || null,
            answer: answer || null,
            options: options || [],
            status: approved ? "approved" : "pending",
            created_at: new Date().toISOString()
        };
        
        mockAllQuestions.push(newQuestion);
        
        // Update question count for the topic
        if (topic_id && questionCounts[topic_id] !== undefined) {
            questionCounts[topic_id]++;
        }
        
        console.log('[Questions] Created question with mock data:', newQuestion.id);
        return res.status(201).json({
            success: true,
            data: newQuestion,
            message: 'Question created successfully'
        });
    } catch (error) {
        console.error('Create question error:', error);
        res.status(500).json({ 
            success: false,
            message: 'Failed to create question' 
        });
    }
});

// GET /api/questions/statistics - Get questions statistics
app.get('/api/questions/statistics', (req, res) => {
    try {
        return res.json({
            total_questions: mockAllQuestions.length,
            approved: mockAllQuestions.length,
            pending: 0,
            rejected: 0
        });
    } catch (error) {
        console.error('Questions statistics error:', error);
        res.status(500).json({ error: 'Failed to fetch questions statistics' });
    }
});

// GET /api/questions/approved - Get approved questions
app.get('/api/questions/approved', (req, res) => {
    try {
        return res.json(mockAllQuestions);
    } catch (error) {
        console.error('Approved questions error:', error);
        res.status(500).json({ error: 'Failed to fetch approved questions' });
    }
});

// GET /api/questions/pending - Get pending questions
app.get('/api/questions/pending', (req, res) => {
    try {
        return res.json([]);
    } catch (error) {
        console.error('Pending questions error:', error);
        res.status(500).json({ error: 'Failed to fetch pending questions' });
    }
});

// GET /api/questions/with-options - Get questions with options
app.get('/api/questions/with-options', (req, res) => {
    try {
        const questionsWithOptions = mockAllQuestions.map(q => ({
            ...q,
            options: [
                { id: q.id * 10 + 1, option_text: "Option A", is_correct: false },
                { id: q.id * 10 + 2, option_text: "Option B", is_correct: true },
                { id: q.id * 10 + 3, option_text: "Option C", is_correct: false },
                { id: q.id * 10 + 4, option_text: "Option D", is_correct: false }
            ]
        }));
        return res.json(questionsWithOptions);
    } catch (error) {
        console.error('Questions with options error:', error);
        res.status(500).json({ error: 'Failed to fetch questions with options' });
    }
});

// ============ STUDENT ACTIVITY LOGS API ============

// Mock student activity logs
const mockActivityLogs = [
    { id: 1, student_id: 4, activity_type: "login", description: "Student logged in", user_name: "Student 1", created_at: "2024-05-01T10:00:00Z" },
    { id: 2, student_id: 5, activity_type: "exam_start", description: "Started Mathematics Final Exam", user_name: "Student 2", created_at: "2024-05-01T11:00:00Z" },
    { id: 3, student_id: 6, activity_type: "exam_complete", description: "Completed Physics Midterm", user_name: "Student 3", created_at: "2024-05-01T12:00:00Z" },
    { id: 4, student_id: 4, activity_type: "quiz_submit", description: "Submitted daily quiz", user_name: "Student 1", created_at: "2024-05-01T13:00:00Z" },
    { id: 5, student_id: 7, activity_type: "login", description: "Student logged in", user_name: "Student 4", created_at: "2024-05-01T14:00:00Z" },
];

// GET /api/student-activity-logs - Get all activity logs
app.get('/api/student-activity-logs', (req, res) => {
    try {
        const { page = 1, limit = 15 } = req.query;
        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        
        const startIndex = (pageNum - 1) * limitNum;
        const endIndex = startIndex + limitNum;
        
        const paginatedLogs = mockActivityLogs.slice(startIndex, endIndex);
        
        return res.json({
            data: paginatedLogs,
            current_page: pageNum,
            total: mockActivityLogs.length,
            per_page: limitNum,
            last_page: Math.ceil(mockActivityLogs.length / limitNum)
        });
    } catch (error) {
        console.error('Activity logs error:', error);
        res.status(500).json({ error: 'Failed to fetch activity logs' });
    }
});

// GET /api/student-activity-logs/recent - Get recent activity logs
app.get('/api/student-activity-logs/recent', (req, res) => {
    try {
        const { limit = 10 } = req.query;
        const limitNum = parseInt(limit);
        
        return res.json(mockActivityLogs.slice(0, limitNum));
    } catch (error) {
        console.error('Recent activity logs error:', error);
        res.status(500).json({ error: 'Failed to fetch recent activity logs' });
    }
});

// GET /api/student-activity-logs/dashboard - Get activity logs for dashboard
app.get('/api/student-activity-logs/dashboard', (req, res) => {
    try {
        return res.json({
            total_logs: mockActivityLogs.length,
            recent_logs: mockActivityLogs.slice(0, 5)
        });
    } catch (error) {
        console.error('Activity logs dashboard error:', error);
        res.status(500).json({ error: 'Failed to fetch activity logs dashboard' });
    }
});

// ============ USERS API ============

// GET /api/users - Get all users
app.get('/api/users', (req, res) => {
    try {
        const { page = 1, per_page = 15, role } = req.query;
        const pageNum = parseInt(page);
        const perPageNum = parseInt(per_page);
        
        let users = mockAllUsers;
        
        if (role && role !== 'all') {
            users = mockAllUsers.filter(u => u.role === role);
        }
        
        const startIndex = (pageNum - 1) * perPageNum;
        const endIndex = startIndex + perPageNum;
        
        const paginatedUsers = users.slice(startIndex, endIndex);
        
        return res.json({
            success: true,
            data: paginatedUsers,
            current_page: pageNum,
            total: users.length,
            per_page: perPageNum,
            last_page: Math.ceil(users.length / perPageNum),
            message: null
        });
    } catch (error) {
        console.error('Users error:', error);
        res.status(500).json({ 
            success: false,
            message: 'Failed to fetch users' 
        });
    }
});

// ============ EXAMS API ============

// GET /api/exams - Get all exams
app.get('/api/exams', (req, res) => {
    try {
        const { page = 1, per_page = 15, category_id, status } = req.query;
        const pageNum = parseInt(page);
        const perPageNum = parseInt(per_page);
        
        let exams = mockAdminExams;
        
        if (category_id) {
            exams = mockAdminExams.filter(e => e.category_id === parseInt(category_id));
        }
        
        const startIndex = (pageNum - 1) * perPageNum;
        const endIndex = startIndex + perPageNum;
        
        const paginatedExams = exams.slice(startIndex, endIndex);
        
        return res.json({
            success: true,
            data: paginatedExams || [],
            current_page: pageNum,
            total: exams.length,
            per_page: perPageNum,
            last_page: Math.ceil(exams.length / perPageNum),
            message: null
        });
    } catch (error) {
        console.error('Exams error:', error);
        res.status(500).json({ 
            success: false,
            message: 'Failed to fetch exams' 
        });
    }
});

// GET /api/exams/dashboard - Get exams dashboard data
app.get('/api/exams/dashboard', (req, res) => {
    try {
        return res.json({
            active_exams: mockAdminExams.filter(e => e.is_active).length,
            total_exams: mockAdminExams.length,
            total_attempts: 1250,
            completed_attempts: 1100
        });
    } catch (error) {
        console.error('Exams dashboard error:', error);
        res.status(500).json({ error: 'Failed to fetch exams dashboard' });
    }
});

// GET /api/exams/:id/questions - Get questions for a specific exam
app.get('/api/exams/:id/questions', (req, res) => {
    try {
        const examId = parseInt(req.params.id);
        const exam = mockAdminExams.find(e => e.id === examId);
        
        if (!exam) {
            return res.status(404).json({ 
                success: false,
                message: 'Exam not found',
                errors: { exam: ['Exam with ID ' + examId + ' not found'] }
            });
        }
        
        // Get questions for this exam from mock data
        const examQuestions = mockAllQuestions.filter(q => q.exam_id === examId);
        
        return res.json({
            success: true,
            data: {
                exam: exam,
                questions: examQuestions,
                total: examQuestions.length
            },
            message: null
        });
    } catch (error) {
        console.error('Exam questions error:', error);
        res.status(500).json({ 
            success: false,
            message: 'Failed to fetch exam questions' 
        });
    }
});

// ============ ADMIN DASHBOARD API ENDPOINTS ============

// GET /api/admin/dashboard - Get admin dashboard data
app.get('/api/admin/dashboard', (req, res) => {
    try {
        const totalAttempts = mockExamAttempts.reduce((sum, e) => sum + e.attempts, 0);
        const completedAttempts = mockExamAttempts.reduce((sum, e) => sum + e.completed, 0);
        
        const dashboardData = {
            total_users: mockAllUsers.length,
            total_questions: mockAllQuestions.length,
            total_exams: mockAdminExams.length,
            total_categories: mockAllCategories.length,
            active_students: mockAllUsers.filter(u => u.role === 'student').length,
            pending_questions: 0,
            total_exam_attempts: totalAttempts,
            completed_attempts: completedAttempts
        };
        return res.json(dashboardData);
    } catch (error) {
        console.error('Admin dashboard error:', error);
        res.status(500).json({ error: 'Failed to fetch dashboard data' });
    }
});

// GET /api/admin/stats - Get admin statistics with growth
app.get('/api/admin/stats', (req, res) => {
    try {
        const statsData = {
            total_users: { 
                count: mockAllUsers.length, 
                percentage: 100, 
                vs_last_month: "+100%" 
            },
            total_questions: { 
                count: mockAllQuestions.length, 
                percentage: 0, 
                vs_last_month: "+0%" 
            },
            active_exams: { 
                count: mockAdminExams.filter(e => e.is_active).length, 
                percentage: 114.29, 
                vs_last_month: "+114.29%" 
            },
            scholarships: { 
                count: 0, 
                percentage: 0, 
                vs_last_month: "+0%" 
            }
        };
        return res.json(statsData);
    } catch (error) {
        console.error('Admin stats error:', error);
        res.status(500).json({ error: 'Failed to fetch stats' });
    }
});

// GET /api/admin/detailed-analytics - Get detailed analytics
app.get('/api/admin/detailed-analytics', (req, res) => {
    try {
        const detailedData = {
            categories: mockAllCategories.map(c => ({
                id: c.id,
                category_name: c.name,
                exams_count: mockAdminExams.filter(e => e.category_id === c.id).length,
                questions_count: 0
            })),
            attempts: {
                daily: 12,
                weekly: 84,
                monthly: 342,
                lifetime: 1250
            },
            recent_enrollments: [],
            top_performers: []
        };
        return res.json(detailedData);
    } catch (error) {
        console.error('Admin detailed analytics error:', error);
        res.status(500).json({ error: 'Failed to fetch detailed analytics' });
    }
});

// GET /api/admin/payments - Get all payments with pagination
app.get('/api/admin/payments', (req, res) => {
    try {
        const { page = 1, limit = 10, status } = req.query;
        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        
        let filteredPayments = paymentRequests;
        
        // Filter by status if provided
        if (status && status !== 'all') {
            filteredPayments = paymentRequests.filter(p => p.status === status);
        }
        
        // Pagination
        const startIndex = (pageNum - 1) * limitNum;
        const endIndex = startIndex + limitNum;
        const paginatedPayments = filteredPayments.slice(startIndex, endIndex);
        
        return res.json({
            data: paginatedPayments,
            pagination: {
                current_page: pageNum,
                per_page: limitNum,
                total: filteredPayments.length,
                total_pages: Math.ceil(filteredPayments.length / limitNum),
                has_next: endIndex < filteredPayments.length,
                has_prev: pageNum > 1
            }
        });
    } catch (error) {
        console.error('[GET Payments] Error:', error);
        res.status(500).json({ error: 'Failed to fetch payments' });
    }
});

// GET /api/admin/payments/pending - Get pending payments
app.get('/api/admin/payments/pending', (req, res) => {
    try {
        const pendingPayments = paymentRequests.filter(p => p.status === 'pending');
        return res.json(pendingPayments);
    } catch (error) {
        console.error('[GET Pending Payments] Error:', error);
        res.status(500).json({ error: 'Failed to fetch pending payments' });
    }
});

// POST /api/admin/payments/:id/approve - Approve payment
app.post('/api/admin/payments/:id/approve', (req, res) => {
    try {
        const { id } = req.params;
        const payment = paymentRequests.find(p => p.id == id);
        
        if (!payment) {
            return res.status(404).json({ error: 'Payment not found' });
        }
        
        if (payment.status !== 'pending') {
            return res.status(400).json({ error: 'Payment cannot be approved' });
        }
        
        payment.status = 'approved';
        payment.approved_at = new Date();
        payment.approved_by = 'admin_1'; // In real app, get from auth
        console.log(`Payment ${id} approved for user ${payment.user_id}`);
        
        return res.json({ 
            success: true, 
            message: 'Payment approved successfully',
            payment 
        });
    } catch (error) {
        console.error('[APPROVE Payment] Error:', error);
        res.status(500).json({ error: 'Failed to approve payment' });
    }
});

// POST /api/admin/payments/:id/reject - Reject payment
app.post('/api/admin/payments/:id/reject', (req, res) => {
    try {
        const { id } = req.params;
        const payment = paymentRequests.find(p => p.id == id);
        
        if (!payment) {
            return res.status(404).json({ error: 'Payment not found' });
        }
        
        if (payment.status !== 'pending') {
            return res.status(400).json({ error: 'Payment cannot be rejected' });
        }
        
        payment.status = 'rejected';
        payment.rejected_at = new Date();
        payment.rejected_by = 'admin_1'; // In real app, get from auth
        payment.rejection_reason = 'Payment verification failed';
        console.log(`Payment ${id} rejected for user ${payment.user_id}`);
        
        return res.json({ 
            success: true, 
            message: 'Payment rejected successfully',
            payment 
        });
    } catch (error) {
        console.error('[REJECT Payment] Error:', error);
        res.status(500).json({ error: 'Failed to reject payment' });
    }
});

// GET /api/admin/payment-plans - Get payment plans
app.get('/api/admin/payment-plans', (req, res) => {
    try {
        return res.json(paymentPlans);
    } catch (error) {
        console.error('[GET Payment Plans] Error:', error);
        res.status(500).json({ error: 'Failed to fetch payment plans' });
    }
});

// GET /api/admin/subscription-plans - Get subscription plans (alias for payment-plans, returns Free + Premium)
app.get('/api/admin/subscription-plans', (req, res) => {
    try {
        // Return only the 2 plans: Free and Premium
        const subscriptionPlans = paymentPlans.map(plan => ({
            ...plan,
            duration_days: plan.duration_days || plan.duration || 365,
            billing_cycle: 'yearly',
            currency: 'ETB',
            price: plan.price || 0
        }));
        return res.json({ plans: subscriptionPlans, success: true });
    } catch (error) {
        console.error('[GET Subscription Plans] Error:', error);
        res.status(500).json({ error: 'Failed to fetch subscription plans' });
    }
});

// PUT /api/admin/payment-plans/:id - Update payment plan
app.put('/api/admin/payment-plans/:id', (req, res) => {
    try {
        const { id } = req.params;
        const plan = paymentPlans.find(p => p.id === parseInt(id));
        
        if (!plan) {
            return res.status(404).json({ error: 'Payment plan not found' });
        }
        
        // Update fields
        const { name, price, duration, description, features, is_active } = req.body;
        if (name) plan.name = name;
        if (price) plan.price = price;
        if (duration) plan.duration = duration;
        if (description) plan.description = description;
        if (features) plan.features = features;
        if (typeof is_active === 'boolean') plan.is_active = is_active;
        
        plan.updated_at = new Date().toISOString();
        
        return res.json({ success: true, plan });
    } catch (error) {
        console.error('[UPDATE Payment Plan] Error:', error);
        res.status(500).json({ error: 'Failed to update payment plan' });
    }
});

// GET /api/admin/revenue - Get revenue statistics
// FIXED: Use ETB currency and proper premium-only calculations
app.get('/api/admin/revenue', (req, res) => {
    try {
        // Count active premium subscriptions (plan_id = 2, amount = 200 ETB)
        const premiumPayments = paymentRequests.filter(p => 
            (p.status === 'approved' || p.status === 'completed' || p.status === 'active') &&
            p.plan_id === 2 && p.amount === 200
        );
        
        const premiumCount = premiumPayments.length;
        const premiumPrice = 200; // ETB per year
        
        // Yearly revenue = premium users × 200 ETB
        const yearlyRevenue = premiumCount * premiumPrice;
        
        // Monthly revenue = yearly / 12
        const monthlyRevenue = yearlyRevenue / 12;
        
        // Last 6 months revenue for chart - distribute evenly
        const revenueByMonth = [];
        for (let i = 5; i >= 0; i--) {
            const month = new Date();
            month.setMonth(month.getMonth() - i);
            revenueByMonth.push({
                month: month.toLocaleDateString('en-US', { month: 'short' }),
                year: month.getFullYear(),
                revenue: monthlyRevenue
            });
        }
        
        return res.json({
            success: true,
            data: {
                monthly: monthlyRevenue,
                yearly: yearlyRevenue,
                total: yearlyRevenue,
                currency: 'ETB',
                premium_subscribers: premiumCount,
                by_month: revenueByMonth
            },
            message: null
        });
    } catch (error) {
        console.error('[GET Revenue] Error:', error);
        res.status(500).json({ 
            success: false,
            message: 'Failed to fetch revenue data' 
        });
    }
});

// GET /api/admin/premium-users - Get all premium/paid users
app.get('/api/admin/premium-users', (req, res) => {
    try {
        const { page = 1, limit = 15, search, sort_by = 'last_payment', sort_order = 'desc' } = req.query;
        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        
        // Get users with approved payments - ONLY Premium plan (plan_id = 2, amount = 200 ETB)
        const premiumUsers = paymentRequests
            .filter(p => 
                (p.status === 'approved' || p.status === 'completed' || p.status === 'active') &&
                p.plan_id === 2 && p.amount === 200  // Only Premium plan at 200 ETB
            )
            .map(p => ({
                id: p.user?.id || p.user_id,
                name: p.user?.name || 'Unknown User',
                email: p.user?.email || '',
                phone: p.user?.phone || '',
                plan_id: p.plan_id,
                plan_name: p.plan?.name || 'Premium',
                amount_paid: p.amount || 200,  // Always 200 ETB for Premium
                currency: 'ETB',  // FIXED: Always ETB
                payment_status: p.status,
                last_payment_date: p.approved_at || p.created_at,
                created_at: p.created_at
            }));
        
        // Filter by search query
        let filteredUsers = premiumUsers;
        if (search) {
            const searchLower = String(search).toLowerCase();
            filteredUsers = premiumUsers.filter(u =>
                u.name.toLowerCase().includes(searchLower) ||
                u.email.toLowerCase().includes(searchLower) ||
                u.phone.includes(search)
            );
        }

        // Sort users
        filteredUsers.sort((a, b) => {
            let aVal, bVal;
            switch (sort_by) {
                case 'name':
                    aVal = a.name.toLowerCase();
                    bVal = b.name.toLowerCase();
                    break;
                case 'amount':
                    aVal = a.amount_paid;
                    bVal = b.amount_paid;
                    break;
                case 'plan':
                    aVal = a.plan_name;
                    bVal = b.plan_name;
                    break;
                default: // last_payment
                    aVal = new Date(a.last_payment_date || 0).getTime();
                    bVal = new Date(b.last_payment_date || 0).getTime();
            }
            
            if (sort_order === 'asc') {
                return aVal > bVal ? 1 : -1;
            }
            return aVal < bVal ? 1 : -1;
        });
        
        // Pagination
        const startIndex = (pageNum - 1) * limitNum;
        const endIndex = startIndex + limitNum;
        const paginatedUsers = filteredUsers.slice(startIndex, endIndex);
        
        return res.json({
            data: paginatedUsers,
            pagination: {
                current_page: pageNum,
                per_page: limitNum,
                total: filteredUsers.length,
                total_pages: Math.ceil(filteredUsers.length / limitNum),
                has_next: endIndex < filteredUsers.length,
                has_prev: pageNum > 1
            }
        });
    } catch (error) {
        console.error('[GET Premium Users] Error:', error);
        res.status(500).json({ error: 'Failed to fetch premium users' });
    }
});

// GET /api/exam-categories/topics-questions - Proxy to Laravel
app.get('/api/exam-categories/topics-questions', (req, res) => proxyToLaravel(req, res, '/exam-categories/topics-questions'));

// GET /api/categories/with-topics-questions - Proxy to Laravel
app.get('/api/categories/with-topics-questions', (req, res) => proxyToLaravel(req, res, '/categories/with-topics-questions'));

// AI Service Endpoints
app.post('/api/ai/enhance-content', async (req, res) => {
    try {
        const { content, type, context } = req.body;
        
        if (!content || content.trim().length < 10) {
            return res.json({
                success: false,
                error: "Content too short to enhance."
            });
        }

        const enhancedContent = await callGemini(`
            Enhance the following ${type || 'content'} for better quality and engagement:
            
            Original content: "${content}"
            Context: ${context?.subject || 'general'} for ${context?.userRole || 'users'}
            
            Please provide an enhanced version that:
            1. Is more engaging and clear
            2. Maintains the original meaning
            3. Is appropriate for the target audience
            4. Uses better vocabulary and structure
            5. Is concise yet comprehensive
            
            Return only the enhanced content without explanations.
        `);

        return res.json({
            success: true,
            content: enhancedContent.trim(),
            originalContent: content
        });
    } catch (error) {
        console.error('[AI Enhance Content] Error:', error);
        res.status(500).json({
            success: false,
            error: "Failed to enhance content. Please try again."
        });
    }
});

app.post('/api/ai/optimize-headline', async (req, res) => {
    try {
        const { content } = req.body;
        
        if (!content || content.trim().length < 5) {
            return res.json({
                success: false,
                error: "Headline too short to optimize."
            });
        }

        const optimizedHeadline = await callGemini(`
            Optimize this headline for maximum engagement and clarity:
            
            Original: "${content}"
            
            Create a compelling headline that:
            1. Grabs attention immediately
            2. Clearly communicates the main point
            3. Is under 60 characters if possible
            4. Uses strong, active language
            5. Creates curiosity or urgency
            
            Return only the optimized headline.
        `);

        return res.json({
            success: true,
            content: optimizedHeadline.trim(),
            original: content
        });
    } catch (error) {
        console.error('[AI Optimize Headline] Error:', error);
        res.status(500).json({
            success: false,
            error: "Failed to optimize headline. Please try again."
        });
    }
});

app.post('/api/ai/fix-grammar', async (req, res) => {
    try {
        const { content } = req.body;
        
        if (!content || content.trim().length < 10) {
            return res.json({
                success: false,
                error: "Content too short to fix."
            });
        }

        const fixedContent = await callGemini(`
            Fix grammar, spelling, and style issues in this content:
            
            Original: "${content}"
            
            Please:
            1. Correct all grammar and spelling errors
            2. Improve sentence structure and flow
            3. Maintain the original meaning and tone
            4. Use proper punctuation
            5. Ensure professional writing standards
            
            Return only the corrected content without explanations.
        `);

        return res.json({
            success: true,
            content: fixedContent.trim(),
            original: content
        });
    } catch (error) {
        console.error('[AI Fix Grammar] Error:', error);
        res.status(500).json({
            success: false,
            error: "Failed to fix grammar. Please try again."
        });
    }
});

app.post('/api/ai/validate-content', async (req, res) => {
    try {
        const { title, content } = req.body;
        
        if ((!title || title.trim().length < 3) && (!content || content.trim().length < 20)) {
            return res.json({
                success: false,
                error: "Title and content too short to validate."
            });
        }

        const validation = await callGemini(`
            Analyze this content and provide quality scores:
            
            Title: "${title || 'N/A'}"
            Content: "${content || 'N/A'}"
            
            Provide scores from 1-100 for:
            1. Originality (how unique and creative)
            2. Value (how useful and informative)
            3. Engagement (how interesting and compelling)
            
            Also provide brief notes for improvement.
            
            Return JSON format:
            {
                "scores": {
                    "originality": 85,
                    "value": 90,
                    "engagement": 80
                },
                "notes": "Brief feedback here"
            }
        `);

        let scores, notes;
        try {
            const parsed = JSON.parse(validation);
            scores = parsed.scores;
            notes = parsed.notes;
        } catch {
            // Fallback scores if JSON parsing fails
            scores = {
                originality: 75,
                value: 80,
                engagement: 75
            };
            notes = "Content analysis completed with standard scoring.";
        }

        return res.json({
            success: true,
            content: content,
            scores,
            notes
        });
    } catch (error) {
        console.error('[AI Validate Content] Error:', error);
        res.status(500).json({
            success: false,
            error: "Failed to validate content. Please try again."
        });
    }
});

app.post('/api/ai/generate-hint', async (req, res) => {
    try {
        const { questionText, studentId, context } = req.body;
        
        if (!questionText || questionText.trim().length < 10) {
            return res.json({
                success: false,
                error: "Question too short to generate hint."
            });
        }

        const hint = await callGemini(`
            Provide a helpful educational hint for this question without giving away the answer:
            
            Question: "${questionText}"
            Difficulty: ${context?.difficulty || 'medium'}
            Subject: ${context?.subject || 'general'}
            
            The hint should:
            1. Guide the student in the right direction
            2. Not reveal the direct answer
            3. Encourage critical thinking
            4. Be concise and clear
            5. Suggest a next step or approach
            
            Return JSON format:
            {
                "hint": "Your hint here",
                "nextStep": "Suggested next step",
                "conceptualClue": "Key concept to consider"
            }
        `);

        let hintData;
        try {
            hintData = JSON.parse(hint);
        } catch {
            // Fallback hint structure
            hintData = {
                hint: hint.trim(),
                nextStep: "Review the question carefully and identify key concepts.",
                conceptualClue: "Focus on the fundamental principles involved."
            };
        }

        return res.json({
            success: true,
            hint: hintData.hint,
            nextStep: hintData.nextStep,
            conceptualClue: hintData.conceptualClue
        });
    } catch (error) {
        console.error('[AI Generate Hint] Error:', error);
        res.status(500).json({
            success: false,
            error: "Failed to generate hint. Please try again."
        });
    }
});

app.post('/api/ai/explain-question', async (req, res) => {
    try {
        const { question, answer, options, level, context } = req.body;
        
        if (!question || question.trim().length < 10) {
            return res.json({
                success: false,
                error: "Question too short to explain."
            });
        }

        const explanation = await callGemini(`
            Provide a ${level || 'brief'} explanation for this question:
            
            Question: "${question}"
            ${answer ? `Correct Answer: "${answer}"` : ''}
            ${options ? `Options: ${JSON.stringify(options)}` : ''}
            Level: ${level || 'brief'}
            Subject: ${context?.subject || 'general'}
            
            The explanation should:
            1. Clarify the underlying concepts
            2. Explain why the correct answer is right
            3. Address common misconceptions
            4. Be appropriate for ${level || 'brief'} detail level
            5. Include helpful examples if relevant
            
            ${level === 'detailed' ? 'Provide comprehensive explanation with examples.' : ''}
            ${level === 'step-by-step' ? 'Break down the solution process step by step.' : ''}
            
            Return only the explanation text.
        `);

        return res.json({
            success: true,
            explanation: explanation.trim(),
            level: level || 'brief'
        });
    } catch (error) {
        console.error('[AI Explain Question] Error:', error);
        res.status(500).json({
            success: false,
            error: "Failed to generate explanation. Please try again."
        });
    }
});

app.post('/api/ai/generate-similar', async (req, res) => {
    try {
        const { questionText, count, context } = req.body;
        
        if (!questionText || questionText.trim().length < 10) {
            return res.json({
                success: false,
                error: "Question too short to generate similar questions."
            });
        }

        const similarQuestions = await callGemini(`
            Generate ${count || 3} similar questions to this one:
            
            Original Question: "${questionText}"
            Subject: ${context?.subject || 'general'}
            Difficulty: ${context?.difficulty || 'medium'}
            
            The similar questions should:
            1. Test the same concepts or skills
            2. Have similar difficulty level
            3. Use different wording or scenarios
            4. Be clear and well-structured
            5. Include proper question formatting
            
            Return as a numbered list:
            1. [First question]
            2. [Second question]
            3. [Third question]
        `);

        // Parse the numbered list into an array
        const questions = similarQuestions
            .split(/\d+\.\s+/)
            .filter(q => q.trim().length > 0)
            .map(q => q.trim())
            .slice(0, count || 3);

        return res.json({
            success: true,
            content: questions.join('\n\n'),
            data: questions
        });
    } catch (error) {
        console.error('[AI Generate Similar] Error:', error);
        res.status(500).json({
            success: false,
            error: "Failed to generate similar questions. Please try again."
        });
    }
});

app.post('/api/ai/analyze-exam', async (req, res) => {
    try {
        const { questions, title, category, context } = req.body;
        
        if (!questions || !Array.isArray(questions) || questions.length === 0) {
            return res.json({
                success: false,
                error: "No questions provided for analysis."
            });
        }

        const questionsText = questions.map((q, i) => `${i + 1}. ${q.question || q}`).join('\n');
        
        const analysis = await callGemini(`
            Analyze this exam and provide quality assessment:
            
            Exam Title: "${title}"
            Category: "${category}"
            Number of Questions: ${questions.length}
            
            Questions:
            ${questionsText}
            
            Provide analysis in JSON format:
            {
                "difficulty": 75,
                "qualityScore": 85,
                "suggestions": ["Suggestion 1", "Suggestion 2", "Suggestion 3"],
                "topicBalance": {
                    "topic1": 40,
                    "topic2": 35,
                    "topic3": 25
                }
            }
            
            Where:
            - difficulty: 1-100 (higher = harder)
            - qualityScore: 1-100 (higher = better quality)
            - suggestions: Array of improvement suggestions
            - topicBalance: Object with topic distribution percentages
        `);

        let analysisData;
        try {
            analysisData = JSON.parse(analysis);
        } catch {
            // Fallback analysis
            analysisData = {
                difficulty: 70,
                qualityScore: 80,
                suggestions: [
                    "Review question clarity and formatting",
                    "Ensure balanced topic coverage",
                    "Check appropriate difficulty progression"
                ],
                topicBalance: {
                    "main_topic": 60,
                    "secondary_topic": 40
                }
            };
        }

        return res.json({
            success: true,
            content: JSON.stringify(analysisData.suggestions),
            ...analysisData
        });
    } catch (error) {
        console.error('[AI Analyze Exam] Error:', error);
        res.status(500).json({
            success: false,
            error: "Failed to analyze exam. Please try again."
        });
    }
});

// ============ SCHOLARSHIP PREFERENCES API ============

/**
 * Get scholarship preferences dashboard overview
 * GET /api/student-scholarship-preferences/dashboard
 */
app.get('/api/student-scholarship-preferences/dashboard', (req, res) => {
    try {
        const total = scholarshipPreferencesSeeder.length;
        const today = scholarshipPreferencesSeeder.filter(p => 
            new Date(p.created_at).toDateString() === new Date().toDateString()
        ).length;
        
        return res.json({
            success: true,
            overview: {
                total_preferences: total,
                today_preferences: today,
                active_students_today: Math.floor(total * 0.4) + today
            },
            recent_preferences: scholarshipPreferencesSeeder.slice(0, 10)
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch dashboard data' });
    }
});

/**
 * Get scholarship preferences distribution stats
 * GET /api/student-scholarship-preferences/stats
 */
app.get('/api/student-scholarship-preferences/stats', (req, res) => {
    try {
        const stats = {
            preferences_by_education_level: [
                { preferred_education_level: 'high_school', count: scholarshipPreferencesSeeder.filter(p => p.preferred_education_level === 'high_school').length },
                { preferred_education_level: 'undergraduate', count: scholarshipPreferencesSeeder.filter(p => p.preferred_education_level === 'undergraduate').length },
                { preferred_education_level: 'postgraduate', count: scholarshipPreferencesSeeder.filter(p => p.preferred_education_level === 'postgraduate').length }
            ],
            preferences_by_type: scholarshipTypesSeeder.map(type => ({
                scholarship_type: type,
                count: scholarshipPreferencesSeeder.filter(p => p.scholarship_type_id === type.id).length
            })),
            preferences_by_deadline_range: [
                { preferred_deadline_range: 'within_1_month', count: scholarshipPreferencesSeeder.filter(p => p.preferred_deadline_range === 'within_1_month').length },
                { preferred_deadline_range: 'within_3_months', count: scholarshipPreferencesSeeder.filter(p => p.preferred_deadline_range === 'within_3_months').length },
                { preferred_deadline_range: 'within_6_months', count: scholarshipPreferencesSeeder.filter(p => p.preferred_deadline_range === 'within_6_months').length },
                { preferred_deadline_range: 'flexible', count: scholarshipPreferencesSeeder.filter(p => p.preferred_deadline_range === 'flexible').length }
            ],
            average_preferences: {
                average_amount_min: Math.round(scholarshipPreferencesSeeder.reduce((acc, p) => acc + p.preferred_amount_min, 0) / scholarshipPreferencesSeeder.length),
                average_amount_max: Math.round(scholarshipPreferencesSeeder.reduce((acc, p) => acc + (p.preferred_amount_max || 0), 0) / scholarshipPreferencesSeeder.length)
            },
            feature_usage: {
                auto_apply_enabled: scholarshipPreferencesSeeder.filter(p => p.auto_apply_enabled).length
            }
        };
        
        return res.json({ success: true, ...stats });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch stats' });
    }
});

/**
 * Get scholarship preferences list/search
 * GET /api/student-scholarship-preferences
 */
app.get('/api/student-scholarship-preferences', (req, res) => {
    try {
        const { search } = req.query;
        let data = scholarshipPreferencesSeeder;
        
        if (search) {
            const query = search.toLowerCase();
            data = scholarshipPreferencesSeeder.filter(p => 
                p.student.name.toLowerCase().includes(query) || 
                p.preferred_location.toLowerCase().includes(query)
            );
        }
        
        return res.json({ success: true, data });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch preferences' });
    }
});

// ============ TOPICS AGGREGATED API ============

/**
 * Get topics grouped with statistics
 * GET /api/topics/grouped
 */
app.get('/api/topics/grouped', (req, res) => {
    try {
        const { category_id } = req.query;
        let filteredTopics = mockTopicAnalytics;
        
        if (category_id) {
            filteredTopics = mockTopicAnalytics.filter(t => t.category.id === parseInt(category_id));
        }

        const groupedData = filteredTopics.map(t => {
            const questions = mockTopicQuestions[t.id] || [];
            return {
                id: t.id,
                topic_id: t.id,
                topic_name: t.topic_name,
                category_id: t.category.id,
                category_name: t.category.category_name,
                difficulty: t.difficulty_distribution.hard > t.difficulty_distribution.easy ? "hard" : "medium",
                is_active: true,
                total_questions: questions.length || t.question_count,
                total_exams: t.exam_usage_count,
                approved_questions: questions.filter(q => q.status === 'approved').length || t.question_count,
                pending_questions: questions.filter(q => q.status === 'pending').length,
                avg_exam_duration: 30,
                avg_points: 1,
                popularity_score: t.popularity_score,
                exam_categories: [t.category.category_name],
                question_types: ["multiple_choice"],
                student_attempts: Math.floor(t.popularity_score / 2),
                difficulty_distribution: t.difficulty_distribution,
                created_at: t.created_at
            };
        });

        return res.json({ success: true, data: groupedData });
    } catch (error) {
        console.error('[Topics Grouped] Error:', error);
        res.status(500).json({ error: 'Failed to fetch grouped topics' });
    }
});

/**
 * Get specific topic analytics
 * GET /api/admin/topics/:id/analytics
 */
app.get('/api/admin/topics/:id/analytics', (req, res) => {
    try {
        const topic = mockTopicAnalytics.find(t => t.id === parseInt(req.params.id));
        if (!topic) return res.status(404).json({ error: 'Topic not found' });
        
        return res.json({ success: true, data: topic });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch topic analytics' });
    }
});

/**
 * Get specific topic questions
 * GET /api/admin/topics/:id/questions
 */
app.get('/api/admin/topics/:id/questions', (req, res) => {
    try {
        const questions = mockTopicQuestions[req.params.id] || [];
        return res.json({ success: true, data: questions });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch topic questions' });
    }
});

// ============ ADMIN EXAM MANAGEMENT ============

// Mock data for teacher endpoints (must be declared first)
const mockTeacherCategories = [
    { id: 1, name: "Grade 6 Exam", category_name: "Grade 6 Exam", is_active: true },
    { id: 2, name: "Grade 8 Exam", category_name: "Grade 8 Exam", is_active: true },
    { id: 3, name: "Grade 12 Exams", category_name: "Grade 12 Exams", is_active: true },
    { id: 4, name: "Coc Exams", category_name: "Coc Exams", is_active: true },
    { id: 5, name: "Exit Exams", category_name: "Exit Exams", is_active: true },
    { id: 6, name: "Gat Exams", category_name: "Gat Exams", is_active: true },
    { id: 7, name: "Job Exams", category_name: "Job Exams", is_active: true },
];

const mockTeacherExams = [
    {
        id: 1,
        exam_title: "Grade 6 Mathematics Final Exam",
        category_id: 1,
        total_time: 120,
        password: "math123",
        is_active: true,
        created_at: "2024-01-15T10:00:00Z",
        questions_count: 50
    },
    {
        id: 2,
        exam_title: "Grade 8 Physics Midterm",
        category_id: 2,
        total_time: 90,
        password: "phys123",
        is_active: true,
        created_at: "2024-01-20T14:30:00Z",
        questions_count: 30
    }
];

// Mock exam attempts data with real attempt counts per exam
const mockExamAttempts = [
    { exam_id: 1, exam_title: "Grade 6 Mathematics Final Exam", attempts: 87, completed: 72, avg_score: 76, last_attempt: "2024-04-08T10:30:00Z" },
    { exam_id: 2, exam_title: "Grade 8 Physics Midterm", attempts: 54, completed: 48, avg_score: 68, last_attempt: "2024-04-07T15:45:00Z" },
    { exam_id: 3, exam_title: "Grade 6 Science Quiz", attempts: 124, completed: 98, avg_score: 82, last_attempt: "2024-04-09T09:00:00Z" },
    { exam_id: 4, exam_title: "Grade 6 English Test", attempts: 45, completed: 38, avg_score: 71, last_attempt: "2024-04-06T11:00:00Z" },
    { exam_id: 5, exam_title: "Grade 6 Amharic Exam", attempts: 38, completed: 32, avg_score: 74, last_attempt: "2024-04-05T14:00:00Z" },
    { exam_id: 6, exam_title: "Grade 8 Mathematics Midterm", attempts: 62, completed: 55, avg_score: 69, last_attempt: "2024-04-08T10:00:00Z" },
    { exam_id: 7, exam_title: "Grade 8 Chemistry Quiz", attempts: 41, completed: 35, avg_score: 65, last_attempt: "2024-04-07T09:00:00Z" },
    { exam_id: 8, exam_title: "Grade 8 Biology Test", attempts: 35, completed: 28, avg_score: 62, last_attempt: "2024-04-06T15:00:00Z" },
    { exam_id: 9, exam_title: "Grade 12 Mathematics Final", attempts: 156, completed: 142, avg_score: 78, last_attempt: "2024-04-09T08:00:00Z" },
    { exam_id: 10, exam_title: "Grade 12 Physics Final", attempts: 98, completed: 85, avg_score: 72, last_attempt: "2024-04-08T09:00:00Z" },
    { exam_id: 11, exam_title: "Grade 12 Chemistry Final", attempts: 76, completed: 68, avg_score: 70, last_attempt: "2024-04-07T10:00:00Z" },
    { exam_id: 12, exam_title: "Grade 12 Biology Final", attempts: 64, completed: 55, avg_score: 68, last_attempt: "2024-04-06T11:00:00Z" },
    { exam_id: 13, exam_title: "Grade 12 English Final", attempts: 52, completed: 45, avg_score: 75, last_attempt: "2024-04-05T14:00:00Z" },
    { exam_id: 14, exam_title: "Coc Exam Preparation", attempts: 89, completed: 78, avg_score: 80, last_attempt: "2024-04-09T07:00:00Z" },
    { exam_id: 15, exam_title: "Coc Mathematics Test", attempts: 55, completed: 48, avg_score: 72, last_attempt: "2024-04-08T08:00:00Z" },
    { exam_id: 16, exam_title: "Exit Exam Grade 10", attempts: 110, completed: 95, avg_score: 74, last_attempt: "2024-04-09T06:00:00Z" },
    { exam_id: 17, exam_title: "Exit Exam Grade 12", attempts: 145, completed: 128, avg_score: 76, last_attempt: "2024-04-08T07:00:00Z" },
    { exam_id: 18, exam_title: "GAT General Test", attempts: 78, completed: 65, avg_score: 71, last_attempt: "2024-04-07T08:00:00Z" },
    { exam_id: 19, exam_title: "GAT Technical Test", attempts: 42, completed: 35, avg_score: 68, last_attempt: "2024-04-06T09:00:00Z" },
    { exam_id: 20, exam_title: "Job Exam Numerical", attempts: 95, completed: 82, avg_score: 73, last_attempt: "2024-04-09T10:00:00Z" },
    { exam_id: 21, exam_title: "Job Exam Verbal", attempts: 88, completed: 75, avg_score: 70, last_attempt: "2024-04-08T11:00:00Z" },
    { exam_id: 22, exam_title: "Job Exam Analytical", attempts: 65, completed: 55, avg_score: 67, last_attempt: "2024-04-07T12:00:00Z" },
    { exam_id: 23, exam_title: "Practice Math Grade 6", attempts: 150, completed: 135, avg_score: 85, last_attempt: "2024-04-09T13:00:00Z" },
    { exam_id: 24, exam_title: "Practice Science Grade 8", attempts: 120, completed: 105, avg_score: 82, last_attempt: "2024-04-08T14:00:00Z" },
    { exam_id: 25, exam_title: "Mock Exam Grade 12 - Set A", attempts: 200, completed: 180, avg_score: 75, last_attempt: "2024-04-09T06:00:00Z" },
    { exam_id: 26, exam_title: "Mock Exam Grade 12 - Set B", attempts: 185, completed: 168, avg_score: 77, last_attempt: "2024-04-08T07:00:00Z" },
    { exam_id: 27, exam_title: "Quiz - Mathematics Basics", attempts: 220, completed: 200, avg_score: 88, last_attempt: "2024-04-09T15:00:00Z" },
    { exam_id: 28, exam_title: "Quiz - General Knowledge", attempts: 195, completed: 175, avg_score: 86, last_attempt: "2024-04-08T16:00:00Z" },
];

// Mock score distribution for histogram
const mockScoreDistribution = [
    { range: "0-20", count: 5 },
    { range: "21-40", count: 12 },
    { range: "41-60", count: 28 },
    { range: "61-80", count: 45 },
    { range: "81-100", count: 22 },
];

// API endpoint to get exam attempts statistics
app.get('/api/admin/exam-attempts', (req, res) => {
    try {
        const { exam_id } = req.query;
        
        if (exam_id) {
            // Return data for specific exam
            const examAttempt = mockExamAttempts.find(e => e.exam_id === parseInt(exam_id));
            if (!examAttempt) {
                return res.status(404).json({ error: 'Exam not found' });
            }
            return res.json(examAttempt);
        }
        
        // Return all exam attempts
        return res.json({
            attempts: mockExamAttempts,
            score_distribution: mockScoreDistribution,
            total_attempts: mockExamAttempts.reduce((sum, e) => sum + e.attempts, 0),
            total_completed: mockExamAttempts.reduce((sum, e) => sum + e.completed, 0),
            overall_avg_score: Math.round(mockExamAttempts.reduce((sum, e) => sum + e.avg_score, 0) / mockExamAttempts.length)
        });
    } catch (error) {
        console.error('Exam attempts error:', error);
        res.status(500).json({ error: 'Failed to fetch exam attempts' });
    }
});

// Mock data for admin exams - 28 exams to match dashboard
const mockAdminExams = [
    ...mockTeacherExams,
    { id: 3, exam_title: "Grade 6 Science Quiz", category_id: 1, total_time: 60, password: "", is_active: true, created_at: "2024-01-25T09:00:00Z", questions_count: 25 },
    { id: 4, exam_title: "Grade 6 English Test", category_id: 1, total_time: 45, password: "", is_active: true, created_at: "2024-02-01T10:00:00Z", questions_count: 30 },
    { id: 5, exam_title: "Grade 6 Amharic Exam", category_id: 1, total_time: 45, password: "", is_active: true, created_at: "2024-02-05T11:00:00Z", questions_count: 25 },
    { id: 6, exam_title: "Grade 8 Mathematics Midterm", category_id: 2, total_time: 90, password: "", is_active: true, created_at: "2024-02-10T09:00:00Z", questions_count: 40 },
    { id: 7, exam_title: "Grade 8 Chemistry Quiz", category_id: 2, total_time: 60, password: "", is_active: true, created_at: "2024-02-15T14:00:00Z", questions_count: 30 },
    { id: 8, exam_title: "Grade 8 Biology Test", category_id: 2, total_time: 60, password: "", is_active: true, created_at: "2024-02-20T10:00:00Z", questions_count: 35 },
    { id: 9, exam_title: "Grade 12 Mathematics Final", category_id: 3, total_time: 180, password: "math12", is_active: true, created_at: "2024-03-01T08:00:00Z", questions_count: 60 },
    { id: 10, exam_title: "Grade 12 Physics Final", category_id: 3, total_time: 150, password: "phys12", is_active: true, created_at: "2024-03-05T09:00:00Z", questions_count: 50 },
    { id: 11, exam_title: "Grade 12 Chemistry Final", category_id: 3, total_time: 150, password: "chem12", is_active: true, created_at: "2024-03-10T10:00:00Z", questions_count: 50 },
    { id: 12, exam_title: "Grade 12 Biology Final", category_id: 3, total_time: 120, password: "bio12", is_active: true, created_at: "2024-03-15T11:00:00Z", questions_count: 45 },
    { id: 13, exam_title: "Grade 12 English Final", category_id: 3, total_time: 90, password: "", is_active: true, created_at: "2024-03-20T09:00:00Z", questions_count: 40 },
    { id: 14, exam_title: "Coc Exam Preparation", category_id: 4, total_time: 120, password: "coc123", is_active: true, created_at: "2024-03-25T08:00:00Z", questions_count: 50 },
    { id: 15, exam_title: "Coc Mathematics Test", category_id: 4, total_time: 90, password: "", is_active: true, created_at: "2024-04-01T10:00:00Z", questions_count: 40 },
    { id: 16, exam_title: "Exit Exam Grade 10", category_id: 5, total_time: 180, password: "exit10", is_active: true, created_at: "2024-04-05T07:00:00Z", questions_count: 60 },
    { id: 17, exam_title: "Exit Exam Grade 12", category_id: 5, total_time: 200, password: "exit12", is_active: true, created_at: "2024-04-10T08:00:00Z", questions_count: 70 },
    { id: 18, exam_title: "GAT General Test", category_id: 6, total_time: 120, password: "gat123", is_active: true, created_at: "2024-04-15T09:00:00Z", questions_count: 50 },
    { id: 19, exam_title: "GAT Technical Test", category_id: 6, total_time: 90, password: "", is_active: true, created_at: "2024-04-20T10:00:00Z", questions_count: 40 },
    { id: 20, exam_title: "Job Exam Numerical", category_id: 7, total_time: 60, password: "job123", is_active: true, created_at: "2024-04-25T11:00:00Z", questions_count: 30 },
    { id: 21, exam_title: "Job Exam Verbal", category_id: 7, total_time: 60, password: "", is_active: true, created_at: "2024-05-01T09:00:00Z", questions_count: 30 },
    { id: 22, exam_title: "Job Exam Analytical", category_id: 7, total_time: 45, password: "", is_active: true, created_at: "2024-05-05T10:00:00Z", questions_count: 25 },
    { id: 23, exam_title: "Practice Math Grade 6", category_id: 1, total_time: 30, password: "", is_active: true, created_at: "2024-05-10T11:00:00Z", questions_count: 20 },
    { id: 24, exam_title: "Practice Science Grade 8", category_id: 2, total_time: 30, password: "", is_active: true, created_at: "2024-05-15T09:00:00Z", questions_count: 20 },
    { id: 25, exam_title: "Mock Exam Grade 12 - Set A", category_id: 3, total_time: 180, password: "", is_active: true, created_at: "2024-05-20T08:00:00Z", questions_count: 60 },
    { id: 26, exam_title: "Mock Exam Grade 12 - Set B", category_id: 3, total_time: 180, password: "", is_active: true, created_at: "2024-05-25T09:00:00Z", questions_count: 60 },
    { id: 27, exam_title: "Quiz - Mathematics Basics", category_id: 7, total_time: 20, password: "", is_active: true, created_at: "2024-06-01T10:00:00Z", questions_count: 15 },
    { id: 28, exam_title: "Quiz - General Knowledge", category_id: 7, total_time: 20, password: "", is_active: true, created_at: "2024-06-05T11:00:00Z", questions_count: 15 },
];

const mockAllCategories = [
    ...mockTeacherCategories,
    { id: 8, name: "Practice Quiz", category_name: "Practice Quiz", is_active: true },
    { id: 9, name: "Mock Test", category_name: "Mock Test", is_active: true }
];

let nextAdminExamId = 4;
let nextExamId = 3;

// GET /api/admin/exams - Get all exams (admin)
app.get('/api/admin/exams', (req, res) => {
    try {
        const { page = 1, per_page = 15 } = req.query;
        const pageNum = parseInt(page);
        const perPage = parseInt(per_page);
        
        const startIndex = (pageNum - 1) * perPage;
        const endIndex = startIndex + perPage;
        
        const paginatedExams = mockAdminExams.slice(startIndex, endIndex);
        
        return res.json({
            data: paginatedExams,
            current_page: pageNum,
            total: mockAdminExams.length,
            per_page: perPage,
            last_page: Math.ceil(mockAdminExams.length / perPage)
        });
    } catch (error) {
        console.error('Admin exams error:', error);
        res.status(500).json({ error: 'Failed to fetch exams' });
    }
});

// POST /api/admin/exams - Create new exam (admin - any category allowed)
app.post('/api/admin/exams', (req, res) => {
    try {
        const { exam_title, category_id, total_time, password, is_active } = req.body;
        const questions = Array.isArray(req.body?.questions) ? req.body.questions : [];
        
        // Validation
        if (!exam_title || !category_id || !total_time) {
            return res.status(400).json({ error: 'Missing required fields: exam_title, category_id, total_time' });
        }
        
        // Verify category exists
        const category = mockAllCategories.find(c => c.id === parseInt(category_id));
        if (!category) {
            return res.status(400).json({ error: 'Invalid category' });
        }
        
        // Password is only required for Real Exam
        if (category.name.toLowerCase() === "real exam" && (!password || password.trim() === '')) {
            return res.status(400).json({ error: 'Password is required for Real Exam' });
        }
        
        // Create new exam
        const newExam = {
            id: nextAdminExamId++,
            exam_title,
            category_id: parseInt(category_id),
            total_time: parseInt(total_time),
            password: password || "",
            is_active: is_active !== undefined ? is_active : true,
            created_at: new Date().toISOString(),
            questions_count: questions.length
        };
        
        mockAdminExams.push(newExam);
        
        console.log('Created new admin exam:', newExam);
        
        return res.status(201).json(newExam);
    } catch (error) {
        console.error('Admin exam creation error:', error);
        res.status(500).json({ error: 'Failed to create exam' });
    }
});

// GET /api/admin/categories - Get all categories (admin)
app.get('/api/admin/categories', (req, res) => {
    try {
        return res.json(mockAllCategories);
    } catch (error) {
        console.error('Admin categories error:', error);
        res.status(500).json({ error: 'Failed to fetch categories' });
    }
});

// ============ TEACHER API ENDPOINTS ============

// GET /api/teacher/dashboard - Get teacher dashboard data
app.get('/api/teacher/dashboard', (req, res) => {
    try {
        const dashboardData = {
            total_exams: mockTeacherExams.length,
            active_exams: mockTeacherExams.filter(e => e.is_active).length,
            total_students: 45,
            recent_exams: mockTeacherExams.slice(0, 3),
            upcoming_exams: mockTeacherExams.filter(e => e.is_active).slice(0, 2)
        };
        return res.json(dashboardData);
    } catch (error) {
        console.error('Teacher dashboard error:', error);
        res.status(500).json({ error: 'Failed to fetch dashboard data' });
    }
});

// GET /api/teacher/categories - Get categories available for teachers
app.get('/api/teacher/categories', (req, res) => proxyToLaravel(req, res, '/categories'));

// GET /api/teacher/exams - Get teacher's exams with pagination
app.get('/api/teacher/exams', (req, res) => {
    try {
        const { page = 1, per_page = 15 } = req.query;
        const pageNum = parseInt(page);
        const perPage = parseInt(per_page);
        
        const startIndex = (pageNum - 1) * perPage;
        const endIndex = startIndex + perPage;
        
        const paginatedExams = mockTeacherExams.slice(startIndex, endIndex);
        
        return res.json({
            data: paginatedExams,
            current_page: pageNum,
            total: mockTeacherExams.length,
            per_page: perPage,
            last_page: Math.ceil(mockTeacherExams.length / perPage)
        });
    } catch (error) {
        console.error('Teacher exams error:', error);
        res.status(500).json({ error: 'Failed to fetch exams' });
    }
});

// GET /api/teacher/exams/:id - Get specific exam
app.get('/api/teacher/exams/:id', (req, res) => {
    try {
        const exam = mockTeacherExams.find(e => e.id === parseInt(req.params.id));
        if (!exam) {
            return res.status(404).json({ error: 'Exam not found' });
        }
        return res.json(exam);
    } catch (error) {
        console.error('Teacher exam detail error:', error);
        res.status(500).json({ error: 'Failed to fetch exam' });
    }
});

// GET /api/teacher/exams/:id/questions - Get exam questions with analytics
app.get('/api/teacher/exams/:id/questions', (req, res) => {
    try {
        const examId = parseInt(req.params.id);
        const exam = mockTeacherExams.find(e => e.id === examId);
        if (!exam) {
            return res.status(404).json({ error: 'Exam not found' });
        }
        
        // Return mock questions for this exam
        const mockQuestions = [
            {
                id: 1,
                exam_question_id: 1,
                question_text: "What is 2 + 2?",
                question_type: "multiple_choice",
                points: 10,
                order: 1,
                topic: "Mathematics Basics",
                analytics: {
                    total_attempts: 45,
                    correct_answers: 40,
                    wrong_answers: 3,
                    skipped_answers: 2,
                    difficulty_index: 0.89,
                    difficulty_classification: "easy"
                }
            },
            {
                id: 2,
                exam_question_id: 2,
                question_text: "Solve for x: 3x + 5 = 20",
                question_type: "multiple_choice",
                points: 15,
                order: 2,
                topic: "Mathematics Basics",
                analytics: {
                    total_attempts: 45,
                    correct_answers: 35,
                    wrong_answers: 8,
                    skipped_answers: 2,
                    difficulty_index: 0.78,
                    difficulty_classification: "medium"
                }
            }
        ];
        
        return res.json({
            exam: exam,
            questions: mockQuestions,
            total_questions: mockQuestions.length
        });
    } catch (error) {
        console.error('Teacher exam questions error:', error);
        res.status(500).json({ error: 'Failed to fetch exam questions' });
    }
});

// GET /api/teacher/exams/:id/analytics - Get exam question analytics
app.get('/api/teacher/exams/:id/analytics', (req, res) => {
    try {
        const examId = parseInt(req.params.id);
        const exam = mockTeacherExams.find(e => e.id === examId);
        if (!exam) {
            return res.status(404).json({ error: 'Exam not found' });
        }
        
        // Return mock analytics
        const mockAnalytics = [
            {
                question_id: 1,
                total_attempts: 45,
                correct_answers: 40,
                wrong_answers: 3,
                skipped_answers: 2,
                difficulty_index: 0.89,
                difficulty_classification: "easy"
            },
            {
                question_id: 2,
                total_attempts: 45,
                correct_answers: 35,
                wrong_answers: 8,
                skipped_answers: 2,
                difficulty_index: 0.78,
                difficulty_classification: "medium"
            }
        ];
        
        return res.json(mockAnalytics);
    } catch (error) {
        console.error('Teacher exam analytics error:', error);
        res.status(500).json({ error: 'Failed to fetch exam analytics' });
    }
});

// POST /api/teacher/exams - Create new exam (only Real Exam allowed)
app.post('/api/teacher/exams', (req, res) => {
    try {
        const { exam_title, category_id, total_time, password, is_active } = req.body;
        const questions = Array.isArray(req.body?.questions) ? req.body.questions : [];
        
        // Validation - same as admin
        if (!exam_title || !category_id || !total_time) {
            return res.status(400).json({ error: 'Missing required fields: exam_title, category_id, total_time' });
        }
        
        // Verify category exists (using same categories as admin)
        const category = mockAllCategories.find(c => c.id === parseInt(category_id));
        if (!category) {
            return res.status(400).json({ error: 'Invalid category' });
        }
        
        // TEACHER RESTRICTION: Only allow Real Exam category
        if (category.name.toLowerCase() !== "real exam") {
            return res.status(400).json({ error: 'Teachers can only create Real Exams' });
        }
        
        // Password is required for Real Exam (same as admin)
        if (!password || password.trim() === '') {
            return res.status(400).json({ error: 'Password is required for Real Exam' });
        }
        
        // Create new exam (same logic as admin)
        const newExam = {
            id: nextExamId++,
            exam_title,
            category_id: parseInt(category_id),
            total_time: parseInt(total_time),
            password,
            is_active: is_active !== undefined ? is_active : true,
            created_at: new Date().toISOString(),
            questions_count: questions.length
        };
        
        mockTeacherExams.push(newExam);
        
        console.log('Created new teacher exam:', newExam);
        
        return res.status(201).json(newExam);
    } catch (error) {
        console.error('Teacher exam creation error:', error);
        res.status(500).json({ error: 'Failed to create exam' });
    }
});

// PUT /api/teacher/exams/:id - Update exam
app.put('/api/teacher/exams/:id', (req, res) => {
    try {
        const examIndex = mockTeacherExams.findIndex(e => e.id === parseInt(req.params.id));
        if (examIndex === -1) {
            return res.status(404).json({ error: 'Exam not found' });
        }
        
        const updatedExam = { ...mockTeacherExams[examIndex], ...req.body };
        mockTeacherExams[examIndex] = updatedExam;
        
        return res.json(updatedExam);
    } catch (error) {
        console.error('Teacher exam update error:', error);
        res.status(500).json({ error: 'Failed to update exam' });
    }
});

// DELETE /api/teacher/exams/:id - Delete exam
app.delete('/api/teacher/exams/:id', (req, res) => {
    try {
        const examIndex = mockTeacherExams.findIndex(e => e.id === parseInt(req.params.id));
        if (examIndex === -1) {
            return res.status(404).json({ error: 'Exam not found' });
        }
        
        mockTeacherExams.splice(examIndex, 1);
        return res.status(204).send();
    } catch (error) {
        console.error('Teacher exam deletion error:', error);
        res.status(500).json({ error: 'Failed to delete exam' });
    }
});

// GET /api/teacher/topics - Get topics for teachers
app.get('/api/teacher/topics', (req, res) => {
    try {
        // Return mock topics for teachers
        const topics = [
            { id: 1, topic_name: "Mathematics Basics", category_id: 1, is_active: true },
            { id: 2, topic_name: "Advanced Physics", category_id: 1, is_active: true },
            { id: 3, topic_name: "Chemistry Fundamentals", category_id: 1, is_active: true }
        ];
        return res.json(topics);
    } catch (error) {
        console.error('Teacher topics error:', error);
        res.status(500).json({ error: 'Failed to fetch topics' });
    }
});

// ============ QUESTION MANAGEMENT ============

// Mock questions data
const mockQuestions = [
    {
        id: 1,
        question_text: "What is 2 + 2?",
        question_type: "multiple_choice",
        topic_id: 1,
        topic_name: "Mathematics Basics",
        status: "approved",
        points: 10
    },
    {
        id: 2,
        question_text: "Solve for x: 3x + 5 = 20",
        question_type: "multiple_choice",
        topic_id: 1,
        topic_name: "Mathematics Basics",
        status: "approved",
        points: 15
    },
    {
        id: 3,
        question_text: "What is the derivative of x²?",
        question_type: "multiple_choice",
        topic_id: 2,
        topic_name: "Advanced Physics",
        status: "approved",
        points: 20
    }
];

// Mock exam questions mapping
const mockExamQuestions = [
    { exam_id: 1, question_id: 1, exam_question_id: 1, order: 1, points: 10 },
    { exam_id: 1, question_id: 2, exam_question_id: 2, order: 2, points: 15 },
    { exam_id: 2, question_id: 1, exam_question_id: 3, order: 1, points: 10 }
];

// GET /api/questions/topic/:topicId - Get questions by topic
app.get('/api/questions/topic/:topicId', (req, res) => {
    try {
        const topicId = parseInt(req.params.topicId);
        const questions = mockQuestions.filter(q => q.topic_id === topicId);
        return res.json(questions);
    } catch (error) {
        console.error('Questions by topic error:', error);
        res.status(500).json({ error: 'Failed to fetch questions by topic' });
    }
});

// POST /api/exam-questions/batch - Batch add questions to exam
app.post('/api/exam-questions/batch', (req, res) => {
    try {
        const { exam_id, question_ids } = req.body;
        
        if (!exam_id || !question_ids || !Array.isArray(question_ids)) {
            return res.status(400).json({ error: 'Missing required fields: exam_id, question_ids' });
        }
        
        // Mock adding questions to exam
        const addedQuestions = question_ids.map((questionId, index) => ({
            exam_id,
            question_id: questionId,
            exam_question_id: mockExamQuestions.length + index + 1,
            order: mockExamQuestions.filter(eq => eq.exam_id === exam_id).length + index + 1,
            points: 10
        }));
        
        mockExamQuestions.push(...addedQuestions);
        
        return res.json({ success: true, added_count: addedQuestions.length });
    } catch (error) {
        console.error('Batch add questions error:', error);
        res.status(500).json({ error: 'Failed to add questions to exam' });
    }
});

// DELETE /api/exam-questions/:examQuestionId - Remove question from exam
app.delete('/api/exam-questions/:examQuestionId', (req, res) => {
    try {
        const examQuestionId = parseInt(req.params.examQuestionId);
        const index = mockExamQuestions.findIndex(eq => eq.exam_question_id === examQuestionId);
        
        if (index === -1) {
            return res.status(404).json({ error: 'Exam question not found' });
        }
        
        mockExamQuestions.splice(index, 1);
        return res.status(204).send();
    } catch (error) {
        console.error('Remove exam question error:', error);
        res.status(500).json({ error: 'Failed to remove question from exam' });
    }
});

// DELETE /api/questions/:questionId - Delete question
app.delete('/api/questions/:questionId', (req, res) => {
    try {
        const questionId = parseInt(req.params.questionId);
        const index = mockQuestions.findIndex(q => q.id === questionId);
        
        if (index === -1) {
            return res.status(404).json({ error: 'Question not found' });
        }
        
        mockQuestions.splice(index, 1);
        
        // Also remove from exam questions
        const examQuestionIndices = mockExamQuestions
            .map((eq, index) => eq.question_id === questionId ? index : -1)
            .filter(index => index !== -1)
            .reverse(); // Reverse to remove from end to beginning
        
        examQuestionIndices.forEach(index => {
            mockExamQuestions.splice(index, 1);
        });
        
        return res.status(204).send();
    } catch (error) {
        console.error('Delete question error:', error);
        res.status(500).json({ error: 'Failed to delete question' });
    }
});

// GET /api/notifications/unread-count - Get unread notification count
app.get('/api/notifications/unread-count', (req, res) => {
    try {
        return res.json({ unread_count: 0 });
    } catch (error) {
        console.error('Unread count error:', error);
        res.status(500).json({ error: 'Failed to fetch unread count' });
    }
});

// PUT /api/notifications/:id/mark-as-read - Mark single notification as read
app.put('/api/notifications/:id/mark-as-read', (req, res) => {
    try {
        return res.json({ success: true, message: 'Notification marked as read' });
    } catch (error) {
        console.error('Mark as read error:', error);
        res.status(500).json({ error: 'Failed to mark notification as read' });
    }
});

// PUT /api/notifications/mark-all-as-read - Mark all notifications as read
app.put('/api/notifications/mark-all-as-read', (req, res) => {
    try {
        return res.json({ success: true, message: 'All notifications marked as read' });
    } catch (error) {
        console.error('Mark all as read error:', error);
        res.status(500).json({ error: 'Failed to mark all notifications as read' });
    }
});

// DELETE /api/notifications/:id - Delete a notification
app.delete('/api/notifications/:id', (req, res) => {
    try {
        return res.json({ success: true, message: 'Notification deleted' });
    } catch (error) {
        console.error('Delete notification error:', error);
        res.status(500).json({ error: 'Failed to delete notification' });
    }
});

// GET /api/notifications - Get notifications (mock endpoint)
app.get('/api/notifications', (req, res) => {
    try {
        const notifications = [
            {
                id: 1,
                title: "Welcome to Teacher Dashboard",
                message: "You can now create and manage exams",
                type: "info",
                read: false,
                created_at: new Date().toISOString()
            }
        ];
        return res.json(notifications);
    } catch (error) {
        console.error('Notifications error:', error);
        res.status(500).json({ error: 'Failed to fetch notifications' });
    }
});

// ============ COLLEGES API ============

let collegesData = [
    { id: 1, name: "College of Engineering", abbreviation: "COE", description: "Engineering and technology programs", departments_count: 5, created_at: "2024-01-15T00:00:00Z" },
    { id: 2, name: "College of Health Sciences", abbreviation: "CHS", description: "Medical and health science programs", departments_count: 4, created_at: "2024-01-20T00:00:00Z" },
    { id: 3, name: "College of Business", abbreviation: "COB", description: "Business and management programs", departments_count: 3, created_at: "2024-02-01T00:00:00Z" },
    { id: 4, name: "College of Education", abbreviation: "CED", description: "Teacher education and training", departments_count: 4, created_at: "2024-02-15T00:00:00Z" },
    { id: 5, name: "College of Agriculture", abbreviation: "CAG", description: "Agricultural science and research", departments_count: 3, created_at: "2024-03-01T00:00:00Z" },
    { id: 6, name: "College of Law", abbreviation: "COL", description: "Legal studies and research", departments_count: 2, created_at: "2024-03-15T00:00:00Z" },
    { id: 7, name: "College of Natural Sciences", abbreviation: "CNS", description: "Pure and applied sciences", departments_count: 6, created_at: "2024-04-01T00:00:00Z" },
    { id: 8, name: "College of Social Sciences", abbreviation: "CSS", description: "Social and behavioral sciences", departments_count: 4, created_at: "2024-04-15T00:00:00Z" },
    { id: 9, name: "College of Computing", abbreviation: "COC", description: "Computer science and IT programs", departments_count: 3, created_at: "2024-05-01T00:00:00Z" },
    { id: 10, name: "College of Arts", abbreviation: "CART", description: "Fine arts and performing arts", departments_count: 2, created_at: "2024-05-01T00:00:00Z" },
];
let nextCollegeId = 11;

app.get('/api/colleges', (req, res) => {
    try {
        return res.json({ data: collegesData, total: collegesData.length });
    } catch (error) {
        console.error('Colleges get error:', error);
        res.status(500).json({ error: 'Failed to fetch colleges' });
    }
});

app.get('/api/colleges/:id', (req, res) => {
    try {
        const college = collegesData.find(c => c.id === parseInt(req.params.id));
        if (!college) return res.status(404).json({ error: 'College not found' });
        return res.json(college);
    } catch (error) {
        console.error('College get error:', error);
        res.status(500).json({ error: 'Failed to fetch college' });
    }
});

app.post('/api/colleges', (req, res) => {
    try {
        const { name, abbreviation, description } = req.body || {};
        if (!name) return res.status(400).json({ error: 'College name is required' });
        const created = {
            id: nextCollegeId++,
            name,
            abbreviation: abbreviation || '',
            description: description || '',
            departments_count: 0,
            created_at: new Date().toISOString()
        };
        collegesData.push(created);
        return res.status(201).json(created);
    } catch (error) {
        console.error('College create error:', error);
        res.status(500).json({ error: 'Failed to create college' });
    }
});

app.put('/api/colleges/:id', (req, res) => {
    try {
        const index = collegesData.findIndex(c => c.id === parseInt(req.params.id));
        if (index === -1) return res.status(404).json({ error: 'College not found' });
        const { name, abbreviation, description } = req.body || {};
        if (name) collegesData[index].name = name;
        if (abbreviation !== undefined) collegesData[index].abbreviation = abbreviation;
        if (description !== undefined) collegesData[index].description = description;
        return res.json(collegesData[index]);
    } catch (error) {
        console.error('College update error:', error);
        res.status(500).json({ error: 'Failed to update college' });
    }
});

app.delete('/api/colleges/:id', (req, res) => {
    try {
        const index = collegesData.findIndex(c => c.id === parseInt(req.params.id));
        if (index === -1) return res.status(404).json({ error: 'College not found' });
        collegesData.splice(index, 1);
        return res.status(200).json({ message: 'College deleted' });
    } catch (error) {
        console.error('College delete error:', error);
        res.status(500).json({ error: 'Failed to delete college' });
    }
});

// ============ DEPARTMENTS API ============

let departmentsData = [
    { id: 1, name: "Civil Engineering", college_id: 1, college: { id: 1, name: "College of Engineering" }, description: "Civil and structural engineering", exams_count: 5, created_at: "2024-02-01T00:00:00Z" },
    { id: 2, name: "Electrical Engineering", college_id: 1, college: { id: 1, name: "College of Engineering" }, description: "Electrical and electronics engineering", exams_count: 4, created_at: "2024-02-05T00:00:00Z" },
    { id: 3, name: "Mechanical Engineering", college_id: 1, college: { id: 1, name: "College of Engineering" }, description: "Mechanical and manufacturing engineering", exams_count: 3, created_at: "2024-02-10T00:00:00Z" },
    { id: 4, name: "Software Engineering", college_id: 9, college: { id: 9, name: "College of Computing" }, description: "Software development and engineering", exams_count: 6, created_at: "2024-02-15T00:00:00Z" },
    { id: 5, name: "Medicine", college_id: 2, college: { id: 2, name: "College of Health Sciences" }, description: "General medicine and surgery", exams_count: 8, created_at: "2024-02-20T00:00:00Z" },
    { id: 6, name: "Nursing", college_id: 14, college: { id: 14, name: "College of Nursing" }, description: "Nursing and midwifery", exams_count: 4, created_at: "2024-03-01T00:00:00Z" },
    { id: 7, name: "Business Administration", college_id: 3, college: { id: 3, name: "College of Business" }, description: "Business management and administration", exams_count: 3, created_at: "2024-03-05T00:00:00Z" },
    { id: 8, name: "Accounting", college_id: 3, college: { id: 3, name: "College of Business" }, description: "Accounting and finance", exams_count: 2, created_at: "2024-03-10T00:00:00Z" },
    { id: 9, name: "Computer Science", college_id: 9, college: { id: 9, name: "College of Computing" }, description: "Computer science and programming", exams_count: 7, created_at: "2024-03-15T00:00:00Z" },
    { id: 10, name: "Information Technology", college_id: 9, college: { id: 9, name: "College of Computing" }, description: "IT and network administration", exams_count: 4, created_at: "2024-03-20T00:00:00Z" },
];
let nextDepartmentId = 11;

app.get('/api/departments', (req, res) => {
    try {
        return res.json({ data: departmentsData, total: departmentsData.length });
    } catch (error) {
        console.error('Departments get error:', error);
        res.status(500).json({ error: 'Failed to fetch departments' });
    }
});

app.get('/api/departments/:id', (req, res) => {
    try {
        const dept = departmentsData.find(d => d.id === parseInt(req.params.id));
        if (!dept) return res.status(404).json({ error: 'Department not found' });
        return res.json(dept);
    } catch (error) {
        console.error('Department get error:', error);
        res.status(500).json({ error: 'Failed to fetch department' });
    }
});

app.post('/api/departments', (req, res) => {
    try {
        const { name, college_id, description } = req.body || {};
        if (!name) return res.status(400).json({ error: 'Department name is required' });
        if (!college_id) return res.status(400).json({ error: 'College ID is required' });
        const parentCollege = collegesData.find(c => c.id === parseInt(college_id));
        const created = {
            id: nextDepartmentId++,
            name,
            college_id: parseInt(college_id),
            college: parentCollege ? { id: parentCollege.id, name: parentCollege.name } : { id: parseInt(college_id), name: "Unknown" },
            description: description || '',
            exams_count: 0,
            created_at: new Date().toISOString()
        };
        departmentsData.push(created);
        if (parentCollege) parentCollege.departments_count = (parentCollege.departments_count || 0) + 1;
        return res.status(201).json(created);
    } catch (error) {
        console.error('Department create error:', error);
        res.status(500).json({ error: 'Failed to create department' });
    }
});

app.put('/api/departments/:id', (req, res) => {
    try {
        const index = departmentsData.findIndex(d => d.id === parseInt(req.params.id));
        if (index === -1) return res.status(404).json({ error: 'Department not found' });
        const { name, college_id, description } = req.body || {};
        if (name) departmentsData[index].name = name;
        if (college_id) {
            departmentsData[index].college_id = parseInt(college_id);
            const parentCollege = collegesData.find(c => c.id === parseInt(college_id));
            departmentsData[index].college = parentCollege ? { id: parentCollege.id, name: parentCollege.name } : { id: parseInt(college_id), name: "Unknown" };
        }
        if (description !== undefined) departmentsData[index].description = description;
        return res.json(departmentsData[index]);
    } catch (error) {
        console.error('Department update error:', error);
        res.status(500).json({ error: 'Failed to update department' });
    }
});

app.delete('/api/departments/:id', (req, res) => {
    try {
        const index = departmentsData.findIndex(d => d.id === parseInt(req.params.id));
        if (index === -1) return res.status(404).json({ error: 'Department not found' });
        departmentsData.splice(index, 1);
        return res.status(200).json({ message: 'Department deleted' });
    } catch (error) {
        console.error('Department delete error:', error);
        res.status(500).json({ error: 'Failed to delete department' });
    }
});

app.listen(PORT, () => {
    console.log(`OFIJAN AI CORE backend running on port ${PORT}`);
});

