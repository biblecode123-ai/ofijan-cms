/**
 * In-Memory Store for Student Testimonials
 * Used as a fallback when the backend does not implement /api/v1/admin/student-testimonials yet.
 */

export interface StudentTestimonialModel {
  id: number;
  testimonial: string;
  original_testimonial: string | null;
  rating: number | null;
  student_name: string | null;
  student_avatar: string | null;
  course_or_exam: string | null;
  department: string | null;
  status: "pending" | "approved" | "rejected";
  is_approved: boolean;
  is_featured: boolean;
  can_be_featured: boolean;
  account: { id: number; name: string } | null;
  created_at: string | null;
  reviewed_at: string | null;
  edited_at: string | null;
}

const testimonials: StudentTestimonialModel[] = [
  {
    id: 1,
    testimonial: "The Exit Exam practice tests and AI explanations gave me the exact confidence I needed to score an A in my department!",
    original_testimonial: null,
    rating: 5,
    student_name: "Hana Tesfaye",
    student_avatar: null,
    course_or_exam: "Exit Exam",
    department: "Accounting and Finance",
    status: "approved",
    is_approved: true,
    is_featured: true,
    can_be_featured: true,
    account: { id: 9, name: "Hana T" },
    created_at: new Date(Date.now() - 3600000 * 10).toISOString(),
    reviewed_at: new Date(Date.now() - 3600000 * 8).toISOString(),
    edited_at: null,
  },
  {
    id: 2,
    testimonial: "Very helpful platform for GAT preparation. The timed mock exams simulate the real testing environment perfectly.",
    original_testimonial: null,
    rating: 5,
    student_name: "Kalkidan Berhane",
    student_avatar: null,
    course_or_exam: "GAT",
    department: "Computer Science",
    status: "approved",
    is_approved: true,
    is_featured: true,
    can_be_featured: true,
    account: { id: 14, name: "Kalkidan B" },
    created_at: new Date(Date.now() - 3600000 * 30).toISOString(),
    reviewed_at: new Date(Date.now() - 3600000 * 25).toISOString(),
    edited_at: null,
  },
  {
    id: 3,
    testimonial: "I wish there were even more questions for elective courses, but overall an amazing study companion.",
    original_testimonial: null,
    rating: 4,
    student_name: "Samuel Tadesse",
    student_avatar: null,
    course_or_exam: "Exit Exam",
    department: "Software Engineering",
    status: "pending",
    is_approved: false,
    is_featured: false,
    can_be_featured: true,
    account: { id: 22, name: "Samuel T" },
    created_at: new Date(Date.now() - 3600000 * 4).toISOString(),
    reviewed_at: null,
    edited_at: null,
  },
];

export const studentTestimonialsStore = {
  getAll: (filters?: { status?: string; featured?: string; search?: string; page?: number; per_page?: number }) => {
    let list = [...testimonials];
    if (filters?.status && filters.status !== "all") {
      list = list.filter((t) => t.status === filters.status);
    }
    if (filters?.featured === "1" || filters?.featured === "true") {
      list = list.filter((t) => t.is_featured);
    } else if (filters?.featured === "0" || filters?.featured === "false") {
      list = list.filter((t) => !t.is_featured);
    }
    if (filters?.search && filters.search.trim()) {
      const q = filters.search.toLowerCase();
      list = list.filter(
        (t) =>
          t.testimonial.toLowerCase().includes(q) ||
          (t.student_name && t.student_name.toLowerCase().includes(q)) ||
          (t.department && t.department.toLowerCase().includes(q))
      );
    }

    const page = filters?.page || 1;
    const perPage = filters?.per_page || 20;
    const total = list.length;
    const lastPage = Math.ceil(total / perPage) || 1;
    const start = (page - 1) * perPage;
    const data = list.slice(start, start + perPage);

    return {
      data,
      meta: {
        current_page: page,
        last_page: lastPage,
        per_page: perPage,
        total,
      },
    };
  },

  getStats: () => {
    const total = testimonials.length;
    const pending = testimonials.filter((t) => t.status === "pending").length;
    const approved = testimonials.filter((t) => t.status === "approved").length;
    const rejected = testimonials.filter((t) => t.status === "rejected").length;
    const featuredList = testimonials.filter((t) => t.is_featured);
    const featured = featuredList.length;
    const on_homepage = featuredList.map((t) => t.id);

    return {
      total,
      pending,
      approved,
      rejected,
      featured,
      featured_limit: 3,
      on_homepage,
    };
  },

  act: (id: number, action: "approve" | "reject" | "feature" | "unfeature") => {
    const t = testimonials.find((item) => item.id === id);
    if (!t) return null;

    if (action === "approve") {
      t.status = "approved";
      t.is_approved = true;
      t.reviewed_at = new Date().toISOString();
    } else if (action === "reject") {
      t.status = "rejected";
      t.is_approved = false;
      t.is_featured = false;
      t.reviewed_at = new Date().toISOString();
    } else if (action === "feature") {
      if (t.status === "approved" && t.can_be_featured) {
        t.is_featured = true;
      }
    } else if (action === "unfeature") {
      t.is_featured = false;
    }
    return t;
  },

  update: (id: number, fields: Partial<StudentTestimonialModel>) => {
    const t = testimonials.find((item) => item.id === id);
    if (!t) return null;
    Object.assign(t, fields, { edited_at: new Date().toISOString() });
    return t;
  },

  remove: (id: number) => {
    const idx = testimonials.findIndex((t) => t.id === id);
    if (idx === -1) return false;
    testimonials.splice(idx, 1);
    return true;
  },
};
