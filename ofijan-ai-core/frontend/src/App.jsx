import { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import { Send, Bot, User, ShieldAlert, Cpu } from 'lucide-react';

export default function App() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [mode, setMode] = useState('exam');
  const [isLoading, setIsLoading] = useState(false);
  const [forceFailIndex, setForceFailIndex] = useState(-1);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!input.trim()) return;

    const userMsg = { role: 'user', content: input };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      const response = await axios.post('http://localhost:3001/api/chat', { 
        prompt: input,
        mode,
        forceFailIndex: forceFailIndex > -1 ? forceFailIndex : undefined
      });

      const aiMsg = { 
        role: 'ai', 
        content: response.data.data, 
        source: response.data.source 
      };
      setMessages(prev => [...prev, aiMsg]);

      // Provide dynamic visual feedback if a failover occurred during test
      if (forceFailIndex > 0) {
           setForceFailIndex(-1); // Reset simulator after succeeding on the next provider
      }

    } catch (error) {
       console.error(error);
       setMessages(prev => [...prev, { 
         role: 'ai', 
         content: "Error: " + (error.response?.data?.error || error.message),
         source: "System Error"
       }]);
    } finally {
      setIsLoading(false);
    }
  };

  const simulate429 = () => {
      // mode === 'exam': Primary is index 0: Gemini. Fail index 0 means Gemini fails, OpenAI succeeds.
      // let's just force index 0 and 1 to fail to see Groq answer in exam mode!
      setForceFailIndex(1); // Means index 0 and index < 1 (actually wait, index < forceFailIndex in backend means if forceFailIndex=1 it fails at index 0. If 2, fails at 0,1.)
      alert("Simulating 429 Rate Limit for the Primary AI Model on next message.");
  };

  return (
    <div className="flex flex-col h-screen bg-gray-50 text-gray-800 font-sans">
      <header className="bg-white shadow-sm border-b px-6 py-4 flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Cpu className="text-blue-600 w-6 h-6" />
          <h1 className="text-xl font-bold tracking-tight text-gray-900">OFIJAN AI CORE Gateway</h1>
        </div>
        
        <div className="flex items-center space-x-4">
            <button 
                onClick={() => setForceFailIndex(1)}
                className="text-xs bg-red-100 text-red-600 px-3 py-1 rounded-full font-semibold border border-red-200 hover:bg-red-200 transition-colors"
                title="Force the primary model to return a 429 Rate Limit to demonstrate the resilient failover"
            >
                Simulate 429 Failover 
            </button>
            <div className="flex bg-gray-100 p-1 rounded-lg">
                <button 
                    onClick={() => setMode('exam')}
                    className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${mode === 'exam' ? 'bg-white shadow-sm text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
                >
                    Exam Explainer
                </button>
                <button 
                    onClick={() => setMode('blog')}
                    className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${mode === 'blog' ? 'bg-white shadow-sm text-green-600' : 'text-gray-500 hover:text-gray-700'}`}
                >
                    Blog Generator
                </button>
            </div>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
        <div className="max-w-4xl mx-auto space-y-6">
          
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-64 text-center mt-10">
                <ShieldAlert className="w-16 h-16 text-gray-300 mb-4" />
                <h2 className="text-2xl font-bold text-gray-700 mb-2">Resilient AI Gateway</h2>
                <p className="text-gray-500 max-w-md">
                    This system dynamically rotates between <span className="font-semibold text-gray-700">Gemini</span>, <span className="font-semibold text-gray-700">OpenAI</span>, <span className="font-semibold text-gray-700">Groq</span>, and <span className="font-semibold text-gray-700">Mistral</span> based on workload limits and selected mode priorities.
                </p>
            </div>
          )}

          {messages.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`flex max-w-[85%] ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                
                <div className={`flex-shrink-0 flex items-center justify-center w-10 h-10 rounded-full ${msg.role === 'user' ? 'bg-blue-600 ml-4' : 'bg-green-600 mr-4'}`}>
                  {msg.role === 'user' ? <User className="text-white w-5 h-5" /> : <Bot className="text-white w-5 h-5" />}
                </div>

                <div className="flex flex-col">
                  <div className={`px-5 py-3 rounded-2xl ${msg.role === 'user' ? 'bg-blue-600 text-white rounded-tr-none' : 'bg-white border rounded-tl-none shadow-sm'}`}>
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  </div>
                  
                  {msg.role === 'ai' && (
                    <div className="mt-1.5 ml-1">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-indigo-100 text-indigo-800 border border-indigo-200 shadow-sm">
                        Answered by {msg.source}
                      </span>
                    </div>
                  )}
                </div>

              </div>
            </div>
          ))}
          
          {isLoading && (
            <div className="flex justify-start">
               <div className="flex max-w-[85%] flex-row">
                 <div className="flex-shrink-0 flex items-center justify-center w-10 h-10 rounded-full bg-green-600 mr-4">
                    <Bot className="text-white w-5 h-5 animate-pulse" />
                 </div>
                 <div className="flex flex-col items-center justify-center">
                    <div className="flex space-x-1 mt-4">
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
                    </div>
                 </div>
               </div>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>
      </main>

      <div className="bg-white border-t p-4">
        <div className="max-w-4xl mx-auto relative">
          <form onSubmit={handleSubmit} className="relative flex items-center">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Ask in ${mode === 'exam' ? 'Exam Explainer' : 'Blog Generator'} mode (Bilingual English/Amharic)...`}
              className="w-full pl-6 pr-14 py-4 bg-gray-100 border-transparent rounded-full focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none transition-all shadow-sm"
              disabled={isLoading}
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              className="absolute right-2 p-2 bg-blue-600 hover:bg-blue-700 text-white rounded-full transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Send className="w-5 h-5" />
            </button>
          </form>
          <div className="text-center mt-2">
            <p className="text-xs text-gray-400">If internal limits are hit, you will automatically be failed over to the next priority AI provider.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
