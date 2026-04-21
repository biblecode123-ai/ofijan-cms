// This is a temporary file to fix the syntax error
// The issue is an extra closing brace at line 1124

// Line 1124 currently has: }
// Line 1126 has: } catch (error: any) {
// This is incorrect - there should be no extra brace before catch

// Correct structure should be:
//        } catch (error: any) {

// The fix is to remove the extra closing brace at line 1124
