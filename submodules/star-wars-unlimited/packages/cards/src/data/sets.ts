export interface SwuSetDefinition {
  id: string;
  code: string;
  name: string;
  releaseDate?: string;
}

export const sets: Record<string, SwuSetDefinition> = {
  sor: {
    id: "sor",
    code: "SOR",
    name: "Spark of Rebellion",
    releaseDate: "2024-03-08",
  },
  shd: {
    id: "shd",
    code: "SHD",
    name: "Shadows of the Galaxy",
    releaseDate: "2024-07-12",
  },
  twi: {
    id: "twi",
    code: "TWI",
    name: "Twilight of the Republic",
    releaseDate: "2024-11-08",
  },
  jtl: {
    id: "jtl",
    code: "JTL",
    name: "Jump to Lightspeed",
    releaseDate: "2025-03-14",
  },
  lof: {
    id: "lof",
    code: "LOF",
    name: "Legends of the Force",
    releaseDate: "2025-07-11",
  },
  law: {
    id: "law",
    code: "LAW",
    name: "A Lawless Time",
    releaseDate: "2026-03-13",
  },
  sec: {
    id: "sec",
    code: "SEC",
    name: "Secrets of Power",
    releaseDate: "2025-11-07",
  },
  ts26: {
    id: "ts26",
    code: "TS26",
    name: "Twin Suns 2026",
    releaseDate: "2026-05-08",
  },
  ash: {
    id: "ash",
    code: "ASH",
    name: "Ashes of the Empire",
    releaseDate: "2026-07-17",
  },
  ibh: {
    id: "ibh",
    code: "IBH",
    name: "Intro Battle: Hoth",
    releaseDate: "2025-10-03",
  },
  hmw: {
    id: "hmw",
    code: "HMW",
    name: "Homeworlds",
    releaseDate: "2026-10-09",
  },
  ic27: {
    id: "ic27",
    code: "IC27",
    name: "Icons 2027 Edition",
    releaseDate: "2026-11-20",
  },
};

export const allSets: SwuSetDefinition[] = Object.values(sets).sort((a, b) =>
  (a.releaseDate ?? "").localeCompare(b.releaseDate ?? ""),
);
