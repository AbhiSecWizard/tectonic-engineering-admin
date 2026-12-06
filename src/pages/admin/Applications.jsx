import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FaMagnifyingGlass, FaEye, FaFilePdf } from "react-icons/fa6";
import {
  APPLICATION_STATUSES,
  STATUS_STYLES,
  applicationsApi,
} from "../../api/applicationsApi";
import { openingsApi } from "../../api/openingsApi";
import ApplicationDrawer from "../../components/admin/ApplicationDrawer";

const LIMIT = 10;

const SORT_OPTIONS = [
  { value: "-createdAt", label: "Newest first" },
  { value: "createdAt", label: "Oldest first" },
  { value: "name", label: "Name A to Z" },
  { value: "-experienceYears", label: "Most experience" },
];

const STAT_VALUE_STYLES = {
  new: "text-blue-700",
  shortlisted: "text-indigo-700",
  interview: "text-amber-600",
  rejected: "text-red-600",
  hired: "text-green-700",
};

const cap = (text) => text.charAt(0).toUpperCase() + text.slice(1);

const formatDate = (value) =>
  new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

const filterClass =
  "rounded-lg border border-border bg-surface px-3 py-2 text-sm text-heading outline-none transition focus:border-secondary focus:ring-2 focus:ring-secondary/20";

