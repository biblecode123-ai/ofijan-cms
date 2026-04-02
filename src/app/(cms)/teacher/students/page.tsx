"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
    Users,
    Plus,
    Search,
    Loader2,
    Upload,
    Mail,
    Trash2,
} from "lucide-react";
import { teacherApi } from "@/lib/api";

interface StudentData {
    id: number;
    teacher_id: number;
    student_id: number;
    student: {
        id: number;
        name: string;
        email: string;
        phone_number?: string;
        avatar?: string;
        is_active: boolean;
    };
}

export default function TeacherStudentsPage() {
    const [loading, setLoading] = useState(true);
    const [students, setStudents] = useState<StudentData[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [showRegister, setShowRegister] = useState(false);
    const [newStudent, setNewStudent] = useState({ name: "", email: "", password: "", phone_number: "" });
    const [registering, setRegistering] = useState(false);

    useEffect(() => {
        fetchStudents();
    }, []);

    async function fetchStudents() {
        try {
            setLoading(true);
            const res = await teacherApi.getStudents(1, 50);
            const list = res.data ?? res ?? [];
            setStudents(Array.isArray(list) ? list : []);
        } catch (err) {
            console.error("Failed to fetch students:", err);
            setStudents([]);
        } finally {
            setLoading(false);
        }
    }

    async function handleRegister() {
        if (!newStudent.name || !newStudent.email) return;
        try {
            setRegistering(true);
            await teacherApi.registerStudent(newStudent);
            setNewStudent({ name: "", email: "", password: "", phone_number: "" });
            setShowRegister(false);
            await fetchStudents();
        } catch (err) {
            console.error("Failed to register student:", err);
        } finally {
            setRegistering(false);
        }
    }

    async function handleRemove(studentId: number) {
        if (!confirm("Remove this student from your list?")) return;
        try {
            await teacherApi.removeStudent(studentId);
            setStudents((prev) => prev.filter((s) => s.student_id !== studentId));
        } catch (err) {
            console.error("Failed to remove student:", err);
        }
    }

    const filteredStudents = students.filter((s) => {
        const name = s.student?.name?.toLowerCase() ?? "";
        const email = s.student?.email?.toLowerCase() ?? "";
        const q = searchQuery.toLowerCase();
        return name.includes(q) || email.includes(q);
    });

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
                    <h1 className="text-3xl font-bold text-slate-900">My Students</h1>
                    <p className="text-slate-500 mt-1">{students.length} students registered</p>
                </div>
                <div className="flex gap-2">
                    <Button
                        variant="outline"
                        className="rounded-xl gap-2"
                        onClick={() => (window.location.href = "/teacher/students/import")}
                    >
                        <Upload className="h-4 w-4" />
                        Import
                    </Button>
                    <Button
                        className="bg-[#4F46E5] hover:bg-[#4F46E5]/90 rounded-xl font-semibold shadow-md gap-2"
                        onClick={() => setShowRegister(!showRegister)}
                    >
                        <Plus className="h-4 w-4" />
                        Add Student
                    </Button>
                </div>
            </div>

            {/* Register Form */}
            {showRegister && (
                <Card className="border-0 shadow-sm rounded-2xl">
                    <CardHeader>
                        <CardTitle className="text-lg font-bold text-slate-900">Register New Student</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <Input
                                placeholder="Full Name *"
                                value={newStudent.name}
                                onChange={(e) => setNewStudent({ ...newStudent, name: e.target.value })}
                                className="rounded-xl"
                            />
                            <Input
                                placeholder="Email *"
                                type="email"
                                value={newStudent.email}
                                onChange={(e) => setNewStudent({ ...newStudent, email: e.target.value })}
                                className="rounded-xl"
                            />
                            <Input
                                placeholder="Password (default: password123)"
                                type="password"
                                value={newStudent.password}
                                onChange={(e) => setNewStudent({ ...newStudent, password: e.target.value })}
                                className="rounded-xl"
                            />
                            <Input
                                placeholder="Phone Number"
                                value={newStudent.phone_number}
                                onChange={(e) => setNewStudent({ ...newStudent, phone_number: e.target.value })}
                                className="rounded-xl"
                            />
                        </div>
                        <div className="flex gap-2 mt-4">
                            <Button
                                className="bg-[#4F46E5] hover:bg-[#4F46E5]/90 rounded-xl"
                                onClick={handleRegister}
                                disabled={registering || !newStudent.name || !newStudent.email}
                            >
                                {registering ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                                Register
                            </Button>
                            <Button variant="outline" className="rounded-xl" onClick={() => setShowRegister(false)}>
                                Cancel
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Search */}
            <Card className="border-0 shadow-sm rounded-2xl">
                <CardContent className="p-4">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <Input
                            placeholder="Search students by name or email..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-10 rounded-xl"
                        />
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
                                        <th className="py-4 px-6 text-left">Name</th>
                                        <th className="py-4 px-6 text-left">Email</th>
                                        <th className="py-4 px-6 text-left">Phone</th>
                                        <th className="py-4 px-6 text-left">Status</th>
                                        <th className="py-4 px-6 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredStudents.map((item) => (
                                        <tr key={item.id} className="hover:bg-slate-50/50 transition-colors group">
                                            <td className="py-4 px-6">
                                                <span className="font-semibold text-slate-900 group-hover:text-[#4F46E5] transition-colors">
                                                    {item.student?.name ?? "Unknown"}
                                                </span>
                                            </td>
                                            <td className="py-4 px-6 text-slate-500">
                                                <div className="flex items-center gap-2">
                                                    <Mail className="h-3 w-3" />
                                                    {item.student?.email ?? "-"}
                                                </div>
                                            </td>
                                            <td className="py-4 px-6 text-slate-500">
                                                {item.student?.phone_number ?? "-"}
                                            </td>
                                            <td className="py-4 px-6">
                                                {item.student?.is_active ? (
                                                    <Badge className="bg-green-100 text-green-700">Active</Badge>
                                                ) : (
                                                    <Badge className="bg-gray-100 text-gray-700">Inactive</Badge>
                                                )}
                                            </td>
                                            <td className="py-4 px-6 text-right">
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-8 w-8 text-slate-400 hover:text-red-500"
                                                    onClick={() => handleRemove(item.student_id)}
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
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
                                {searchQuery ? "Try adjusting your search." : "Add students to get started!"}
                            </p>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
