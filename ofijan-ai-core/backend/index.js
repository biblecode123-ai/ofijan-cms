require('dotenv').config();
const express = require('express');
const cors = require('cors');
const axios = require('axios');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3001;

// Import seeders
const { 
    scholarshipTypesSeeder, 
    scholarshipPreferencesSeeder,
    allPaymentRequests,
    paymentPlansSeeder
} = require('./seeders');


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

// ============ QUESTION TOPIC ANALYTICS API ============

// Mock topic analytics with enhanced data
const mockTopicAnalytics = [
    {
        id: 1,
        topic_name: "Algebra Basics",
        question_count: 15,
        popularity_score: 750,
        category: { id: 1, category_name: "Mathematics" },
        tags: ["algebra", "equations", "basics"],
        learning_objectives_count: 8,
        recent_activity: 3,
        exam_usage_count: 5,
        difficulty_distribution: {
            easy: 8,
            medium: 5,
            hard: 2
        },
        created_at: "2024-01-15T10:30:00Z",
        updated_at: "2024-03-20T14:22:00Z"
    },
    {
        id: 2,
        topic_name: "Calculus",
        question_count: 25,
        popularity_score: 820,
        category: { id: 1, category_name: "Mathematics" },
        tags: ["calculus", "derivatives", "integrals"],
        learning_objectives_count: 12,
        recent_activity: 7,
        exam_usage_count: 8,
        difficulty_distribution: {
            easy: 5,
            medium: 10,
            hard: 10
        },
        created_at: "2024-02-10T09:15:00Z",
        updated_at: "2024-03-18T16:45:00Z"
    },
    {
        id: 3,
        topic_name: "English Grammar",
        question_count: 30,
        popularity_score: 680,
        category: { id: 2, category_name: "Language Arts" },
        tags: ["grammar", "writing", "rules"],
        learning_objectives_count: 10,
        recent_activity: 4,
        exam_usage_count: 6,
        difficulty_distribution: {
            easy: 20,
            medium: 8,
            hard: 2
        },
        created_at: "2024-01-20T11:00:00Z",
        updated_at: "2024-03-15T10:30:00Z"
    },
    {
        id: 4,
        topic_name: "Physics Fundamentals",
        question_count: 20,
        popularity_score: 590,
        category: { id: 3, category_name: "Science" },
        tags: ["physics", "mechanics", "basics"],
        learning_objectives_count: 9,
        recent_activity: 2,
        exam_usage_count: 3,
        difficulty_distribution: {
            easy: 12,
            medium: 6,
            hard: 2
        },
        created_at: "2024-02-15T08:45:00Z",
        updated_at: "2024-03-10T12:20:00Z"
    },
    {
        id: 5,
        topic_name: "Web Development",
        question_count: 18,
        popularity_score: 450,
        category: { id: 4, category_name: "Technology" },
        tags: ["html", "css", "javascript", "react"],
        learning_objectives_count: 7,
        recent_activity: 1,
        exam_usage_count: 2,
        difficulty_distribution: {
            easy: 10,
            medium: 6,
            hard: 2
        },
        created_at: "2024-03-01T14:30:00Z",
        updated_at: "2024-03-25T09:15:00Z"
    }
];

// Mock questions for topics with enhanced data
const mockTopicQuestions = {
    1: [
        {
            id: 1,
            question_text: "What is the derivative of x^2?",
            question_type: "multiple_choice",
            topic_id: 1,
            status: "approved",
            difficulty: "medium",
            points: 10,
            exam_id: 101,
            exam: { id: 101, exam_title: "Algebra Basics Quiz", category_id: 1 },
            topic: { id: 1, topic_name: "Algebra Basics" },
            creator_id: 1,
            created_at: "2024-01-15T10:30:00Z",
            updated_at: "2024-03-20T14:22:00Z"
        },
        {
            id: 2,
            question_text: "Solve for x: 2x + 5 = 15",
            question_type: "multiple_choice",
            topic_id: 1,
            status: "approved",
            difficulty: "easy",
            points: 5,
            exam_id: 102,
            exam: { id: 102, exam_title: "Calculus Test", category_id: 1 },
            topic: { id: 1, topic_name: "Algebra Basics" },
            creator_id: 1,
            created_at: "2024-01-16T12:45:00Z",
            updated_at: "2024-03-18T09:30:00Z"
        }
    ],
    2: [
        {
            id: 3,
            question_text: "What is a noun?",
            question_type: "multiple_choice",
            topic_id: 2,
            status: "approved",
            difficulty: "easy",
            points: 5,
            exam_id: 201,
            exam: { id: 201, exam_title: "English Grammar Basics", category_id: 2 },
            topic: { id: 2, topic_name: "Calculus" },
            creator_id: 2,
            created_at: "2024-02-10T09:15:00Z",
            updated_at: "2024-03-15T10:30:00Z"
        },
        {
            id: 4,
            question_text: "What is Newton's first law?",
            question_type: "multiple_choice",
            topic_id: 3,
            status: "pending",
            difficulty: "medium",
            points: 10,
            exam_id: null,
            exam: null,
            topic: { id: 3, topic_name: "Physics Fundamentals" },
            creator_id: 3,
            created_at: "2024-02-15T08:45:00Z",
            updated_at: "2024-03-10T12:20:00Z"
        }
    ],
    3: [
        {
            id: 5,
            question_text: "What does HTML stand for?",
            question_type: "multiple_choice",
            topic_id: 4,
            status: "approved",
            difficulty: "easy",
            points: 5,
            exam_id: 301,
            exam: { id: 301, exam_title: "Web Development Quiz", category_id: 4 },
            topic: { id: 4, topic_name: "Web Development" },
            creator_id: 4,
            created_at: "2024-03-01T14:30:00Z",
            updated_at: "2024-03-25T09:15:00Z"
        }
    ]
};

