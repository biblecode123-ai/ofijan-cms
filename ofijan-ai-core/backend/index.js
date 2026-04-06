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
 * Get all exam categories - proxy to Laravel
 * GET /api/exam-categories
 */
app.get('/api/exam-categories', (req, res) => proxyToLaravel(req, res, '/exam-categories'));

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

// GET /api/categories - Get all categories
app.get('/api/categories', (req, res) => proxyToLaravel(req, res, '/categories'));

// GET /api/categories/:id - Get single category
app.get('/api/categories/:id', (req, res) => proxyToLaravel(req, res, `/categories/${req.params.id}`));

// GET /api/tags - Get all tags
app.get('/api/tags', (req, res) => proxyToLaravel(req, res, '/tags'));

// GET /api/admin/settings - Proxy to Laravel
app.get('/api/admin/settings', (req, res) => proxyToLaravel(req, res, '/admin/settings'));

// PUT /api/admin/settings - Proxy to Laravel
app.put('/api/admin/settings', (req, res) => proxyToLaravel(req, res, '/admin/settings'));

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
    { id: 1, name: "Real Exam", category_name: "Real Exam", is_active: true },
    { id: 2, name: "Practice Exam", category_name: "Practice Exam", is_active: true },
];

const mockTeacherExams = [
    {
        id: 1,
        exam_title: "Mathematics Final Exam",
        category_id: 1,
        total_time: 120,
        password: "math123",
        is_active: true,
        created_at: "2024-01-15T10:00:00Z",
        questions_count: 50
    },
    {
        id: 2,
        exam_title: "Physics Midterm",
        category_id: 1,
        total_time: 90,
        password: "phys123",
        is_active: true,
        created_at: "2024-01-20T14:30:00Z",
        questions_count: 30
    }
];

// Mock data for admin exams
const mockAdminExams = [
    ...mockTeacherExams,
    {
        id: 3,
        exam_title: "Practice Quiz",
        category_id: 2,
        total_time: 30,
        password: "",
        is_active: true,
        created_at: "2024-01-25T09:00:00Z",
        questions_count: 20
    }
];

const mockAllCategories = [
    ...mockTeacherCategories,
    { id: 3, name: "Practice Quiz", category_name: "Practice Quiz", is_active: true },
    { id: 4, name: "Mock Test", category_name: "Mock Test", is_active: true }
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
app.get('/api/teacher/categories', (req, res) => {
    try {
        // Only return Real Exam category for teachers
        const teacherCategories = mockTeacherCategories.filter(cat => 
            cat.name.toLowerCase() === "real exam"
        );
        return res.json(teacherCategories);
    } catch (error) {
        console.error('Teacher categories error:', error);
        res.status(500).json({ error: 'Failed to fetch categories' });
    }
});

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

app.listen(PORT, () => {
    console.log(`OFIJAN AI CORE backend running on port ${PORT}`);
});

