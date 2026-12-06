import { useEffect, useState } from "react";
import { FaXmark } from "react-icons/fa6";
import {
  DEPARTMENTS,
  EMPLOYMENT_TYPES,
  STATUSES,
  openingsApi,
} from "../../api/openingsApi";

const inputClass =
  "w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-heading outline-none transition focus:border-secondary focus:ring-2 focus:ring-secondary/20";

const cap = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// The server sends dates as ISO text. A date input needs YYYY-MM-DD.
const toDateInput = (value) => {
  if (!value) return "";
  const date = new Date(value);
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const toLines = (list = []) => list.join("\n");

const fromLines = (text, separator = /\n/) =>
  text
    .split(separator)
    .map((item) => item.trim())
    .filter(Boolean);

const initialState = (opening) => ({
  title: opening?.title || "",
  department: opening?.department || DEPARTMENTS[0],
  employmentType: opening?.employmentType || EMPLOYMENT_TYPES[0],
  location: opening?.location ?? "New Delhi",
  experience: opening?.experience || "",
  vacancies: opening?.vacancies ?? 1,
  lastDate: toDateInput(opening?.lastDate),
  status: opening?.status || "draft",
  isUrgent: opening?.isUrgent || false,
  description: opening?.description || "",
  responsibilities: toLines(opening?.responsibilities),
  requirements: toLines(opening?.requirements),
  skills: toLines(opening?.skills),
});

const Field = ({ label, hint, children }) => (
  <label className="block">
    <span className="mb-1 block text-sm font-medium text-heading">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
  </label>
);

const OpeningForm = ({ opening = null, onClose, onSaved }) => {
  const isEdit = Boolean(opening);

  const [form, setForm] = useState(() => initialState(opening));
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState([]);

  // Esc closes the form
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, saving]);

  const set = (field) => (event) => {
    const { type, checked, value } = event.target;
    setForm((current) => ({ ...current, [field]: type === "checkbox" ? checked : value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;

    const problems = [];
    if (!form.title.trim()) problems.push("Enter the job title");
    if (!(Number(form.vacancies) >= 1)) problems.push("Vacancies must be at least 1");

    if (problems.length > 0) {
      setErrors(problems);
      return;
    }

    const payload = {
      title: form.title.trim(),
      department: form.department,
      employmentType: form.employmentType,
      location: form.location.trim(),
      experience: form.experience.trim(),
      vacancies: Number(form.vacancies),
      lastDate: form.lastDate, // empty text clears the deadline on the server
      status: form.status,
      isUrgent: form.isUrgent,
      description: form.description.trim(),
      responsibilities: fromLines(form.responsibilities),
      requirements: fromLines(form.requirements),
      skills: fromLines(form.skills, /[\n,]/), // skills can also be comma separated
    };

    setSaving(true);
    setErrors([]);

    try {
      if (isEdit) await openingsApi.update(opening._id, payload);
      else await openingsApi.create(payload);

      onSaved(isEdit ? "Opening updated" : "Opening created");
    } catch (error) {
      setErrors(error.errors?.length ? error.errors : [error.message]);
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="opening-form-title"
    >
      <form
        onSubmit={handleSubmit}
        className="my-8 w-full max-w-2xl rounded-xl bg-surface shadow-xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-border px-6 py-4">
          <div>
            <h2 id="opening-form-title" className="text-lg font-bold text-heading">
              {isEdit ? "Edit opening" : "Add opening"}
            </h2>
            <p className="text-sm text-muted">
              Only openings with status Open appear on the Career page.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
            className="rounded-md p-2 text-muted transition hover:bg-background hover:text-heading disabled:opacity-50"
          >
            <FaXmark size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 px-6 py-5">
          {errors.length > 0 && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              <ul className="list-disc space-y-0.5 pl-4">
                {errors.map((message) => (
                  <li key={message}>{message}</li>
                ))}
              </ul>
            </div>
          )}

          <Field label="Job title">
            <input
              type="text"
              value={form.title}
              onChange={set("title")}
              maxLength={120}
              placeholder="Steel Detailer"
              autoFocus={!isEdit}
              className={inputClass}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Department">
              <select value={form.department} onChange={set("department")} className={inputClass}>
                {DEPARTMENTS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Employment type">
              <select
                value={form.employmentType}
                onChange={set("employmentType")}
                className={inputClass}
              >
                {EMPLOYMENT_TYPES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Location">
              <input
                type="text"
                value={form.location}
                onChange={set("location")}
                maxLength={100}
                className={inputClass}
              />
            </Field>

            <Field label="Experience">
              <input
                type="text"
                value={form.experience}
                onChange={set("experience")}
                maxLength={50}
                placeholder="2 to 4 years"
                className={inputClass}
              />
            </Field>

            <Field label="Vacancies">
              <input
                type="number"
                min={1}
                value={form.vacancies}
                onChange={set("vacancies")}
                className={inputClass}
              />
            </Field>

            <Field
              label="Last date to apply"
              hint="The opening hides itself after this day. Leave empty for no deadline."
            >
              <input
                type="date"
                value={form.lastDate}
                onChange={set("lastDate")}
                className={inputClass}
              />
            </Field>

            <Field label="Status">
              <select value={form.status} onChange={set("status")} className={inputClass}>
                {STATUSES.map((item) => (
                  <option key={item} value={item}>
                    {cap(item)}
                  </option>
                ))}
              </select>
            </Field>

            <label className="flex items-center gap-2 self-end pb-2 text-sm font-medium text-heading">
              <input
                type="checkbox"
                checked={form.isUrgent}
                onChange={set("isUrgent")}
                className="h-4 w-4 rounded border-border"
              />
              Urgent hiring (listed first)
            </label>
          </div>

          <Field label="Description">
            <textarea
              rows={4}
              value={form.description}
              onChange={set("description")}
              maxLength={3000}
              className={inputClass}
            />
          </Field>

          <Field label="Responsibilities" hint="One per line">
            <textarea
              rows={4}
              value={form.responsibilities}
              onChange={set("responsibilities")}
              className={inputClass}
            />
          </Field>

          <Field label="Requirements" hint="One per line">
            <textarea
              rows={4}
              value={form.requirements}
              onChange={set("requirements")}
              className={inputClass}
            />
          </Field>

          <Field label="Skills" hint="One per line, or separated by commas">
            <textarea
              rows={2}
              value={form.skills}
              onChange={set("skills")}
              className={inputClass}
            />
          </Field>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 border-t border-border px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-heading transition hover:bg-background disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-footer px-5 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
          >
            {saving ? "Saving..." : isEdit ? "Save changes" : "Create opening"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default OpeningForm;