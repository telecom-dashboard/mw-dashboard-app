import api from "./axios";

export async function fetchTrackerDatabaseStatus({ forceRefresh = false } = {}) {
  const { data } = await api.get("/site-issue-check/status", {
    params: forceRefresh ? { force_refresh: true } : undefined,
  });
  return data;
}

export async function lookupSiteIssues(siteId) {
  const { data } = await api.get("/site-issue-check/lookup", {
    params: { site_id: siteId },
  });
  return data;
}

export async function fetchUtilizationCheck({
  q = "",
  usageFilter = "all",
  vendor = "",
  limit = 200,
  offset = 0,
} = {}) {
  const params = {
    usage_filter: usageFilter,
    limit,
    offset,
  };
  if (q && q.trim()) {
    params.q = q.trim();
  }
  if (vendor && vendor.trim()) {
    params.vendor = vendor.trim();
  }
  const { data } = await api.get("/site-issue-check/utilization-check", {
    params,
  });
  return data;
}

export async function fetchRslTrackerRecords(q = "", limit = 500) {
  const params = { limit };
  if (q && q.trim()) {
    params.q = q.trim();
  }
  const { data } = await api.get("/site-issue-check/rsl-tracker", { params });
  return data;
}

export async function fetchHighUtilizationRecords(q = "", limit = 500) {
  const params = { limit };
  if (q && q.trim()) {
    params.q = q.trim();
  }
  const { data } = await api.get("/site-issue-check/high-utilization", {
    params,
  });
  return data;
}

export async function fetchProtectionTrackerRecords(q = "", limit = 500) {
  const params = { limit };
  if (q && q.trim()) {
    params.q = q.trim();
  }
  const { data } = await api.get("/site-issue-check/protection-tracker", {
    params,
  });
  return data;
}

export async function fetchProtectionCheck({
  q = "",
  statusFilter = "all",
  svlan = "",
  limit = 500,
  offset = 0,
} = {}) {
  const params = {
    status_filter: statusFilter,
    limit,
    offset,
  };
  if (q && q.trim()) {
    params.q = q.trim();
  }
  if (svlan && svlan.trim()) {
    params.svlan = svlan.trim();
  }
  const { data } = await api.get("/site-issue-check/protection-check", {
    params,
  });
  return data;
}

export async function previewTrackerExcelDiff(trackerType, file) {
  const formData = new FormData();
  formData.append("file", file);

  const { data } = await api.post(
    `/site-issue-check/import/${trackerType}/preview`,
    formData,
    {
      headers: {
        "Content-Type": "multipart/form-data",
      },
      timeout: 180000,
    }
  );
  return data;
}

export async function uploadTrackerExcel(trackerType, file) {
  const formData = new FormData();
  formData.append("file", file);

  const { data } = await api.post(
    `/site-issue-check/import/${trackerType}`,
    formData,
    {
      headers: {
        "Content-Type": "multipart/form-data",
      },
      timeout: 180000,
    }
  );
  return data;
}
