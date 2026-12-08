import { useCallback, useEffect, useMemo, useState } from "react";

import { FaImage } from "react-icons/fa";

// ==========================================
// CONFIGURATION
// ==========================================

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

const CATEGORIES = [
  "Design",
  "Peer Review",
  "Value Engineering",
  "Structural Audit",
  "Steel Detailing",
  "Cost Optimisation",
  "Case Study",
  "News",
];

const EMPTY_FORM = {
  title: "",
  slug: "",
  excerpt: "",
  category: "Design",
  author: "Tectonic Engineering",
  content: "",
  status: "draft",
  isFeatured: false,
  tags: "",
  metaTitle: "",
  metaDescription: "",
  coverImageAlt: "",
  coverImage: null,
};

const EMPTY_COUNTS = {
  draft: 0,
  published: 0,
  archived: 0,
};

// ==========================================
// SHARED STYLES
// ==========================================

const STATUSES = ["draft", "published", "archived"];

const STATUS_STYLES = {
  published: "bg-green-50 text-green-700 ring-green-200",
  draft: "bg-amber-50 text-amber-700 ring-amber-200",
  archived: "bg-gray-100 text-gray-600 ring-gray-200",
};

const CONTROL =
  "rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-body outline-none transition placeholder:text-muted/70 focus:border-primary focus:ring-2 focus:ring-primary/15";
const INPUT = `w-full ${CONTROL}`;
const BTN_PRIMARY =
  "rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-footer disabled:cursor-not-allowed disabled:opacity-60";
const BTN_GHOST =
  "rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-body transition hover:bg-background disabled:opacity-50";

// ==========================================
// API HELPER
// ==========================================

const apiRequest = async (path, options = {}) => {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: "include",
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok || result.success === false) {
    throw new Error(result.message || "Something went wrong.");
  }

  return result;
};

// ==========================================
// MAIN BLOG COMPONENT
// ==========================================

