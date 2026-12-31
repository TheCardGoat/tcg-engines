import { tournamentDecks as singaporeDecks } from "../src/practice-decks.ts";
import { losAngelesDecks } from "./los-angeles-decks.ts";

export const tournamentDecks = { ...singaporeDecks, ...losAngelesDecks };
