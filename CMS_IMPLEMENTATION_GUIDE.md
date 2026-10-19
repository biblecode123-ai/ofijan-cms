# CMS Implementation Guide - Exam Sections Feature

This document provides detailed implementation guidance for completing the CMS (ofijan-cms) portion of the exam sections feature. The backend is complete, and the student app is functional. This guide focuses on the teacher-facing UI for creating and managing exam sections.

---

## Overview

The CMS needs to enable teachers to:
1. Create/edit exam-level instructions (already exists via Instruction model)
2. Create/edit Parts, Sections, or custom headings
3. Configure heading style and numbering
4. Add section-level instructions
5. Add shared material (passages, scenarios, tables, diagrams)
6. Associate questions with sections
7. Reorder sections and questions
8. Preview the exam structure

---

## 1. Type Definitions

### File: `src/lib/types.ts` (new file or extend existing)

```typescript
// Section form data for CMS
export interface SectionFormData {
  id?: number; // Present when editing
  heading_style: 'part' | 'section' | 'custom';
  numbering_style: 'roman' | 'arabic' | 'none';
  title: string;
  instructions: string; // Rich text
  shared_material_type: 'none' | 'passage' | 'scenario' | 'table' | 'diagram' | 'other';
  shared_material_content: string; // Rich text or structured data
  media_references: string[]; // Array of media file URLs/IDs
  question_ids: number[];
  order: number;
}

// Section from backend API
export interface SectionData {
  id: number;
  exam_id: number;
  heading_style: 'part' | 'section' | 'custom';
  numbering_style: 'roman' | 'arabic' | 'none';
  title: string;
  instructions: string | null;
  shared_material_type: string;
  shared_material_content: string | null;
  media_references: string[] | null;
  order: number;
  formatted_heading: string;
  question_ids: number[];
}

// Exam with sections
export interface ExamWithSections {
  id: number;
  exam_title: string;
  // ... other exam fields
  sections: SectionData[];
}
```

---

## 2. API Client Extensions

### File: `src/lib/api.ts` (extend existing)

```typescript
// Add to existing API object
export const sectionApi = {
  // Section CRUD
  create: (examId: number, data: Partial<SectionFormData>) =>
    axios.post(`/api/v1/exams/${examId}/sections`, data),

  update: (examId: number, sectionId: number, data: Partial<SectionFormData>) =>
    axios.put(`/api/v1/exams/${examId}/sections/${sectionId}`, data),

  delete: (examId: number, sectionId: number) =>
    axios.delete(`/api/v1/exams/${examId}/sections/${sectionId}`),

  reorder: (examId: number, sectionOrders: {section_id: number, order: number}[]) =>
    axios.patch(`/api/v1/exams/${examId}/sections/reorder`, {section_orders: sectionOrders}),

  // Section-Question Association
  addQuestion: (sectionId: number, questionId: number, order: number) =>
    axios.post(`/api/v1/sections/${sectionId}/questions`, {question_id: questionId, order}),

  removeQuestion: (sectionId: number, questionId: number) =>
    axios.delete(`/api/v1/sections/${sectionId}/questions/${questionId}`),

  reorderQuestions: (sectionId: number, questionOrders: {question_id: number, order: number}[]) =>
    axios.patch(`/api/v1/sections/${sectionId}/questions/reorder`, {question_orders: questionOrders}),
};
```

---

## 3. Section Editor Component

### File: `src/components/admin/section-editor.tsx` (new file)