// Mock exam categories
const mockExamCategories = [
    { id: 1, category_name: "Mathematics", is_active: true },
    { id: 2, category_name: "Science", is_active: true },
    { id: 3, category_name: "History", is_active: true }
];

/**
 * Get all exam categories
 * GET /api/exam-categories
 */
app.get('/api/exam-categories', async (req, res) => {
    try {
        console.log('[Exam Categories] Request received');
        
        return res.json({
            success: true,
            data: mockExamCategories
        });
        
    } catch (error) {
        console.error('[Exam Categories] Error:', error);
        res.status(500).json({ 
            error: 'Failed to fetch exam categories',
            message: error.message 
        });
    }
});

/**
 * Get questions grouped by topic with analytics
 * GET /api/admin/questions/by-topic-analytics
 */
app.get('/api/admin/questions/by-topic-analytics', async (req, res) => {
    try {
        const { limit = 10, include_inactive = 'false' } = req.query;
        const limitNum = parseInt(limit);
        const includeInactive = include_inactive === 'true';
        
        console.log(`[Topic Analytics] Request received with limit: ${limitNum}, include_inactive: ${includeInactive}`);
        
        // Filter based on include_inactive flag (mock logic)
        let filteredData = mockTopicAnalytics;
        if (!includeInactive) {
            // In a real implementation, you'd filter based on topic.is_active
            filteredData = mockTopicAnalytics.filter(topic => topic.question_count > 0);
        }
        
        // Sort by popularity score (descending) and limit
        const sortedData = filteredData
            .sort((a, b) => b.popularity_score - a.popularity_score)
            .slice(0, limitNum);
        
        console.log(`[Topic Analytics] Returning ${sortedData.length} topics`);
        
        return res.json({
            success: true,
            data: sortedData,
            total: filteredData.length
        });
        
    } catch (error) {
        console.error('[Topic Analytics] Error:', error);
        res.status(500).json({ 
            error: 'Failed to fetch topic analytics',
            message: error.message 
        });
    }
});

/**
 * Get questions for a specific topic
 * GET /api/admin/questions/topic/:topicId
 */
app.get('/api/admin/questions/topic/:topicId', async (req, res) => {
    try {
        const { topicId } = req.params;
        const { 
            page = 1, 
            per_page = 20, 
            include_unapproved = 'false',
            sort_by = 'created_at',
            sort_order = 'desc'
        } = req.query;
        
        const pageNum = parseInt(page);
        const perPageNum = parseInt(per_page);
        const includeUnapproved = include_unapproved === 'true';
        
        console.log(`[Topic Questions] Request for topic ${topicId}, page: ${pageNum}, per_page: ${perPageNum}`);
        
        // Get questions for the topic (mock data)
        const topicQuestions = mockTopicQuestions[topicId] || [];
        
        // Filter based on include_unapproved
        let filteredQuestions = topicQuestions;
        if (!includeUnapproved) {
            filteredQuestions = topicQuestions.filter(q => q.status === 'approved');
        }
        
        // Sort questions
        const sortedQuestions = filteredQuestions.sort((a, b) => {
            let aValue = a[sort_by];
            let bValue = b[sort_by];
            
            // Handle date sorting
            if (sort_by === 'created_at' || sort_by === 'updated_at') {
                aValue = new Date(aValue);
                bValue = new Date(bValue);
            }
            
            if (sort_order === 'asc') {
                return aValue > bValue ? 1 : -1;
            } else {
                return aValue < bValue ? 1 : -1;
            }
        });
        
        // Pagination
        const startIndex = (pageNum - 1) * perPageNum;
        const endIndex = startIndex + perPageNum;
        const paginatedQuestions = sortedQuestions.slice(startIndex, endIndex);
        
        const response = {
            success: true,
            data: paginatedQuestions,
            pagination: {
                current_page: pageNum,
                per_page: perPageNum,
                total: sortedQuestions.length,
                total_pages: Math.ceil(sortedQuestions.length / perPageNum),
                has_next: endIndex < sortedQuestions.length,
                has_prev: pageNum > 1
            }
        };
        
        console.log(`[Topic Questions] Returning ${paginatedQuestions.length} questions for topic ${topicId}`);
        
        return res.json(response);
        
    } catch (error) {
        console.error('[Topic Questions] Error:', error);
        res.status(500).json({ 
            error: 'Failed to fetch topic questions',
            message: error.message 
        });
    }
});

