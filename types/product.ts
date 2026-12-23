export type ProductInputField = {
  id: string;
  label: string;
  placeholder?: string;
  required?: boolean;
  /** Short tip shown under the field at checkout (e.g. "turn off 2-step"). */
  hint?: string;
};
