// Rule 100.2f. The marketplace labels are not part of the English name.
// AC6-188 is misspelled by the marketplace. The publisher uses two n's.
const EnglishNames = new Map([
  ["Zhao Li, Reconaissance Agent", "Zhao Li, Reconnaissance Agent"],
  ["Otherwordly Technology", "Otherworldly Technology"],
  ["I Am Demise", "I am Demise"],
  ["Moxie, Preparing For Battle", "Moxie, Preparing for Battle"],
  ["Grant Park Chicago", "Grant Park, Chicago"],
  ["Toxic Transfusion (047)", "Toxic Transfusion"],
  ["Toxic Transfusion (036)", "Toxic Transfusion"],
  ["Gravity Defying Hammer (048)", "Gravity Defying Hammer"],
  ["Gravity Defying Hammer (056)", "Gravity Defying Hammer"],
]);

// Drop only reviewed marketplace suffixes. A parenthesis can also be part of a name.
const printingLabel =
  / \((?:(?:Iconic|Alpha|Starter) Rare|(?:Origins|Tampa Bay Comic Con|Supercon|Spookala|Collect-A-Con|Staff|eBay|Realm Rumble|PAX Unplugged|Collectors Vault|Ambassador|Patreon) Promo)\)$/;
export function constructedName(name: string): string {
  const title = name.replace(printingLabel, "");
  return EnglishNames.get(title) ?? title;
}