const Blog = () => {
  // Blog data
  const [blogs, setBlogs] = useState([]);
  const [counts, setCounts] = useState(EMPTY_COUNTS);

  // Loading states
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actionId, setActionId] = useState(null);

  // Notifications
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Search and filters
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  // Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);

  // Form
  const [form, setForm] = useState(EMPTY_FORM);
  const [imagePreview, setImagePreview] = useState("");

  // ========================================
  // FETCH BLOGS
  // ========================================

  const fetchBlogs = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const result = await apiRequest("/api/blogs/admin/all");

      setBlogs(Array.isArray(result.data) ? result.data : []);

      setCounts({
        ...EMPTY_COUNTS,
        ...(result.counts || {}),
      });
    } catch (err) {
      setError(err.message || "Unable to fetch blogs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBlogs();
  }, [fetchBlogs]);

  // ========================================
  // CLEANUP IMAGE PREVIEW URL
  // ========================================

  useEffect(() => {
    return () => {
      if (imagePreview.startsWith("blob:")) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  // ========================================
  // SEARCH AND FILTER
  // ========================================

  const filteredBlogs = useMemo(() => {
    const query = search.trim().toLowerCase();

    return blogs.filter((blog) => {
      const matchesSearch =
        blog.title?.toLowerCase().includes(query) ||
        blog.category?.toLowerCase().includes(query);

      const matchesFilter =
        filter === "all" || blog.status === filter;

      return matchesSearch && matchesFilter;
    });
  }, [blogs, search, filter]);

  // ========================================
  // FORM HANDLING
  // ========================================

  const handleChange = (event) => {
    const { name, value, type, checked, files } = event.target;

    // Image upload
    if (type === "file") {
      const file = files?.[0];

      if (!file) return;

      if (!file.type.startsWith("image/")) {
        setError("Please select a valid image.");
        event.target.value = "";
        return;
      }

      if (file.size > MAX_IMAGE_SIZE) {
        setError("Image size must be 5 MB or smaller.");
        event.target.value = "";
        return;
      }

      setError("");

      setForm((prev) => ({
        ...prev,
        coverImage: file,
      }));

      setImagePreview(URL.createObjectURL(file));

      return;
    }

    // Other fields
    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));

    setError("");
  };

  // ========================================
  // RESET FORM
  // ========================================

  const resetForm = () => {
    setForm({ ...EMPTY_FORM });
    setImagePreview("");
    setEditingId(null);
  };

  // ========================================
  // OPEN CREATE MODAL
  // ========================================

  const openCreateModal = () => {
    resetForm();
    setError("");
    setSuccess("");
    setIsModalOpen(true);
  };

  // ========================================
  // OPEN EDIT MODAL
  // ========================================

  const openEditModal = async (id) => {
    try {
      setError("");
      setSuccess("");

      const result = await apiRequest(`/api/blogs/admin/${id}`);

      const blog = result.data;

      if (!blog) {
        throw new Error("Blog not found.");
      }

      setEditingId(id);

      setForm({
        title: blog.title || "",
        slug: blog.slug || "",
        excerpt: blog.excerpt || "",
        category: blog.category || "Design",
        author: blog.author || "Tectonic Engineering",
        content: blog.content || "",
        status: blog.status || "draft",
        isFeatured: Boolean(blog.isFeatured),
        tags: Array.isArray(blog.tags)
          ? blog.tags.join(", ")
          : blog.tags || "",
        metaTitle: blog.metaTitle || "",
        metaDescription: blog.metaDescription || "",
        coverImageAlt: blog.coverImageAlt || "",
        coverImage: null,
      });

      setImagePreview(blog.coverImage?.url || "");

      setIsModalOpen(true);
    } catch (err) {
      setError(err.message || "Unable to load blog.");
    }
  };

  // ========================================
  // CREATE / UPDATE BLOG
  // ========================================

  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const formData = new FormData();

      Object.entries(form).forEach(([key, value]) => {
        if (key === "coverImage") {
          if (value) {
            formData.append(key, value);
          }

          return;
        }

        formData.append(key, String(value));
      });

      const path = editingId
        ? `/api/blogs/${editingId}`
        : "/api/blogs";

      const result = await apiRequest(path, {
        method: editingId ? "PUT" : "POST",
        body: formData,
      });

      setSuccess(
        result.message ||
          (editingId
            ? "Blog updated successfully."
            : "Blog created successfully.")
      );

      setIsModalOpen(false);
      resetForm();

      await fetchBlogs();
    } catch (err) {
      setError(err.message || "Unable to save blog.");
    } finally {
      setSaving(false);
    }
  };

  // ========================================
  // UPDATE BLOG STATUS
  // ========================================

  const handleStatusChange = async (id, status) => {
    try {
      setActionId(id);
      setError("");
      setSuccess("");

      const result = await apiRequest(`/api/blogs/${id}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status }),
      });

      setSuccess(result.message || "Status updated successfully.");

      await fetchBlogs();
    } catch (err) {
      setError(err.message || "Unable to update status.");
    } finally {
      setActionId(null);
    }
  };

  // ========================================
  // TOGGLE FEATURED
  // ========================================

  const handleFeatured = async (id) => {
    try {
      setActionId(id);
      setError("");
      setSuccess("");

      const result = await apiRequest(`/api/blogs/${id}/featured`, {
        method: "PATCH",
      });

      setSuccess(result.message || "Featured status updated.");

      await fetchBlogs();
    } catch (err) {
      setError(err.message || "Unable to update featured status.");
    } finally {
      setActionId(null);
    }
  };

  // ========================================
  // DELETE BLOG
  // ========================================

  const handleDelete = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this blog?"
    );

    if (!confirmed) return;

    try {
      setActionId(id);
      setError("");
      setSuccess("");

      const result = await apiRequest(`/api/blogs/${id}`, {
        method: "DELETE",
      });

      setSuccess(result.message || "Blog deleted successfully.");

      await fetchBlogs();
    } catch (err) {
      setError(err.message || "Unable to delete blog.");
    } finally {
      setActionId(null);
    }
  };

  // ========================================
  // CLOSE MODAL
  // ========================================

  const closeModal = () => {
    if (saving) return;

    setIsModalOpen(false);
    setError("");
    resetForm();
  };

  // ========================================
  // UI
  // ========================================

  const stats = [
    { title: "Total Articles", value: blogs.length, dot: "bg-primary" },
    { title: "Published", value: counts.published, dot: "bg-green-500" },
    { title: "Drafts", value: counts.draft, dot: "bg-amber-500" },
    { title: "Archived", value: counts.archived, dot: "bg-gray-400" },
  ];

  return (
    <main className="min-h-screen bg-background p-4 text-body sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* HEADER */}
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-heading">Blogs</h1>
            <p className="mt-1 text-sm text-muted">
              Create, edit and manage your website articles.
            </p>
          </div>
          <button type="button" onClick={openCreateModal} className={BTN_PRIMARY}>
            + Add Article
          </button>
        </header>

        {!isModalOpen && error && (
          <Notification type="error" message={error} onClose={() => setError("")} />
        )}
        {success && (
          <Notification type="success" message={success} onClose={() => setSuccess("")} />
        )}

        {/* STATISTICS */}
        <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.title} className="rounded-xl border border-border bg-surface p-5">
              <div className="flex items-center gap-2">
                <span className={`h-2 w-2 rounded-full ${stat.dot}`} />
                <p className="text-sm text-muted">{stat.title}</p>
              </div>
              <p className="mt-2 text-3xl font-bold text-heading">{stat.value}</p>
            </div>
          ))}
        </section>

        {/* TABLE */}
        <section className="overflow-hidden rounded-xl border border-border bg-surface">
          <div className="flex flex-col gap-3 border-b border-border p-4 md:flex-row">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title or category..."
              aria-label="Search articles"
              className={`${CONTROL} w-full md:max-w-sm`}
            />
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              aria-label="Filter by status"
              className={`${CONTROL} md:ml-auto`}
            >
              <option value="all">All Status</option>
              <StatusOptions />
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px] text-left">
              <thead className="border-b border-border bg-background/60 text-xs uppercase tracking-wide text-muted">
                <tr>
                  {["Article", "Category", "Status", "Featured"].map((label) => (
                    <th key={label} className="px-5 py-3 font-semibold">
                      {label}
                    </th>
                  ))}
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-border">
                {loading && blogs.length === 0 ? (
                  <TableMessage message="Loading articles..." />
                ) : filteredBlogs.length === 0 ? (
                  <TableMessage message="No articles found." />
                ) : (
                  filteredBlogs.map((blog) => {
                    const busy = actionId === blog._id;
                    const status = blog.status || "draft";

                    return (
                      <tr key={blog._id} className="transition hover:bg-background/50">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            {blog.coverImage?.url ? (
                              <img
                                src={blog.coverImage.url}
                                alt={blog.coverImageAlt || blog.title}
                                className="h-11 w-16 shrink-0 rounded-lg border border-border object-cover"
                              />
                            ) : (
                              <div className="flex h-11 w-16 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                <FaImage />
                              </div>
                            )}
                            <div className="max-w-xs">
                              <p className="text-sm font-semibold text-heading">{blog.title}</p>
                              <p className="text-xs text-muted">
                                {blog.author || "Tectonic Engineering"}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-4">
                          <span className="whitespace-nowrap rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
                            {blog.category}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          <select
                            value={status}
                            disabled={busy}
                            onChange={(e) => handleStatusChange(blog._id, e.target.value)}
                            aria-label={`Change status of ${blog.title}`}
                            className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold outline-none ring-1 focus:ring-2 disabled:opacity-50 ${STATUS_STYLES[status]}`}
                          >
                            <StatusOptions />
                          </select>
                        </td>

                        <td className="px-5 py-4">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={Boolean(blog.isFeatured)}
                            aria-label={`Feature ${blog.title}`}
                            disabled={busy}
                            onClick={() => handleFeatured(blog._id)}
                            className={`relative h-6 w-11 rounded-full transition disabled:opacity-50 ${
                              blog.isFeatured ? "bg-green-500" : "bg-gray-300"
                            }`}
                          >
                            <span
                              className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                                blog.isFeatured ? "translate-x-5" : ""
                              }`}
                            />
                          </button>
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => openEditModal(blog._id)}
                              className="rounded-md px-3 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary/10 disabled:opacity-50"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleDelete(blog._id)}
                              className="rounded-md px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <p className="border-t border-border px-5 py-3 text-xs text-muted">
            Showing {filteredBlogs.length} of {blogs.length} articles
          </p>
        </section>
      </div>

      {isModalOpen && (
        <BlogPanel
          form={form}
          error={error}
          imagePreview={imagePreview}
          editingId={editingId}
          saving={saving}
          onChange={handleChange}
          onSubmit={handleSubmit}
          onClose={closeModal}
        />
      )}
    </main>
  );
};

// ==========================================
// REUSABLE COMPONENTS
// ==========================================

const StatusOptions = () =>
  STATUSES.map((status) => (
    <option key={status} value={status}>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </option>
  ));

const FormSection = ({ title, children }) => (
  <section className="space-y-4">
    <h3 className="text-xs font-bold uppercase tracking-wider text-muted">{title}</h3>
    {children}
  </section>
);

const Field = ({ label, children }) => (
  <label className="block space-y-1.5">
    <span className="block text-sm font-medium text-heading">{label}</span>
    {children}
  </label>
);

// ==========================================
// CREATE / EDIT SIDE PANEL
// ==========================================

const BlogPanel = ({
  form,
  error,
  imagePreview,
  editingId,
  saving,
  onChange,
  onSubmit,
  onClose,
}) => (
  <div
    className="fixed inset-0 z-[60] flex justify-end bg-footer/60"
    onMouseDown={(e) => {
      if (e.target === e.currentTarget) onClose();
    }}
  >
    <form onSubmit={onSubmit} className="flex h-full w-full max-w-2xl flex-col bg-surface shadow-2xl">
      <div className="flex items-center justify-between border-b border-border px-6 py-4">
        <h2 className="text-lg font-bold text-heading">
          {editingId ? "Edit Article" : "Add New Article"}
        </h2>
        <button
          type="button"
          onClick={onClose}
          disabled={saving}
          aria-label="Close panel"
          className="text-2xl leading-none text-muted hover:text-heading disabled:opacity-50"
        >
          ×
        </button>
      </div>

      <div className="flex-1 space-y-8 overflow-y-auto p-6">
        <FormSection title="Basic Information">
          <Field label="Blog Title *">
            <input name="title" value={form.title} onChange={onChange} required maxLength={150} placeholder="Enter blog title" className={INPUT} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category *">
              <select name="category" value={form.category} onChange={onChange} required className={INPUT}>
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Author">
              <input name="author" value={form.author} onChange={onChange} className={INPUT} />
            </Field>
          </div>
          <Field label="Slug">
            <input name="slug" value={form.slug} onChange={onChange} placeholder="Auto-generated if empty" className={INPUT} />
          </Field>
        </FormSection>

        <FormSection title="Content">
          <Field label="Short Description *">
            <textarea name="excerpt" value={form.excerpt} onChange={onChange} required maxLength={300} rows={3} className={INPUT} />
          </Field>
          <Field label="Full Blog Content">
            <textarea name="content" value={form.content} onChange={onChange} rows={10} placeholder="Write your complete article..." className={INPUT} />
          </Field>
        </FormSection>

        <FormSection title="Cover Image">
          <div className="flex items-center gap-4">
            <div className="flex h-24 w-36 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-border bg-background">
              {imagePreview ? (
                <img src={imagePreview} alt="Cover preview" className="h-full w-full object-cover" />
              ) : (
                <span className="text-xs text-muted">No image</span>
              )}
            </div>
            <Field label="Upload image (max 5 MB)">
              <input type="file" name="coverImage" accept="image/*" onChange={onChange} className="block w-full text-sm text-muted" />
            </Field>
          </div>
          <Field label="Image Alt Text">
            <input name="coverImageAlt" value={form.coverImageAlt} onChange={onChange} maxLength={150} placeholder="Describe the image" className={INPUT} />
          </Field>
        </FormSection>

        <FormSection title="Publishing">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Status">
              <select name="status" value={form.status} onChange={onChange} className={INPUT}>
                <StatusOptions />
              </select>
            </Field>
            <Field label="Tags (comma separated)">
              <input name="tags" value={form.tags} onChange={onChange} placeholder="engineering, design" className={INPUT} />
            </Field>
          </div>
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-border p-4">
            <input type="checkbox" name="isFeatured" checked={form.isFeatured} onChange={onChange} className="h-4 w-4 accent-[#223F79]" />
            <span className="text-sm font-semibold text-heading">Mark this article as featured</span>
          </label>
        </FormSection>

        <FormSection title="SEO">
          <Field label="Meta Title">
            <input name="metaTitle" value={form.metaTitle} onChange={onChange} maxLength={70} className={INPUT} />
          </Field>
          <Field label="Meta Description">
            <textarea name="metaDescription" value={form.metaDescription} onChange={onChange} maxLength={160} rows={2} className={INPUT} />
          </Field>
        </FormSection>
      </div>

      <div className="border-t border-border px-6 py-4">
        {error && (
          <p role="alert" className="mb-3 text-sm text-red-600">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} disabled={saving} className={BTN_GHOST}>
            Cancel
          </button>
          <button type="submit" disabled={saving} className={BTN_PRIMARY}>
            {saving ? "Saving..." : editingId ? "Update Article" : "Create Article"}
          </button>
        </div>
      </div>
    </form>
  </div>
);

const Notification = ({ type, message, onClose }) => {
  const styles =
    type === "error"
      ? "border-red-200 bg-red-50 text-red-700"
      : "border-green-200 bg-green-50 text-green-700";

  return (
    <div role="alert" className={`flex items-center justify-between rounded-lg border px-4 py-3 text-sm ${styles}`}>
      <p>{message}</p>
      <button type="button" onClick={onClose} aria-label="Close notification" className="ml-4 text-lg font-bold">
        ×
      </button>
    </div>
  );
};

const TableMessage = ({ message }) => (
  <tr>
    <td colSpan={5} className="p-12 text-center text-sm text-muted">
      {message}
    </td>
  </tr>
);

export default Blog;