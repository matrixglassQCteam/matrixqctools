export const SAMPLE_TYPES = [
  { value: "sgu", label: "SGU" },
  { value: "dgu", label: "DGU" },
  { value: "lami", label: "Lami" },
  { value: "lami+dgu", label: "Lami+DGU" },
];

export const SAMPLE_FIELDS = {
  sgu: [{ key: "glassInfo", label: "Glass Info", inputType: "text" }],
  dgu: [
    { key: "firstGlass", label: "1st Glass", inputType: "text" },
    { key: "spacerThickness", label: "Spacer Thickness (mm)", inputType: "number" },
    { key: "bite", label: "Bite Thickness (mm)", inputType: "number" },
    { key: "secondGlass", label: "2nd Glass", inputType: "text" },
  ],
  lami: [
    { key: "firstGlass", label: "1st Glass", inputType: "text" },
    { key: "interlayerThickness", label: "Interlayer Thickness (mm)", inputType: "number" },
    { key: "interlayerType", label: "Interlayer Type", inputType: "text" },
    { key: "secondGlass", label: "2nd Glass", inputType: "text" },
  ],
  "lami+dgu": [
    { key: "firstGlass", label: "1st Glass", inputType: "text" },
    { key: "interlayerThickness", label: "Interlayer Thickness (mm)", inputType: "number" },
    { key: "interlayerType", label: "Interlayer Type", inputType: "text" },
    { key: "secondGlass", label: "2nd Glass", inputType: "text" },
    { key: "spacerThickness", label: "Spacer Thickness (mm)", inputType: "number" },
    { key: "bite", label: "Bite Thickness (mm)", inputType: "number" },
    { key: "thirdGlass", label: "3rd Glass", inputType: "text" },
  ],
};

export function getSampleFields(type) {
  return SAMPLE_FIELDS[type] || [];
}