/**
 * Create exam from topic
 * POST /api/admin/topics/:topicId/create-exam
 */
app.post('/api/admin/topics/:topicId/create-exam', async (req, res) => {
    try {
        const { topicId } = req.params;
        const examData = req.body;
        
        console.log(`[Create Exam from Topic] Request for topic ${topicId}:`, examData);
        
        // Validate required fields
        const requiredFields = ['exam_title', 'category_id', 'exam_type', 'total_time'];
        const missingFields = requiredFields.filter(field => !examData[field]);
        
        if (missingFields.length > 0) {
            return res.status(400).json({
                error: 'Missing required fields',
                missing_fields: missingFields
            });
        }
        
        // Get topic information
        const topic = mockTopicAnalytics.find(t => t.id === parseInt(topicId));
        if (!topic) {
            return res.status(404).json({
                error: 'Topic not found'
            });
        }
        
        // Get topic questions
        const topicQuestions = mockTopicQuestions[topicId] || [];
        const approvedQuestions = topicQuestions.filter(q => q.status === 'approved');
        
        if (approvedQuestions.length === 0) {
            return res.status(400).json({
                error: 'No approved questions found for this topic'
            });
        }
        
        // Determine which questions to include
        let selectedQuestions = approvedQuestions;
        if (!examData.use_all_questions && examData.question_count) {
            const count = Math.min(examData.question_count, approvedQuestions.length);
            if (examData.randomize_questions) {
                // Random selection
                selectedQuestions = approvedQuestions
                    .sort(() => Math.random() - 0.5)
                    .slice(0, count);
            } else {
                // Take first N questions
                selectedQuestions = approvedQuestions.slice(0, count);
            }
        }
        
        // Mock exam creation
        const newExam = {
            id: Math.floor(Math.random() * 1000) + 100,
            exam_title: examData.exam_title,
            category_id: examData.category_id,
            exam_type: examData.exam_type,
            total_time: examData.total_time,
            points_per_question: examData.points_per_question || 10,
            is_active: examData.is_active !== false,
            creator_id: 1, // Mock creator
            topic_id: parseInt(topicId),
            question_count: selectedQuestions.length,
            created_at: new Date().toISOString(),
            exam_questions: selectedQuestions.map((q, index) => ({
                question_id: q.id,
                order_number: index + 1,
                points: examData.points_per_question || 10
            }))
        };
        
        console.log(`[Create Exam from Topic] Successfully created exam with ${selectedQuestions.length} questions`);
        
        return res.status(201).json({
            success: true,
            message: 'Exam created successfully from topic',
            data: newExam
        });
        
    } catch (error) {
        console.error('[Create Exam from Topic] Error:', error);
        res.status(500).json({ 
            error: 'Failed to create exam from topic',
            message: error.message 
        });
    }
});

// Blog API endpoints