```typescript
'use client';

import { useState } from 'react';
import { SectionFormData } from '@/lib/types';

interface SectionEditorProps {
  section?: SectionFormData;
  onSave: (data: SectionFormData) => void;
  onCancel: () => void;
  onDelete?: () => void;
}

export function SectionEditor({ section, onSave, onCancel, onDelete }: SectionEditorProps) {
  const [formData, setFormData] = useState<SectionFormData>(
    section || {
      heading_style: 'section',
      numbering_style: 'arabic',
      title: '',
      instructions: '',
      shared_material_type: 'none',
      shared_material_content: '',
      media_references: [],
      question_ids: [],
      order: 0,
    }
  );

  const handleChange = (field: keyof SectionFormData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="section-editor">
      <div className="form-group">
        <label>Heading Style</label>
        <select
          value={formData.heading_style}
          onChange={(e) => handleChange('heading_style', e.target.value)}
        >
          <option value="part">Part (e.g., Part I, Part II)</option>
          <option value="section">Section (e.g., Section 1, Section 2)</option>
          <option value="custom">Custom Heading</option>
        </select>
      </div>

      <div className="form-group">
        <label>Numbering Style</label>
        <select
          value={formData.numbering_style}
          onChange={(e) => handleChange('numbering_style', e.target.value)}
        >
          <option value="roman">Roman Numerals (I, II, III)</option>
          <option value="arabic">Arabic Numbers (1, 2, 3)</option>
          <option value="none">No Numbering</option>
        </select>
      </div>

      <div className="form-group">
        <label>Title</label>
        <input
          type="text"
          value={formData.title}
          onChange={(e) => handleChange('title', e.target.value)}
          placeholder="e.g., Plant Growth, Reading Comprehension"
        />
      </div>

      <div className="form-group">
        <label>Section Instructions</label>
        {/* Use existing TipTap editor here */}
        <textarea
          value={formData.instructions}
          onChange={(e) => handleChange('instructions', e.target.value)}
          placeholder="Instructions for this section..."
          rows={4}
        />
      </div>

      <div className="form-group">
        <label>Shared Material Type</label>
        <select
          value={formData.shared_material_type}
          onChange={(e) => handleChange('shared_material_type', e.target.value)}
        >
          <option value="none">None</option>
          <option value="passage">Reading Passage</option>
          <option value="scenario">Scenario/Case Study</option>
          <option value="table">Data Table</option>
          <option value="diagram">Diagram/Image</option>
          <option value="other">Other</option>
        </select>
      </div>

      {formData.shared_material_type !== 'none' && (
        <div className="form-group">
          <label>Shared Material Content</label>
          {/* Use existing TipTap editor or specialized editor based on type */}
          <textarea
            value={formData.shared_material_content}
            onChange={(e) => handleChange('shared_material_content', e.target.value)}
            placeholder="Enter the shared material content..."
            rows={6}
          />
        </div>
      )}

      <div className="form-actions">
        <button onClick={() => onSave(formData)}>Save Section</button>
        <button onClick={onCancel} type="button">Cancel</button>
        {onDelete && (
          <button onClick={onDelete} type="button" className="danger">
            Delete Section
          </button>
        )}
      </div>
    </div>
  );
}
```

---

## 4. Shared Material Editor Component

### File: `src/components/admin/shared-material-editor.tsx` (new file)

```typescript
'use client';

import { useState } from 'react';

interface SharedMaterialEditorProps {
  type: 'passage' | 'scenario' | 'table' | 'diagram' | 'other';
  content: string;
  onChange: (content: string) => void;
  onMediaUpload?: (file: File) => Promise<string>;
}

export function SharedMaterialEditor({
  type,
  content,
  onChange,
  onMediaUpload,
}: SharedMaterialEditorProps) {
  const [uploading, setUploading] = useState(false);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || !e.target.files[0] || !onMediaUpload) return;

    const file = e.target.files[0];
    setUploading(true);

    try {
      const url = await onMediaUpload(file);
      const imgTag = `<img src="${url}" alt="${file.name}" />`;
      onChange(content + '\n' + imgTag);
    } catch (error) {
      console.error('Upload failed:', error);
    } finally {
      setUploading(false);
    }
  };

  if (type === 'table') {
    return (
      <div className="table-editor">
        <label>Table Content (HTML or Markdown)</label>
        <textarea
          value={content}
          onChange={(e) => onChange(e.target.value)}
          placeholder="<table>...</table> or | Header | ... |"
          rows={8}
        />
        <p className="hint">
          Use HTML table syntax or Markdown tables. The system will render them appropriately.
        </p>
      </div>
    );
  }

  if (type === 'diagram') {
    return (
      <div className="diagram-editor">
        <label>Diagram/Image</label>
        <input
          type="file"
          accept="image/*"
          onChange={handleImageUpload}
          disabled={uploading}
        />
        {uploading && <p>Uploading...</p>}
        {content && (
          <div className="preview">
            <h4>Preview:</h4>
            <div dangerouslySetInnerHTML={{ __html: content }} />
          </div>
        )}
      </div>
    );
  }

  // Default rich text editor for passage, scenario, other
  return (
    <div className="rich-text-editor">
      <label>Content</label>
      {/* Use existing TipTap editor component */}
      <textarea
        value={content}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Enter the content..."
        rows={10}
      />
    </div>
  );
}
```

