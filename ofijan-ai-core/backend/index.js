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

app.listen(PORT, () => {
    console.log(`OFIJAN AI CORE backend running on port ${PORT}`);
});