// Mock data for blog posts
let mockPosts = [
    {
        id: 1,
        title: "Latest Sports News: Championship Finals",
        slug: "latest-sports-news-championship-finals",
        content: "The championship finals are here with exciting matches and unexpected outcomes...",
        excerpt: "Complete coverage of the championship finals",
        featured_image: "https://example.com/sports-image.jpg",
        category_id: 1,
        author_id: 1,
        status: "published",
        published_at: "2024-01-15T10:30:00Z",
        is_featured: true,
        metadata: {},
        created_at: "2024-01-15T10:30:00Z",
        updated_at: "2024-01-15T10:30:00Z",
        read_time: 5,
        view_count: 150,
        comment_count: 12
    },
    {
        id: 2,
        title: "Remote Tech Jobs Available Now",
        slug: "remote-tech-jobs-available-now",
        content: "We are looking for talented developers for remote positions...",
        excerpt: "Exciting remote job opportunities in tech",
        featured_image: "https://example.com/job-image.jpg",
        category_id: 3,
        author_id: 1,
        status: "published",
        published_at: "2024-01-20T14:30:00Z",
        is_featured: false,
        metadata: {},
        created_at: "2024-01-20T14:30:00Z",
        updated_at: "2024-01-20T14:30:00Z",
        read_time: 3,
        view_count: 300,
        comment_count: 25
    },
    {
        id: 3,
        title: "Healthy Living Tips for Busy Professionals",
        slug: "healthy-living-tips-busy-professionals",
        content: "Maintaining good health while managing a busy career...",
        excerpt: "Essential health tips for working professionals",
        featured_image: "https://example.com/health-image.jpg",
        category_id: 2,
        author_id: 2,
        status: "published",
        published_at: "2024-01-25T09:15:00Z",
        is_featured: false,
        metadata: {},
        created_at: "2024-01-25T09:15:00Z",
        updated_at: "2024-01-25T09:15:00Z",
        read_time: 4,
        view_count: 200,
        comment_count: 18
    },
    {
        id: 4,
        title: "Web Development Best Practices 2024",
        slug: "web-development-best-practices-2024",
        content: "Latest best practices for modern web development...",
        excerpt: "Stay updated with current web development standards",
        featured_image: "https://example.com/tech-image.jpg",
        category_id: 4,
        author_id: 1,
        status: "published",
        published_at: "2024-02-01T11:30:00Z",
        is_featured: true,
        metadata: {},
        created_at: "2024-02-01T11:30:00Z",
        updated_at: "2024-02-01T11:30:00Z",
        read_time: 7,
        view_count: 450,
        comment_count: 32
    }
];

// Mock authors
const mockAuthors = [
    { id: 1, name: "John Doe", email: "john@example.com", avatar: "https://example.com/avatar.jpg", bio: "Content creator and educator" },
    { id: 2, name: "Jane Smith", email: "jane@example.com", avatar: "https://example.com/avatar2.jpg", bio: "Tech writer and blogger" }
];

// Mock tags
const mockTags = [
    { id: 1, name: "Education", slug: "education" },
    { id: 2, name: "Technology", slug: "technology" },
    { id: 3, name: "Mathematics", slug: "mathematics" }
];

// Validate metadata based on category
function validateMetadata(categoryId, metadata) {
    // Hardcoded category definitions matching the frontend
    const categories = [
        { id: 1, name: "Academics" },
        { id: 2, name: "English Language" },
        { id: 3, name: "Exit Exam Tips" },
        { id: 4, name: "Grade 12 Study Materials" },
        { id: 5, name: "Healthy" },
        { id: 6, name: "Jobs" },
        { id: 7, name: "Mathematics" },
        { id: 8, name: "News" },
        { id: 9, name: "Past Exam Questions" },
        { id: 10, name: "Scholarship Opportunities" },
        { id: 11, name: "Science" },
        { id: 12, name: "Science Subjects" },
        { id: 13, name: "Sport" },
        { id: 14, name: "Tech Tips" },
        { id: 15, name: "University Entrance Preparation" }
    ];
    
    const category = categories.find(cat => cat.id === categoryId);
    if (!category) return { valid: true, errors: [] };
    
    const errors = [];
    
    // Basic validation for required fields based on category
    switch (category.name) {
        case "Academics":
            if (!metadata.subject_area) errors.push("Subject area is required");
            if (!metadata.grade_level) errors.push("Grade level is required");
            break;
        case "Jobs":
            if (!metadata.location) errors.push("Location is required");
            if (!metadata.department) errors.push("Department is required");
            break;
        case "Scholarship Opportunities":
            if (!metadata.scholarship_type) errors.push("Scholarship type is required");
            if (!metadata.amount) errors.push("Amount is required");
            break;
        case "English Language":
            if (!metadata.language_skill) errors.push("Language skill is required");
            if (!metadata.proficiency_level) errors.push("Proficiency level is required");
            break;
        case "Exit Exam Tips":
            if (!metadata.exam_type) errors.push("Exam type is required");
            break;
        case "Grade 12 Study Materials":
            if (!metadata.subject) errors.push("Subject is required");
            if (!metadata.material_type) errors.push("Material type is required");
            break;
        case "Mathematics":
            if (!metadata.math_topic) errors.push("Math topic is required");
            break;
        case "News":
            if (!metadata.news_category) errors.push("News category is required");
            break;
        case "Past Exam Questions":
            if (!metadata.exam_year) errors.push("Exam year is required");
            if (!metadata.subject) errors.push("Subject is required");
            break;
        case "Science":
            if (!metadata.science_branch) errors.push("Science branch is required");
            break;
        case "Science Subjects":
            if (!metadata.subject) errors.push("Subject is required");
            break;
        case "Sport":
            if (!metadata.sport_type) errors.push("Sport type is required");
            break;
        case "Tech Tips":
            if (!metadata.tech_category) errors.push("Tech category is required");
            break;
        case "University Entrance Preparation":
            if (!metadata.university_type) errors.push("University type is required");
            break;
    }
    
    return { valid: errors.length === 0, errors };
}

