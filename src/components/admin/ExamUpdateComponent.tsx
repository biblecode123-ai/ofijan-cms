import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "sonner";
import { examApi } from "@/lib/api";

export function ExamUpdateComponent({ exam, onUpdate }: { exam: any, onUpdate: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<any>(null);
  const [isOpen, setIsOpen] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) setFile(e.target.files[0]);
  };

  const handlePreview = async () => {
    if (!file) return;
    try {
      const res = await examApi.previewUpdate(file);
      setPreview(res);
      toast.success("JSON Validated. Preview ready.");
    } catch (err: any) {
      toast.error(err.message || "Failed to preview update");
    }
  };

  const handleApply = async () => {
    if (!file) return;
    try {
        await examApi.applyUpdate(file);
        toast.success("Exam updated successfully!");
        setIsOpen(false);
        onUpdate();
    } catch (err) {
        toast.error("Failed to apply update");
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">Update Exam</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Update Existing Exam</DialogTitle>
        </DialogHeader>
        <input type="file" accept=".json" onChange={handleFileChange} />
        <Button onClick={handlePreview}>Validate and Compare</Button>
        {preview && (
            <div>
                {/* Diff UI goes here */}
                <Button onClick={handleApply}>Apply Approved Updates</Button>
            </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
