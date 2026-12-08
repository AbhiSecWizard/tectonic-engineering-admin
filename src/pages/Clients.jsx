import { useCallback, useEffect, useMemo, useState } from "react";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

const SECTORS = ["government", "private", "international"];
const STATUSES = ["active", "prospect", "inactive"];

const EMPTY_CONTACT = {
  name: "",
  designation: "",
  email: "",
  phone: "",
  isPrimary: false,
};

// Shared styles
const CONTROL =
  "rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-body outline-none transition placeholder:text-muted/70 focus:border-primary focus:ring-2 focus:ring-primary/15";
const INPUT = `w-full ${CONTROL}`;
const BTN_PRIMARY =
  "rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-footer disabled:cursor-not-allowed disabled:opacity-60";
const BTN_GHOST =
  "rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-body transition hover:bg-background disabled:opacity-50";

const STATUS_STYLES = {
  active: "bg-green-50 text-green-700 ring-green-200",
  prospect: "bg-amber-50 text-amber-700 ring-amber-200",
  inactive: "bg-gray-100 text-gray-600 ring-gray-200",
};

const SECTOR_STYLES = {
  government: "bg-primary/10 text-primary",
  private: "bg-secondary/15 text-primary",
  international: "bg-purple-50 text-purple-700",
};

const createEmptyForm = () => ({
  name: "",
  shortName: "",
  sector: "private",
  status: "active",
  website: "",
  gstin: "",
  city: "",
  state: "",
  country: "India",
  contacts: [{ ...EMPTY_CONTACT }],
  notes: "",
  showOnWebsite: false,
  displayOrder: 0,
  work: "",
  scope: "",
  logo: null,
});

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: "include",
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(result.message || `Request failed (${response.status})`);
  }

  return result;
}

// Convert form data into multipart FormData
function createFormData(form) {
  const formData = new FormData();

  const payload = {
    name: form.name.trim(),
    shortName: form.shortName.trim(),
    sector: form.sector,
    status: form.status,
    website: form.website.trim(),
    gstin: form.gstin.trim(),
    location: {
      city: form.city.trim(),
      state: form.state.trim(),
      country: form.country.trim(),
    },
    contacts: form.contacts
      .filter((contact) =>
        Object.values(contact).some((value) =>
          typeof value === "boolean" ? value : String(value).trim()
        )
      )
      .map((contact) => ({
        ...contact,
        name: contact.name.trim(),
        designation: contact.designation.trim(),
        email: contact.email.trim(),
        phone: contact.phone.trim(),
      })),
    notes: form.notes.trim(),
    showOnWebsite: String(form.showOnWebsite),
    displayOrder: String(Number(form.displayOrder) || 0),
    work: form.work
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
    scope: form.scope.trim(),
  };

  Object.entries(payload).forEach(([key, value]) => {
    if (["location", "contacts", "work"].includes(key)) {
      formData.append(key, JSON.stringify(value));
    } else {
      formData.append(key, String(value ?? ""));
    }
  });

  if (form.logo) {
    formData.append("logo", form.logo);
  }

  return formData;
}

// Convert API client data into form values
function mapClientToForm(client) {
  return {
    name: client.name || "",
    shortName: client.shortName || "",
    sector: client.sector || "private",
    status: client.status || "active",
    website: client.website || "",
    gstin: client.gstin || "",
    city: client.location?.city || "",
    state: client.location?.state || "",
    country: client.location?.country || "India",
    contacts:
      client.contacts?.length > 0
        ? client.contacts.map((contact) => ({
            name: contact.name || "",
            designation: contact.designation || "",
            email: contact.email || "",
            phone: contact.phone || "",
            isPrimary: Boolean(contact.isPrimary),
          }))
        : [{ ...EMPTY_CONTACT }],
    notes: client.notes || "",
    showOnWebsite: Boolean(client.showOnWebsite),
    displayOrder: client.displayOrder ?? 0,
    work: (client.work || []).join(", "),
    scope: client.scope || "",
    logo: null,
  };
}