// GET /api/posts - Get all posts
app.get('/api/posts', (req, res) => {
    try {
        const { page = 1, per_page = 10, status, category_id, search } = req.query;
        
        const categories = [
            { id: 1, name: "Sport", slug: "sport", description: "Sports content and news" },
            { id: 2, name: "Healthy", slug: "healthy", description: "Health and wellness content" },
            { id: 3, name: "Jobs", slug: "jobs", description: "Job postings and career opportunities" },
            { id: 4, name: "Tech Tips", slug: "tech-tips", description: "Technology tips and tutorials" }
        ];
        
        let filteredPosts = mockPosts;
        
        // Filter by status
        if (status) {
            filteredPosts = filteredPosts.filter(post => post.status === status);
        }
        
        // Filter by category
        if (category_id) {
            filteredPosts = filteredPosts.filter(post => post.category_id == category_id);
        }
        
        // Search functionality
        if (search) {
            filteredPosts = filteredPosts.filter(post => 
                post.title.toLowerCase().includes(search.toLowerCase()) ||
                post.content.toLowerCase().includes(search.toLowerCase()) ||
                post.excerpt?.toLowerCase().includes(search.toLowerCase())
            );
        }
        
        // Add category and author info
        const postsWithRelations = filteredPosts.map(post => ({
            ...post,
            category: categories.find(cat => cat.id === post.category_id),
            author: mockAuthors.find(author => author.id === post.author_id),
            tags: mockTags.slice(0, 2) // Mock some tags
        }));
        
        // Pagination
        const startIndex = (page - 1) * per_page;
        const endIndex = startIndex + parseInt(per_page);
        const paginatedPosts = postsWithRelations.slice(startIndex, endIndex);
        
        return res.json({
            data: paginatedPosts,
            pagination: {
                current_page: parseInt(page),
                per_page: parseInt(per_page),
                total: postsWithRelations.length,
                total_pages: Math.ceil(postsWithRelations.length / per_page)
            }
        });
        
    } catch (error) {
        console.error('[GET Posts] Error:', error);
        res.status(500).json({ error: 'Failed to fetch posts' });
    }
});

// GET /api/posts/:id - Get single post
app.get('/api/posts/:id', (req, res) => {
    try {
        const categories = [
            { id: 1, name: "Academics", slug: "academics", description: "Academic content and educational materials" },
            { id: 2, name: "English Language", slug: "english-language", description: "English language learning and improvement" },
            { id: 3, name: "Exit Exam Tips", slug: "exit-exam-tips", description: "Tips and strategies for exit exams" },
            { id: 4, name: "Grade 12 Study Materials", slug: "grade-12-study-materials", description: "Study materials for grade 12 students" },
            { id: 5, name: "Healthy", slug: "healthy", description: "Health and wellness content" },
            { id: 6, name: "Jobs", slug: "jobs", description: "Job postings and career opportunities" },
            { id: 7, name: "Mathematics", slug: "mathematics", description: "Mathematics content and problems" },
            { id: 8, name: "News", slug: "news", description: "News and current events" },
            { id: 9, name: "Past Exam Questions", slug: "past-exam-questions", description: "Previous exam questions and answers" },
            { id: 10, name: "Scholarship Opportunities", slug: "scholarship-opportunities", description: "Scholarship information and applications" },
            { id: 11, name: "Science", slug: "science", description: "Science content and discoveries" },
            { id: 12, name: "Science Subjects", slug: "science-subjects", description: "Science subject materials" },
            { id: 13, name: "Sport", slug: "sport", description: "Sports content and news" },
            { id: 14, name: "Tech Tips", slug: "tech-tips", description: "Technology tips and tutorials" },
            { id: 15, name: "University Entrance Preparation", slug: "university-entrance-preparation", description: "University entrance exam preparation" }
        ];
        
        const post = mockPosts.find(p => p.id == req.params.id);
        
        if (!post) {
            return res.status(404).json({ error: 'Post not found' });
        }
        
        // Add relations
        const postWithRelations = {
            ...post,
            category: categories.find(cat => cat.id === post.category_id),
            author: mockAuthors.find(author => author.id === post.author_id),
            tags: mockTags.slice(0, 2)
        };
        
        return res.json(postWithRelations);
        
    } catch (error) {
        console.error('[GET Post] Error:', error);
        res.status(500).json({ error: 'Failed to fetch post' });
    }
});

