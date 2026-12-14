export type { VariantRecord, VariantType } from "./vcf/types";

export type WorkflowCategory =
  | "Input"
  | "QC"
  | "Alignment"
  | "BAM Processing"
  | "Variant Calling"
  | "Filtering"
  | "Annotation"
  | "Reporting";

export type WorkflowStep = {
  id: string;
  title: string;
  category: WorkflowCategory;
  description: string;
  purpose: string;
};
