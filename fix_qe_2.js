const fs = require('fs');
const file = 'src/components/questions/QuestionEditor.tsx';
let content = fs.readFileSync(file, 'utf8');

const fixCode = `                if (imagePreview && imagePreview.startsWith('data:image')) {
                    questionData.question_image = imagePreview;
                }
                
                console.log('[QuestionEditor] Creating question with payload:', JSON.stringify(questionData, null, 2));

                let savedQuestion;
                if (isEditMode && questionId) {
                    savedQuestion = await questionApi.update(questionId, questionData);
                } else {
                    const rawRole = (user?.role as any)?.slug || user?.role || "";
                    const userRole = typeof rawRole === 'string' ? rawRole.toLowerCase() : "";
                    const isAdminPath = typeof window !== 'undefined' && window.location.pathname.includes('/admin');
                    
                    const examQuestionData = {
                        questions: [{ ...questionData }]
                    };

                    if (isAdminPath || userRole === 'admin' || userRole === 'encoder') {
                        console.log('[QuestionEditor] Using adminApi.addQuestionsToExam for admin/encoder');
                        const result = await adminApi.addQuestionsToExam(examId, examQuestionData);
                        savedQuestion = Array.isArray(result) ? result[0] : result;
                        console.log('[QuestionEditor] Question created successfully:', savedQuestion);
                    } else {
                        console.log('[QuestionEditor] Using teacherApi.addQuestionsToExam for teacher');
                        const result = await teacherApi.addQuestionsToExam(examId, examQuestionData);
                        savedQuestion = Array.isArray(result) ? result[0] : result;
                        console.log('[QuestionEditor] Question created via teacher API:', savedQuestion);
                    }
                }

                // Handle both direct response and wrapped response format
                // teacherApi.addQuestionsToExam returns an array of questions`;

const startMarker = "                // Use compressed image from preview (already base64)";
const endMarker = "                let savedQuestionId: number | undefined;";

const startIndex = content.indexOf(startMarker);
const endIndex = content.indexOf(endMarker);

if (startIndex > -1 && endIndex > -1) {
    const newContent = content.substring(0, startIndex + startMarker.length + 1) + fixCode + '\n' + content.substring(endIndex);
    fs.writeFileSync(file, newContent, 'utf8');
    console.log('Fixed QuestionEditor.tsx successfully!');
} else {
    console.log('Could not find markers');
}
