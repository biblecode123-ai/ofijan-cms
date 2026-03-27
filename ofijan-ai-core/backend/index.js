require('dotenv').config();
const express = require('express');
const cors = require('cors');
const axios = require('axios');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3001;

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

app.listen(PORT, () => {
    console.log(`OFIJAN AI CORE backend running on port ${PORT}`);
});
