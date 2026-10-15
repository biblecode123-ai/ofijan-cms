"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { telegramCampaignApi, type TelegramCampaign } from "@/lib/api";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

export default function AdminTelegramPage() {
  const router = useRouter();
  const [campaigns, setCampaigns] = useState<TelegramCampaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  const fetchCampaigns = async (page = 1, search = "") => {
    try {
      setLoading(true);
      setError(null);

      const data = await telegramCampaignApi.getAll();

      let filteredData = data;
      if (search) {
        filteredData = filteredData.filter(
          (c: any) =>
            c.title.toLowerCase().includes(search.toLowerCase()) ||
            c.id.toString().includes(search)
        );
      }

      const total = filteredData.length;
      const totalPages = Math.ceil(total / pagination.limit);
      const paginatedData = filteredData.slice(
        (page - 1) * pagination.limit,
        page * pagination.limit
      );

      setCampaigns(paginatedData);
      setPagination({ page, limit: pagination.limit, total, totalPages });
    } catch (err: any) {
      console.error("Failed to fetch campaigns:", err);
      setError(err?.message || "Failed to load campaigns. Please try again.");
      setCampaigns([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCampaigns();
  }, []);

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    fetchCampaigns(1, query);
  };

  const handlePageChange = (page: number) => {
    fetchCampaigns(page, searchQuery);
  };

  const handleSend = async (campaign: TelegramCampaign) => {
    try {
      await telegramCampaignApi.send(campaign.id);
      toast.success("Campaign sent successfully");
      fetchCampaigns(pagination.page, searchQuery);
    } catch (err) {
      toast.error("Failed to send campaign");
    }
  };

  const handleSchedule = async (campaign: TelegramCampaign) => {
    try {
      // In a real app, you'd show a date picker
      const scheduledAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      await telegramCampaignApi.schedule(campaign.id, scheduledAt);
      toast.success("Campaign scheduled");
      fetchCampaigns(pagination.page, searchQuery);
    } catch (err) {
      toast.error("Failed to schedule campaign");
    }
  };

  const handleCancel = async (campaign: TelegramCampaign) => {
    try {
      await telegramCampaignApi.cancel(campaign.id);
      toast.success("Campaign cancelled");
      fetchCampaigns(pagination.page, searchQuery);
    } catch (err) {
      toast.error("Failed to cancel campaign");
    }
  };

  const handleDelete = async (campaign: TelegramCampaign) => {
    if (!confirm(`Are you sure you want to delete "${campaign.title}"?`)) return;

    try {
      await telegramCampaignApi.delete(campaign.id);
      toast.success("Campaign deleted successfully");
      fetchCampaigns(pagination.page, searchQuery);
    } catch (err) {
      toast.error("Failed to delete campaign");
    }
  };

  const columns: Column<TelegramCampaign>[] = [
    {
      key: "id",
      header: "ID",
      render: (c) => <span className="text-slate-500">#{c.id}</span>,
    },
    {
      key: "title",
      header: "Title",
      render: (c) => (
        <div className="font-medium text-slate-900">{c.title}</div>
      ),
    },
    {
      key: "campaign_type",
      header: "Type",
      render: (c) => (
        <Badge variant="outline" className="capitalize">
          {c.campaign_type}
        </Badge>
      ),
    },
    {
      key: "target_audience",
      header: "Audience",
      render: (c) => (
        <Badge variant="outline" className="capitalize">
          {c.target_audience}
        </Badge>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (c) => {
        const colors: Record<string, string> = {
          draft: "bg-slate-100 text-slate-700",
          scheduled: "bg-blue-100 text-blue-700",
          sent: "bg-green-100 text-green-700",
          failed: "bg-red-100 text-red-700",
        };
        return <Badge className={c.status ? colors[c.status] || "bg-slate-100" : "bg-slate-100"}>{c.status || "N/A"}</Badge>;
      },
    },
    {
      key: "scheduled_at",
      header: "Scheduled",
      render: (c) => (
        <div className="text-slate-600">
          {c.scheduled_at ? new Date(c.scheduled_at).toLocaleString() : "-"}
        </div>
      ),
    },
  ];

  return (
    <AdminDataTable
      title="Telegram Campaigns"
      description="Manage Telegram messaging campaigns"
      columns={columns}
      data={campaigns}
      loading={loading}
      error={error}
      pagination={pagination}
      onPageChange={handlePageChange}
      onSearch={handleSearch}
      searchPlaceholder="Search campaigns..."
      onAdd={() => router.push("/admin/settings/telegram")}
      addLabel="Create Campaign"
      onDelete={handleDelete}
      actions={[
        {
          label: "Send",
          onClick: handleSend,
        },
        {
          label: "Schedule",
          onClick: handleSchedule,
        },
        {
          label: "Cancel",
          onClick: handleCancel,
        },
      ]}
      emptyMessage="No campaigns found"
    />
  );
}
