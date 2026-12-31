export const fields = ["ogn-280-298", "ogn-297-298"];
export const runes = (count: number, cardId = "ogn-126-298") =>
  Array.from({ length: count }, () => ({ cardId }));
