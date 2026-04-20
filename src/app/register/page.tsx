"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, UserPlus, Mail, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { authApi } from "@/lib/api";
import Link from "next/link";

export default function RegisterPage() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({
        name: "",
        email: "",
        password: "",
        confirmPassword: "",
    });

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!formData.name || !formData.email || !formData.password) {
            toast.error("Please fill in all required fields");
            return;
        }

        if (formData.password !== formData.confirmPassword) {
            toast.error("Passwords do not match");
            return;
        }

        if (formData.password.length < 6) {
            toast.error("Password must be at least 6 characters");
            return;
        }

        try {
            setLoading(true);
            const response = await authApi.register({
                name: formData.name,
                email: formData.email,
                password: formData.password,
                role: "student",
            });

            toast.success("Registration successful! Please check your email to verify your account.");
            
            // Redirect to verification pending page or login
            router.push("/login?registered=true");
        } catch (error: any) {
            console.error("Registration error:", error);
            toast.error(error.message || "Registration failed");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] p-4 sm:p-6 md:p-8">
            <Card className="w-full max-w-md border-0 shadow-xl rounded-2xl">
                <CardHeader className="text-center pb-4 px-4 sm:px-6">
                    <div className="mx-auto w-12 sm:w-16 h-12 sm:h-16 bg-blue-100 rounded-full flex items-center justify-center mb-3 sm:mb-4">
                        <UserPlus className="h-6 w-6 sm:h-8 sm:w-8 text-blue-600" />
                    </div>
                    <CardTitle className="text-xl sm:text-2xl font-bold text-slate-900">
                        Create Account
                    </CardTitle>
                    <p className="text-sm sm:text-base text-slate-500 mt-2">
                        Register as a student to start taking exams
                    </p>
                </CardHeader>
                <CardContent className="px-4 sm:px-6 pb-6 sm:pb-8">
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <Label htmlFor="name">Full Name *</Label>
                            <Input
                                id="name"
                                type="text"
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                placeholder="Enter your full name"
                                required
                                className="mt-1 h-10 sm:h-11"
                            />
                        </div>

                        <div>
                            <Label htmlFor="email">Email Address *</Label>
                            <Input
                                id="email"
                                type="email"
                                value={formData.email}
                                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                placeholder="Enter your email"
                                required
                                className="mt-1 h-10 sm:h-11"
                            />
                        </div>

                        <div>
                            <Label htmlFor="password">Password *</Label>
                            <Input
                                id="password"
                                type="password"
                                value={formData.password}
                                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                placeholder="Create a password (min 6 characters)"
                                required
                                className="mt-1 h-10 sm:h-11"
                            />
                        </div>

                        <div>
                            <Label htmlFor="confirmPassword">Confirm Password *</Label>
                            <Input
                                id="confirmPassword"
                                type="password"
                                value={formData.confirmPassword}
                                onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                                placeholder="Confirm your password"
                                required
                                className="mt-1 h-10 sm:h-11"
                            />
                        </div>

                        <Button
                            type="submit"
                            disabled={loading}
                            className="w-full bg-[#4F46E5] hover:bg-[#4F46E5]/90 h-10 sm:h-11 text-sm sm:text-base"
                        >
                            {loading ? (
                                <>
                                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                    Creating Account...
                                </>
                            ) : (
                                <>
                                    <UserPlus className="h-4 w-4 mr-2" />
                                    Create Account
                                </>
                            )}
                        </Button>
                    </form>

                    <div className="mt-6 text-center">
                        <p className="text-sm sm:text-base text-slate-600">
                            Already have an account?{" "}
                            <Link href="/login" className="text-blue-600 hover:underline font-medium">
                                Sign in
                            </Link>
                        </p>
                    </div>

                    <div className="mt-4 pt-4 border-t border-slate-200">
                        <Link href="/" className="flex items-center justify-center text-sm sm:text-base text-slate-500 hover:text-slate-700">
                            <ArrowLeft className="h-4 w-4 mr-1" />
                            Back to Home
                        </Link>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
