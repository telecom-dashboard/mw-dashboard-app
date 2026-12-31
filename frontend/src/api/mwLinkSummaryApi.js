import api from "./axios";

export const getMwLinkSummaries = async (params = {}) => {
  const response = await api.get("/mw-link-summaries/", { params });
  return response.data;
};

export const getMwLinkSummaryStats = async () => {
  const response = await api.get("/mw-link-summaries/summary");
  return response.data;
};

export const createMwLinkSummary = async (payload) => {
  const response = await api.post("/mw-link-summaries/", payload);
  return response.data;
};

export const updateMwLinkSummary = async (id, payload) => {
  const response = await api.put(`/mw-link-summaries/${id}`, payload);
  return response.data;
};

export const deleteMwLinkSummary = async (id) => {
  const response = await api.delete(`/mw-link-summaries/${id}`);
  return response.data;
};

export const deleteAllMwLinkSummaries = async () => {
  const response = await api.delete("/mw-link-summaries/delete-all");
  return response.data;
};

export const bulkDeleteMwLinkSummaries = async (ids) => {
  const response = await api.delete("/mw-link-summaries/", {
    params: { ids },
    paramsSerializer: {
      indexes: null,
    },
  });
  return response.data;
};

export const exportMwLinkSummariesExcel = async (params = {}) => {
  const response = await api.get("/mw-link-summaries/export/excel", {
    params,
    responseType: "blob",
  });
  return response.data;
};

export const exportSelectedMwLinkSummariesExcel = async (ids) => {
  const response = await api.get("/mw-link-summaries/export/excel-selected", {
    params: { ids },
    paramsSerializer: {
      indexes: null,
    },
    responseType: "blob",
  });
  return response.data;
};

export const downloadMwLinkSummaryTemplateExcel = async () => {
  const response = await api.get("/mw-link-summaries/template/excel", {
    responseType: "blob",
  });
  return response.data;
};

export const importMwLinkSummariesExcel = async (file, mode = "replace") => {
  const formData = new FormData();
  formData.append("file", file);

  const response = await api.post("/mw-link-summaries/import/excel", formData, {
    params: { mode },
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });

  return response.data;
};
