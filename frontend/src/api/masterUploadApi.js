import api from "./axios";

export const fetchMasterUploadStatus = async () => {
  const response = await api.get("/master-upload/status");
  return response.data;
};

export const previewMasterUpload = async ({ mwLevelFile, mwTotalLinkFile }) => {
  const formData = new FormData();
  if (mwLevelFile) {
    formData.append("mw_level_file", mwLevelFile);
  }
  if (mwTotalLinkFile) {
    formData.append("mw_total_link_file", mwTotalLinkFile);
  }

  const response = await api.post("/master-upload/preview", formData, {
    headers: { "Content-Type": "multipart/form-data" },
    timeout: 180000,
  });
  return response.data;
};

export const applyMasterUpload = async ({ mwLevelFile, mwTotalLinkFile }) => {
  const formData = new FormData();
  if (mwLevelFile) {
    formData.append("mw_level_file", mwLevelFile);
  }
  if (mwTotalLinkFile) {
    formData.append("mw_total_link_file", mwTotalLinkFile);
  }

  const response = await api.post("/master-upload/apply", formData, {
    headers: { "Content-Type": "multipart/form-data" },
    timeout: 300000,
  });
  return response.data;
};
