"use client";

import React, { useState, useEffect } from "react";
import { getToken } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Plus,
  RefreshCw,
  Search,
  Edit,
  Trash2,
  BookOpen,
} from "lucide-react";

interface Course {
  id: number;
  name: string;
  code: string;
  college_id: number;
  college_name: string;
  department_id: number;
  department_name: string;
  description: string;
  credits: number;
  credit_hours: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface College {
  id: number;
  name: string;
}

interface Department {
  id: number;
  name: string;
}

export default function CoursesPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [colleges, setColleges] = useState<College[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [collegeFilter, setCollegeFilter] = useState<string>("all");
  const [departmentFilter, setDepartmentFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const fetchCourses = async (deptsList?: Department[]) => {
    try {
      setLoading(true);
      setError(null);
      const token = getToken();

      let targetDepts = deptsList || departments;
      if (targetDepts.length === 0) {
        const response = await fetch("/api/departments", {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        });
        const result = await response.json();
        const data = result?.data?.data ?? result?.data ?? result ?? [];
        targetDepts = Array.isArray(data) ? data : [];
        setDepartments(targetDepts);
      }

      if (targetDepts.length === 0) {
        setCourses([]);
        return;
      }

      // Fetch courses for each department in parallel
      const coursesPromises = targetDepts.map(async (dept) => {
        try {
          const response = await fetch(`/api/curriculum/department/${dept.id}/courses`, {
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          });
          if (!response.ok) return [];
          const result = await response.json();
          const data = result?.data?.data ?? result?.data ?? result ?? [];
          return Array.isArray(data) ? data : [];
        } catch (err) {
          console.error(`Error fetching courses for department ${dept.id}:`, err);
          return [];
        }
      });

      const coursesResults = await Promise.all(coursesPromises);
      const allCourses = coursesResults.flat();
      setCourses(allCourses);
    } catch (err) {
      console.error("Error fetching courses:", err);
      setError((err as Error)?.message || "Failed to load courses. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const fetchColleges = async () => {
    try {
      const token = getToken();
      const response = await fetch("/api/colleges", {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });
      const result = await response.json();
      // Handle paginated or flat responses
      const data = result?.data?.data ?? result?.data ?? result ?? [];
      setColleges(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Error fetching colleges:", err);
    }
  };

  const fetchDepartments = async () => {
    try {
      const token = getToken();
      const response = await fetch("/api/departments", {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });
      const result = await response.json();
      // Handle paginated or flat responses
      const data = result?.data?.data ?? result?.data ?? result ?? [];
      const depts = Array.isArray(data) ? data : [];
      setDepartments(depts);
      return depts;
    } catch (err) {
      console.error("Error fetching departments:", err);
      return [];
    }
  };

  useEffect(() => {
    const init = async () => {
      await fetchColleges();
      const depts = await fetchDepartments();
      await fetchCourses(depts);
    };
    init();
  }, []);

  const deleteCourse = async (id: number) => {
    if (!confirm("Are you sure you want to delete this course?")) return;

    try {
      const token = getToken();
      const response = await fetch(`/api/curriculum/courses/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (response.ok) {
        fetchCourses();
      } else {
        console.error("Failed to delete course:", response.status);
      }
    } catch (err) {
      console.error("Error deleting course:", err);
    }
  };

  const filteredCourses = courses.filter((course) => {
    const matchesSearch = 
      course.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      course.code.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCollege = collegeFilter === "all" || course.college_id === parseInt(collegeFilter);
    const matchesDepartment = departmentFilter === "all" || course.department_id === parseInt(departmentFilter);
    const matchesStatus = statusFilter === "all" || 
      (statusFilter === "active" && course.is_active) ||
      (statusFilter === "inactive" && !course.is_active);
    
    return matchesSearch && matchesCollege && matchesDepartment && matchesStatus;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-4">
        <p className="text-red-500">{error}</p>
        <Button onClick={() => fetchCourses()} variant="outline">
          <RefreshCw className="h-4 w-4 mr-2" />
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Courses</h1>
          <p className="text-muted-foreground mt-1">
            Manage academic courses
          </p>
        </div>
        <Button onClick={() => (window.location.href = "/admin/courses/create")}>
          <Plus className="h-4 w-4 mr-2" />
          Add Course
        </Button>
      </div>

      <Card>
        <CardContent className="p-6">
          <div className="flex gap-4 mb-6">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search courses..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <Select value={collegeFilter} onValueChange={setCollegeFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Filter by college" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Colleges</SelectItem>
                {colleges.map((college) => (
                  <SelectItem key={college.id} value={college.id.toString()}>
                    {college.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={departmentFilter} onValueChange={setDepartmentFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Filter by department" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Departments</SelectItem>
                {departments.map((dept) => (
                  <SelectItem key={dept.id} value={dept.id.toString()}>
                    {dept.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>College</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Credits</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredCourses.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                      No courses found
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredCourses.map((course) => (
                    <TableRow key={course.id}>
                      <TableCell className="font-medium">{course.code}</TableCell>
                      <TableCell>{course.name}</TableCell>
                      <TableCell>{course.college_name}</TableCell>
                      <TableCell>{course.department_name}</TableCell>
                      <TableCell>{course.credit_hours ?? course.credits}</TableCell>
                      <TableCell>
                        {course.is_active ? (
                          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                            Inactive
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => (window.location.href = `/admin/courses/${course.id}`)}
                          >
                            <Edit className="h-3 w-3 mr-1" />
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => deleteCourse(course.id)}
                          >
                            <Trash2 className="h-3 w-3 mr-1" />
                            Delete
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
