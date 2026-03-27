// Test script to verify API integration
// This can be run in the browser console or Node.js environment

async function testQuestionAnalyticsAPI() {
  try {
    console.log("Testing Question Analytics API...");
    
    // Test the new analytics endpoint
    const analyticsResponse = await fetch('/api/admin/questions/by-topic-analytics?limit=5');
    
    if (!analyticsResponse.ok) {
      throw new Error(`Analytics API failed: ${analyticsResponse.status}`);
    }
    
    const analyticsData = await analyticsResponse.json();
    
    console.log("✅ Analytics API Response:", analyticsData);
    
    if (analyticsData.success && analyticsData.data) {
      console.log(`✅ Found ${analyticsData.data.popular_topics.length} topics`);
      console.log("✅ Sample topic:", analyticsData.data.popular_topics[0]);
    }
    
    // Test topic questions endpoint
    if (analyticsData.data?.popular_topics?.length > 0) {
      const firstTopic = analyticsData.data.popular_topics[0];
      const questionsResponse = await fetch(`/api/admin/questions/topic/${firstTopic.id}`);
      
      if (!questionsResponse.ok) {
        throw new Error(`Questions API failed: ${questionsResponse.status}`);
      }
      
      const questionsData = await questionsResponse.json();
      console.log("✅ Questions API Response:", questionsData);
      
      if (questionsData.success && questionsData.data) {
        console.log(`✅ Found ${questionsData.data.questions.length} questions for topic "${firstTopic.topic_name}"`);
      }
    }
    
    console.log("✅ All API tests passed!");
    
  } catch (error) {
    console.error("❌ API Test Failed:", error);
  }
}

// Export for use in browser or Node.js
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { testQuestionAnalyticsAPI };
} else {
  // Browser environment - attach to window
  window.testQuestionAnalyticsAPI = testQuestionAnalyticsAPI;
  console.log("Test function available: testQuestionAnalyticsAPI()");
}