export default function Clients() {
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actionId, setActionId] = useState(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [sectorFilter, setSectorFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [form, setForm] = useState(createEmptyForm);
  const [logoPreview, setLogoPreview] = useState("");

  // Revoke temporary image URLs when preview changes or component unmounts.
  useEffect(() => {
    return () => {
      if (logoPreview.startsWith("blob:")) {
        URL.revokeObjectURL(logoPreview);
      }
    };
  }, [logoPreview]);

  const fetchClients = useCallback(async () => {
    try {
      setLoading(true);
      const result = await apiRequest("/api/clients");
      setClients(Array.isArray(result.data) ? result.data : []);
    } catch (err) {
      setError(err.message || "Unable to load clients.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchClients();
  }, [fetchClients]);

  const filteredClients = useMemo(() => {
    const query = search.trim().toLowerCase();

    return clients.filter((client) => {
      const matchesSearch =
        !query ||
        [client.name, client.shortName, client.sector].some((value) =>
          value?.toLowerCase().includes(query)
        );
      const matchesSector =
        sectorFilter === "all" || client.sector === sectorFilter;
      const matchesStatus =
        statusFilter === "all" || client.status === statusFilter;

      return matchesSearch && matchesSector && matchesStatus;
    });
  }, [clients, search, sectorFilter, statusFilter]);

  const stats = useMemo(
    () => [
      { title: "Total Clients", value: clients.length, dot: "bg-primary" },
      {
        title: "Active",
        value: clients.filter((c) => c.status === "active").length,
        dot: "bg-green-500",
      },
      {
        title: "Prospects",
        value: clients.filter((c) => c.status === "prospect").length,
        dot: "bg-amber-500",
      },
      {
        title: "On Website",
        value: clients.filter((c) => c.showOnWebsite).length,
        dot: "bg-secondary",
      },
    ],
    [clients]
  );

  const clearMessages = () => {
    setError("");
    setSuccess("");
  };

  const resetForm = () => {
    setForm(createEmptyForm());
    setLogoPreview("");
    setEditingId(null);
  };

  const openCreateModal = () => {
    resetForm();
    clearMessages();
    setIsModalOpen(true);
  };

  const openEditModal = async (id) => {
    try {
      clearMessages();
      const result = await apiRequest(`/api/clients/${id}`);

      if (!result.data) {
        throw new Error("Client details not found.");
      }

      setEditingId(id);
      setForm(mapClientToForm(result.data));
      setLogoPreview(result.data.logo?.url || "");
      setIsModalOpen(true);
    } catch (err) {
      setError(err.message || "Unable to load client details.");
    }
  };

  const closeModal = () => {
    if (saving) return;
    setIsModalOpen(false);
    setError("");
    resetForm();
  };

  const handleChange = (event) => {
    const { name, value, type, checked, files } = event.target;

    if (type === "file") {
      const file = files?.[0];
      if (!file) return;

      if (!file.type.startsWith("image/")) {
        setError("Please select a valid image file.");
        event.target.value = "";
        return;
      }

      if (file.size > 5 * 1024 * 1024) {
        setError("Logo must be 5 MB or smaller.");
        event.target.value = "";
        return;
      }

      setError("");
      setForm((prev) => ({ ...prev, logo: file }));
      setLogoPreview(URL.createObjectURL(file));
      return;
    }

    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleContactChange = (index, field, value) => {
    setForm((prev) => ({
      ...prev,
      contacts: prev.contacts.map((contact, i) => {
        if (field === "isPrimary") {
          return { ...contact, isPrimary: i === index };
        }
        return i === index ? { ...contact, [field]: value } : contact;
      }),
    }));
  };

  const addContact = () => {
    setForm((prev) => ({
      ...prev,
      contacts: [...prev.contacts, { ...EMPTY_CONTACT }],
    }));
  };

  const removeContact = (index) => {
    setForm((prev) => {
      const contacts = prev.contacts.filter((_, i) => i !== index);

      if (contacts.length > 0 && !contacts.some((c) => c.isPrimary)) {
        contacts[0] = { ...contacts[0], isPrimary: true };
      }

      return {
        ...prev,
        contacts: contacts.length > 0 ? contacts : [{ ...EMPTY_CONTACT }],
      };
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;

    try {
      setSaving(true);
      clearMessages();

      const result = await apiRequest(
        editingId ? `/api/clients/${editingId}` : "/api/clients",
        {
          method: editingId ? "PUT" : "POST",
          body: createFormData(form),
        }
      );

      setSuccess(
        result.message ||
          (editingId
            ? "Client updated successfully."
            : "Client created successfully.")
      );
      setIsModalOpen(false);
      resetForm();
      await fetchClients();
    } catch (err) {
      setError(err.message || "Unable to save client.");
    } finally {
      setSaving(false);
    }
  };

  const updateClient = async (client, updates, successMessage) => {
    try {
      setActionId(client._id);
      clearMessages();

      const result = await apiRequest(`/api/clients/${client._id}`, {
        method: "PUT",
        body: createFormData({ ...mapClientToForm(client), ...updates }),
      });

      setSuccess(result.message || successMessage);
      await fetchClients();
    } catch (err) {
      setError(err.message || "Unable to update client.");
      await fetchClients();
    } finally {
      setActionId(null);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this client?")) return;

    try {
      setActionId(id);
      clearMessages();

      const result = await apiRequest(`/api/clients/${id}`, {
        method: "DELETE",
      });

      setSuccess(result.message || "Client deleted successfully.");
      await fetchClients();
    } catch (err) {
      setError(err.message || "Unable to delete client.");
    } finally {
      setActionId(null);
    }
  };

  return (
    <main className="min-h-screen bg-background p-4 text-body sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-heading">Clients</h1>
            <p className="mt-1 text-sm text-muted">
              Manage your clients and business relationships.
            </p>
          </div>
          <button type="button" onClick={openCreateModal} className={BTN_PRIMARY}>
            + Add Client
          </button>
        </header>

        {!isModalOpen && error && (
          <Notification type="error" message={error} onClose={() => setError("")} />
        )}
        {success && (
          <Notification type="success" message={success} onClose={() => setSuccess("")} />
        )}

        {/* Statistics */}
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

        {/* Client list */}
        <section className="overflow-hidden rounded-xl border border-border bg-surface">
          <div className="flex flex-col gap-3 border-b border-border p-4 md:flex-row">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or sector..."
              aria-label="Search clients"
              className={`${CONTROL} w-full md:max-w-sm`}
            />
            <div className="flex gap-3 md:ml-auto">
              <select
                value={sectorFilter}
                onChange={(e) => setSectorFilter(e.target.value)}
                aria-label="Filter by sector"
                className={`${CONTROL} flex-1`}
              >
                <option value="all">All Sectors</option>
                <Options values={SECTORS} />
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by status"
                className={`${CONTROL} flex-1`}
              >
                <option value="all">All Status</option>
                <Options values={STATUSES} />
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left">
              <thead className="border-b border-border bg-background/60 text-xs uppercase tracking-wide text-muted">
                <tr>
                  {["Client", "Sector", "Location", "Status", "Website"].map((label) => (
                    <th key={label} className="px-5 py-3 font-semibold">
                      {label}
                    </th>
                  ))}
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-border">
                {loading && clients.length === 0 ? (
                  <TableMessage message="Loading clients..." />
                ) : filteredClients.length === 0 ? (
                  <TableMessage message="No clients found." />
                ) : (
                  filteredClients.map((client) => {
                    const busy = actionId === client._id;
                    const status = client.status || "active";

                    return (
                      <tr key={client._id} className="transition hover:bg-background/50">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            {client.logo?.url ? (
                              <img
                                src={client.logo.url}
                                alt={`${client.name} logo`}
                                className="h-11 w-11 shrink-0 rounded-lg border border-border bg-white object-contain p-1"
                              />
                            ) : (
                              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 font-bold text-primary">
                                {client.name?.charAt(0)?.toUpperCase() || "C"}
                              </div>
                            )}
                            <div>
                              <p className="text-sm font-semibold text-heading">
                                {client.name}
                              </p>
                              {client.shortName && (
                                <p className="text-xs text-muted">{client.shortName}</p>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                              SECTOR_STYLES[client.sector] || "bg-background text-muted"
                            }`}
                          >
                            {capitalize(client.sector)}
                          </span>
                        </td>

                        <td className="px-5 py-4 text-sm">
                          {[client.location?.city, client.location?.state]
                            .filter(Boolean)
                            .join(", ") || "—"}
                        </td>

                        <td className="px-5 py-4">
                          <select
                            value={status}
                            disabled={busy}
                            onChange={(e) =>
                              updateClient(
                                client,
                                { status: e.target.value },
                                "Client status updated."
                              )
                            }
                            aria-label={`Change status for ${client.name}`}
                            className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold outline-none ring-1 focus:ring-2 disabled:opacity-50 ${STATUS_STYLES[status]}`}
                          >
                            <Options values={STATUSES} />
                          </select>
                        </td>

                        <td className="px-5 py-4">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={Boolean(client.showOnWebsite)}
                            aria-label={`Show ${client.name} on website`}
                            disabled={busy}
                            onClick={() =>
                              updateClient(
                                client,
                                { showOnWebsite: !client.showOnWebsite },
                                "Website visibility updated."
                              )
                            }
                            className={`relative h-6 w-11 rounded-full transition disabled:opacity-50 ${
                              client.showOnWebsite ? "bg-green-500" : "bg-gray-300"
                            }`}
                          >
                            <span
                              className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                                client.showOnWebsite ? "translate-x-5" : ""
                              }`}
                            />
                          </button>
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => openEditModal(client._id)}
                              className="rounded-md px-3 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary/10 disabled:opacity-50"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleDelete(client._id)}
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
            Showing {filteredClients.length} of {clients.length} clients
          </p>
        </section>
      </div>

      {/* Create / Edit side panel */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-footer/60">
          <form
            onSubmit={handleSubmit}
            className="flex h-full w-full max-w-2xl flex-col bg-surface shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <h2 className="text-lg font-bold text-heading">
                {editingId ? "Edit Client" : "Add New Client"}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                aria-label="Close panel"
                className="text-2xl leading-none text-muted hover:text-heading disabled:opacity-50"
              >
                ×
              </button>
            </div>

            <div className="flex-1 space-y-8 overflow-y-auto p-6">
              <FormSection title="Basic Information">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Client Name *">
                    <input name="name" value={form.name} onChange={handleChange} required maxLength={150} className={INPUT} />
                  </Field>
                  <Field label="Short Name">
                    <input name="shortName" value={form.shortName} onChange={handleChange} maxLength={40} className={INPUT} />
                  </Field>
                  <Field label="Sector *">
                    <select name="sector" value={form.sector} onChange={handleChange} required className={INPUT}>
                      <Options values={SECTORS} />
                    </select>
                  </Field>
                  <Field label="Status">
                    <select name="status" value={form.status} onChange={handleChange} className={INPUT}>
                      <Options values={STATUSES} />
                    </select>
                  </Field>
                  <Field label="Website URL">
                    <input name="website" type="url" value={form.website} onChange={handleChange} placeholder="https://example.com" className={INPUT} />
                  </Field>
                  <Field label="GSTIN">
                    <input name="gstin" value={form.gstin} onChange={handleChange} maxLength={15} className={INPUT} />
                  </Field>
                </div>
              </FormSection>

              <FormSection title="Logo">
                <div className="flex items-center gap-4">
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg border border-dashed border-border bg-background p-2">
                    {logoPreview ? (
                      <img src={logoPreview} alt="Logo preview" className="max-h-full max-w-full object-contain" />
                    ) : (
                      <span className="text-xs text-muted">No logo</span>
                    )}
                  </div>
                  <Field label="Upload image (max 5 MB)">
                    <input type="file" name="logo" accept="image/*" onChange={handleChange} className="block w-full text-sm text-muted" />
                  </Field>
                </div>
              </FormSection>

              <FormSection title="Location">
                <div className="grid gap-4 sm:grid-cols-3">
                  {["city", "state", "country"].map((key) => (
                    <Field key={key} label={capitalize(key)}>
                      <input name={key} value={form[key]} onChange={handleChange} className={INPUT} />
                    </Field>
                  ))}
                </div>
              </FormSection>

              <FormSection title="Contact Persons">
                {form.contacts.map((contact, index) => (
                  <div key={index} className="space-y-4 rounded-xl border border-border p-4">
                    <div className="flex items-center justify-between">
                      <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-heading">
                        <input
                          type="radio"
                          name="primaryContact"
                          checked={contact.isPrimary}
                          onChange={() => handleContactChange(index, "isPrimary", true)}
                          className="accent-[#223F79]"
                        />
                        Primary contact
                      </label>
                      {form.contacts.length > 1 && (
                        <button type="button" onClick={() => removeContact(index)} className="text-xs font-semibold text-red-600 hover:text-red-800">
                          Remove
                        </button>
                      )}
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      {[
                        ["name", "Name", "text", 100],
                        ["designation", "Designation", "text"],
                        ["email", "Email", "email"],
                        ["phone", "Phone", "tel", 20],
                      ].map(([key, label, type, maxLength]) => (
                        <Field key={key} label={label}>
                          <input
                            type={type}
                            value={contact[key]}
                            maxLength={maxLength}
                            onChange={(e) => handleContactChange(index, key, e.target.value)}
                            className={INPUT}
                          />
                        </Field>
                      ))}
                    </div>
                  </div>
                ))}
                <button type="button" onClick={addContact} className="text-sm font-semibold text-primary hover:underline">
                  + Add another contact
                </button>
              </FormSection>

              <FormSection title="Work Details">
                <Field label="Scope of Work">
                  <input name="scope" value={form.scope} onChange={handleChange} maxLength={200} placeholder="Structural design and detailing" className={INPUT} />
                </Field>
                <Field label="Work Categories (comma separated)">
                  <input name="work" value={form.work} onChange={handleChange} placeholder="Design, Audit, Steel Detailing" className={INPUT} />
                </Field>
                <Field label="Internal Notes">
                  <textarea name="notes" value={form.notes} onChange={handleChange} maxLength={2000} rows={3} className={INPUT} />
                </Field>
              </FormSection>

              <FormSection title="Website Settings">
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border p-4">
                  <input type="checkbox" name="showOnWebsite" checked={form.showOnWebsite} onChange={handleChange} className="mt-1 h-4 w-4 accent-[#223F79]" />
                  <span>
                    <span className="block text-sm font-semibold text-heading">
                      Display on website
                    </span>
                    <span className="block text-xs text-muted">
                      Only active clients with this enabled appear on the website.
                    </span>
                  </span>
                </label>
                <Field label="Display Order">
                  <input name="displayOrder" type="number" min="0" value={form.displayOrder} onChange={handleChange} className={INPUT} />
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
                <button type="button" onClick={closeModal} disabled={saving} className={BTN_GHOST}>
                  Cancel
                </button>
                <button type="submit" disabled={saving} className={BTN_PRIMARY}>
                  {saving ? "Saving..." : editingId ? "Update Client" : "Create Client"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}

// Reusable components

function capitalize(value = "") {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function Options({ values }) {
  return values.map((value) => (
    <option key={value} value={value}>
      {capitalize(value)}
    </option>
  ));
}

function FormSection({ title, children }) {
  return (
    <section className="space-y-4">
      <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
        {title}
      </h3>
      {children}
    </section>
  );
}

function Field({ label, children }) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-sm font-medium text-heading">{label}</span>
      {children}
    </label>
  );
}

function Notification({ type, message, onClose }) {
  const styles =
    type === "error"
      ? "border-red-200 bg-red-50 text-red-700"
      : "border-green-200 bg-green-50 text-green-700";

  return (
    <div
      role="alert"
      className={`flex items-center justify-between rounded-lg border px-4 py-3 text-sm ${styles}`}
    >
      <p>{message}</p>
      <button type="button" onClick={onClose} aria-label="Close notification" className="ml-4 text-lg font-bold">
        ×
      </button>
    </div>
  );
}

function TableMessage({ message }) {
  return (
    <tr>
      <td colSpan={6} className="p-12 text-center text-sm text-muted">
        {message}
      </td>
    </tr>
  );
}