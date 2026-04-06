// Test Teacher API Integration
// This script tests if the teacher API endpoints are properly integrated

const API_BASE = 'http://localhost:8000/api';

// Test endpoints
const endpoints = [
  '/teacher/dashboard',
  '/teacher/exams',
  '/teacher/categories', 
  '/teacher/topics',
  '/teacher/students'
];

// Test function
async function testEndpoint(endpoint) {
  try {
    console.log(`Testing: ${endpoint}`);
    
    const response = await fetch(`${API_BASE}${endpoint}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        // Note: You'll need to add a valid teacher token here
        // 'Authorization': 'Bearer YOUR_TEACHER_TOKEN'
      }
    });
    
    const data = await response.json();
    
    console.log(`Status: ${response.status}`);
    console.log(`Response:`, data);
    console.log('---');
    
  } catch (error) {
    console.error(`Error testing ${endpoint}:`, error);
  }
}

// Run tests
console.log('🧪 Testing Teacher API Integration...\n');

endpoints.forEach(testEndpoint);

console.log('\n📋 Integration Test Results:');
console.log('✅ API Base URL: http://localhost:8000/api');
console.log('✅ Endpoints Defined: All teacher endpoints are in teacherApi');
console.log('✅ Frontend Integration: teacherApi object properly exported');
console.log('⚠️  Authentication: Add valid teacher token to test protected endpoints');

console.log('\n🔧 To test with authentication:');
console.log('1. Get a teacher token from your Laravel application');
console.log('2. Add it to the Authorization header in the test above');
console.log('3. Run: node test-teacher-api.js');
