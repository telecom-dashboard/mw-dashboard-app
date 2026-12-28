import { useState } from "react";
import {
  StandardAdminForm,
  StandardFormActions,
  StandardFormField,
  StandardFormGrid,
  StandardFormSection,
} from "../common/StandardAdminForm";
import { standardFormInputClass } from "../common/StandardAdminFormStyles";

const emptyForm = {
  sitea_name: "",
  siteb_name: "",
  link_id: "",
  sitea_utilization_port: "",
  sitea_link_availability_port: "",
  sitea_ip: "",
  ip_utilization_port: "",
  ip_link_availability_port: "",
  vendor: "",
  link_id_alt: "",
  link_type: "",
  nec_capacity: "",
  sitea_link_availability_port_tt_alarm: "",
  for_auto_tt: "",
  duplicate_check: "",
  protocol: "",
};

function buildFormState(initialData) {
  if (!initialData) return { ...emptyForm };

  const next = { ...emptyForm };
  Object.keys(emptyForm).forEach((key) => {
    const val = initialData[key];
    next[key] = val === null || val === undefined ? "" : String(val);
  });
  return next;
}

function AdminMwTotalLinkForm({
  initialData,
  onSubmit,
  onCancel,
  submitLabel = "Save",
}) {
  const [form, setForm] = useState(() => buildFormState(initialData));

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const payload = {};
    Object.keys(form).forEach((key) => {
      const val = typeof form[key] === "string" ? form[key].trim() : form[key];
      payload[key] = val === "" ? null : val;
    });
    onSubmit(payload);
  };

  return (
    <StandardAdminForm onSubmit={handleSubmit}>
      <StandardFormSection
        title="Link & Site Identification"
        description="Maintain the MW total link site endpoints, Link ID, vendor, and type."
      >
        <StandardFormGrid columns="grid-cols-1 md:grid-cols-3">
          <StandardFormField label="SiteA Name" required>
            <input
              type="text"
              name="sitea_name"
              value={form.sitea_name}
              onChange={handleChange}
              placeholder="e.g. AYT5200"
              required
              className={standardFormInputClass}
            />
          </StandardFormField>

          <StandardFormField label="SiteB Name">
            <input
              type="text"
              name="siteb_name"
              value={form.siteb_name}
              onChange={handleChange}
              placeholder="e.g. AYW5141"
              className={standardFormInputClass}
            />
          </StandardFormField>

          <StandardFormField label="LinkID" required>
            <input
              type="text"
              name="link_id"
              value={form.link_id}
              onChange={handleChange}
              placeholder="e.g. AYT5200-AYW5141"
              required
              className={standardFormInputClass}
            />
          </StandardFormField>

          <StandardFormField label="Link ID">
            <input
              type="text"
              name="link_id_alt"
              value={form.link_id_alt}
              onChange={handleChange}
              placeholder="e.g. AYT5200-AYW5141"
              className={standardFormInputClass}
            />
          </StandardFormField>

          <StandardFormField label="Vendor">
            <input
              type="text"
              name="vendor"
              value={form.vendor}
              onChange={handleChange}
              placeholder="ALU / NEC / SIAE / ZTE"
              className={standardFormInputClass}
            />
          </StandardFormField>

          <StandardFormField label="Type">
            <input
              type="text"
              name="link_type"
              value={form.link_type}
              onChange={handleChange}
              placeholder="e.g. 1+0, 2+0, 4+0"
              className={standardFormInputClass}
            />
          </StandardFormField>
        </StandardFormGrid>
      </StandardFormSection>

      <StandardFormSection
        title="IP & Port Details"
        description="Management IP and utilization/availability port bindings."
      >
        <StandardFormGrid columns="grid-cols-1 md:grid-cols-3">
          <StandardFormField label="SiteA IP">
            <input
              type="text"
              name="sitea_ip"
              value={form.sitea_ip}
              onChange={handleChange}
              placeholder="e.g. 172.17.31.5"
              className={standardFormInputClass}
            />
          </StandardFormField>

          <StandardFormField label="SiteA Utilization PORT">
            <input
              type="text"
              name="sitea_utilization_port"
              value={form.sitea_utilization_port}
              onChange={handleChange}
              placeholder="e.g. Port 8/1"
              className={standardFormInputClass}
            />
          </StandardFormField>

          <StandardFormField label="SiteA Link Availability PORT">
            <input
              type="text"
              name="sitea_link_availability_port"
              value={form.sitea_link_availability_port}
              onChange={handleChange}
              placeholder="e.g. Port 8/1"
              className={standardFormInputClass}
            />
          </StandardFormField>

          <StandardFormField label="IP-Utilization Port">
            <input
              type="text"
              name="ip_utilization_port"
              value={form.ip_utilization_port}
              onChange={handleChange}
              placeholder="e.g. 172.17.31.5-Port 8/1"
              className={standardFormInputClass}
            />
          </StandardFormField>

          <StandardFormField label="IP-Link Availability Port">
            <input
              type="text"
              name="ip_link_availability_port"
              value={form.ip_link_availability_port}
              onChange={handleChange}
              placeholder="e.g. 172.17.31.5-Port 8/1"
              className={standardFormInputClass}
            />
          </StandardFormField>

          <StandardFormField label="NEC Capacity">
            <input
              type="text"
              name="nec_capacity"
              value={form.nec_capacity}
              onChange={handleChange}
              placeholder="Optional"
              className={standardFormInputClass}
            />
          </StandardFormField>
        </StandardFormGrid>
      </StandardFormSection>

      <StandardFormSection
        title="TT Alarm & Verification"
        description="Auto TT port mapping and duplicate check fields."
      >
        <StandardFormGrid columns="grid-cols-1 md:grid-cols-3">
          <StandardFormField label="SiteA Link Availability PORT for TT alarm">
            <input
              type="text"
              name="sitea_link_availability_port_tt_alarm"
              value={form.sitea_link_availability_port_tt_alarm}
              onChange={handleChange}
              placeholder="e.g. Port 8/1"
              className={standardFormInputClass}
            />
          </StandardFormField>

          <StandardFormField label="For Auto TT">
            <input
              type="text"
              name="for_auto_tt"
              value={form.for_auto_tt}
              onChange={handleChange}
              placeholder="e.g. 172.17.31.5-Port 8/1"
              className={standardFormInputClass}
            />
          </StandardFormField>

          <StandardFormField label="Duplicate check">
            <input
              type="text"
              name="duplicate_check"
              value={form.duplicate_check}
              onChange={handleChange}
              placeholder="e.g. 1"
              className={standardFormInputClass}
            />
          </StandardFormField>

          <StandardFormField label="Protocol (Auto)">
            <input
              type="text"
              name="protocol"
              value={form.protocol}
              onChange={handleChange}
              placeholder="Auto-filled from SiteA Name (https/http)"
              readOnly
              className={`${standardFormInputClass} bg-slate-50 text-slate-500`}
            />
          </StandardFormField>
        </StandardFormGrid>
      </StandardFormSection>

      <StandardFormActions
        onCancel={onCancel}
        submitLabel={submitLabel}
      />
    </StandardAdminForm>
  );
}

export default AdminMwTotalLinkForm;
