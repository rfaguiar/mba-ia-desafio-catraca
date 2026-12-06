export function toFormFields(
  fields: Record<string, string>,
): Record<string, string> {
  const mapped = { ...fields };
  if (mapped.priceCents) {
    mapped.price = mapped.priceCents;
    delete mapped.priceCents;
  }
  return mapped;
}
