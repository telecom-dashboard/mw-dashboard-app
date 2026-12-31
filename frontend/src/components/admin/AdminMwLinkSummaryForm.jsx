import { useState } from "react";
import {
  StandardAdminForm,
  StandardFormActions,
  StandardFormField,
  StandardFormGrid,
  StandardFormSection,
} from "../common/StandardAdminForm";
import { standardFormInputClass } from "../common/StandardAdminFormStyles";
import { mwLinkSummaryColumns } from "../../constants/mwLinkSummaryColumns";

const NUMBER_FIELDS = new Set([
  "latitude_s1",
  "latitude_s2",
  "longitude_s1",
  "longitude_s2",
  "true_azimuth_s1",
  "true_azimuth_s2",
  "tower_height_s1",
  "tower_height_s2",
  "tr_antenna_diameter_s1",
  "tr_antenna_diameter_s2",
  "tr_antenna_height_s1",
  "tr_antenna_height_s2",
  "path_length_km",
  "design_frequency_1_s1",
  "design_frequency_1_s2",
  "design_frequency_2_s1",
  "design_frequency_2_s2",
  "design_frequency_3_s1",
  "design_frequency_3_s2",
  "design_frequency_4_s1",
  "design_frequency_4_s2",
  "tx_power_dbm_s1",
  "tx_power_dbm_s2",
  "rx_threshold_level_dbm_s1",
  "rx_threshold_level_dbm_s2",
  "receive_signal_dbm_s1",
  "receive_signal_dbm_s2",
  "thermal_fade_margin_db_s1",
  "thermal_fade_margin_db_s2",
  "effective_fade_margin_db_s1",
  "effective_fade_margin_db_s2",
  "annual_multipath_availability_s1",
  "annual_multipath_availability_s2",
  "annual_rain_availability_s1",
  "annual_rain_availability_s2",
]);

const FIELD_SECTIONS = [
  {
    title: "General & Status Information",
    description: "Site endpoints, Link ID, media type, status, and capacity.",
    keys: [
      "vendor",
      "site_name_s1",
      "site_name_s2",
      "state_province",
      "township",
      "zone",
      "ring_id_span_name",
      "media_type",
      "link_id",
      "revise",
      "comment",
      "status",
      "capacity",
      "bandwidth",
      "planning_capacity",
    ],
  },
  {
    title: "Coordinates, Tower & Antenna",
    description: "Site coordinates, azimuth, tower height, and TR antenna specs.",
    keys: [
      "latitude_s1",
      "latitude_s2",
      "longitude_s1",
      "longitude_s2",
      "true_azimuth_s1",
      "true_azimuth_s2",
      "tower_height_s1",
      "tower_height_s2",
      "tr_antenna_model_s1",
      "tr_antenna_model_s2",
      "tr_antenna_diameter_s1",
      "tr_antenna_diameter_s2",
      "tr_antenna_height_s1",
      "tr_antenna_height_s2",
    ],
  },
  {
    title: "Frequency & Radio Configuration",
    description: "Frequency band, polarization, path length, radio models, and design frequencies.",
    keys: [
      "frequency_mhz",
      "polarization",
      "path_length_km",
      "radio_model_s1",
      "radio_model_s2",
      "design_frequency_1_s1",
      "design_frequency_1_s2",
      "design_frequency_2_s1",
      "design_frequency_2_s2",
      "design_frequency_3_s1",
      "design_frequency_3_s2",
      "design_frequency_4_s1",
      "design_frequency_4_s2",
      "radio_file_name_s1",
      "radio_file_name_s2",
    ],
  },
  {
    title: "RF Budget, Fade Margin & Availability",
    description: "TX power, RX threshold, RSL, fade margins, availability, and ATPC.",
    keys: [
      "tx_power_dbm_s1",
      "tx_power_dbm_s2",
      "rx_threshold_level_dbm_s1",
      "rx_threshold_level_dbm_s2",
      "receive_signal_dbm_s1",
      "receive_signal_dbm_s2",
      "thermal_fade_margin_db_s1",
      "thermal_fade_margin_db_s2",
      "effective_fade_margin_db_s1",
      "effective_fade_margin_db_s2",
      "annual_multipath_availability_s1",
      "annual_multipath_availability_s2",
      "annual_rain_availability_s1",
      "annual_rain_availability_s2",
      "atpc_1_s1",
      "atpc_1_s2",
    ],
  },
];

const LABEL_MAP = Object.fromEntries(
  mwLinkSummaryColumns.map((c) => [c.key, c.label])
);

function buildFormState(initialData) {
  const next = {};
  mwLinkSummaryColumns.forEach(({ key }) => {
    const val = initialData?.[key];
    next[key] = val === null || val === undefined ? "" : String(val);
  });
  return next;
}

function AdminMwLinkSummaryForm({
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
      const raw = typeof form[key] === "string" ? form[key].trim() : form[key];
      if (raw === "" || raw === null || raw === undefined) {
        payload[key] = null;
      } else if (NUMBER_FIELDS.has(key)) {
        const parsed = Number(raw);
        payload[key] = Number.isNaN(parsed) ? null : parsed;
      } else {
        payload[key] = raw;
      }
    });
    onSubmit(payload);
  };

  return (
    <StandardAdminForm onSubmit={handleSubmit}>
      {FIELD_SECTIONS.map((section) => (
        <StandardFormSection
          key={section.title}
          title={section.title}
          description={section.description}
        >
          <StandardFormGrid columns="grid-cols-1 md:grid-cols-3">
            {section.keys.map((key) => (
              <StandardFormField
                key={key}
                label={LABEL_MAP[key] || key}
                required={key === "link_id" || key === "site_name_s1"}
              >
                <input
                  type={NUMBER_FIELDS.has(key) ? "number" : "text"}
                  step={NUMBER_FIELDS.has(key) ? "any" : undefined}
                  name={key}
                  value={form[key] ?? ""}
                  onChange={handleChange}
                  required={key === "link_id" || key === "site_name_s1"}
                  className={standardFormInputClass}
                />
              </StandardFormField>
            ))}
          </StandardFormGrid>
        </StandardFormSection>
      ))}

      <StandardFormActions onCancel={onCancel} submitLabel={submitLabel} />
    </StandardAdminForm>
  );
}

export default AdminMwLinkSummaryForm;
