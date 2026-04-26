'use client';

import React, { useState, useEffect } from 'react';
import { teacherApi } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Shield, Lock, Eye, AlertTriangle } from 'lucide-react';

interface SecureExamData {
  exam_title: string;
  category_id: number;
  total_time: number;
  password?: string;
  is_active?: boolean;
  questions: SecureQuestionData[];
}

interface SecureQuestionData {
  question_text: string;
  question_type: 'multiple_choice' | 'true_false' | 'matching' | 'essay' | 'blank';
  topic_id?: number;
  explanation?: string;
  points?: number;
  options?: SecureOptionData[];
  answer?: string;
}

interface SecureOptionData {
  option_text: string;
  is_correct: boolean;
}

interface Category {
  id: number;
  name: string;
  slug: string;
}

export default function CreateSecureExam() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);
  const [checksum, setChecksum] = useState('');
  const [activeTab, setActiveTab] = useState('basic');

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    try {
      const response = await teacherApi.getCategories();
      setCategories(response.data || []);
    } catch (error) {
      console.error('Failed to fetch categories:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);

    try {
      const formData = new FormData(e.currentTarget);
      const examData: SecureExamData = {
        exam_title: formData.get('exam_title') as string,
        category_id: parseInt(formData.get('category_id') as string),
        total_time: parseInt(formData.get('total_time') as string),
        password: formData.get('password') as string || undefined,
        is_active: formData.get('is_active') === 'true',
        questions: []
      };

      const response = await teacherApi.createSecureExam(examData);
      setChecksum(response.checksum);
      
      // Store checksum for integrity verification
      if (response.exam_id) {
        localStorage.setItem(`exam_${response.exam_id}_checksum`, response.checksum);
      }
      
      alert('🔐 Secure exam created successfully!');
      e.currentTarget.reset();
    } catch (error) {
      console.error('Failed to create secure exam:', error);
      alert('❌ Failed to create secure exam');
    } finally {
      setLoading(false);
    }
  };

  const addQuestion = () => {
    const questionsDiv = document.getElementById('questions');
    if (questionsDiv) {
      const newQuestion = document.createElement('div');
      newQuestion.className = 'border rounded-lg p-4 mb-4';
      newQuestion.innerHTML = `
        <div class="space-y-4">
          <div>
            <label class="block text-sm font-medium mb-2">Question Type</label>
            <select class="w-full p-2 border rounded">
              <option value="multiple_choice">Multiple Choice</option>
              <option value="true_false">True/False</option>
              <option value="matching">Matching</option>
              <option value="essay">Essay</option>
              <option value="blank">Fill in the Blank</option>
            </select>
          </div>
          <div>
            <label class="block text-sm font-medium mb-2">Question Text</label>
            <textarea class="w-full p-2 border rounded" rows="3" placeholder="Enter question (will be encrypted)"></textarea>
          </div>
          <div>
            <label class="block text-sm font-medium mb-2">Explanation (Optional)</label>
            <textarea class="w-full p-2 border rounded" rows="2" placeholder="Enter explanation (will be encrypted)"></textarea>
          </div>
          <div>
            <label class="block text-sm font-medium mb-2">Points</label>
            <input type="number" class="w-full p-2 border rounded" placeholder="Enter points" value="1">
          </div>
          <div>
            <label class="block text-sm font-medium mb-2">Topic (Optional)</label>
            <select class="w-full p-2 border rounded">
              <option value="">Select Topic</option>
              ${categories.map(cat => `<option value="${cat.id}">${cat.name}</option>`).join('')}
            </select>
          </div>
          <button type="button" onclick="this.parentElement?.remove()" class="bg-red-500 text-white px-4 py-2 rounded">Remove Question</button>
        </div>
      `;
      questionsDiv.appendChild(newQuestion);
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-3 sm:p-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">🔐 Create Secure Exam</h1>
        <p className="text-gray-600 mb-6">
          Create encrypted real exams with enterprise-grade security. All question content, options, and answers will be encrypted before storage.
        </p>

        {/* Security Notice */}
        <Alert className="mb-6">
          <Shield className="h-4 w-4" />
          <AlertTitle>🛡️ Security Notice</AlertTitle>
          <AlertDescription>
            <strong>All exam content will be encrypted:</strong> Questions, options, explanations, and answers are protected with AES-256 encryption.
            Only authorized users with proper access tokens can view decrypted content.
          </AlertDescription>
        </Alert>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Lock className="h-5 w-5" />
                Basic Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="exam_title">Exam Title *</Label>
                  <Input
                    id="exam_title"
                    name="exam_title"
                    type="text"
                    placeholder="Enter exam title (will be encrypted)"
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="category_id">Category *</Label>
                  <Select value="" onValueChange={(value) => {
                    const form = document.getElementById('secure-exam-form') as HTMLFormElement;
                    if (form) {
                      const categoryInput = form.querySelector('input[name="category_id"]') as HTMLInputElement;
                      if (categoryInput) {
                        categoryInput.value = value;
                      }
                    }
                  }}>
                  <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select Category" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((category) => (
                        <SelectItem key={category.id} value={category.id.toString()}>
                          {category.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="total_time">Time (minutes) *</Label>
                  <Input
                    id="total_time"
                    name="total_time"
                    type="number"
                    placeholder="Enter exam duration"
                    min="1"
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="password">Exam Password (Optional)</Label>
                  <Input
                    id="password"
                    name="password"
                    type="password"
                    placeholder="Enter exam password (will be securely hashed)"
                  />
                </div>

                <div>
                  <Label htmlFor="is_active">Active</Label>
                  <Select value="true" onValueChange={(value) => {
                    const form = document.getElementById('secure-exam-form') as HTMLFormElement;
                    if (form) {
                      const activeInput = form.querySelector('input[name="is_active"]') as HTMLInputElement;
                      if (activeInput) {
                        activeInput.value = value;
                      }
                    }
                  }}>
                  <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="true">Active</SelectItem>
                      <SelectItem value="false">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Questions Section */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Eye className="h-5 w-5" />
                Questions (Will be Encrypted)
                <Badge variant="secondary" className="ml-2">0</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div id="questions" className="space-y-4">
                <p className="text-sm text-gray-600 mb-4">
                  Add questions below. All content will be encrypted before storage.
                </p>
                <Button type="button" onClick={addQuestion} variant="outline" className="w-full">
                  + Add Question
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Submit Button */}
          <div className="flex justify-end">
            <Button type="submit" disabled={loading} className="min-w-[200px]">
              {loading ? '🔐 Creating Secure Exam...' : '🔐 Create Secure Exam'}
            </Button>
          </div>
        </form>

        {/* Success Message */}
        {checksum && (
          <Alert className="mt-6">
            <Shield className="h-4 w-4" />
            <AlertTitle>✅ Exam Created Successfully</AlertTitle>
            <AlertDescription>
              <strong>Security Checksum:</strong> {checksum}
              <br />
              <strong>Important:</strong> Save this checksum for integrity verification. You'll need it to verify exam authenticity later.
            </AlertDescription>
          </Alert>
        )}
      </div>

      {/* Instructions */}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>
            <AlertTriangle className="h-5 w-5" />
            Security Guidelines
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <div className="w-full overflow-x-auto pb-1">
            <TabsList className="inline-flex w-max min-w-full sm:min-w-0 gap-1">
              <TabsTrigger value="basic">Basic</TabsTrigger>
              <TabsTrigger value="encryption">Encryption</TabsTrigger>
              <TabsTrigger value="access">Access Control</TabsTrigger>
              <TabsTrigger value="integrity">Integrity</TabsTrigger>
            </TabsList>
            </div>
            
            <TabsContent value="basic" className="mt-4">
              <h4 className="font-semibold mb-2">Basic Security</h4>
              <ul className="space-y-2 text-sm text-gray-600">
                <li>• All exam content is encrypted using AES-256</li>
                <li>• Passwords are securely hashed using bcrypt</li>
                <li>• Access tokens are time-limited and encrypted</li>
                <li>• SHA-256 checksums ensure data integrity</li>
              </ul>
            </TabsContent>
            
            <TabsContent value="encryption" className="mt-4">
              <h4 className="font-semibold mb-2">Encryption Details</h4>
              <ul className="space-y-2 text-sm text-gray-600">
                <li>• <strong>Algorithm:</strong> AES-256-CBC</li>
                <li>• <strong>Key:</strong> Laravel APP_KEY (256-bit)</li>
                <li>• <strong>Fields Encrypted:</strong> Title, Questions, Options, Answers, Explanations</li>
                <li>• <strong>Fields Hashed:</strong> Passwords</li>
              </ul>
            </TabsContent>
            
            <TabsContent value="access" className="mt-4">
              <h4 className="font-semibold mb-2">Access Control</h4>
              <ul className="space-y-2 text-sm text-gray-600">
                <li>• <strong>Authentication:</strong> User login required</li>
                <li>• <strong>Authorization:</strong> Teacher role required</li>
                <li>• <strong>Session Tokens:</strong> Time-limited access tokens</li>
                <li>• <strong>Role-based:</strong> Different permissions for teachers vs students</li>
              </ul>
            </TabsContent>
            
            <TabsContent value="integrity" className="mt-4">
              <h4 className="font-semibold mb-2">Integrity Protection</h4>
              <ul className="space-y-2 text-sm text-gray-600">
                <li>• <strong>Checksums:</strong> SHA-256 for data integrity</li>
                <li>• <strong>Tamper Detection:</strong> Invalid checksums block access</li>
                <li>• <strong>Audit Trail:</strong> All access logged and monitored</li>
              </ul>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
