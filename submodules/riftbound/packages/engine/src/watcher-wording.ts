export interface WordingRequest {
  cardName: string;
  language: string;
}
export interface WordingAnswer {
  language: string;
  text: string;
}

export function validWordingRequest(request: WordingRequest): boolean {
  return (
    typeof request?.cardName === "string" &&
    !!request.cardName.trim() &&
    typeof request.language === "string" &&
    !!request.language.trim()
  );
}

/** The judge supplies current wording; a card with no rules text can have an empty answer. */
export function matchesWordingRequest(request: WordingRequest, answer: WordingAnswer): boolean {
  return answer?.language === request.language && typeof answer.text === "string";
}