// POST /api/posts - Create new post
app.post('/api/posts', (req, res) => {
    try {
        const postData = req.body;
        
        // Validate required fields
        const requiredFields = ['title', 'content', 'category_id', 'author_id'];
        const missingFields = requiredFields.filter(field => !postData[field]);
        
        if (missingFields.length > 0) {
            return res.status(400).json({ 
                error: 'Missing required fields', 
                missing_fields: missingFields 
            });
        }
        
        // Validate metadata if provided
        if (postData.metadata) {
            const validation = validateMetadata(postData.category_id, postData.metadata);
            if (!validation.valid) {
                return res.status(400).json({ 
                    error: 'Invalid metadata', 
                    errors: validation.errors 
                });
            }
        }
        
        // Create slug from title
        const slug = postData.title.toLowerCase()
            .replace(/[^a-z0-9\s-]/g, '')
            .replace(/\s+/g, '-')
            .replace(/-+/g, '-')
            .trim('-');
        
        const newPost = {
            id: Math.max(...mockPosts.map(p => p.id)) + 1,
            title: postData.title,
            slug: slug,
            content: postData.content,
            excerpt: postData.excerpt || '',
            featured_image: postData.featured_image || '',
            category_id: postData.category_id,
            author_id: postData.author_id,
            status: postData.status || 'draft',
            published_at: postData.status === 'published' ? new Date().toISOString() : null,
            is_featured: postData.is_featured || false,
            references: postData.references || '',
            metadata: postData.metadata || {},
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            read_time: Math.ceil(postData.content.length / 1000), // Rough estimate
            view_count: 0,
            comment_count: 0
        };
        
        mockPosts.push(newPost);
        
        console.log('[Create Post] Successfully created post:', newPost.title);
        
        return res.status(201).json({
            success: true,
            message: 'Post created successfully',
            data: newPost
        });
        
    } catch (error) {
        console.error('[Create Post] Error:', error);
        res.status(500).json({ error: 'Failed to create post' });
    }
});

// PUT /api/posts/:id - Update post
app.put('/api/posts/:id', (req, res) => {
    try {
        const postId = parseInt(req.params.id);
        const postIndex = mockPosts.findIndex(p => p.id === postId);
        
        if (postIndex === -1) {
            return res.status(404).json({ error: 'Post not found' });
        }
        
        const updateData = req.body;
        
        // Validate metadata if provided
        if (updateData.metadata) {
            const categoryId = updateData.category_id || mockPosts[postIndex].category_id;
            const validation = validateMetadata(categoryId, updateData.metadata);
            if (!validation.valid) {
                return res.status(400).json({ 
                    error: 'Invalid metadata', 
                    errors: validation.errors 
                });
            }
        }
        
        // Update post
        const updatedPost = {
            ...mockPosts[postIndex],
            ...updateData,
            updated_at: new Date().toISOString()
        };
        
        mockPosts[postIndex] = updatedPost;
        
        console.log('[Update Post] Successfully updated post:', updatedPost.title);
        
        return res.json({
            success: true,
            message: 'Post updated successfully',
            data: updatedPost
        });
        
    } catch (error) {
        console.error('[Update Post] Error:', error);
        res.status(500).json({ error: 'Failed to update post' });
    }
});

// DELETE /api/posts/:id - Delete post
app.delete('/api/posts/:id', (req, res) => {
    try {
        const postId = parseInt(req.params.id);
        const postIndex = mockPosts.findIndex(p => p.id === postId);
        
        if (postIndex === -1) {
            return res.status(404).json({ error: 'Post not found' });
        }
        
        const deletedPost = mockPosts.splice(postIndex, 1)[0];
        
        console.log('[Delete Post] Successfully deleted post:', deletedPost.title);
        
        return res.json({
            success: true,
            message: 'Post deleted successfully'
        });
        
    } catch (error) {
        console.error('[Delete Post] Error:', error);
        res.status(500).json({ error: 'Failed to delete post' });
    }
});

// GET /api/categories - Get all categories
app.get('/api/categories', (req, res) => {
    try {
        const categories = [
            { id: 1, name: "Sport", slug: "sport", description: "Sports content and news" },
            { id: 2, name: "Healthy", slug: "healthy", description: "Health and wellness content" },
            { id: 3, name: "Jobs", slug: "jobs", description: "Job postings and career opportunities" },
            { id: 4, name: "Tech Tips", slug: "tech-tips", description: "Technology tips and tutorials" }
        ];
        return res.json(categories);
    } catch (error) {
        console.error('[GET Categories] Error:', error);
        res.status(500).json({ error: 'Failed to fetch categories' });
    }
});

