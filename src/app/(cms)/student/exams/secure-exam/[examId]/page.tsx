'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { secureExamApi } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { Shield, Lock, Clock, Eye, AlertTriangle, CheckCircle } from 'lucide-react';

interface ExamSession {
  attempt_id: number;
  access_token: string;
  exam: {
    id: number;
    title: string;
    total_time: number;
    questions: SecureQuestion[];
    started_at: string;
    expires_at: string;
  };
}

interface SecureQuestion {
  id: number;
  question_text: string;
  question_type: string;
  options?: SecureOption[];
  points?: number;
  explanation?: string;
}

interface SecureOption {
  id: number;
  option_text: string;
  is_correct?: boolean;
}

export default function SecureExamTaking() {
  const params = useParams();
  const router = useRouter();
  const examId = params?.examId as string;

  const [session, setSession] = useState<ExamSession | null>(null);
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState<Record<number, any>>({});
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (session) {
      const timer = setInterval(() => {
        const now = new Date().getTime();
        const expires = new Date(session.exam.expires_at).getTime();
        const remaining = Math.max(0, Math.floor((expires - now) / 1000));
        setTimeLeft(remaining);

        if (remaining <= 0) {
          clearInterval(timer);
          alert('⏰ Exam time expired!');
          router.push('/student/dashboard');
        }
      }, 1000);

      return () => clearInterval(timer);
    }
  }, [session]);

  const startExam = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await secureExamApi.startSecureExam(parseInt(examId), password || undefined);
      setSession(response);
      
      // Store access token securely
      sessionStorage.setItem('examAccessToken', response.access_token);
      sessionStorage.setItem('examAttemptId', response.attempt_id.toString());
      
      // Reset form
      setPassword('');
      e.currentTarget.reset();
    } catch (error) {
      console.error('Failed to start exam:', error);
      alert('❌ Failed to start exam. Please check your password.');
    } finally {
      setLoading(false);
    }
  };

  const submitAnswer = async (questionId: number, answer: any) => {
    if (!session) return;

    try {
      await secureExamApi.submitSecureAnswer(
        session.attempt_id,
        { question_id: questionId, ...answer },
        session.access_token
      );
      
      setAnswers(prev => ({ ...prev, [questionId]: answer }));
    } catch (error) {
      console.error('Failed to submit answer:', error);
      alert('❌ Failed to submit answer');
    }
  };

  const completeExam = async () => {
    if (!session) return;

    if (!confirm('Are you sure you want to submit your exam? This action cannot be undone.')) {
      return;
    }

    try {
      await secureExamApi.completeSecureExam(session.attempt_id, session.access_token);
      
      // Clear secure session data
      sessionStorage.removeItem('examAccessToken');
      sessionStorage.removeItem('examAttemptId');
      
      setSubmitted(true);
      alert('✅ Exam submitted successfully!');
      
      setTimeout(() => {
        router.push('/student/dashboard');
      }, 2000);
    } catch (error) {
      console.error('Failed to complete exam:', error);
      alert('❌ Failed to submit exam');
    }
  };

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = seconds % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  if (!examId) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Invalid Exam</AlertTitle>
          <AlertDescription>
            Exam ID is required. Please access the exam through a valid link.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  if (!session && !loading) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <Card className="max-w-2xl mx-auto">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5" />
              🔐 Secure Exam Access
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="text-center">
              <Shield className="h-12 w-12 mx-auto mb-4 text-blue-600" />
              <h2 className="text-2xl font-bold mb-2">Secure Exam System</h2>
              <p className="text-gray-600 mb-6">
                This exam uses enterprise-grade encryption and security measures to protect content integrity.
              </p>
            </div>

            <form onSubmit={startExam} className="space-y-4">
              <div>
                <Label htmlFor="password">Exam Password</Label>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  placeholder="Enter exam password (if required)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <Button type="submit" disabled={loading} className="w-full">
                {loading ? '🔓 Starting Secure Exam...' : '🔓 Start Secure Exam'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (session && !submitted) {
    const progress = ((currentQuestion + 1) / session.exam.questions.length) * 100;

    return (
      <div className="max-w-4xl mx-auto p-6">
        {/* Security Header */}
        <div className="bg-green-50 border-l-4 border-green-200 p-4 mb-6">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-green-600" />
              <div>
                <h3 className="font-semibold text-green-800">🔐 Secure Session Active</h3>
                <p className="text-sm text-green-600">All data is encrypted and protected</p>
              </div>
            </div>
            <div className="text-right">
              <div className="flex items-center gap-2 text-sm text-green-600">
                <Clock className="h-4 w-4" />
                <span className="font-mono">{formatTime(timeLeft)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Exam Content */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>{session.exam.title}</CardTitle>
            <div className="flex items-center gap-2">
              <Badge variant="secondary">Question {currentQuestion + 1} of {session.exam.questions.length}</Badge>
              <Progress value={progress} className="flex-1" />
            </div>
          </CardHeader>
          <CardContent>
            {session.exam.questions[currentQuestion] && (
              <div className="space-y-6">
                <div className="mb-4">
                  <h4 className="font-semibold mb-2">
                    Question {currentQuestion + 1}: {session.exam.questions[currentQuestion].question_text}
                  </h4>
                  {session.exam.questions[currentQuestion].explanation && (
                    <p className="text-sm text-gray-600 mb-4">
                      <strong>Explanation:</strong> {session.exam.questions[currentQuestion].explanation}
                    </p>
                  )}
                </div>

                {/* Answer Options */}
                {session.exam.questions[currentQuestion].question_type === 'multiple_choice' && (
                  <RadioGroup
                    value={answers[session.exam.questions[currentQuestion].id]?.toString()}
                    onValueChange={(value) => submitAnswer(session.exam.questions[currentQuestion].id, { selected_answer: value })}
                  >
                    {session.exam.questions[currentQuestion].options?.map((option: SecureOption) => (
                      <div key={option.id} className="flex items-center space-x-2 p-3 border rounded-lg">
                        <RadioGroupItem value={option.id.toString()} id={`option_${option.id}`}>
                          <span>{option.option_text}</span>
                        </RadioGroupItem>
                      </div>
                    ))}
                  </RadioGroup>
                )}

                {session.exam.questions[currentQuestion].question_type === 'true_false' && (
                  <RadioGroup
                    value={answers[session.exam.questions[currentQuestion].id]?.toString()}
                    onValueChange={(value) => submitAnswer(session.exam.questions[currentQuestion].id, { selected_answer: value })}
                  >
                    <div className="flex gap-4">
                      <div className="flex items-center space-x-2 p-3 border rounded-lg">
                        <RadioGroupItem value="true" id="true_option">
                          <span>True</span>
                        </RadioGroupItem>
                      </div>
                      <div className="flex items-center space-x-2 p-3 border rounded-lg">
                        <RadioGroupItem value="false" id="false_option">
                          <span>False</span>
                        </RadioGroupItem>
                      </div>
                    </div>
                  </RadioGroup>
                )}

                {(session.exam.questions[currentQuestion].question_type === 'essay' || 
                  session.exam.questions[currentQuestion].question_type === 'blank') && (
                  <div>
                    <Label htmlFor={`answer_${session.exam.questions[currentQuestion].id}`}>
                      {session.exam.questions[currentQuestion].question_type === 'essay' ? 'Essay Answer' : 'Fill in the Blank'}
                    </Label>
                    <Textarea
                      id={`answer_${session.exam.questions[currentQuestion].id}`}
                      placeholder={session.exam.questions[currentQuestion].question_type === 'essay' ? 'Enter your essay answer (will be encrypted)' : 'Enter your answer (will be encrypted)'}
                      value={answers[session.exam.questions[currentQuestion].id] || ''}
                      onChange={(e) => submitAnswer(session.exam.questions[currentQuestion].id, { text_answer: e.target.value })}
                      rows={4}
                    />
                  </div>
                )}

                {/* Navigation */}
                <div className="flex justify-between items-center mt-6">
                  <Button
                    variant="outline"
                    onClick={() => setCurrentQuestion(Math.max(0, currentQuestion - 1))}
                    disabled={currentQuestion === 0}
                  >
                    Previous
                  </Button>
                  
                  {currentQuestion < session.exam.questions.length - 1 ? (
                    <Button
                      onClick={() => setCurrentQuestion(currentQuestion + 1)}
                    >
                      Next
                    </Button>
                  ) : (
                    <Button onClick={completeExam} className="bg-green-600 hover:bg-green-700">
                      <CheckCircle className="h-4 w-4" />
                      Submit Exam
                    </Button>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <Card>
          <CardHeader>
            <CardTitle>
              <CheckCircle className="h-5 w-5 text-green-600" />
              Exam Submitted Successfully
            </CardTitle>
          </CardHeader>
          <CardContent className="text-center">
            <Shield className="h-12 w-12 mx-auto mb-4 text-green-600" />
            <h2 className="text-2xl font-bold mb-2">🎉 Exam Complete!</h2>
            <p className="text-gray-600 mb-4">
              Your encrypted answers have been securely submitted and are being processed.
            </p>
            <p className="text-sm text-gray-500">
              You will be redirected to your dashboard shortly...
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return null;
}
