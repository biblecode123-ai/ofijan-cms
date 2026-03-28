"use client";

import React from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, GraduationCap, Briefcase, Heart, Newspaper, Trophy, Microscope, Gamepad2, Laptop } from "lucide-react";

interface DynamicCategoryFormProps {
  category: string;
  metadata: any;
  onChange: (metadata: any) => void;
}

const categoryIcons: Record<string, React.ReactNode> = {
  "Academics": <GraduationCap className="h-4 w-4" />,
  "English Language": <FileText className="h-4 w-4" />,
  "Exit Exam Tips": <Trophy className="h-4 w-4" />,
  "Grade 12 Study Materials": <GraduationCap className="h-4 w-4" />,
  "Healthy": <Heart className="h-4 w-4" />,
  "Jobs": <Briefcase className="h-4 w-4" />,
  "Mathematics": <FileText className="h-4 w-4" />,
  "News": <Newspaper className="h-4 w-4" />,
  "Past Exam Questions": <FileText className="h-4 w-4" />,
  "Scholarship Opportunities": <Trophy className="h-4 w-4" />,
  "Science": <Microscope className="h-4 w-4" />,
  "Science Subjects": <Microscope className="h-4 w-4" />,
  "Sport": <Gamepad2 className="h-4 w-4" />,
  "Tech Tips": <Laptop className="h-4 w-4" />,
  "University Entrance Preparation": <GraduationCap className="h-4 w-4" />
};