// GET /api/categories/:id - Get single category
app.get('/api/categories/:id', (req, res) => {
    try {
        const categories = [
            { id: 1, name: "Sport", slug: "sport", description: "Sports content and news" },
            { id: 2, name: "Healthy", slug: "healthy", description: "Health and wellness content" },
            { id: 3, name: "Jobs", slug: "jobs", description: "Job postings and career opportunities" },
            { id: 4, name: "Tech Tips", slug: "tech-tips", description: "Technology tips and tutorials" }
        ];
        
        const category = categories.find(cat => cat.id == req.params.id);
        
        if (!category) {
            return res.status(404).json({ error: 'Category not found' });
        }
        
        return res.json(category);
        
    } catch (error) {
        console.error('[GET Category] Error:', error);
        res.status(500).json({ error: 'Failed to fetch category' });
    }
});

// GET /api/tags - Get all tags
app.get('/api/tags', (req, res) => {
    try {
        return res.json(mockTags);
    } catch (error) {
        console.error('[GET Tags] Error:', error);
        res.status(500).json({ error: 'Failed to fetch tags' });
    }
});

// GET /api/admin/settings - Get system settings
app.get('/api/admin/settings', (req, res) => {
    try {
        const defaultSettings = {
            // Guest Access Settings
            guest_access_enabled: true,
            max_guest_questions: 10,
            guest_exam_access: false,
            guest_exam_time_limit: 30,

            // User Registration Settings
            registration_enabled: true,
            email_verification_required: false,
            auto_approve_users: true,
            default_user_role: "student",

            // Exam Settings
            default_exam_duration: 60,
            max_attempts_per_exam: 3,
            show_correct_answers: true,
            allow_exam_review: true,
            passing_score_threshold: 60,

            // Content Settings
            auto_save_drafts: true,
            draft_retention_days: 30,
            content_moderation: false,
            allow_user_generated_content: true,

            // Email Settings
            email_notifications_enabled: true,
            welcome_email_enabled: true,
            exam_reminder_emails: true,
            system_alert_emails: true,

            // Security Settings
            session_timeout: 24,
            max_login_attempts: 5,
            password_min_length: 8,
            require_two_factor: false,

            // Platform Settings
            platform_name: "Ofijan CMS",
            platform_description: "Comprehensive Exam Management System",
            contact_email: "admin@ofijan.com",
            timezone: "UTC",
            maintenance_mode: false,
            maintenance_message: "System is currently under maintenance. Please check back later."
        };
        
        return res.json(defaultSettings);
    } catch (error) {
        console.error('[GET Admin Settings] Error:', error);
        res.status(500).json({ error: 'Failed to fetch settings' });
    }
});

// PUT /api/admin/settings - Update system settings
app.put('/api/admin/settings', (req, res) => {
    try {
        const updatedSettings = req.body;
        console.log('Settings updated:', updatedSettings);
        
        // In a real application, you would save this to a database
        // For now, just return the updated settings
        return res.json({ 
            success: true, 
            message: 'Settings updated successfully',
            settings: updatedSettings 
        });
    } catch (error) {
        console.error('[PUT Admin Settings] Error:', error);
        res.status(500).json({ error: 'Failed to update settings' });
    }
});

// Import seeders from database structure
const DatabaseSeeder = require('./database/seeders/DatabaseSeeder');
const dbSeeder = new DatabaseSeeder();

// Get seeded data
const { paymentPlans, paymentRequests } = dbSeeder.getAllData();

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

// PUT /api/admin/payment-plans/:id - Update payment plan
app.put('/api/admin/payment-plans/:id', (req, res) => {
    try {
        const { id } = req.params;
        const planData = req.body;
        const planIndex = paymentPlans.findIndex(p => p.id == id);
        
        if (planIndex === -1) {
            return res.status(404).json({ error: 'Payment plan not found' });
        }
        
        paymentPlans[planIndex] = { ...paymentPlans[planIndex], ...planData };
        console.log(`Payment plan ${id} updated:`, paymentPlans[planIndex]);
        
        return res.json({ 
            success: true, 
            message: 'Payment plan updated successfully',
            plan: paymentPlans[planIndex]
        });
    } catch (error) {
        console.error('[UPDATE Payment Plan] Error:', error);
        res.status(500).json({ error: 'Failed to update payment plan' });
    }
});