---

## 5. Question Section Picker Component

### File: `src/components/admin/question-section-picker.tsx` (new file)

```typescript
'use client';

import { useState } from 'react';

interface Question {
  id: number;
  question_text: string;
  question_type: string;
}

interface Section {
  id: number;
  title: string;
  formatted_heading: string;
  question_ids: number[];
}

interface QuestionSectionPickerProps {
  questions: Question[];
  sections: Section[];
  onAssignToSection: (questionId: number, sectionId: number | null) => void;
  onReorderInSection: (sectionId: number, questionIds: number[]) => void;
}

export function QuestionSectionPicker({
  questions,
  sections,
  onAssignToSection,
  onReorderInSection,
}: QuestionSectionPickerProps) {
  const [selectedSection, setSelectedSection] = useState<number | null>(null);

  return (
    <div className="question-section-picker">
      <h3>Assign Questions to Sections</h3>

      <div className="sections-list">
        {sections.map((section) => (
          <div key={section.id} className="section-item">
            <h4>{section.formatted_heading}</h4>
            <div className="section-questions">
              {section.question_ids.map((qId, index) => {
                const question = questions.find((q) => q.id === qId);
                return (
                  <div key={qId} className="question-item">
                    <span>{index + 1}. {question?.question_text?.substring(0, 50)}...</span>
                    <button onClick={() => onAssignToSection(qId, null)}>
                      Remove from Section
                    </button>
                  </div>
                );
              })}
            </div>
            <button onClick={() => setSelectedSection(section.id)}>
              Add Question to Section
            </button>
          </div>
        ))}

        <div className="standalone-questions">
          <h4>Standalone Questions</h4>
          {questions
            .filter((q) => !sections.some((s) => s.question_ids.includes(q.id)))
            .map((question) => (
              <div key={question.id} className="question-item">
                <span>{question.question_text?.substring(0, 50)}...</span>
                <select
                  value=""
                  onChange={(e) => onAssignToSection(question.id, Number(e.target.value))}
                >
                  <option value="">Assign to Section...</option>
                  {sections.map((section) => (
                    <option key={section.id} value={section.id}>
                      {section.formatted_heading}
                    </option>
                  ))}
                </select>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}
```

---

## 6. Exam Editor Integration

### File: `src/components/admin/exam-editor.tsx` (modify existing)

Add a new tab for "Sections & Structure":

```typescript
// Add to existing ExamEditor component
const [activeTab, setActiveTab] = useState('basic'); // 'basic', 'settings', 'sections', 'questions'

// Add to form state
const [sections, setSections] = useState<SectionData[]>([]);

// Add sections tab to JSX
{activeTab === 'sections' && (
  <div className="sections-tab">
    <h3>Exam Structure - Parts & Sections</h3>

    <button onClick={() => {/* create new section */}}>
      + Add Section
    </button>

    <div className="sections-list">
      {sections.map((section) => (
        <div key={section.id} className="section-card">
          <h4>{section.formatted_heading}</h4>
          <p>{section.instructions}</p>
          {section.shared_material_type !== 'none' && (
            <p>Has shared material: {section.shared_material_type}</p>
          )}
          <p>{section.question_ids.length} questions</p>
          <div className="section-actions">
            <button onClick={() => {/* edit section */}}>Edit</button>
            <button onClick={() => {/* delete section */}}>Delete</button>
            <button onClick={() => {/* move up */}}>↑</button>
            <button onClick={() => {/* move down */}}>↓</button>
          </div>
        </div>
      ))}
    </div>

    <QuestionSectionPicker
      questions={questions}
      sections={sections}
      onAssignToSection={handleQuestionAssignment}
      onReorderInSection={handleQuestionReorder}
    />
  </div>
)}
```

