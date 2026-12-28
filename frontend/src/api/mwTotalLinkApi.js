import api from "./axios";

export const getMwTotalLinks = async (params = {}) => {
  const response = await api.get("/mw-total-links/", { params });
  return response.data;
};

export const getMwTotalLinkSummary = async () => {
  const response = await api.get("/mw-total-links/summary");
  return response.data;
};

export const createMwTotalLink = async (payload) => {
  const response = await api.post("/mw-total-links/", payload);
  return response.data;
};

export const updateMwTotalLink = async (id, payload) => {
  const response = await api.put(`/mw-total-links/${id}`, payload);
  return response.data;
};

export const deleteMwTotalLink = async (id) => {
  const response = await api.delete(`/mw-total-links/${id}`);
  return response.data;
};

export const deleteAllMwTotalLinks = async () => {
  const response = await api.delete("/mw-total-links/delete-all");
  return response.data;
};

export const bulkDeleteMwTotalLinks = async (ids) => {
  const response = await api.delete("/mw-total-links/", {
    params: { ids },
    paramsSerializer: {
      indexes: null,
    },
  });
  return response.data;
};

export const exportMwTotalLinksExcel = async (params = {}) => {
  const response = await api.get("/mw-total-links/export/excel", {
    params,
    responseType: "blob",
  });
  return response.data;
};

export const exportSelectedMwTotalLinksExcel = async (ids) => {
  const response = await api.get("/mw-total-links/export/excel-selected", {
    params: { ids },
    paramsSerializer: {
      indexes: null,
    },
    responseType: "blob",
  });
  return response.data;
};

export const downloadMwTotalLinkTemplateExcel = async () => {
  const response = await api.get("/mw-total-links/template/excel", {
    responseType: "blob",
  });
  return response.data;
};

export const importMwTotalLinksExcel = async (file, mode = "replace") => {
  const formData = new FormData();
  formData.append("file", file);

  const response = await api.post("/mw-total-links/import/excel", formData, {
    params: { mode },
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });

  return response.data;
};
