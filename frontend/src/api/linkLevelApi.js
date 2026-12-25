import api from "./axios";

export const linkLevelQueryKeys = {
  flow: ["link-level", "flow"],
  view: (linkId) => ["link-level", "view", linkId],
  pingHistory: ["tools", "ping-history"],
};

export const getLinkLevelFlow = async (params = {}) => {
  const response = await api.get("/link-level", {
    params: {
      search: params.search || "",
    },
  });
  return response.data;
};

export const fetchLinkLevelFlow = async () => {
  const response = await getLinkLevelFlow({});
  return Array.isArray(response?.items) ? response.items : [];
};

export const getLinkLevelView = async (linkId) => {
  const response = await api.get(`/link-level/view/${encodeURIComponent(linkId)}`);
  return response.data;
};

export const pingNodeIp = async (ip, siteId = "") => {
  if (!ip) {
    throw new Error("IP address is required");
  }

  const params = { host: ip };
  if (siteId && String(siteId).trim()) {
    params.site_id = String(siteId).trim();
  }

  const response = await api.get("/tools/ping", { params });
  return response.data;
};

export const pingPathNodes = async (nodes, { forceRefresh = false } = {}) => {
  const response = await api.post("/tools/ping-path", {
    nodes,
    force_refresh: forceRefresh,
  });
  return response.data;
};

export const fetchPingTraceHistory = async ({ kind = "all", limit = 40 } = {}) => {
  const response = await api.get("/tools/history", {
    params: { kind, limit },
  });
  return response.data;
};

export const clearPingTraceHistory = async () => {
  const response = await api.delete("/tools/history");
  return response.data;
};
