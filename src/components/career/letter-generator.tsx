"use client";

import React, { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { 
  FileText, 
  Sparkles, 
  Copy, 
  Download,
  RefreshCw,
  Send,
  Zap,
  Target,
  PenTool,
  CheckCircle2
} from "lucide-react";
import { userApi } from "@/lib/api";
import { toast } from "sonner";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";

export function LetterGenerator() {
  const [loading, setLoading] = useState(false);
  const [jobDescription, setJobDescription] = useState("");
  const [tone, setTone] = useState("professional");
  const [generatedLetter, setGeneratedLetter] = useState("");

  const handleGenerate = async () => {
    if (!jobDescription) {
      toast.error("Please provide a job description first");
      return;
    }

    try {
      setLoading(true);
      const { letter } = await userApi.generateApplicationLetter(jobDescription, tone);
      setGeneratedLetter(letter);
      toast.success("Application letter generated!");
    } catch (error) {
      console.error("Letter generation failed:", error);
      toast.error("Failed to generate letter. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(generatedLetter);
    toast.success("Copied to clipboard!");
  };

  return (
    <div className="max-w-5xl mx-auto space-y-10 animate-in fade-in slide-in-from-bottom-6 duration-700">
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-10">
        {/* Input Panel */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="border-none shadow-2xl shadow-[#594fb6]500/5 rounded-[2.5rem] overflow-hidden bg-white">
            <CardHeader className="bg-slate-900 text-white p-8">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-[#594fb6]500/20 rounded-xl">
                  <Target className="h-5 w-5 text-[#594fb6]400" />
                </div>
                <CardTitle className="text-xl font-black">Target Context</CardTitle>
              </div>
              <CardDescription className="text-slate-400 font-bold text-[10px] uppercase tracking-widest italic">Alignment Engine</CardDescription>
            </CardHeader>
            <CardContent className="p-8 space-y-8">
              <div className="space-y-3">
                <Label className="text-slate-700 font-black text-[10px] uppercase tracking-wider ml-1">Job Description / Requirements</Label>
                <Textarea 
                  placeholder="Paste the job requirements here to help AI align your letter..."
                  className="min-h-[220px] rounded-2xl bg-slate-50 border-slate-200 focus:bg-white transition-all font-medium resize-none p-5 text-sm leading-relaxed"
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                />
                <div className="flex items-center gap-2 text-[10px] text-slate-400 font-bold px-2">
                   <Zap className="h-3 w-3 text-amber-500" />
                   AI will analyze these keywords for optimal matching.
                </div>
              </div>

              <div className="space-y-3">
                <Label className="text-slate-700 font-black text-[10px] uppercase tracking-wider ml-1">Communication Tone</Label>
                <Select value={tone} onValueChange={setTone}>
                  <SelectTrigger className="h-12 rounded-xl bg-slate-50 border-slate-200 font-bold focus:ring-[#594fb6]500/20">
                    <SelectValue placeholder="Select tone" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-slate-200 shadow-xl overflow-hidden">
                    <SelectItem value="professional" className="font-bold py-3 text-sm">Professional & Bold</SelectItem>
                    <SelectItem value="creative" className="font-bold py-3 text-sm">Creative & Impactful</SelectItem>
                    <SelectItem value="enthusiastic" className="font-bold py-3 text-sm">Enthusiastic & High Energy</SelectItem>
                    <SelectItem value="minimalist" className="font-bold py-3 text-sm">Direct & Minimalist</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Button 
                className="w-full h-14 bg-[#594fb6]600 hover:bg-[#594fb6]700 text-white font-black uppercase text-xs tracking-[0.2em] rounded-2xl shadow-lg ring-4 ring-[#594fb6]600/10 active:scale-95 transition-all gap-4"
                onClick={handleGenerate}
                disabled={loading}
              >
                {loading ? (
                  <RefreshCw className="h-5 w-5 animate-spin" />
                ) : (
                  <Sparkles className="h-5 w-5" />
                )}
                Initialize Writer
              </Button>
            </CardContent>
          </Card>
          
          <div className="p-8 rounded-[2rem] bg-gradient-to-br from-slate-900 to-slate-800 text-white shadow-xl">
             <div className="flex items-center gap-3 mb-4">
                <div className="p-2 bg-[#594fb6]500/20 rounded-xl border border-[#594fb6]500/20">
                   <PenTool className="h-5 w-5 text-[#594fb6]400" />
                </div>
                <h4 className="font-black text-lg">AI Integration</h4>
             </div>
             <p className="text-slate-400 text-xs font-medium leading-relaxed">
                By clicking "Initialize Writer", our AI will synthesize your stored CV data with the job requirements provided above to craft a custom-tailored application letter.
             </p>
             <div className="mt-6 flex items-center gap-2 text-[10px] font-black text-[#594fb6]400 uppercase tracking-widest">
                <CheckCircle2 className="h-3 w-3" />
                CV Data Synchronized
             </div>
          </div>
        </div>

        {/* Output Panel */}
        <div className="lg:col-span-3">
          <Card className="border-none shadow-2xl h-full flex flex-col rounded-[2.5rem] overflow-hidden bg-white border border-slate-100">
            <CardHeader className="bg-slate-50/80 border-b p-8 flex flex-row items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-indigo-100 rounded-xl text-indigo-600">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-xl font-black text-slate-800">Generated Letter</CardTitle>
                  <CardDescription className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Masterpiece Draft</CardDescription>
                </div>
              </div>
              
              <div className="flex gap-2">
                <Button 
                  variant="outline" 
                  size="icon" 
                  onClick={copyToClipboard}
                  disabled={!generatedLetter}
                  className="h-10 w-10 rounded-xl border-2 border-slate-200 hover:border-indigo-500 hover:text-indigo-600 hover:bg-indigo-50 transition-all shadow-sm"
                >
                  <Copy className="h-4 w-4" />
                </Button>
                <Button 
                   variant="outline" 
                   size="icon"
                   disabled={!generatedLetter}
                   className="h-10 w-10 rounded-xl border-2 border-slate-200 hover:border-emerald-500 hover:text-emerald-600 hover:bg-emerald-50 transition-all shadow-sm"
                >
                  <Download className="h-4 w-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0 flex-grow relative overflow-hidden bg-slate-50/30">
              {generatedLetter ? (
                <div className="p-10 font-bold text-slate-700 leading-loose whitespace-pre-line text-sm bg-white m-8 rounded-3xl shadow-sm border border-slate-100 animate-in zoom-in-95 duration-500">
                   {generatedLetter}
                </div>
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-12 text-center space-y-6">
                  <div className="relative">
                    <div className="absolute inset-0 bg-[#594fb6]500/20 blur-2xl rounded-full scale-150 animate-pulse" />
                    <div className="relative p-6 rounded-full bg-white border border-slate-100 shadow-xl">
                       <PenTool className="h-12 w-12 text-slate-200" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-lg font-black text-slate-800">Ready to write?</h3>
                    <p className="text-slate-400 max-w-xs text-xs font-medium leading-relaxed">
                      Provide a job description and click initialize to see AI generate your cover letter.
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
            <CardFooter className="bg-slate-50/50 p-6 border-t flex justify-end gap-3">
               <Button 
                variant="ghost" 
                className="rounded-xl font-bold uppercase text-[10px] tracking-widest text-slate-500 hover:text-slate-800 h-10 px-6 gap-2"
                onClick={() => setGeneratedLetter("")}
              >
                 <RefreshCw className="h-3 w-3" />
                 Clear Draft
               </Button>
               <Button 
                className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-black uppercase text-[10px] tracking-widest px-8 shadow-lg shadow-indigo-600/20 h-10 gap-2"
                disabled={!generatedLetter}
              >
                  Review & Send <Send className="h-3 w-3" />
               </Button>
            </CardFooter>
          </Card>
        </div>
      </div>
    </div>
  );
}
