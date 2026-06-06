"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

export function AnalyticsFilters({ onFilterChange }: { onFilterChange?: (filters: any) => void }) {
  return (
    <div className="flex flex-col sm:flex-row gap-4 mb-8 bg-white p-4 rounded-lg border shadow-sm items-end">
      <div className="space-y-2 flex-1 sm:max-w-[250px]">
        <Label htmlFor="department">Department</Label>
        <Select defaultValue="all" onValueChange={(val) => onFilterChange?.({ department: val })}>
          <SelectTrigger id="department">
            <SelectValue placeholder="Select Department" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Departments</SelectItem>
            <SelectItem value="engineering">Engineering</SelectItem>
            <SelectItem value="business">Business</SelectItem>
            <SelectItem value="arts">Arts & Sciences</SelectItem>
            <SelectItem value="medicine">Medicine</SelectItem>
          </SelectContent>
        </Select>
      </div>
      
      <div className="space-y-2 flex-1 sm:max-w-[200px]">
        <Label htmlFor="date-from">Date From</Label>
        <Input type="date" id="date-from" />
      </div>

      <div className="space-y-2 flex-1 sm:max-w-[200px]">
        <Label htmlFor="date-to">Date To</Label>
        <Input type="date" id="date-to" />
      </div>
    </div>
  );
}