---

## 7. Exam Preview Component

### File: `src/components/admin/exam-preview.tsx` (new file)

```typescript
'use client';

import { ExamWithSections } from '@/lib/types';

interface ExamPreviewProps {
  exam: ExamWithSections;
}

export function ExamPreview({ exam }: ExamPreviewProps) {
  return (
    <div className="exam-preview">
      <h2>{exam.exam_title} - Preview</h2>

      {exam.sections.length === 0 ? (
        <p className="no-sections">This exam has no sections. Questions will be displayed sequentially.</p>
      ) : (
        exam.sections.map((section) => (
          <div key={section.id} className="preview-section">
            <h3>{section.formatted_heading}</h3>

            {section.instructions && (
              <div className="preview-instructions">
                <h4>Instructions:</h4>
                <p>{section.instructions}</p>
              </div>
            )}

            {section.shared_material_content && (
              <div className="preview-material">
                <h4>Shared Material:</h4>
                <div dangerouslySetInnerHTML={{ __html: section.shared_material_content }} />
              </div>
            )}

            <div className="preview-questions">
              <h4>Questions ({section.question_ids.length}):</h4>
              <ul>
                {section.question_ids.map((qId, index) => (
                  <li key={qId}>Question {index + 1} (ID: {qId})</li>
                ))}
              </ul>
            </div>
          </div>
        ))
      )}

      {/* Show standalone questions */}
      {exam.questions && (
        <div className="preview-standalone">
          <h3>Standalone Questions</h3>
          <p>Questions not in any section will appear here.</p>
        </div>
      )}
    </div>
  );
}
```

---

## 8. Styling

Add CSS for the new components. You can use Tailwind CSS or add custom styles to your existing CSS file:

```css
/* Section Editor Styles */
.section-editor {
  background: white;
  padding: 24px;
  border-radius: 8px;
  border: 1px solid #e9eaf0;
}

.section-editor .form-group {
  margin-bottom: 16px;
}

.section-editor label {
  display: block;
  font-weight: 600;
  margin-bottom: 8px;
  font-size: 12px;
}

.section-editor input,
.section-editor select,
.section-editor textarea {
  width: 100%;
  padding: 10px;
  border: 1px solid #e9eaf0;
  border-radius: 6px;
  font-size: 13px;
}

.section-editor .form-actions {
  display: flex;
  gap: 12px;
  margin-top: 24px;
}

.section-editor button {
  padding: 10px 20px;
  border-radius: 6px;
  font-weight: 600;
  cursor: pointer;
}

.section-editor button.danger {
  background: #bd414c;
  color: white;
}

/* Section Card Styles */
.section-card {
  background: white;
  padding: 16px;
  border-radius: 8px;
  border: 1px solid #e9eaf0;
  margin-bottom: 12px;
}

.section-card h4 {
  margin: 0 0 8px;
  font-size: 16px;
  font-weight: 700;
}

.section-card .section-actions {
  display: flex;
  gap: 8px;
  margin-top: 12px;
}

/* Preview Styles */
.exam-preview {
  background: white;
  padding: 32px;
  border-radius: 8px;
  border: 1px solid #e9eaf0;
}

.preview-section {
  margin-bottom: 32px;
  padding-bottom: 32px;
  border-bottom: 1px solid #e9eaf0;
}

.preview-section:last-child {
  border-bottom: none;
}

.preview-instructions,
.preview-material {
  background: #f7f7fa;
  padding: 16px;
  border-radius: 6px;
  margin: 12px 0;
}
```

---

## 9. Integration Steps

### Step 1: Add Type Definitions
- Create or extend `src/lib/types.ts` with section types

### Step 2: Extend API Client
- Add sectionApi to `src/lib/api.ts`

### Step 3: Create Components
- Create `SectionEditor` component
- Create `SharedMaterialEditor` component
- Create `QuestionSectionPicker` component
- Create `ExamPreview` component

### Step 4: Integrate into ExamEditor
- Add "Sections & Structure" tab
- Load sections when editing an exam
- Save sections when submitting the form
- Handle section creation, update, deletion