export function DynamicCategoryForm({ category, metadata, onChange }: DynamicCategoryFormProps) {
  const handleInputChange = (field: string, value: string) => {
    onChange({
      ...metadata,
      [field]: value
    });
  };

  const renderAcademicsForm = () => (
    <CardContent className="space-y-6 pt-6 bg-slate-50/10">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">
            Subject Area <span className="text-red-500">*</span>
          </Label>
          <Select value={metadata.subject_area || ''} onValueChange={(value) => handleInputChange('subject_area', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select subject area" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="mathematics">Mathematics</SelectItem>
              <SelectItem value="science">Science</SelectItem>
              <SelectItem value="languages">Languages</SelectItem>
              <SelectItem value="social_studies">Social Studies</SelectItem>
              <SelectItem value="arts">Arts</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">
            Grade Level <span className="text-red-500">*</span>
          </Label>
          <Select value={metadata.grade_level || ''} onValueChange={(value) => handleInputChange('grade_level', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select grade level" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="elementary">Elementary (K-5)</SelectItem>
              <SelectItem value="middle">Middle School (6-8)</SelectItem>
              <SelectItem value="high">High School (9-12)</SelectItem>
              <SelectItem value="university">University</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Learning Objectives</Label>
          <Textarea
            placeholder="What will students learn?"
            value={metadata.learning_objectives || ''}
            onChange={(e) => handleInputChange('learning_objectives', e.target.value)}
            rows={3}
          />
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Prerequisites</Label>
          <Input
            placeholder="Required prior knowledge"
            value={metadata.prerequisites || ''}
            onChange={(e) => handleInputChange('prerequisites', e.target.value)}
          />
        </div>
      </div>
    </CardContent>
  );

  const renderEnglishLanguageForm = () => (
    <CardContent className="space-y-6 pt-6 bg-slate-50/10">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Language Skill</Label>
          <Select value={metadata.language_skill || ''} onValueChange={(value) => handleInputChange('language_skill', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select skill focus" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="reading">Reading Comprehension</SelectItem>
              <SelectItem value="writing">Writing Skills</SelectItem>
              <SelectItem value="speaking">Speaking & Pronunciation</SelectItem>
              <SelectItem value="grammar">Grammar & Syntax</SelectItem>
              <SelectItem value="vocabulary">Vocabulary Building</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Proficiency Level</Label>
          <Select value={metadata.proficiency_level || ''} onValueChange={(value) => handleInputChange('proficiency_level', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select proficiency level" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="beginner">Beginner (A1-A2)</SelectItem>
              <SelectItem value="intermediate">Intermediate (B1-B2)</SelectItem>
              <SelectItem value="advanced">Advanced (C1-C2)</SelectItem>
              <SelectItem value="native">Native Level</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Target Audience</Label>
          <Input
            placeholder="e.g. ESL students, business professionals"
            value={metadata.target_audience || ''}
            onChange={(e) => handleInputChange('target_audience', e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Practice Exercises</Label>
          <Textarea
            placeholder="Describe practice activities"
            value={metadata.practice_exercises || ''}
            onChange={(e) => handleInputChange('practice_exercises', e.target.value)}
            rows={3}
          />
        </div>
      </div>
    </CardContent>
  );

  const renderExitExamTipsForm = () => (
    <CardContent className="space-y-6 pt-6 bg-slate-50/10">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Exam Type</Label>
          <Select value={metadata.exam_type || ''} onValueChange={(value) => handleInputChange('exam_type', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select exam type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="national">National Exit Exam</SelectItem>
              <SelectItem value="regional">Regional Assessment</SelectItem>
              <SelectItem value="university">University Entrance</SelectItem>
              <SelectItem value="certification">Professional Certification</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Subject Focus</Label>
          <Input
            placeholder="e.g. Mathematics, English, Science"
            value={metadata.subject_focus || ''}
            onChange={(e) => handleInputChange('subject_focus', e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Study Timeline</Label>
          <Select value={metadata.study_timeline || ''} onValueChange={(value) => handleInputChange('study_timeline', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select preparation timeline" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="1_week">1 Week Before</SelectItem>
              <SelectItem value="2_weeks">2 Weeks Before</SelectItem>
              <SelectItem value="1_month">1 Month Before</SelectItem>
              <SelectItem value="3_months">3 Months Before</SelectItem>
              <SelectItem value="6_months">6 Months Before</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Key Tips</Label>
          <Textarea
            placeholder="Essential exam preparation tips"
            value={metadata.key_tips || ''}
            onChange={(e) => handleInputChange('key_tips', e.target.value)}
            rows={3}
          />
        </div>
      </div>
    </CardContent>
  );

  const renderGrade12MaterialsForm = () => (
    <CardContent className="space-y-6 pt-6 bg-slate-50/10">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Subject</Label>
          <Select value={metadata.subject || ''} onValueChange={(value) => handleInputChange('subject', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select subject" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="mathematics">Mathematics</SelectItem>
              <SelectItem value="physics">Physics</SelectItem>
              <SelectItem value="chemistry">Chemistry</SelectItem>
              <SelectItem value="biology">Biology</SelectItem>
              <SelectItem value="english">English</SelectItem>
              <SelectItem value="history">History</SelectItem>
              <SelectItem value="geography">Geography</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Material Type</Label>
          <Select value={metadata.material_type || ''} onValueChange={(value) => handleInputChange('material_type', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select material type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="notes">Study Notes</SelectItem>
              <SelectItem value="exercises">Practice Exercises</SelectItem>
              <SelectItem value="past_papers">Past Exam Papers</SelectItem>
              <SelectItem value="textbook">Textbook Chapters</SelectItem>
              <SelectItem value="video">Video Lessons</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Chapter/Topic</Label>
          <Input
            placeholder="Specific chapter or topic"
            value={metadata.chapter_topic || ''}
            onChange={(e) => handleInputChange('chapter_topic', e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Difficulty Level</Label>
          <Select value={metadata.difficulty_level || ''} onValueChange={(value) => handleInputChange('difficulty_level', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select difficulty" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="basic">Basic</SelectItem>
              <SelectItem value="intermediate">Intermediate</SelectItem>
              <SelectItem value="advanced">Advanced</SelectItem>
              <SelectItem value="exam_prep">Exam Preparation</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </CardContent>
  );

  const renderHealthyForm = () => (
    <CardContent className="space-y-6 pt-6 bg-slate-50/10">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Health Category</Label>
          <Select value={metadata.health_category || ''} onValueChange={(value) => handleInputChange('health_category', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select health category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="physical">Physical Health</SelectItem>
              <SelectItem value="mental">Mental Health</SelectItem>
              <SelectItem value="nutrition">Nutrition</SelectItem>
              <SelectItem value="exercise">Exercise & Fitness</SelectItem>
              <SelectItem value="sleep">Sleep Health</SelectItem>
              <SelectItem value="prevention">Disease Prevention</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Target Age Group</Label>
          <Select value={metadata.age_group || ''} onValueChange={(value) => handleInputChange('age_group', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select age group" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="children">Children (5-12)</SelectItem>
              <SelectItem value="teens">Teenagers (13-18)</SelectItem>
              <SelectItem value="adults">Adults (19-64)</SelectItem>
              <SelectItem value="seniors">Seniors (65+)</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Health Benefits</Label>
          <Textarea
            placeholder="List the health benefits"
            value={metadata.health_benefits || ''}
            onChange={(e) => handleInputChange('health_benefits', e.target.value)}
            rows={3}
          />
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Recommendations</Label>
          <Textarea
            placeholder="Health recommendations and guidelines"
            value={metadata.recommendations || ''}
            onChange={(e) => handleInputChange('recommendations', e.target.value)}
            rows={3}
          />
        </div>
      </div>
    </CardContent>
  );

  const renderJobsForm = () => (
    <CardContent className="space-y-6 pt-6 bg-slate-50/10">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">
            Job Location <span className="text-red-500">*</span>
          </Label>
          <Input
            placeholder="e.g. Remote, New York, US"
            value={metadata.location || ''}
            onChange={(e) => handleInputChange('location', e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Salary / Compensation</Label>
          <Input
            placeholder="e.g. $5000/mo or Negotiable"
            value={metadata.salary || ''}
            onChange={(e) => handleInputChange('salary', e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">
            Department / Position <span className="text-red-500">*</span>
          </Label>
          <Input
            placeholder="e.g. Engineering, Sales"
            value={metadata.department || ''}
            onChange={(e) => handleInputChange('department', e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Skills Required</Label>
          <Input
            placeholder="e.g. React, Node.js, SQL"
            value={metadata.skills || ''}
            onChange={(e) => handleInputChange('skills', e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Experience Level</Label>
          <Select value={metadata.experience_level || ''} onValueChange={(value) => handleInputChange('experience_level', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select experience level" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="entry">Entry Level (0-2 years)</SelectItem>
              <SelectItem value="mid">Mid Level (3-5 years)</SelectItem>
              <SelectItem value="senior">Senior Level (5-10 years)</SelectItem>
              <SelectItem value="executive">Executive Level (10+ years)</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Company Type</Label>
          <Input
            placeholder="e.g. Startup, Corporation, NGO"
            value={metadata.company_type || ''}
            onChange={(e) => handleInputChange('company_type', e.target.value)}
          />
        </div>
      </div>
    </CardContent>
  );

  const renderMathematicsForm = () => (
    <CardContent className="space-y-6 pt-6 bg-slate-50/10">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Math Topic</Label>
          <Select value={metadata.math_topic || ''} onValueChange={(value) => handleInputChange('math_topic', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select math topic" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="algebra">Algebra</SelectItem>
              <SelectItem value="geometry">Geometry</SelectItem>
              <SelectItem value="calculus">Calculus</SelectItem>
              <SelectItem value="statistics">Statistics</SelectItem>
              <SelectItem value="trigonometry">Trigonometry</SelectItem>
              <SelectItem value="probability">Probability</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Grade Level</Label>
          <Select value={metadata.grade_level || ''} onValueChange={(value) => handleInputChange('grade_level', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select grade level" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="elementary">Elementary (K-5)</SelectItem>
              <SelectItem value="middle">Middle School (6-8)</SelectItem>
              <SelectItem value="high">High School (9-12)</SelectItem>
              <SelectItem value="university">University</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Problem Types</Label>
          <Textarea
            placeholder="e.g. Word problems, equations, proofs"
            value={metadata.problem_types || ''}
            onChange={(e) => handleInputChange('problem_types', e.target.value)}
            rows={2}
          />
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Learning Methods</Label>
          <Textarea
            placeholder="Teaching approaches and methods"
            value={metadata.learning_methods || ''}
            onChange={(e) => handleInputChange('learning_methods', e.target.value)}
            rows={2}
          />
        </div>
      </div>
    </CardContent>
  );

  const renderNewsForm = () => (
    <CardContent className="space-y-6 pt-6 bg-slate-50/10">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">News Category</Label>
          <Select value={metadata.news_category || ''} onValueChange={(value) => handleInputChange('news_category', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select news category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="politics">Politics</SelectItem>
              <SelectItem value="business">Business</SelectItem>
              <SelectItem value="technology">Technology</SelectItem>
              <SelectItem value="education">Education</SelectItem>
              <SelectItem value="health">Health</SelectItem>
              <SelectItem value="sports">Sports</SelectItem>
              <SelectItem value="entertainment">Entertainment</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">News Type</Label>
          <Select value={metadata.news_type || ''} onValueChange={(value) => handleInputChange('news_type', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select news type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="breaking">Breaking News</SelectItem>
              <SelectItem value="analysis">Analysis</SelectItem>
              <SelectItem value="opinion">Opinion</SelectItem>
              <SelectItem value="investigation">Investigation</SelectItem>
              <SelectItem value="update">Update</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Source</Label>
          <Input
            placeholder="News source or publication"
            value={metadata.source || ''}
            onChange={(e) => handleInputChange('source', e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Date Published</Label>
          <Input
            type="date"
            value={metadata.date_published || ''}
            onChange={(e) => handleInputChange('date_published', e.target.value)}
          />
        </div>
      </div>
    </CardContent>
  );

  const renderPastExamQuestionsForm = () => (
    <CardContent className="space-y-6 pt-6 bg-slate-50/10">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Exam Year</Label>
          <Input
            placeholder="e.g. 2023, 2024"
            value={metadata.exam_year || ''}
            onChange={(e) => handleInputChange('exam_year', e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Exam Board</Label>
          <Select value={metadata.exam_board || ''} onValueChange={(value) => handleInputChange('exam_board', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select exam board" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="national">National Examination Board</SelectItem>
              <SelectItem value="regional">Regional Examination Board</SelectItem>
              <SelectItem value="international">International Examination Board</SelectItem>
              <SelectItem value="university">University Examination Board</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Subject</Label>
          <Select value={metadata.subject || ''} onValueChange={(value) => handleInputChange('subject', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select subject" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="mathematics">Mathematics</SelectItem>
              <SelectItem value="english">English</SelectItem>
              <SelectItem value="physics">Physics</SelectItem>
              <SelectItem value="chemistry">Chemistry</SelectItem>
              <SelectItem value="biology">Biology</SelectItem>
              <SelectItem value="history">History</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Question Type</Label>
          <Select value={metadata.question_type || ''} onValueChange={(value) => handleInputChange('question_type', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select question type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="multiple_choice">Multiple Choice</SelectItem>
              <SelectItem value="short_answer">Short Answer</SelectItem>
              <SelectItem value="essay">Essay</SelectItem>
              <SelectItem value="practical">Practical</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Difficulty</Label>
          <Select value={metadata.difficulty || ''} onValueChange={(value) => handleInputChange('difficulty', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select difficulty" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="easy">Easy</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="hard">Hard</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Mark Scheme</Label>
          <Textarea
            placeholder="Marking scheme or answer key"
            value={metadata.mark_scheme || ''}
            onChange={(e) => handleInputChange('mark_scheme', e.target.value)}
            rows={3}
          />
        </div>
      </div>
    </CardContent>
  );

  const renderScholarshipForm = () => (
    <CardContent className="space-y-6 pt-6 bg-slate-50/10">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">
            Scholarship Type <span className="text-red-500">*</span>
          </Label>
          <Select value={metadata.scholarship_type || ''} onValueChange={(value) => handleInputChange('scholarship_type', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select scholarship type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="merit">Merit-based</SelectItem>
              <SelectItem value="need">Need-based</SelectItem>
              <SelectItem value="athletic">Athletic</SelectItem>
              <SelectItem value="minority">Minority</SelectItem>
              <SelectItem value="international">International</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">
            Amount <span className="text-red-500">*</span>
          </Label>
          <Input
            placeholder="e.g. $5000, Full Tuition"
            value={metadata.amount || ''}
            onChange={(e) => handleInputChange('amount', e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Education Level</Label>
          <Select value={metadata.education_level || ''} onValueChange={(value) => handleInputChange('education_level', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select education level" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="undergraduate">Undergraduate</SelectItem>
              <SelectItem value="graduate">Graduate</SelectItem>
              <SelectItem value="postgraduate">Postgraduate</SelectItem>
              <SelectItem value="phd">PhD</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Application Deadline</Label>
          <Input
            type="date"
            value={metadata.application_deadline || ''}
            onChange={(e) => handleInputChange('application_deadline', e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Eligibility Criteria</Label>
          <Textarea
            placeholder="Who can apply for this scholarship"
            value={metadata.eligibility_criteria || ''}
            onChange={(e) => handleInputChange('eligibility_criteria', e.target.value)}
            rows={3}
          />
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Application Requirements</Label>
          <Textarea
            placeholder="Documents and information needed"
            value={metadata.application_requirements || ''}
            onChange={(e) => handleInputChange('application_requirements', e.target.value)}
            rows={3}
          />
        </div>
      </div>
    </CardContent>
  );

  const renderScienceForm = () => (
    <CardContent className="space-y-6 pt-6 bg-slate-50/10">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Science Branch</Label>
          <Select value={metadata.science_branch || ''} onValueChange={(value) => handleInputChange('science_branch', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select science branch" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="physics">Physics</SelectItem>
              <SelectItem value="chemistry">Chemistry</SelectItem>
              <SelectItem value="biology">Biology</SelectItem>
              <SelectItem value="earth_science">Earth Science</SelectItem>
              <SelectItem value="astronomy">Astronomy</SelectItem>
              <SelectItem value="environmental">Environmental Science</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Topic Area</Label>
          <Input
            placeholder="Specific topic or concept"
            value={metadata.topic_area || ''}
            onChange={(e) => handleInputChange('topic_area', e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Difficulty Level</Label>
          <Select value={metadata.difficulty_level || ''} onValueChange={(value) => handleInputChange('difficulty_level', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select difficulty" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="basic">Basic</SelectItem>
              <SelectItem value="intermediate">Intermediate</SelectItem>
              <SelectItem value="advanced">Advanced</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Practical Applications</Label>
          <Textarea
            placeholder="Real-world applications and examples"
            value={metadata.practical_applications || ''}
            onChange={(e) => handleInputChange('practical_applications', e.target.value)}
            rows={3}
          />
        </div>
      </div>
    </CardContent>
  );

  const renderScienceSubjectsForm = () => (
    <CardContent className="space-y-6 pt-6 bg-slate-50/10">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Subject</Label>
          <Select value={metadata.subject || ''} onValueChange={(value) => handleInputChange('subject', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select subject" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="physics">Physics</SelectItem>
              <SelectItem value="chemistry">Chemistry</SelectItem>
              <SelectItem value="biology">Biology</SelectItem>
              <SelectItem value="computer_science">Computer Science</SelectItem>
              <SelectItem value="mathematics">Mathematics</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Grade Level</Label>
          <Select value={metadata.grade_level || ''} onValueChange={(value) => handleInputChange('grade_level', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select grade level" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="elementary">Elementary (K-5)</SelectItem>
              <SelectItem value="middle">Middle School (6-8)</SelectItem>
              <SelectItem value="high">High School (9-12)</SelectItem>
              <SelectItem value="university">University</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Curriculum</Label>
          <Select value={metadata.curriculum || ''} onValueChange={(value) => handleInputChange('curriculum', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select curriculum" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="national">National Curriculum</SelectItem>
              <SelectItem value="international">International (IB, Cambridge)</SelectItem>
              <SelectItem value="state">State Curriculum</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Laboratory Requirements</Label>
          <Textarea
            placeholder="Lab equipment and safety requirements"
            value={metadata.lab_requirements || ''}
            onChange={(e) => handleInputChange('lab_requirements', e.target.value)}
            rows={3}
          />
        </div>
      </div>
    </CardContent>
  );

  const renderSportForm = () => (
    <CardContent className="space-y-6 pt-6 bg-slate-50/10">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Sport Type</Label>
          <Select value={metadata.sport_type || ''} onValueChange={(value) => handleInputChange('sport_type', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select sport type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="team">Team Sports</SelectItem>
              <SelectItem value="individual">Individual Sports</SelectItem>
              <SelectItem value="water">Water Sports</SelectItem>
              <SelectItem value="winter">Winter Sports</SelectItem>
              <SelectItem value="extreme">Extreme Sports</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Specific Sport</Label>
          <Input
            placeholder="e.g. Football, Basketball, Swimming"
            value={metadata.specific_sport || ''}
            onChange={(e) => handleInputChange('specific_sport', e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Skill Level</Label>
          <Select value={metadata.skill_level || ''} onValueChange={(value) => handleInputChange('skill_level', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select skill level" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="beginner">Beginner</SelectItem>
              <SelectItem value="intermediate">Intermediate</SelectItem>
              <SelectItem value="advanced">Advanced</SelectItem>
              <SelectItem value="professional">Professional</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Training Focus</Label>
          <Textarea
            placeholder="Training techniques and focus areas"
            value={metadata.training_focus || ''}
            onChange={(e) => handleInputChange('training_focus', e.target.value)}
            rows={3}
          />
        </div>
      </div>
    </CardContent>
  );

  const renderTechTipsForm = () => (
    <CardContent className="space-y-6 pt-6 bg-slate-50/10">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Technology Category</Label>
          <Select value={metadata.tech_category || ''} onValueChange={(value) => handleInputChange('tech_category', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select tech category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="software">Software</SelectItem>
              <SelectItem value="hardware">Hardware</SelectItem>
              <SelectItem value="programming">Programming</SelectItem>
              <SelectItem value="web_development">Web Development</SelectItem>
              <SelectItem value="mobile">Mobile Technology</SelectItem>
              <SelectItem value="ai_ml">AI & Machine Learning</SelectItem>
              <SelectItem value="cybersecurity">Cybersecurity</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Difficulty Level</Label>
          <Select value={metadata.difficulty_level || ''} onValueChange={(value) => handleInputChange('difficulty_level', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select difficulty" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="beginner">Beginner</SelectItem>
              <SelectItem value="intermediate">Intermediate</SelectItem>
              <SelectItem value="advanced">Advanced</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Tools/Software</Label>
          <Input
            placeholder="e.g. VS Code, Photoshop, Python"
            value={metadata.tools_software || ''}
            onChange={(e) => handleInputChange('tools_software', e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Prerequisites</Label>
          <Textarea
            placeholder="Required knowledge or skills"
            value={metadata.prerequisites || ''}
            onChange={(e) => handleInputChange('prerequisites', e.target.value)}
            rows={3}
          />
        </div>
      </div>
    </CardContent>
  );

  const renderUniversityPrepForm = () => (
    <CardContent className="space-y-6 pt-6 bg-slate-50/10">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">University Type</Label>
          <Select value={metadata.university_type || ''} onValueChange={(value) => handleInputChange('university_type', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select university type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="public">Public University</SelectItem>
              <SelectItem value="private">Private University</SelectItem>
              <SelectItem value="international">International University</SelectItem>
              <SelectItem value="community">Community College</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Study Field</Label>
          <Select value={metadata.study_field || ''} onValueChange={(value) => handleInputChange('study_field', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select field of study" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="stem">STEM</SelectItem>
              <SelectItem value="business">Business</SelectItem>
              <SelectItem value="arts">Arts & Humanities</SelectItem>
              <SelectItem value="social_sciences">Social Sciences</SelectItem>
              <SelectItem value="health">Health Sciences</SelectItem>
              <SelectItem value="law">Law</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Entrance Exam</Label>
          <Select value={metadata.entrance_exam || ''} onValueChange={(value) => handleInputChange('entrance_exam', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select entrance exam" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="sat">SAT</SelectItem>
              <SelectItem value="act">ACT</SelectItem>
              <SelectItem value="gre">GRE</SelectItem>
              <SelectItem value="gmat">GMAT</SelectItem>
              <SelectItem value="national">National Entrance Exam</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Preparation Timeline</Label>
          <Select value={metadata.preparation_timeline || ''} onValueChange={(value) => handleInputChange('preparation_timeline', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select timeline" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="3_months">3 Months</SelectItem>
              <SelectItem value="6_months">6 Months</SelectItem>
              <SelectItem value="1_year">1 Year</SelectItem>
              <SelectItem value="2_years">2 Years</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Application Tips</Label>
          <Textarea
            placeholder="Tips for university applications"
            value={metadata.application_tips || ''}
            onChange={(e) => handleInputChange('application_tips', e.target.value)}
            rows={3}
          />
        </div>
        <div className="space-y-2">
          <Label className="text-slate-700 font-semibold">Requirements</Label>
          <Textarea
            placeholder="Academic and other requirements"
            value={metadata.requirements || ''}
            onChange={(e) => handleInputChange('requirements', e.target.value)}
            rows={3}
          />
        </div>
      </div>
    </CardContent>
  );

  const renderFormByCategory = () => {
    switch (category) {
      case "Academics":
        return renderAcademicsForm();
      case "English Language":
        return renderEnglishLanguageForm();
      case "Exit Exam Tips":
        return renderExitExamTipsForm();
      case "Grade 12 Study Materials":
        return renderGrade12MaterialsForm();
      case "Healthy":
        return renderHealthyForm();
      case "Jobs":
        return renderJobsForm();
      case "Mathematics":
        return renderMathematicsForm();
      case "News":
        return renderNewsForm();
      case "Past Exam Questions":
        return renderPastExamQuestionsForm();
      case "Scholarship Opportunities":
        return renderScholarshipForm();
      case "Science":
        return renderScienceForm();
      case "Science Subjects":
        return renderScienceSubjectsForm();
      case "Sport":
        return renderSportForm();
      case "Tech Tips":
        return renderTechTipsForm();
      case "University Entrance Preparation":
        return renderUniversityPrepForm();
      default:
        return null;
    }
  };

  if (!category || !renderFormByCategory()) {
    return null;
  }

  return (
    <Card className="border-slate-200/60 shadow-sm overflow-hidden mt-6">
      <CardHeader className="bg-gradient-to-r from-blue-600 to-purple-600 text-white border-b pb-4">
        <div className="flex items-center gap-2">
          {categoryIcons[category] || <FileText className="h-4 w-4" />}
          <CardTitle className="text-lg">{category} Details</CardTitle>
        </div>
      </CardHeader>
      {renderFormByCategory()}
    </Card>
  );
}
