const fs = require('fs');
const file = 'src/components/questions/QuestionEditor.tsx';
let content = fs.readFileSync(file, 'utf8');

const fixCode = `                if (!savedQuestionId) {
                    throw new Error(isEditMode ? "Failed to update the question record" : "Failed to create the question record");
                }

                toast.success(isEditMode ? "Question updated successfully!" : "Question created and linked to exam!");
                
                if (addAnother) {
                    resetFormFields();
                    if (typeof window !== 'undefined') {
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                    if (onSuccess) onSuccess();
                } else {
                    if (onSuccess) {
                        onSuccess();
                    } else if (typeof window !== 'undefined' && examId) {
                        const pathParts = typeof window !== 'undefined' ? window.location.pathname.split('/') : [];
                        const isAdmin = pathParts.includes('admin');
                        const baseUrl = isAdmin ? '/admin' : '/teacher';
                        router.push(\`\${baseUrl}/exams/\${examId}/questions\`);
                        router.refresh();
                    }
                }
            }
        } catch (error: any) {
            console.error('[QuestionEditor] Error saving question:', error);
            console.error('[QuestionEditor] Error details:', {
                message: error.message,
                status: error.status,
                statusText: error.statusText,
                stack: error.stack?.substring(0, 500)
            });
            
            let errorMsg = error.message || (isEditMode ? "Failed to update question" : "Failed to create question");
            
            if (error.message?.includes('500') || error.status === 500) {
                errorMsg = "Server error (500): The backend encountered an error. Please check the server logs or contact support.";
            } else if (error.status === 405) {
                errorMsg = \`Method not allowed (405): The API endpoint doesn't support this operation.\`;`;

const startIndex = content.indexOf('                if (!savedQuestionId) {');
const endIndex = content.indexOf("                errorMsg = `Method not allowed (405): The API endpoint doesn't support this operation.`;");

if (startIndex > -1 && endIndex > -1) {
    const newContent = content.substring(0, startIndex) + fixCode + content.substring(endIndex + 104);
    fs.writeFileSync(file, newContent, 'utf8');
    console.log('Fixed QuestionEditor.tsx');
} else {
    console.log('Could not find markers');
}
