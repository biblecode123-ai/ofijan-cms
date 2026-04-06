"use client";

import React, { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle, XCircle, Mail } from "lucide-react";
import { toast } from "sonner";
import { authApi } from "@/lib/api";

function VerifyEmailContent() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const token = searchParams.get("token");

    const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
    const [message, setMessage] = useState("Verifying your email...");
    const [resending, setResending] = useState(false);

    useEffect(() => {
        if (!token) {
            setStatus("error");
            setMessage("No verification token found. Please check your email link.");
            return;
        }

        verifyEmail();
    }, [token]);

    const verifyEmail = async () => {
        try {
            setStatus("loading");
            const response = await authApi.verifyEmail(token as string);
            
            if (response.success) {
                setStatus("success");
                setMessage(response.message || "Your email has been verified successfully!");
                toast.success("Email verified!");
            } else {
                setStatus("error");
                setMessage(response.message || "Verification failed. Please try again.");
                toast.error("Verification failed");
            }
        } catch (error: any) {
            console.error("Verification error:", error);
            setStatus("error");
            setMessage(error.message || "An error occurred during verification.");
            toast.error("Verification failed");
        }
    };

    const resendVerification = async () => {
        setResending(true);
        try {
            const response = await authApi.resendVerification();
            if (response.success) {
                toast.success("Verification email sent!");
            } else {
                toast.error(response.message || "Failed to resend verification email");
            }
        } catch (error: any) {
            console.error("Resend error:", error);
            toast.error("Failed to resend verification email");
        } finally {
            setResending(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] p-4">
            <Card className="w-full max-w-md border-0 shadow-xl rounded-2xl">
                <CardHeader className="text-center pb-4">
                    <div className="mx-auto w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mb-4">
                        {status === "loading" && <Loader2 className="h-8 w-8 text-blue-600 animate-spin" />}
                        {status === "success" && <CheckCircle className="h-8 w-8 text-green-600" />}
                        {status === "error" && <XCircle className="h-8 w-8 text-red-600" />}
                    </div>
                    <CardTitle className="text-2xl font-bold text-slate-900">
                        {status === "loading" && "Verifying Email"}
                        {status === "success" && "Email Verified!"}
                        {status === "error" && "Verification Failed"}
                    </CardTitle>
                </CardHeader>
                <CardContent className="text-center space-y-4">
                    <p className="text-slate-600">{message}</p>

                    {status === "success" && (
                        <div className="space-y-3">
                            <p className="text-sm text-slate-500">
                                You can now log in to your account and start taking exams.
                            </p>
                            <Button 
                                onClick={() => router.push("/login")}
                                className="w-full bg-[#4F46E5] hover:bg-[#4F46E5]/90"
                            >
                                Go to Login
                            </Button>
                        </div>
                    )}

                    {status === "error" && (
                        <div className="space-y-3">
                            <Button 
                                variant="outline"
                                onClick={verifyEmail}
                                className="w-full"
                            >
                                Try Again
                            </Button>
                            <Button 
                                variant="ghost"
                                onClick={resendVerification}
                                disabled={resending}
                                className="w-full"
                            >
                                {resending ? (
                                    <>
                                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                        Sending...
                                    </>
                                ) : (
                                    <>
                                        <Mail className="h-4 w-4 mr-2" />
                                        Resend Verification Email
                                    </>
                                )}
                            </Button>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}

export default function VerifyEmailPage() {
    return (
        <Suspense fallback={
            <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC]">
                <Card className="w-full max-w-md border-0 shadow-xl rounded-2xl">
                    <CardHeader className="text-center pb-4">
                        <div className="mx-auto w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mb-4">
                            <Loader2 className="h-8 w-8 text-blue-600 animate-spin" />
                        </div>
                        <CardTitle className="text-2xl font-bold text-slate-900">Loading...</CardTitle>
                    </CardHeader>
                </Card>
            </div>
        }>
            <VerifyEmailContent />
        </Suspense>
    );
}
