import { FTC_FIELD, fieldSpecFor, type FieldSpec } from "../config/defaults";

/**
 * The floor of the field map in use. Clamping, walls, mirroring, the metric
 * grid and drawing ask for it here instead of assuming FTC's 141.5" square, so
 * a field map can bring its own size (`AVAILABLE_FIELD_MAPS[].field`).
 *
 * The app registers a getter that reads the chosen field map from its
 * preferences, so anything reactive that calls `activeField()` updates when
 * the field changes, while this module stays plain TypeScript. Without a
 * getter (tests, scripts) the field is FTC's square.
 */
let source: () => FieldSpec = () => FTC_FIELD;

export function activeField(): FieldSpec {
  return source();
}

/** Where `activeField` reads from. */
export function setFieldSource(next: () => FieldSpec) {
  source = next;
}

/** Use one field map until told otherwise. */
export function useFieldMap(fieldMap: string | undefined) {
  const spec = fieldSpecFor(fieldMap);
  source = () => spec;
}