### Step 5: Add Preview
- Add preview button to ExamEditor
- Show ExamPreview modal or side panel
- Update preview in real-time as sections change

### Step 6: Testing
- Test section creation
- Test section editing
- Test section deletion
- Test question assignment
- Test reordering
- Test preview
- Test save and load

---

## 10. Validation

Add validation to the SectionEditor:

```typescript
const validateSection = (data: SectionFormData): string[] => {
  const errors: string[] = [];

  if (!data.title.trim()) {
    errors.push('Title is required');
  }

  if (data.heading_style === 'custom' && !data.title.trim()) {
    errors.push('Custom heading requires a title');
  }

  if (data.shared_material_type !== 'none' && !data.shared_material_content.trim()) {
    errors.push('Shared material content is required when type is not "none"');
  }

  return errors;
};
```

---

## 11. Backend Integration Notes

### Authorization
All section API calls require the user to be authenticated and have permission to edit the exam. The backend handles this via Sanctum and role middleware.

### Active Exam Protection
The backend will reject section modifications if the exam has started attempts. Handle this in the CMS:

```typescript
try {
  await sectionApi.update(examId, sectionId, data);
} catch (error) {
  if (error.response?.status === 403) {
    alert('Cannot modify sections: Exam has active attempts');
  }
}
```

### Duplicate Prevention
The backend prevents a question from appearing in multiple sections. Handle this error gracefully:

```typescript
try {
  await sectionApi.addQuestion(sectionId, questionId, order);
} catch (error) {
  if (error.response?.data?.message?.includes('duplicate')) {
    alert('This question is already in a section');
  }
}
```

---

## 12. Priority Order

Implement in this order for best results:

1. **Type definitions** (30 min)
2. **API client extensions** (20 min)
3. **SectionEditor component** (2 hours)
4. **ExamEditor integration - basic tab** (1 hour)
5. **QuestionSectionPicker component** (2 hours)
6. **SharedMaterialEditor component** (2 hours)
7. **ExamPreview component** (1 hour)
8. **Styling** (1 hour)
9. **Validation and error handling** (1 hour)
10. **Testing** (2 hours)

**Total estimated time: ~12 hours**

---

## 13. Existing Features to Reuse

The CMS already has:
- TipTap rich text editor (use for instructions and content)
- Media upload functionality (reuse for diagrams/images)
- Exam creation/editing workflow (extend, don't replace)
- Question selection/picking (reuse and extend)
- Form validation patterns (follow existing patterns)

---

## 14. UX Considerations

### No "Group" Terminology
- Never use "Group 1", "Group 2", or similar
- Always use meaningful labels: "Part I", "Section 2", "Reading Comprehension"
- Use `formatted_heading` from backend for display

### Section Ordering
- Provide drag-and-drop or up/down buttons
- Show order numbers clearly
- Update backend on reorder

### Question Assignment
- Show clear indication of which questions are in which section
- Allow moving questions between sections
- Allow making questions standalone

### Preview
- Show exactly what students will see
- Include all formatting and styling
- Update in real-time or on explicit preview button

---

## 15. Testing Checklist

- [ ] Can create a new section
- [ ] Can edit an existing section
- [ ] Can delete a section
- [ ] Can set heading style (Part/Section/Custom)
- [ ] Can set numbering style (Roman/Arabic/None)
- [ ] Can add section instructions
- [ ] Can add shared material
- [ ] Can assign questions to sections
- [ ] Can remove questions from sections
- [ ] Can reorder sections
- [ ] Can reorder questions within sections
- [ ] Preview shows correct structure
- [ ] Preview shows correct headings
- [ ] Preview shows instructions
- [ ] Preview shows shared material
- [ ] Save loads sections correctly
- [ ] Active exam protection works
- [ ] Duplicate prevention works
- [ ] No "Group" terminology appears

---

## Conclusion

This guide provides all the necessary information to complete the CMS implementation of the exam sections feature. The backend is complete and ready to use. Follow the steps in order, reuse existing components where possible, and test thoroughly before deploying.

The student app is already functional and will display sections correctly once the CMS creates them. Focus on providing a clean, intuitive teacher interface that follows the existing CMS patterns and conventions.
