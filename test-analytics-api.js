const axios = require('axios');

const BASE_URL = 'http://localhost:8000';

async function testAPI() {
  try {
    console.log('=== Testing Question Analytics API ===\n');

    // Test 1: Get topic analytics
    console.log('1. Testing topic analytics endpoint...');
    const analyticsResponse = await axios.get(`${BASE_URL}/api/admin/questions/by-topic-analytics?limit=5`);
    console.log('✅ Topic Analytics:', JSON.stringify(analyticsResponse.data, null, 2));
    console.log('');

    // Test 2: Get topic questions
    console.log('2. Testing topic questions endpoint...');
    const questionsResponse = await axios.get(`${BASE_URL}/api/admin/questions/topic/1?page=1&per_page=20`);
    console.log('✅ Topic Questions:', JSON.stringify(questionsResponse.data, null, 2));
    console.log('');

    // Test 3: Get exam categories
    console.log('3. Testing exam categories endpoint...');
    const categoriesResponse = await axios.get(`${BASE_URL}/api/exam-categories`);
    console.log('✅ Exam Categories:', JSON.stringify(categoriesResponse.data, null, 2));
    console.log('');

    // Test 4: Create exam from topic
    console.log('4. Testing exam creation endpoint...');
    const examData = {
      exam_title: "Mathematics Basics Test",
      category_id: 1,
      exam_type: "practice",
      total_time: 60,
      points_per_question: 10,
      use_all_questions: true,
      is_active: true
    };
    
    const createExamResponse = await axios.post(`${BASE_URL}/api/admin/topics/1/create-exam`, examData);
    console.log('✅ Create Exam:', JSON.stringify(createExamResponse.data, null, 2));
    console.log('');

    console.log('🎉 All API tests passed!');

  } catch (error) {
    console.error('❌ API Test Failed:', error.response?.data || error.message);
  }
}

testAPI();
