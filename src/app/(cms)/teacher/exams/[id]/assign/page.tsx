"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
    Users,
    Search,
    Loader2,
    UserPlus,
    UserMinus,
    Building2,
    Clock,
    Mail,
    CheckCircle,
    XCircle,
    AlertCircle,
    Send,
    Eye,
    EyeOff,
    Download,
    Upload,
    FileQuestion,
} from "lucide-react";
import { teacherApi, type Exam } from "@/lib/api";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";

// Types
interface StudentAssignment {
    id: number;
    name: string;
    email: string;
    phone_number?: string;
    department_id?: number | null;
    department?: { id: number; name: string } | null;
    assigned: boolean;
    assigned_at?: string;
    completed?: boolean;
    completed_at?: string;
    score?: number;
    status: 'not_assigned' | 'assigned' | 'in_progress' | 'completed' | 'expired';
}

export default function TeacherExamAssignPage() {
    const params = useParams();
    const router = useRouter();
    const examId = parseInt(params.id as string);

    const [loading, setLoading] = useState(true);
    const [exam, setExam] = useState<Exam | null>(null);
    const [students, setStudents] = useState<StudentAssignment[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedStudents, setSelectedStudents] = useState<Set<number>>(new Set());
    const [showAssignForm, setShowAssignForm] = useState(false);
    const [assigning, setAssigning] = useState(false);

    useEffect(() => {
        if (isNaN(examId)) {
            toast.error("Invalid exam ID");
            router.push("/teacher/exams");
            return;
        }

        fetchExamData();
        fetchStudents();
    }, [examId]);

    const fetchExamData = async () => {
        try {
            const examData = await teacherApi.getExam(examId);
            // The teacher endpoints answer with { exam: {...} }.
            setExam((examData as any)?.exam ?? examData);
        } catch (error) {
            console.error("Failed to fetch exam:", error);
            toast.error("Failed to load exam details");
        }
    };

    const fetchStudents = async () => {
        try {
            setLoading(true);
            
            // Fetch teacher's students
            const studentsData = await teacherApi.getStudents();
            const allStudents = Array.isArray((studentsData as any)?.data) ? (studentsData as any).data : (Array.isArray(studentsData) ? studentsData : []);

            // Fetch existing assignments for this exam (TeacherExamAssignmentController::getAssignedStudents)
            let assignments: any[] = [];
            try {
                const assignmentsData = await teacherApi.getAssignedStudents(examId);
                assignments = Array.isArray((assignmentsData as any)?.assigned_students)
                    ? (assignmentsData as any).assigned_students
                    : (Array.isArray(assignmentsData) ? assignmentsData : []);
            } catch (assignError) {
            }

            // Merge students with assignment status
            const studentAssignments: StudentAssignment[] = allStudents.map((student: any) => {
                const assignment = assignments.find((a: any) => a.student_id === student.id);
                
                let status: StudentAssignment['status'] = 'not_assigned';
                if (assignment) {
                    const now = new Date();
                    const startDate = new Date(assignment.start_date);
                    const endDate = new Date(assignment.end_date);
                    
                    if (assignment.completed_at) {
                        status = 'completed';
                    } else if (now < startDate) {
                        status = 'assigned';
                    } else if (now >= startDate && now <= endDate) {
                        status = 'in_progress';
                    } else {
                        status = 'expired';
                    }
                }

                return {
                    id: student.id,
                    name: student.name,
                    email: student.email,
                    phone_number: student.phone_number,
                    department_id: student.department_id ?? null,
                    department: student.department ?? null,
                    assigned: !!assignment,
                    assigned_at: assignment?.assigned_at,
                    completed: !!assignment?.completed_at,
                    completed_at: assignment?.completed_at,
                    score: assignment?.score,
                    status,
                };
            });

            setStudents(studentAssignments);
        } catch (error) {
            console.error("Failed to fetch students:", error);
            toast.error("Failed to load students");
        } finally {
            setLoading(false);
        }
    };

    const toggleStudentSelection = (studentId: number) => {
        const newSelected = new Set(selectedStudents);
        if (newSelected.has(studentId)) {
            newSelected.delete(studentId);
        } else {
            newSelected.add(studentId);
        }
        setSelectedStudents(newSelected);
    };

    const toggleAllStudents = () => {
        if (selectedStudents.size === eligibleStudents.length) {
            setSelectedStudents(new Set());
        } else {
            setSelectedStudents(new Set(eligibleStudents.map(s => s.id)));
        }
    };

    const handleAssignExam = async () => {
        if (selectedStudents.size === 0) {
            toast.error("Please select at least one student");
            return;
        }

        try {
            setAssigning(true);

            // TeacherExamAssignmentController::assignStudents — the backend
            // validates the students (must be on the teacher's list and in the
            // exam's department) and reports what it skipped.
            const result: any = await teacherApi.assignStudents(
                examId,
                Array.from(selectedStudents)
            );

            const assigned = result?.assigned_count ?? result?.assigned?.length ?? 0;
            const skipped = result?.skipped ?? [];

            if (skipped.length > 0) {
                const reasons = Array.from(
                    new Set(
                        skipped.map((item: any) => item?.reason).filter(Boolean)
                    )
                ).join(", ");
                toast.warning(
                    `Assigned to ${assigned} student(s). ${skipped.length} skipped: ${reasons}.`
                );
            } else {
                toast.success(`Exam assigned to ${assigned} student(s)`);
            }

            setShowAssignForm(false);
            setSelectedStudents(new Set());
            fetchStudents(); // Refresh student list
        } catch (error) {
            console.error("Failed to assign exam:", error);
            toast.error("Failed to assign exam to students");
        } finally {
            setAssigning(false);
        }
    };

    const handleRemoveAssignment = async (studentId: number) => {
        try {
            await teacherApi.unassignStudent(examId, studentId);
            toast.success("Assignment removed successfully");
            fetchStudents(); // Refresh student list
        } catch (error) {
            console.error("Failed to remove assignment:", error);
            toast.error("Failed to remove assignment");
        }
    };

    const getStatusBadge = (status: StudentAssignment['status']) => {
        switch (status) {
            case 'not_assigned':
                return <Badge variant="outline" className="text-gray-600">Not Assigned</Badge>;
            case 'assigned':
                return <Badge className="bg-blue-100 text-blue-700">Assigned</Badge>;
            case 'in_progress':
                return <Badge className="bg-yellow-100 text-yellow-700">In Progress</Badge>;
            case 'completed':
                return <Badge className="bg-green-100 text-green-700">Completed</Badge>;
            case 'expired':
                return <Badge className="bg-red-100 text-red-700">Expired</Badge>;
            default:
                return <Badge variant="outline">Unknown</Badge>;
        }
    };

    const filteredStudents = students.filter(student =>
        student.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        student.email.toLowerCase().includes(searchQuery.toLowerCase())
    );

    /**
     * A department-scoped exam may only be assigned to the students of that
     * department. The same department name exists once per exam category, so
     * the name is compared next to the id.
     */
    const examDepartment = (exam as any)?.department as { id: number; name: string } | undefined;
    const isEligible = (student: StudentAssignment) => {
        if (!examDepartment) return true;
        if (!student.department) return true;
        return (
            student.department.id === examDepartment.id ||
            student.department.name === examDepartment.name
        );
    };

    const eligibleStudents = filteredStudents.filter(isEligible);

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center bg-[#F8FAFC]">
                <div className="flex flex-col items-center gap-3">
                    <Loader2 className="h-10 w-10 animate-spin text-[#4F46E5]" />
                    <p className="text-sm font-medium text-slate-500">Loading exam assignments...</p>
                </div>
            </div>
        );
    }

    if (!exam) {
        return (
            <div className="flex h-screen items-center justify-center bg-[#F8FAFC]">
                <div className="text-center">
                    <AlertCircle className="h-12 w-12 text-slate-400 mx-auto mb-4" />
                    <h2 className="text-lg font-semibold text-slate-900">Exam not found</h2>
                    <p className="text-slate-500 mt-2">The exam you're looking for doesn't exist.</p>
                    <Button onClick={() => router.push("/teacher/exams")} className="mt-4">
                        Back to Exams
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6 p-4 md:p-6 lg:p-8 animate-in fade-in duration-500">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900">Assign Exam</h1>
                    <p className="text-slate-500 mt-1">Manage exam assignments for students</p>
                </div>
                <div className="flex gap-2">
                    <Button
                        variant="outline"
                        onClick={() => router.push(`/teacher/exams/${examId}`)}
                    >
                        Back to Exam
                    </Button>
                    <Button
                        onClick={() => setShowAssignForm(!showAssignForm)}
                        className="flex items-center gap-2"
                    >
                        <UserPlus className="h-4 w-4" />
                        Assign to Students
                    </Button>
                </div>
            </div>

            {/* Exam Info */}
            <Card className="border-0 shadow-sm rounded-2xl">
                <CardHeader className="bg-gradient-to-r from-blue-50 to-indigo-50">
                    <CardTitle className="text-lg font-bold text-slate-900">
                        {exam.exam_title}
                    </CardTitle>
                    <div className="flex flex-wrap items-center gap-4 mt-2 text-sm text-slate-600">
                        <div className="flex items-center gap-1">
                            <FileQuestion className="h-4 w-4" />
                            <span>{exam.total_questions || 0} questions</span>
                        </div>
                        <div className="flex items-center gap-1">
                            <Clock className="h-4 w-4" />
                            <span>{exam.total_time || 0} minutes</span>
                        </div>
                        {examDepartment && (
                            <div className="flex items-center gap-1">
                                <Building2 className="h-4 w-4" />
                                <span>{examDepartment.name}</span>
                            </div>
                        )}
                        <div className="flex items-center gap-1">
                            <Users className="h-4 w-4" />
                            <span>{students.filter(s => s.assigned).length} assigned</span>
                        </div>
                        <div className="flex items-center gap-1">
                            <CheckCircle className="h-4 w-4" />
                            <span>{students.filter(s => s.completed).length} completed</span>
                        </div>
                    </div>
                </CardHeader>
            </Card>

            {/* Assignment Form */}
            {showAssignForm && (
                <Card className="border-0 shadow-sm rounded-2xl">
                    <CardHeader>
                        <CardTitle className="text-lg font-bold text-slate-900">
                            Assign Students
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-3">
                                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                                    Selected students
                                </p>
                                <p className="mt-1 text-lg font-bold text-slate-900">
                                    {selectedStudents.size}
                                </p>
                            </div>
                            <div className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-3">
                                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                                    Already assigned
                                </p>
                                <p className="mt-1 text-lg font-bold text-slate-900">
                                    {students.filter((s) => s.assigned).length}
                                </p>
                            </div>
                            <div className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-3">
                                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                                    Exam duration
                                </p>
                                <p className="mt-1 text-lg font-bold text-slate-900">
                                    {exam.total_time || 0} min
                                </p>
                            </div>
                        </div>

                        <p className="text-sm text-slate-500">
                            The exam duration, password and availability are the ones saved
                            on the exam itself. Assigned students receive the exam in
                            their catalogue and can open it once you move it to the
                            <span className="font-semibold text-slate-700"> Started</span>{" "}
                            status.
                        </p>

                        {selectedStudents.size > 0 ? (
                            <ul className="flex flex-wrap gap-2">
                                {Array.from(selectedStudents).map((id) => {
                                    const student = students.find((s) => s.id === id);
                                    if (!student) return null;
                                    return (
                                        <li key={id}>
                                            <Badge
                                                variant="secondary"
                                                className="flex items-center gap-1 rounded-full pl-3"
                                            >
                                                {student.name}
                                                <button
                                                    type="button"
                                                    onClick={() => toggleStudentSelection(id)}
                                                    className="rounded-full p-0.5 hover:bg-slate-200"
                                                    aria-label={`Remove ${student.name}`}
                                                >
                                                    <XCircle className="h-3.5 w-3.5" />
                                                </button>
                                            </Badge>
                                        </li>
                                    );
                                })}
                            </ul>
                        ) : (
                            <p className="text-sm text-amber-600">
                                Select at least one student from the list below.
                            </p>
                        )}

                        <div className="flex justify-end gap-2 pt-4">
                            <Button variant="outline" onClick={() => setShowAssignForm(false)}>
                                Cancel
                            </Button>
                            <Button
                                onClick={handleAssignExam}
                                disabled={selectedStudents.size === 0 || assigning}
                                className="flex items-center gap-2"
                            >
                                {assigning ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                    <Send className="h-4 w-4" />
                                )}
                                Assign to {selectedStudents.size} Student(s)
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Students List */}
            <Card className="border-0 shadow-sm rounded-2xl">
                <CardHeader className="bg-white border-b border-slate-50">
                    <div className="flex items-center justify-between">
                        <CardTitle className="text-lg font-bold text-slate-900">
                            Students ({eligibleStudents.length})
                        </CardTitle>
                        <div className="flex items-center gap-2">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
                                <Input
                                    placeholder="Search students..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="pl-10 rounded-xl w-64"
                                />
                            </div>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={toggleAllStudents}
                                className="flex items-center gap-2"
                            >
                                {selectedStudents.size === eligibleStudents.length ? (
                                    <XCircle className="h-4 w-4" />
                                ) : (
                                    <CheckCircle className="h-4 w-4" />
                                )}
                                {selectedStudents.size === eligibleStudents.length ? 'Deselect All' : 'Select All'}
                            </Button>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="p-0">
                    {filteredStudents.length > 0 ? (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="bg-slate-50/50 text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
                                        <th className="py-4 px-6 text-left">
                                            <input
                                                type="checkbox"
                                                checked={selectedStudents.size === eligibleStudents.length && eligibleStudents.length > 0}
                                                onChange={toggleAllStudents}
                                                className="rounded"
                                            />
                                        </th>
                                        <th className="py-4 px-6 text-left">Student</th>
                                        <th className="py-4 px-6 text-left">Email</th>
                                        <th className="py-4 px-6 text-left">Department</th>
                                        <th className="py-4 px-6 text-left">Phone</th>
                                        <th className="py-4 px-6 text-left">Status</th>
                                        <th className="py-4 px-6 text-left">Assigned</th>
                                        <th className="py-4 px-6 text-left">Completed</th>
                                        <th className="py-4 px-6 text-left">Score</th>
                                        <th className="py-4 px-6 text-left">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredStudents.map((student) => (
                                        <tr key={student.id} className="hover:bg-slate-50/50 transition-colors">
                                            <td className="py-4 px-6">
                                                <input
                                                    type="checkbox"
                                                    checked={selectedStudents.has(student.id)}
                                                    onChange={() => toggleStudentSelection(student.id)}
                                                    disabled={student.assigned || !isEligible(student)}
                                                    className="rounded"
                                                />
                                            </td>
                                            <td className="py-4 px-6">
                                                <div className="flex items-center gap-2">
                                                    <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
                                                        <span className="text-xs font-medium text-blue-700">
                                                            {student.name.charAt(0).toUpperCase()}
                                                        </span>
                                                    </div>
                                                    <span className="font-medium text-slate-900">{student.name}</span>
                                                </div>
                                            </td>
                                            <td className="py-4 px-6">
                                                <div className="flex items-center gap-1 text-slate-600">
                                                    <Mail className="h-3 w-3" />
                                                    <span>{student.email}</span>
                                                </div>
                                            </td>
                                            <td className="py-4 px-6 text-slate-600">
                                                {student.department?.name || (
                                                    <span className="text-amber-600 text-xs">No department</span>
                                                )}
                                            </td>
                                            <td className="py-4 px-6 text-slate-600">
                                                {student.phone_number || '-'}
                                            </td>
                                            <td className="py-4 px-6">
                                                {getStatusBadge(student.status)}
                                            </td>
                                            <td className="py-4 px-6 text-slate-600">
                                                {student.assigned_at ? new Date(student.assigned_at).toLocaleDateString() : '-'}
                                            </td>
                                            <td className="py-4 px-6 text-slate-600">
                                                {student.completed_at ? new Date(student.completed_at).toLocaleDateString() : '-'}
                                            </td>
                                            <td className="py-4 px-6">
                                                {student.score !== undefined ? (
                                                    <div className="flex items-center gap-1">
                                                        <span className={`font-semibold ${
                                                            student.score >= 80 ? 'text-green-600' :
                                                            student.score >= 60 ? 'text-yellow-600' : 'text-red-600'
                                                        }`}>
                                                            {student.score}%
                                                        </span>
                                                    </div>
                                                ) : (
                                                    <span className="text-slate-400">-</span>
                                                )}
                                            </td>
                                            <td className="py-4 px-6">
                                                <div className="flex items-center gap-2">
                                                    {student.completed && (
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={() => router.push(`/teacher/exams/${examId}/results/${student.id}`)}
                                                            className="flex items-center gap-1"
                                                        >
                                                            <Eye className="h-3 w-3" />
                                                            Results
                                                        </Button>
                                                    )}
                                                    {student.assigned && !student.completed && (
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={() => handleRemoveAssignment(student.id)}
                                                            className="flex items-center gap-1 text-red-600 hover:text-red-700"
                                                        >
                                                            <UserMinus className="h-3 w-3" />
                                                            Remove
                                                        </Button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center py-12 text-slate-400">
                            <Users className="h-12 w-12 opacity-20 mb-4" />
                            <p className="text-sm font-medium">No students found</p>
                            <p className="text-xs mt-1">
                                {searchQuery ? "Try adjusting your search." : "No students available for assignment."}
                            </p>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Next step of the teacher workflow: the questions of the exam. */}
            <div className="flex justify-end">
                <Button
                    onClick={() => router.push(`/teacher/exams/${examId}/questions`)}
                    className="flex items-center gap-2"
                >
                    Continue to the questions
                    <FileQuestion className="h-4 w-4" />
                </Button>
            </div>
        </div>
    );
}