// GET /api/exam-categories/topics-questions - Get categories with topics and questions count
app.get('/api/exam-categories/topics-questions', (req, res) => {
    try {
        // Mock categories with realistic question and exam counts
        const categoriesWithDistribution = [
            {
                id: 1,
                category_name: "Grade 6 Exam",
                exam_count: 5,
                question_count: 150,
                topic_count: 12
            },
            {
                id: 2,
                category_name: "Grade 8 Model Exam", 
                exam_count: 8,
                question_count: 320,
                topic_count: 18
            },
            {
                id: 3,
                category_name: "Grade 8 Ministry Exam",
                exam_count: 6,
                question_count: 280,
                topic_count: 15
            },
            {
                id: 4,
                category_name: "Grade 12 Model Exam",
                exam_count: 10,
                question_count: 450,
                topic_count: 22
            },
            {
                id: 5,
                category_name: "GRADE 12 EUEE",
                exam_count: 7,
                question_count: 380,
                topic_count: 20
            },
            {
                id: 6,
                category_name: "Coc Exam",
                exam_count: 3,
                question_count: 120,
                topic_count: 8
            },
            {
                id: 7,
                category_name: "Exit Exam",
                exam_count: 4,
                question_count: 180,
                topic_count: 10
            },
            {
                id: 8,
                category_name: "Mock Exam",
                exam_count: 12,
                question_count: 520,
                topic_count: 25
            },
            {
                id: 9,
                category_name: "Exit Model Exam",
                exam_count: 6,
                question_count: 290,
                topic_count: 16
            },
            {
                id: 10,
                category_name: "GAT",
                exam_count: 8,
                question_count: 340,
                topic_count: 14
            },
            {
                id: 11,
                category_name: "Job Question",
                exam_count: 15,
                question_count: 680,
                topic_count: 30
            },
            {
                id: 12,
                category_name: "Quiz",
                exam_count: 20,
                question_count: 850,
                topic_count: 35
            },
            {
                id: 13,
                category_name: "Gaming Mode",
                exam_count: 5,
                question_count: 200,
                topic_count: 12
            },
            {
                id: 14,
                category_name: "Real Exam",
                exam_count: 9,
                question_count: 410,
                topic_count: 19
            }
        ];

        return res.json({
            success: true,
            data: categoriesWithDistribution
        });
    } catch (error) {
        console.error('[GET Exam Categories with Topics Questions] Error:', error);
        res.status(500).json({ 
            success: false,
            error: 'Failed to fetch categories with topics and questions' 
        });
    }
});

// GET /api/categories/with-topics-questions - Get categories with topics and questions count
app.get('/api/categories/with-topics-questions', (req, res) => {
    try {
        // Mock categories with realistic question and exam counts
        const categoriesWithDistribution = [
            {
                id: 1,
                category_name: "Grade 6 Exam",
                exam_count: 5,
                question_count: 150,
                topic_count: 12
            },
            {
                id: 2,
                category_name: "Grade 8 Model Exam", 
                exam_count: 8,
                question_count: 320,
                topic_count: 18
            },
            {
                id: 3,
                category_name: "Grade 8 Ministry Exam",
                exam_count: 6,
                question_count: 280,
                topic_count: 15
            },
            {
                id: 4,
                category_name: "Grade 12 Model Exam",
                exam_count: 10,
                question_count: 450,
                topic_count: 22
            },
            {
                id: 5,
                category_name: "GRADE 12 EUEE",
                exam_count: 7,
                question_count: 380,
                topic_count: 20
            },
            {
                id: 6,
                category_name: "Coc Exam",
                exam_count: 3,
                question_count: 120,
                topic_count: 8
            },
            {
                id: 7,
                category_name: "Exit Exam",
                exam_count: 4,
                question_count: 180,
                topic_count: 10
            },
            {
                id: 8,
                category_name: "Mock Exam",
                exam_count: 12,
                question_count: 520,
                topic_count: 25
            },
            {
                id: 9,
                category_name: "Exit Model Exam",
                exam_count: 6,
                question_count: 290,
                topic_count: 16
            },
            {
                id: 10,
                category_name: "GAT",
                exam_count: 8,
                question_count: 340,
                topic_count: 14
            },
            {
                id: 11,
                category_name: "Job Question",
                exam_count: 15,
                question_count: 680,
                topic_count: 30
            },
            {
                id: 12,
                category_name: "Quiz",
                exam_count: 20,
                question_count: 850,
                topic_count: 35
            },
            {
                id: 13,
                category_name: "Gaming Mode",
                exam_count: 5,
                question_count: 200,
                topic_count: 12
            },
            {
                id: 14,
                category_name: "Real Exam",
                exam_count: 9,
                question_count: 410,
                topic_count: 19
            }
        ];

        return res.json({
            success: true,
            data: categoriesWithDistribution
        });
    } catch (error) {
        console.error('[GET Categories with Topics Questions] Error:', error);
        res.status(500).json({ 
            success: false,
            error: 'Failed to fetch categories with topics and questions' 
        });
    }
});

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

app.listen(PORT, () => {
    console.log(`OFIJAN AI CORE backend running on port ${PORT}`);
});