const StatCard = ({ label, value, hint, valueClass = "text-heading", active, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className={`rounded-xl border bg-surface p-5 text-left shadow-sm transition hover:shadow-md ${
      active ? "border-secondary ring-2 ring-secondary/30" : "border-border"
    }`}
  >
    <p className="text-sm text-muted">{label}</p>
    <p className={`mt-3 text-3xl font-bold ${valueClass}`}>{value}</p>
    {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
  </button>
);

const Applications = () => {
  // The Openings page links here with ?opening=<id>
  const [searchParams, setSearchParams] = useSearchParams();
  const opening = searchParams.get("opening") || "";

  const [applications, setApplications] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [stats, setStats] = useState({ total: 0, last30Days: 0, byStatus: {} });
  const [openingOptions, setOpeningOptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null); // { type: "success" | "error", text }

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState("-createdAt");
  const [page, setPage] = useState(1);

  const [selectedId, setSelectedId] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [busyId, setBusyId] = useState(null);

  const refresh = () => setReloadKey((key) => key + 1);
  const hasFilters = Boolean(opening || status || debouncedSearch || from || to);

  const setOpening = (value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set("opening", value);
    else next.delete("opening");
    setSearchParams(next, { replace: true });
    setPage(1);
  };

  const clearFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setStatus("");
    setFrom("");
    setTo("");
    setOpening("");
  };

  // Wait until the person stops typing before calling the server
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  // Jobs for the "Position" filter
  useEffect(() => {
    openingsApi
      .list({ limit: 100 })
      .then((res) => setOpeningOptions(res.data))
      .catch(() => {});
  }, []);

  // Table data
  useEffect(() => {
    let ignore = false;

    setLoading(true);
    setError("");

    applicationsApi
      .list({ opening, status, search: debouncedSearch, from, to, sort, page, limit: LIMIT })
      .then((res) => {
        if (ignore) return;
        setApplications(res.data);
        setPagination(res.pagination);
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [opening, status, debouncedSearch, from, to, sort, page, reloadKey]);

  // Cards at the top
  useEffect(() => {
    let ignore = false;

    applicationsApi
      .stats()
      .then((res) => {
        if (!ignore) setStats(res.data);
      })
      .catch(() => {});

    return () => {
      ignore = true;
    };
  }, [reloadKey]);

  // Messages disappear by themselves
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  const changeStatus = async (application, nextStatus) => {
    if (nextStatus === application.status) return;

    setBusyId(application._id);
    try {
      await applicationsApi.setStatus(application._id, nextStatus);
      setNotice({ type: "success", text: `${application.name} is now ${nextStatus}` });
      refresh();
    } catch (err) {
      setNotice({ type: "error", text: err.message });
    } finally {
      setBusyId(null);
    }
  };

  const viewCv = async (application) => {
    try {
      await applicationsApi.openCv(application);
    } catch (err) {
      setNotice({ type: "error", text: err.message });
    }
  };

  const handleDeleted = () => {
    setSelectedId(null);
    setNotice({ type: "success", text: "Application deleted" });

    // Last item on this page was deleted, so go back one page
    if (applications.length === 1 && page > 1) setPage((current) => current - 1);
    else refresh();
  };

  const toggleStatusFilter = (value) => {
    setStatus((current) => (current === value ? "" : value));
    setPage(1);
  };

  const totalPages = Math.max(pagination.totalPages || 1, 1);

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div>
        <h1 className="text-3xl font-bold text-heading">Applications</h1>
        <p className="mt-1 text-sm text-muted">
          Review the CVs sent from the Career page and track each candidate.
        </p>
      </div>

      {notice && (
        <div
          role="status"
          className={`rounded-lg border px-4 py-3 text-sm ${
            notice.type === "error"
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-green-200 bg-green-50 text-green-700"
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Cards. Click a status to filter the table. */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="All applications"
          value={stats.total}
          hint={`${stats.last30Days} in the last 30 days`}
          active={!status}
          onClick={() => toggleStatusFilter("")}
        />
        {APPLICATION_STATUSES.map((item) => (
          <StatCard
            key={item}
            label={cap(item)}
            value={stats.byStatus?.[item] ?? 0}
            valueClass={STAT_VALUE_STYLES[item]}
            active={status === item}
            onClick={() => toggleStatusFilter(item)}
          />
        ))}
      </div>

      {/* Table card */}
      <div className="rounded-xl border border-border bg-surface shadow-sm">
        <div className="space-y-4 p-6">
          <div>
            <h2 className="text-lg font-bold text-heading">All applicants</h2>
            <p className="text-sm text-muted">Open an applicant to read the details and add notes.</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <FaMagnifyingGlass
                size={13}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
              />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Name, email, phone or city"
                aria-label="Search applications"
                className={`${filterClass} w-60 pl-9`}
              />
            </div>

            <select
              value={opening}
              onChange={(event) => setOpening(event.target.value)}
              aria-label="Filter by position"
              className={`${filterClass} max-w-[220px]`}
            >
              <option value="">All positions</option>
              <option value="general">General applications</option>
              {openingOptions.map((item) => (
                <option key={item._id} value={item._id}>
                  {item.title}
                </option>
              ))}
            </select>

            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
              aria-label="Filter by status"
              className={filterClass}
            >
              <option value="">All statuses</option>
              {APPLICATION_STATUSES.map((item) => (
                <option key={item} value={item}>
                  {cap(item)}
                </option>
              ))}
            </select>

            <label className="flex items-center gap-2 text-sm text-muted">
              From
              <input
                type="date"
                value={from}
                max={to || undefined}
                onChange={(event) => {
                  setFrom(event.target.value);
                  setPage(1);
                }}
                className={filterClass}
              />
            </label>

            <label className="flex items-center gap-2 text-sm text-muted">
              To
              <input
                type="date"
                value={to}
                min={from || undefined}
                onChange={(event) => {
                  setTo(event.target.value);
                  setPage(1);
                }}
                className={filterClass}
              />
            </label>

            <select
              value={sort}
              onChange={(event) => {
                setSort(event.target.value);
                setPage(1);
              }}
              aria-label="Sort applications"
              className={filterClass}
            >
              {SORT_OPTIONS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>

            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="px-2 text-sm font-semibold text-heading underline"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="mx-6 mb-4 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <span>{error}</span>
            <button type="button" onClick={refresh} className="font-semibold underline">
              Try again
            </button>
          </div>
        )}

        <div
          className={`overflow-x-auto ${loading && applications.length > 0 ? "opacity-60" : ""}`}
        >
          <table className="w-full min-w-[900px] text-left">
            <thead className="border-y border-border bg-background">
              <tr className="text-xs font-semibold uppercase tracking-wider text-muted">
                <th className="px-6 py-3">Applicant</th>
                <th className="px-6 py-3">Position</th>
                <th className="px-6 py-3">Experience</th>
                <th className="px-6 py-3">Applied on</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>

            <tbody>
              {applications.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-14 text-center text-sm text-muted">
                    {loading
                      ? "Loading applications..."
                      : hasFilters
                      ? "No applications match these filters."
                      : "No applications yet. They appear here when someone applies on the Career page."}
                  </td>
                </tr>
              )}

              {applications.map((application) => (
                <tr key={application._id} className="border-t border-border align-top">
                  <td className="px-6 py-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedId(application._id)}
                        className="text-left font-semibold text-heading hover:text-secondary hover:underline"
                      >
                        {application.name}
                      </button>

                      {application.emailsSent?.admin === false && (
                        <span
                          title="The alert email to the company could not be sent for this application"
                          className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700"
                        >
                          Mail not sent
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-muted">{application.email}</p>
                    <p className="text-xs text-muted">{application.phone}</p>
                  </td>

                  <td className="px-6 py-4 text-sm text-heading">{application.openingTitle}</td>

                  <td className="px-6 py-4 text-sm text-heading">
                    <p>
                      {application.experienceYears}{" "}
                      {application.experienceYears === 1 ? "year" : "years"}
                    </p>
                    {application.noticePeriod && (
                      <p className="text-xs text-muted">Notice: {application.noticePeriod}</p>
                    )}
                  </td>

                  <td className="px-6 py-4 text-sm text-heading">
                    {formatDate(application.createdAt)}
                  </td>

                  <td className="px-6 py-4">
                    <select
                      value={application.status}
                      onChange={(event) => changeStatus(application, event.target.value)}
                      disabled={busyId === application._id}
                      aria-label={`Status of ${application.name}`}
                      className={`rounded-full border px-3 py-1 text-xs font-semibold outline-none disabled:opacity-50 ${
                        STATUS_STYLES[application.status]
                      }`}
                    >
                      {APPLICATION_STATUSES.map((item) => (
                        <option key={item} value={item}>
                          {cap(item)}
                        </option>
                      ))}
                    </select>
                  </td>

                  <td className="px-6 py-4">
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => setSelectedId(application._id)}
                        aria-label={`View ${application.name}`}
                        title="View details"
                        className="rounded-md p-2 text-muted transition hover:bg-background hover:text-heading"
                      >
                        <FaEye size={15} />
                      </button>

                      <button
                        type="button"
                        onClick={() => viewCv(application)}
                        aria-label={`Open CV of ${application.name}`}
                        title="View CV"
                        className="rounded-md p-2 text-muted transition hover:bg-red-50 hover:text-red-600"
                      >
                        <FaFilePdf size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-col gap-3 border-t border-border px-6 py-4 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <span>
            Showing {applications.length} of {pagination.total} applications
          </span>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setPage((current) => current - 1)}
              disabled={page <= 1}
              className="rounded-lg border border-border px-3 py-1.5 font-medium text-heading transition hover:bg-background disabled:opacity-40"
            >
              Previous
            </button>

            <span>
              Page {page} of {totalPages}
            </span>

            <button
              type="button"
              onClick={() => setPage((current) => current + 1)}
              disabled={page >= totalPages}
              className="rounded-lg border border-border px-3 py-1.5 font-medium text-heading transition hover:bg-background disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {selectedId && (
        <ApplicationDrawer
          id={selectedId}
          onClose={() => setSelectedId(null)}
          onChanged={refresh}
          onDeleted={handleDeleted}
        />
      )}
    </div>
  );
};

export default Applications;