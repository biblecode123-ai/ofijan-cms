"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
    DialogFooter,
} from "@/components/ui/dialog";
import {
    Users,
    Search,
    Loader2,
    Upload,
    Download,
    Mail,
    BarChart,
    UserPlus,
} from "lucide-react";
import { ApiError, teacherApi, departmentApi } from "@/lib/api";
import { toast } from "sonner"; // Changed import to use sonner

// Types
interface Student {
    id: number;
    name: string;
    email: string;
    status: string;
    exams_taken: number;
    avg_score: number;
    last_activity: string;
    enrolled_at: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function TeacherStudentsPage() {
    const router = useRouter();
    const [loading, setLoading] = useState(true);
    const [students, setStudents] = useState<Student[]>([]);
    const [departments, setDepartments] = useState<any[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [filterStatus, setFilterStatus] = useState<string>("all");
    const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
    const [savingStudent, setSavingStudent] = useState(false);
    const [newStudent, setNewStudent] = useState({ name: "", email: "", password: "", department_id: "" });

    const fetchStudents = useCallback(async () => {
        try {
            setLoading(true);

            // Fetch students and departments
            const [res, deptRes] = await Promise.all([
                teacherApi.getStudents(1, 100),
                departmentApi.getAll()
            ]);

            const list = res.data ?? res ?? [];
            setDepartments(deptRes || []);

            // Transform to Student interface
            const transformedStudents: Student[] = (Array.isArray(list) ? list : []).map((student: any) => ({
                id: student.id,
                name: student.name,
                email: student.email,
                status: student.is_active || student.status === 'active' ? "active" : "inactive",
                exams_taken: student.exams_count ?? 0,
                avg_score: student.average_score ?? 0,
                last_activity: student.updated_at || student.created_at,
                enrolled_at: student.created_at,
            }));

            setStudents(transformedStudents);
        } catch (err) {
            console.error("Failed to fetch students:", err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchStudents();
    }, [fetchStudents]);

    const handleAddStudent = async () => {
        // The backend enforces these too (email unique, password min 6) — check
        // here so the teacher gets an instant, specific message.
        const name = newStudent.name.trim();
        const email = newStudent.email.trim();
        if (!name) { toast.error("Please enter the student's name"); return; }
        if (!EMAIL_RE.test(email)) { toast.error("Please enter a valid email address"); return; }
        if ((newStudent.password || "").length < 6) { toast.error("Password must be at least 6 characters"); return; }
        if (!newStudent.department_id) { toast.error("Please select a department"); return; }

        try {
            setSavingStudent(true);
            await teacherApi.registerStudent({
                ...newStudent,
                name,
                email,
                department_id: Number(newStudent.department_id),
            });
            toast.success("Student account created — they can now sign in to the Online Examination System");
            setIsAddDialogOpen(false);
            setNewStudent({ name: "", email: "", password: "", department_id: "" });
            await fetchStudents();
        } catch (err) {
            console.error("Failed to add student:", err);
            // Prefer the backend's field-level message ("email has already been
            // taken") over the generic 422 wrapper text.
            const apiErrors = err instanceof ApiError ? err.errors : undefined;
            const message =
                apiErrors && Object.keys(apiErrors).length > 0
                    ? Object.values(apiErrors)[0][0]
                    : (err as Error)?.message || "Failed to add student";
            toast.error(message);
        } finally {
            setSavingStudent(false);
        }
    };

    const filteredStudents = students.filter((student) => {
        const matchesSearch =
            student.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            student.email.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesStatus = filterStatus === "all" || student.status === filterStatus;
        return matchesSearch && matchesStatus;
    });

    const getStatusBadge = (status: string) => {
        switch (status.toLowerCase()) {
            case "active":
                return <Badge className="bg-green-100 text-green-700">Active</Badge>;
            case "inactive":
                return <Badge className="bg-gray-100 text-gray-700">Inactive</Badge>;
            default:
                return <Badge variant="outline" className="capitalize">{status}</Badge>;
        }
    };

    const formatDate = (dateString: string) => {
        if (!dateString) return "-";
        try {
            const date = new Date(dateString);
            return date.toLocaleDateString();
        } catch {
            return "-";
        }
    };

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center bg-[#F8FAFC]">
                <div className="flex flex-col items-center gap-3">
                    <Loader2 className="h-10 w-10 animate-spin text-[#4F46E5]" />
                    <p className="text-sm font-medium text-slate-500">Loading students...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6 p-4 md:p-6 lg:p-8 animate-in fade-in duration-500">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900">Student Management</h1>
                    <p className="text-slate-500 mt-1">Create login accounts for your students and manage who sits your exams</p>
                </div>
                <div className="flex gap-2">
                    <Button variant="outline" className="rounded-xl font-semibold gap-2" onClick={() => router.push("/teacher/students/import")}>
                        <Upload className="h-4 w-4" />
                        Import Students
                    </Button>
                    <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
                        <DialogTrigger asChild>
                            <Button className="bg-[#4F46E5] hover:bg-[#4F46E5]/90 rounded-xl font-semibold shadow-md gap-2">
                                <UserPlus className="h-4 w-4" />
                                Add Student
                            </Button>
                        </DialogTrigger>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>Add New Student</DialogTitle>
                            </DialogHeader>
                             <div className="space-y-4 py-4">
                                <div className="space-y-1.5">
                                    <Label htmlFor="student-name">Full name</Label>
                                    <Input id="student-name" placeholder="Name" value={newStudent.name} onChange={(e) => setNewStudent({...newStudent, name: e.target.value})} />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="student-email">Email (login for the Online Examination System)</Label>
                                    <Input id="student-email" type="email" placeholder="Email" value={newStudent.email} onChange={(e) => setNewStudent({...newStudent, email: e.target.value})} />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="student-password">Password (min 6 characters)</Label>
                                    <Input id="student-password" type="password" placeholder="Password" value={newStudent.password} onChange={(e) => setNewStudent({...newStudent, password: e.target.value})} />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="student-department">Department</Label>
                                    <select
                                        id="student-department"
                                        className="w-full p-2 border rounded-md"
                                        value={newStudent.department_id}
                                        onChange={(e) => setNewStudent({...newStudent, department_id: e.target.value})}
                                    >
                                        <option value="">Select Department</option>
                                        {departments.map(dept => (
                                            <option key={dept.id} value={dept.id}>{dept.name}</option>
                                        ))}
                                    </select>
                                    <p className="text-xs text-slate-400">
                                        Required — a student without a department cannot open exams.
                                    </p>
                                </div>
                            </div>
                            <DialogFooter>
                                <Button variant="outline" onClick={() => setIsAddDialogOpen(false)}>Cancel</Button>
                                <Button onClick={handleAddStudent} disabled={savingStudent}>
                                    {savingStudent && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                                    Create Account
                                </Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>
                </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                <Card className="border-0 shadow-sm rounded-2xl overflow-hidden">
                    <CardContent className="p-6">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm font-medium text-slate-500 mb-1">Total Students</p>
                                <p className="text-3xl font-bold text-slate-900">{students.length}</p>
                            </div>
                            <div className="p-3 rounded-xl bg-blue-500 text-white">
                                <Users className="h-6 w-6" />
                            </div>
                        </div>
                    </CardContent>
                </Card>
                <Card className="border-0 shadow-sm rounded-2xl overflow-hidden">
                    <CardContent className="p-6">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm font-medium text-slate-500 mb-1">Active Students</p>
                                <p className="text-3xl font-bold text-slate-900">
                                    {students.filter(s => s.status === "active").length}
                                </p>
                            </div>
                            <div className="p-3 rounded-xl bg-green-500 text-white">
                                <Users className="h-6 w-6" />
                            </div>
                        </div>
                    </CardContent>
                </Card>
                <Card className="border-0 shadow-sm rounded-2xl overflow-hidden">
                    <CardContent className="p-6">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm font-medium text-slate-500 mb-1">Inactive Students</p>
                                <p className="text-3xl font-bold text-slate-900">
                                    {students.filter(s => s.status === "inactive").length}
                                </p>
                            </div>
                            <div className="p-3 rounded-xl bg-gray-500 text-white">
                                <Users className="h-6 w-6" />
                            </div>
                        </div>
                    </CardContent>
                </Card>
                <Card className="border-0 shadow-sm rounded-2xl overflow-hidden">
                    <CardContent className="p-6">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm font-medium text-slate-500 mb-1">Avg Exams Taken</p>
                                <p className="text-3xl font-bold text-slate-900">
                                    {students.length > 0
                                        ? Math.round(students.reduce((sum, s) => sum + s.exams_taken, 0) / students.length)
                                        : 0}
                                </p>
                            </div>
                            <div className="p-3 rounded-xl bg-purple-500 text-white">
                                <BarChart className="h-6 w-6" />
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Filters */}
            <Card className="border-0 shadow-sm rounded-2xl">
                <CardContent className="p-4">
                    <div className="flex flex-col md:flex-row gap-4">
                        <div className="flex-1">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
                                <Input
                                    placeholder="Search students by name or email..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="pl-10 rounded-xl"
                                />
                            </div>
                        </div>
                        <div className="flex gap-2">
                            <Button
                                variant={filterStatus === "all" ? "default" : "outline"}
                                size="sm"
                                onClick={() => setFilterStatus("all")}
                                className="rounded-lg"
                            >
                                All
                            </Button>
                            <Button
                                variant={filterStatus === "active" ? "default" : "outline"}
                                size="sm"
                                onClick={() => setFilterStatus("active")}
                                className="rounded-lg"
                            >
                                Active
                            </Button>
                            <Button
                                variant={filterStatus === "inactive" ? "default" : "outline"}
                                size="sm"
                                onClick={() => setFilterStatus("inactive")}
                                className="rounded-lg"
                            >
                                Inactive
                            </Button>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Students List */}
            <Card className="border-0 shadow-sm rounded-2xl overflow-hidden">
                <CardHeader className="bg-white border-b border-slate-50">
                    <CardTitle className="text-lg font-bold text-slate-900">
                        Students ({filteredStudents.length})
                    </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                    {filteredStudents.length > 0 ? (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="bg-slate-50/50 text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
                                        <th className="py-4 px-6 text-left">Student</th>
                                        <th className="py-4 px-6 text-left">Status</th>
                                        <th className="py-4 px-6 text-right">Exams Taken</th>
                                        <th className="py-4 px-6 text-right">Avg Score</th>
                                        <th className="py-4 px-6 text-right">Enrolled</th>
                                        <th className="py-4 px-6 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredStudents.map((student) => (
                                        <tr key={student.id} className="hover:bg-slate-50/50 transition-colors group">
                                            <td className="py-4 px-6">
                                                <div>
                                                    <span className="font-semibold text-slate-900 group-hover:text-[#4F46E5] transition-colors">
                                                        {student.name}
                                                    </span>
                                                    <p className="text-xs text-slate-400">{student.email}</p>
                                                </div>
                                            </td>
                                            <td className="py-4 px-6">{getStatusBadge(student.status)}</td>
                                            <td className="py-4 px-6 text-right text-slate-500 font-medium">
                                                {student.exams_taken}
                                            </td>
                                            <td className="py-4 px-6 text-right text-slate-500 font-medium">
                                                {student.avg_score > 0 ? `${student.avg_score}%` : "-"}
                                            </td>
                                            <td className="py-4 px-6 text-right text-slate-500 font-medium">
                                                {formatDate(student.enrolled_at)}
                                            </td>
                                            <td className="py-4 px-6 text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-8 w-8 text-slate-400 hover:text-[#4F46E5]"
                                                        onClick={() => router.push(`/teacher/students/${student.id}`)}
                                                    >
                                                        <BarChart className="h-4 w-4" />
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-8 w-8 text-slate-400 hover:text-[#4F46E5]"
                                                    >
                                                        <Mail className="h-4 w-4" />
                                                    </Button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="flex flex-col h-48 items-center justify-center text-slate-400 gap-2">
                            <div className="p-4 rounded-full bg-slate-50">
                                <Users className="h-6 w-6 opacity-20" />
                            </div>
                            <p className="text-sm font-medium">No students found.</p>
                            <p className="text-xs">
                                {searchQuery || filterStatus !== "all"
                                    ? "Try adjusting your search or filters."
                                    : "Create an account with \"Add Student\" — students sign in to the Online Examination System with it."}
                            </p>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
