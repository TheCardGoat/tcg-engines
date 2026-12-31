/**
 * Reviewed Cyberpunk appearance catalog. Printings in an art group show the
 * same visible illustration and presentation; set and collector metadata do
 * not create new art. A non-standard group has a visible alternate treatment
 * such as different illustration, full-art frame, signature, or stamp. Each
 * canonical card has one explicit simple/free art. Review new printing images
 * and add them here; runtime eligibility never infers from set names or images.
 */
export type CyberpunkArtCategory = "standard" | "full-art" | "alternate" | "signature" | "stamp";

export interface CyberpunkCanonicalArtwork {
  readonly freeArtId: string;
  readonly artworks: readonly {
    readonly artId: string;
    readonly category: CyberpunkArtCategory;
    readonly reason: string;
    readonly printingIds: readonly string[];
  }[];
}

export const cyberpunkArtworkManifest = {
  "rebecca-guns-and-giggles": {
    freeArtId: "6b360e67-f215-4f28-8532-c190bee07c70",
    artworks: [
      {
        artId: "6b360e67-f215-4f28-8532-c190bee07c70",
        category: "standard",
        reason: "Single catalog appearance. Edgerunners: Burn Bright 017, Pandart Studio.",
        printingIds: ["6b360e67-f215-4f28-8532-c190bee07c70"],
      },
    ],
  },
  "guts-rebecca-s-carnage": {
    freeArtId: "61455e31-431b-4da8-b974-03ce9c8f9d25",
    artworks: [
      {
        artId: "61455e31-431b-4da8-b974-03ce9c8f9d25",
        category: "standard",
        reason: "Single catalog appearance. Edgerunner Open S 1 055, Divebound Studio.",
        printingIds: ["61455e31-431b-4da8-b974-03ce9c8f9d25"],
      },
    ],
  },
  "zhuo-maine-s-answer": {
    freeArtId: "2ef0899e-916a-4d3d-9f4a-e53691e80306",
    artworks: [
      {
        artId: "2ef0899e-916a-4d3d-9f4a-e53691e80306",
        category: "standard",
        reason: "Single catalog appearance. Edgerunners: Burn Bright 028, Kyrie Escala.",
        printingIds: ["2ef0899e-916a-4d3d-9f4a-e53691e80306"],
      },
    ],
  },
  "gloria-martinez-on-the-clock": {
    freeArtId: "9b3e0f37-d284-4cef-9f13-c1c641db088d",
    artworks: [
      {
        artId: "9b3e0f37-d284-4cef-9f13-c1c641db088d",
        category: "standard",
        reason: "Single catalog appearance. Edgerunners: Burn Bright 043, Dardo Studios.",
        printingIds: ["9b3e0f37-d284-4cef-9f13-c1c641db088d"],
      },
    ],
  },
  "wired-reaver": {
    freeArtId: "8ba2fcd7-d5a9-4d4b-a08d-e071d69d555e",
    artworks: [
      {
        artId: "8ba2fcd7-d5a9-4d4b-a08d-e071d69d555e",
        category: "standard",
        reason: "Single catalog appearance. Edgerunners: Burn Bright 057, Mooncolony.",
        printingIds: ["8ba2fcd7-d5a9-4d4b-a08d-e071d69d555e"],
      },
    ],
  },
  "dorio-gunnarsdottir-cold-steel": {
    freeArtId: "47756555-bc86-4cc6-8bbc-b5c2fde17fc6",
    artworks: [
      {
        artId: "47756555-bc86-4cc6-8bbc-b5c2fde17fc6",
        category: "standard",
        reason: "Single catalog appearance. Edgerunners: Burn Bright 083, Twisted Hand Studio.",
        printingIds: ["47756555-bc86-4cc6-8bbc-b5c2fde17fc6"],
      },
    ],
  },
  "david-martinez-built-different": {
    freeArtId: "327e8f40-89c0-4311-ab47-bb3f021c417e",
    artworks: [
      {
        artId: "327e8f40-89c0-4311-ab47-bb3f021c417e",
        category: "standard",
        reason: "Single catalog appearance. Set 1 Promos 003, Pandart Studio.",
        printingIds: ["327e8f40-89c0-4311-ab47-bb3f021c417e"],
      },
    ],
  },
  "lucyna-kushinada-arasaka-prodigy": {
    freeArtId: "bff3a9c8-2b3b-4392-afa9-36bf3e6a4200",
    artworks: [
      {
        artId: "bff3a9c8-2b3b-4392-afa9-36bf3e6a4200",
        category: "standard",
        reason: "Single catalog appearance. Edgerunners: Burn Bright 126, TOPDOG Entertainment.",
        printingIds: ["bff3a9c8-2b3b-4392-afa9-36bf3e6a4200"],
      },
    ],
  },
  "lucyna-kushinada-fresh-beginnings": {
    freeArtId: "9b4231da-b5e9-44ee-9de9-75ba6a6e6de6",
    artworks: [
      {
        artId: "9b4231da-b5e9-44ee-9de9-75ba6a6e6de6",
        category: "standard",
        reason: "Same visible full-bleed artwork and treatment across the two release printings.",
        printingIds: [
          "9b4231da-b5e9-44ee-9de9-75ba6a6e6de6",
          "0cf807a8-4131-426a-a67d-4d03e372b05e",
        ],
      },
      {
        artId: "b019beca-f6fb-4b00-9c11-82b885993069",
        category: "alternate",
        reason: "Edgerunner Open 028 has serial numbering and credits KAINONAUT.",
        printingIds: ["b019beca-f6fb-4b00-9c11-82b885993069"],
      },
    ],
  },
  "lucyna-kushinada": {
    freeArtId: "14dc2e38-a373-4b25-be12-e74b1f79e3b2",
    artworks: [
      {
        artId: "14dc2e38-a373-4b25-be12-e74b1f79e3b2",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: ["14dc2e38-a373-4b25-be12-e74b1f79e3b2"],
      },
    ],
  },
  "rebecca-having-a-moment": {
    freeArtId: "71a35836-e604-4d98-ab56-58bfb4581033",
    artworks: [
      {
        artId: "71a35836-e604-4d98-ab56-58bfb4581033",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: ["71a35836-e604-4d98-ab56-58bfb4581033"],
      },
      {
        artId: "f625d2ac-3007-48f4-82b3-b521fc11a172",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["f625d2ac-3007-48f4-82b3-b521fc11a172"],
      },
      {
        artId: "d2b3f59f-6cc8-444f-96a5-20cee87c6bae",
        category: "alternate",
        reason: "PRM01 001 credits Asano rather than the Narupiti Harunsong or Pandart printings.",
        printingIds: ["d2b3f59f-6cc8-444f-96a5-20cee87c6bae"],
      },
    ],
  },
  "jackie-welles-pour-one-out-for-me": {
    freeArtId: "a33d3324-fe48-4a9f-80a8-8545a0a4727f",
    artworks: [
      {
        artId: "a33d3324-fe48-4a9f-80a8-8545a0a4727f",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "a33d3324-fe48-4a9f-80a8-8545a0a4727f",
          "a0ef9536-ad3b-47f6-8c2a-171aa3b8b181",
          "762951bd-7bcf-42cd-a44e-b5b127cf00d2",
          "1d5a2d7d-a372-409c-9e29-22124525f29a",
        ],
      },
      {
        artId: "e4e17d32-3ec4-4c74-927c-fd0911b86e72",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "e4e17d32-3ec4-4c74-927c-fd0911b86e72",
          "328cd3e4-4177-4d6a-86c0-00d1a5a12b38",
          "483be286-3715-4e5b-a9cb-6299a39ef2b5",
        ],
      },
      {
        artId: "3f37a0e1-e31f-4c6b-b97e-bec9f929432c",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["3f37a0e1-e31f-4c6b-b97e-bec9f929432c"],
      },
    ],
  },
  "v-corporate-exile": {
    freeArtId: "4a5591f9-743e-4186-8deb-560971bb3f82",
    artworks: [
      {
        artId: "4a5591f9-743e-4186-8deb-560971bb3f82",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "4a5591f9-743e-4186-8deb-560971bb3f82",
          "a6511c82-3a16-41b3-a39a-5194897c8648",
          "20bd1c78-1773-486e-bf45-4075fd4f2a3f",
          "98a296a5-1dac-4475-b401-ae3e0e18234a",
        ],
      },
      {
        artId: "f509ebd8-c8b7-4a22-8922-2d71c6df0b6f",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "f509ebd8-c8b7-4a22-8922-2d71c6df0b6f",
          "e44580df-d78d-4b09-bb53-edb1ee32ac96",
          "fb1b4f07-a39f-461b-a7e3-92fe886f87be",
        ],
      },
      {
        artId: "848e3de6-3a3e-462e-8186-0a214ff03b79",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["848e3de6-3a3e-462e-8186-0a214ff03b79"],
      },
    ],
  },
  "viktor-vektor-sit-down-and-relax": {
    freeArtId: "7d539173-4022-402e-a9f4-100338935fd2",
    artworks: [
      {
        artId: "7d539173-4022-402e-a9f4-100338935fd2",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "7d539173-4022-402e-a9f4-100338935fd2",
          "56a13bb3-7e1d-4846-ac79-9163f33c0143",
          "2344e8d6-3aed-415b-ab6e-f1d634b5ba18",
          "b243251d-b8a9-4af3-8d42-ce800c2b27b4",
        ],
      },
      {
        artId: "c9ceb0e7-c803-45d1-8da1-8c85c3b2e7e8",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "c9ceb0e7-c803-45d1-8da1-8c85c3b2e7e8",
          "a33c6299-f1ee-404e-9197-cad5f7e84fce",
          "14eb3f3d-c53c-47ca-a222-40e3680edeea",
        ],
      },
      {
        artId: "23b81de3-abe3-4231-8dc3-7656de9d99db",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["23b81de3-abe3-4231-8dc3-7656de9d99db"],
      },
    ],
  },
  "goro-takemura-hands-unclean": {
    freeArtId: "2ba68619-7050-44c5-b0ce-b32d48b8f40f",
    artworks: [
      {
        artId: "2ba68619-7050-44c5-b0ce-b32d48b8f40f",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "2ba68619-7050-44c5-b0ce-b32d48b8f40f",
          "25b09451-8cc8-4581-898d-3b5ee6ff6b14",
          "fd889659-8291-41fd-9197-9cdf7cbf6810",
          "6f154367-d0cb-4650-9d31-d87193f32bfc",
        ],
      },
      {
        artId: "1b6e44dd-d6e7-46eb-a5e5-24c38eed888b",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "1b6e44dd-d6e7-46eb-a5e5-24c38eed888b",
          "15430373-fafd-479c-84d4-5737c71d0850",
          "e97ed28b-c4c7-4d21-a11e-057ae5cb43c1",
        ],
      },
      {
        artId: "8bdba66b-a20e-49f3-8e85-2e3d7e0c6a37",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["8bdba66b-a20e-49f3-8e85-2e3d7e0c6a37"],
      },
    ],
  },
  "saburo-arasaka-stubborn-patriarch": {
    freeArtId: "6ac7adce-01af-4b5b-956b-698eda0bed14",
    artworks: [
      {
        artId: "6ac7adce-01af-4b5b-956b-698eda0bed14",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "6ac7adce-01af-4b5b-956b-698eda0bed14",
          "54136fbd-ce97-4d23-a8e8-f876e3e64819",
          "13ba5cd2-5000-4cf8-bcfc-6f1b8afe44ca",
          "c5376289-9470-4a11-9f67-def96fb5f6f5",
        ],
      },
      {
        artId: "77e482f2-6090-47e9-9d03-be28417cb1cb",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "77e482f2-6090-47e9-9d03-be28417cb1cb",
          "0cb4ae83-a7ca-4ca6-9c83-6c0581baae57",
          "497dca45-581d-4507-a780-4d3f97531df1",
        ],
      },
      {
        artId: "46387af0-342b-40c7-82fa-858d08ea473f",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["46387af0-342b-40c7-82fa-858d08ea473f"],
      },
    ],
  },
  "yorinobu-arasaka-embracing-destruction": {
    freeArtId: "f70b75b5-aa2f-4c2d-b8c3-01fcb2a670ec",
    artworks: [
      {
        artId: "f70b75b5-aa2f-4c2d-b8c3-01fcb2a670ec",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "f70b75b5-aa2f-4c2d-b8c3-01fcb2a670ec",
          "362bef23-c935-4729-a13b-dc3bc646d9b3",
          "aaad5db8-fcd4-42f0-8ced-e7527dbccf79",
          "926a067d-4148-4f04-8468-13f5d435040e",
        ],
      },
      {
        artId: "dc7bb3cf-1005-4584-ad7a-447f0ccf07bf",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "dc7bb3cf-1005-4584-ad7a-447f0ccf07bf",
          "12337d92-713c-4c7c-8a16-595a7b4717f1",
          "be95c7f4-4a0f-4a96-80d8-03db7c809f74",
        ],
      },
      {
        artId: "ba15a39b-fc76-474b-a2f0-76e5069a69e4",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["ba15a39b-fc76-474b-a2f0-76e5069a69e4"],
      },
    ],
  },
  "adam-smasher-ender-of-legends": {
    freeArtId: "a9c1137e-2e33-4293-9dcc-9351c9a0bbee",
    artworks: [
      {
        artId: "a9c1137e-2e33-4293-9dcc-9351c9a0bbee",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "a9c1137e-2e33-4293-9dcc-9351c9a0bbee",
          "4d75c13e-bde2-409b-8bcc-516e054f28f5",
          "e8a372eb-313d-43a0-a972-cf742a97baef",
        ],
      },
      {
        artId: "74c794ed-2ca7-4318-bcdd-8e3fe5a11f4e",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["74c794ed-2ca7-4318-bcdd-8e3fe5a11f4e"],
      },
      {
        artId: "10ca370b-deb7-4c58-a9f9-faf4f9708f6d",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["10ca370b-deb7-4c58-a9f9-faf4f9708f6d"],
      },
      {
        artId: "aedbd6fe-19d2-4185-b708-b6393e21da20",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["aedbd6fe-19d2-4185-b708-b6393e21da20"],
      },
      {
        artId: "828f575e-012d-4287-8b35-b0d8e5a4464c",
        category: "full-art",
        reason: "Iconic retail printing with a full-art layout.",
        printingIds: [
          "828f575e-012d-4287-8b35-b0d8e5a4464c",
          "34b9a5b6-8c89-4f62-89a4-26a774e2b3d7",
        ],
      },
      {
        artId: "3d5b7ebf-0378-401b-bfa2-32a02734c921",
        category: "stamp",
        reason: "Visible retail prerelease 2026 mark.",
        printingIds: [
          "3d5b7ebf-0378-401b-bfa2-32a02734c921",
          "595437cd-5180-4aef-b110-61950f738d8e",
        ],
      },
      {
        artId: "4eebb315-5f75-404e-b82a-7840b64cae88",
        category: "stamp",
        reason: "Visible Edgerunner Open tournament mark.",
        printingIds: ["4eebb315-5f75-404e-b82a-7840b64cae88"],
      },
    ],
  },
  "alt-cunningham-soulkiller-architect": {
    freeArtId: "cb23a651-dd1d-48f8-aca3-8d33fef79fdd",
    artworks: [
      {
        artId: "cb23a651-dd1d-48f8-aca3-8d33fef79fdd",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "cb23a651-dd1d-48f8-aca3-8d33fef79fdd",
          "873656f0-c32a-46fb-856f-8a5ee44b8d21",
          "6717efc6-00fa-4c74-b3d5-c1cbb81b63a3",
        ],
      },
      {
        artId: "1d4ce13a-20de-4f4f-8145-0c8e9892f52c",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "1d4ce13a-20de-4f4f-8145-0c8e9892f52c",
          "e478f902-936a-41e4-896a-2a73d812c4ea",
        ],
      },
      {
        artId: "7a6a5336-2b6c-4d8a-b1f0-595a787255ce",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["7a6a5336-2b6c-4d8a-b1f0-595a787255ce"],
      },
      {
        artId: "32d12432-acad-4a11-b8eb-1dd8fb2297f3",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["32d12432-acad-4a11-b8eb-1dd8fb2297f3"],
      },
      {
        artId: "72a627db-f8a0-4559-9194-2b9e4ceca30c",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["72a627db-f8a0-4559-9194-2b9e4ceca30c"],
      },
      {
        artId: "e2b7ca4a-ebb6-48d4-b0b7-59865c6c85f0",
        category: "stamp",
        reason: "Visible retail prerelease 2026 mark.",
        printingIds: [
          "e2b7ca4a-ebb6-48d4-b0b7-59865c6c85f0",
          "99db9a1f-e9ec-4998-9125-b7bcb79c5054",
        ],
      },
    ],
  },
  "dexter-deshawn-off-the-grid": {
    freeArtId: "9a298f42-3a9f-4510-b2fd-9cf1b34ade27",
    artworks: [
      {
        artId: "9a298f42-3a9f-4510-b2fd-9cf1b34ade27",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "9a298f42-3a9f-4510-b2fd-9cf1b34ade27",
          "f4ff466c-22ad-4c50-9f4c-29933e51f739",
          "b252fb71-5adf-40d7-98a7-5199b453427a",
        ],
      },
      {
        artId: "9d04877f-050d-485d-9447-1bef7ee6ed40",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["9d04877f-050d-485d-9447-1bef7ee6ed40"],
      },
      {
        artId: "57e9c376-6cc1-4f05-9b8f-0b161b5c635a",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["57e9c376-6cc1-4f05-9b8f-0b161b5c635a"],
      },
      {
        artId: "167ad190-3e97-44bf-bda9-5272774d4025",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["167ad190-3e97-44bf-bda9-5272774d4025"],
      },
      {
        artId: "b7ae9f99-d205-4330-b90d-c7d89313274a",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["b7ae9f99-d205-4330-b90d-c7d89313274a"],
      },
      {
        artId: "a2f65b15-6ff1-4214-bd89-11685ef9817f",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["a2f65b15-6ff1-4214-bd89-11685ef9817f"],
      },
      {
        artId: "3723dc4c-52e1-4091-80c6-38c4175f7145",
        category: "full-art",
        reason: "Iconic retail printing with a full-art layout.",
        printingIds: [
          "3723dc4c-52e1-4091-80c6-38c4175f7145",
          "dd73b839-6199-4f09-bb81-8d6237e72d20",
        ],
      },
      {
        artId: "352acc48-3842-4e10-b9b8-157f8a5f7286",
        category: "stamp",
        reason: "Visible retail prerelease 2026 mark.",
        printingIds: [
          "352acc48-3842-4e10-b9b8-157f8a5f7286",
          "00280859-865f-43ec-a87f-5a2c0f447d4e",
        ],
      },
      {
        artId: "b16f270b-6ea1-41d2-8489-077c0d4eec21",
        category: "stamp",
        reason: "Visible Edgerunner Open tournament mark.",
        printingIds: ["b16f270b-6ea1-41d2-8489-077c0d4eec21"],
      },
    ],
  },
  "dum-dum-maelstrom-triggerman": {
    freeArtId: "aaac486c-dbfd-4137-b373-24a2df29522c",
    artworks: [
      {
        artId: "aaac486c-dbfd-4137-b373-24a2df29522c",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "aaac486c-dbfd-4137-b373-24a2df29522c",
          "33cfbdb0-a169-458a-86dc-9123697654d7",
          "65a67458-6a1f-47f8-913d-281ce8585f78",
        ],
      },
      {
        artId: "b3b78f89-424e-41b6-9fa9-aea256568dcc",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["b3b78f89-424e-41b6-9fa9-aea256568dcc"],
      },
      {
        artId: "c44fbb15-edf6-466c-95d4-2e718fb100e5",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["c44fbb15-edf6-466c-95d4-2e718fb100e5"],
      },
      {
        artId: "21716e98-de73-4769-aa28-3474841c0f46",
        category: "full-art",
        reason: "Iconic retail printing with a full-art layout.",
        printingIds: [
          "21716e98-de73-4769-aa28-3474841c0f46",
          "0a49bd60-2457-49b2-9574-fcbca496d76e",
        ],
      },
      {
        artId: "3282ec42-006b-4214-a6c9-7c09f1278b26",
        category: "stamp",
        reason: "Visible retail prerelease 2026 mark.",
        printingIds: [
          "3282ec42-006b-4214-a6c9-7c09f1278b26",
          "de9ec3eb-8d07-4379-a481-f6a1aaa51347",
        ],
      },
      {
        artId: "f97b60b0-f2c5-4703-9602-2542f473c915",
        category: "stamp",
        reason: "Visible Edgerunner Open tournament mark.",
        printingIds: ["f97b60b0-f2c5-4703-9602-2542f473c915"],
      },
    ],
  },
  "evelyn-parker-beautiful-enigma": {
    freeArtId: "ba766c1d-d929-4a22-bc91-7400784536c8",
    artworks: [
      {
        artId: "ba766c1d-d929-4a22-bc91-7400784536c8",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "ba766c1d-d929-4a22-bc91-7400784536c8",
          "080b22ac-9c3d-48ee-ad4f-4e9579f22adc",
          "abe14e0a-6b4c-42cf-8e6c-093182e86c1b",
        ],
      },
      {
        artId: "56628f3e-fb9d-4e9f-a525-360b08118cfd",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "56628f3e-fb9d-4e9f-a525-360b08118cfd",
          "ccaf6895-363e-4cfa-8332-92cdc1c866d7",
        ],
      },
      {
        artId: "22fe9365-6f33-4aeb-b3a4-a78ab563cbe9",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["22fe9365-6f33-4aeb-b3a4-a78ab563cbe9"],
      },
      {
        artId: "989f714b-ed40-44c2-9f4b-819f011bc533",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["989f714b-ed40-44c2-9f4b-819f011bc533"],
      },
    ],
  },
  "goro-takemura-vengeful-bodyguard": {
    freeArtId: "0f6e52f0-511f-4ae9-a380-5e718b26e58a",
    artworks: [
      {
        artId: "0f6e52f0-511f-4ae9-a380-5e718b26e58a",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "0f6e52f0-511f-4ae9-a380-5e718b26e58a",
          "5f3c905b-0834-46a2-be33-ea46e59d4c7f",
          "f90ac948-1be9-48eb-bfe5-3e881bc82472",
        ],
      },
      {
        artId: "af82881d-9e19-46b3-a723-a2ef224687d8",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["af82881d-9e19-46b3-a723-a2ef224687d8"],
      },
      {
        artId: "ff7b01fc-d9fd-4ae7-b141-01f514dee280",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["ff7b01fc-d9fd-4ae7-b141-01f514dee280"],
      },
      {
        artId: "a420db68-9911-42d8-a56c-7bb7d7e9849f",
        category: "full-art",
        reason: "Iconic retail printing with a full-art layout.",
        printingIds: [
          "a420db68-9911-42d8-a56c-7bb7d7e9849f",
          "e2dd7f14-3393-4cce-9208-7da3941ed210",
        ],
      },
      {
        artId: "34436540-0422-4a92-8757-c15dded67ea9",
        category: "stamp",
        reason: "Visible retail prerelease 2026 mark.",
        printingIds: [
          "34436540-0422-4a92-8757-c15dded67ea9",
          "7f38f6ab-10b1-4aaf-b295-53e703921874",
        ],
      },
      {
        artId: "ae5fc2d7-4cc8-4e70-a1e0-47827aafb709",
        category: "stamp",
        reason: "Visible Edgerunner Open tournament mark.",
        printingIds: ["ae5fc2d7-4cc8-4e70-a1e0-47827aafb709"],
      },
    ],
  },
  "hanako-arasaka-daughter-of-the-emperor": {
    freeArtId: "2c4a77e8-0fda-4ec1-9519-1d15e0f172b3",
    artworks: [
      {
        artId: "2c4a77e8-0fda-4ec1-9519-1d15e0f172b3",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "2c4a77e8-0fda-4ec1-9519-1d15e0f172b3",
          "1435b785-967e-48a7-8ef7-f7fecbb27aaf",
          "ddd811ff-4965-455b-92c8-31f8eff14c28",
        ],
      },
      {
        artId: "cc3ed2c4-6e6d-47aa-b358-152c56b24bad",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["cc3ed2c4-6e6d-47aa-b358-152c56b24bad"],
      },
      {
        artId: "79307857-811d-4436-b1d9-1190d9376ea0",
        category: "full-art",
        reason: "Iconic retail printing with a full-art layout.",
        printingIds: [
          "79307857-811d-4436-b1d9-1190d9376ea0",
          "0ad69537-05a2-403c-abf1-2083a39d426a",
        ],
      },
      {
        artId: "e40b0db7-85db-456b-9266-3575232883e8",
        category: "stamp",
        reason: "Visible Edgerunner Open tournament mark.",
        printingIds: ["e40b0db7-85db-456b-9266-3575232883e8"],
      },
    ],
  },
  "jackie-welles-mama-s-favorite": {
    freeArtId: "9f61ebda-53fd-4b23-8383-d0e0bd32b847",
    artworks: [
      {
        artId: "9f61ebda-53fd-4b23-8383-d0e0bd32b847",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "9f61ebda-53fd-4b23-8383-d0e0bd32b847",
          "c1f9ae1a-841f-431f-919a-429de14be070",
          "c9b1f0cd-1156-4010-a98c-74c01aba4097",
        ],
      },
      {
        artId: "60a2f877-f004-43c0-a7a8-9e54258caf31",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "60a2f877-f004-43c0-a7a8-9e54258caf31",
          "c0a1b672-c55b-4d4f-9455-4075e68ad197",
        ],
      },
      {
        artId: "aadd8dc4-bb37-4901-8200-39b8904268a8",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["aadd8dc4-bb37-4901-8200-39b8904268a8"],
      },
      {
        artId: "5620aa1a-94e9-43c4-b89e-fea304e4257c",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["5620aa1a-94e9-43c4-b89e-fea304e4257c"],
      },
      {
        artId: "eb5b20c4-da57-4e36-b45f-330ac15eb6c0",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["eb5b20c4-da57-4e36-b45f-330ac15eb6c0"],
      },
    ],
  },
  "johnny-silverhand-rocking-renegade": {
    freeArtId: "a8a7d286-0c66-4f01-aca7-45570474d9e4",
    artworks: [
      {
        artId: "a8a7d286-0c66-4f01-aca7-45570474d9e4",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "a8a7d286-0c66-4f01-aca7-45570474d9e4",
          "1159e69c-614f-4a8e-be76-d69ee734bd22",
          "7f03795b-029a-4347-a685-d67dcd879a93",
        ],
      },
      {
        artId: "4f8fbab4-7aad-4271-8dd6-8cdf68654c5e",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["4f8fbab4-7aad-4271-8dd6-8cdf68654c5e"],
      },
      {
        artId: "cb12d8c4-64b1-4e53-898e-8fd46aeac6bf",
        category: "full-art",
        reason: "Iconic retail printing with a full-art layout.",
        printingIds: [
          "cb12d8c4-64b1-4e53-898e-8fd46aeac6bf",
          "7d1960a6-2d90-4278-937c-1e6905a3a396",
        ],
      },
      {
        artId: "b6f81fe8-d0ed-4dcb-b025-058559d0cf98",
        category: "stamp",
        reason: "Visible Edgerunner Open tournament mark.",
        printingIds: ["b6f81fe8-d0ed-4dcb-b025-058559d0cf98"],
      },
    ],
  },
  "judy-alvarez-braindance-maestro": {
    freeArtId: "8d0ad645-ac9a-4ecb-93d0-4c2061a4c477",
    artworks: [
      {
        artId: "8d0ad645-ac9a-4ecb-93d0-4c2061a4c477",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "8d0ad645-ac9a-4ecb-93d0-4c2061a4c477",
          "d74468ab-6024-4ae6-b69a-ac41f6e9cfce",
          "4ea89508-1831-4e21-b4b0-b61771722686",
        ],
      },
      {
        artId: "0324e335-2f17-496c-9789-59f93ed6d31e",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["0324e335-2f17-496c-9789-59f93ed6d31e"],
      },
      {
        artId: "e902c6ed-7f60-42e1-b3e1-e3804181222f",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["e902c6ed-7f60-42e1-b3e1-e3804181222f"],
      },
      {
        artId: "ffef2e56-444f-4b37-83a1-10a1a4be38fb",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["ffef2e56-444f-4b37-83a1-10a1a4be38fb"],
      },
      {
        artId: "acdef65d-d889-4321-9b97-961a4b05d481",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["acdef65d-d889-4321-9b97-961a4b05d481"],
      },
      {
        artId: "2de969bb-8353-46c5-b0ea-09d4378fcaae",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["2de969bb-8353-46c5-b0ea-09d4378fcaae"],
      },
      {
        artId: "a920bb39-b0e6-4d5e-a8e9-eca50d3dce10",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["a920bb39-b0e6-4d5e-a8e9-eca50d3dce10"],
      },
      {
        artId: "9c8b2cab-c07e-44e7-bcfd-277100688d17",
        category: "full-art",
        reason: "Iconic retail printing with a full-art layout.",
        printingIds: [
          "9c8b2cab-c07e-44e7-bcfd-277100688d17",
          "7335aecf-e214-4fce-8594-f91485f16755",
        ],
      },
      {
        artId: "20e4171f-db39-4f5a-bbc4-6845b79cf308",
        category: "stamp",
        reason: "Visible Edgerunner Open tournament mark.",
        printingIds: ["20e4171f-db39-4f5a-bbc4-6845b79cf308"],
      },
    ],
  },
  "kerry-eurodyne-axe-attitude-audience": {
    freeArtId: "e54e06c0-3f9c-412a-8dea-942eebecd687",
    artworks: [
      {
        artId: "e54e06c0-3f9c-412a-8dea-942eebecd687",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "e54e06c0-3f9c-412a-8dea-942eebecd687",
          "0557c333-1700-439d-bb85-dfec8d578ded",
          "f4d379a4-7279-4ea7-a38a-86aafc4e5351",
        ],
      },
      {
        artId: "5ade304e-8e0e-4484-944a-18d8d08caf9f",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["5ade304e-8e0e-4484-944a-18d8d08caf9f"],
      },
      {
        artId: "ad827e14-e431-4412-a6c0-b54168d45ab3",
        category: "full-art",
        reason: "Iconic retail printing with a full-art layout.",
        printingIds: [
          "ad827e14-e431-4412-a6c0-b54168d45ab3",
          "00ed9e66-3416-4547-8fdc-a3d1c7d381af",
        ],
      },
      {
        artId: "9b24df96-be95-41b9-9eb1-a548255decad",
        category: "stamp",
        reason: "Visible Edgerunner Open tournament mark.",
        printingIds: ["9b24df96-be95-41b9-9eb1-a548255decad"],
      },
    ],
  },
  "muamar-reyes-el-capitan": {
    freeArtId: "dbbf4a6c-340d-4356-81ad-776940a7ee32",
    artworks: [
      {
        artId: "dbbf4a6c-340d-4356-81ad-776940a7ee32",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "dbbf4a6c-340d-4356-81ad-776940a7ee32",
          "3d1e6590-5cdc-4605-8b61-915f21f5514d",
          "cccf3bd9-d7c1-4950-a7c7-9167c197a2f3",
        ],
      },
      {
        artId: "2e06439f-fab6-4a65-a1fc-e5f4afc84eb0",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["2e06439f-fab6-4a65-a1fc-e5f4afc84eb0"],
      },
      {
        artId: "8ed5d5d5-92b6-4f25-b7aa-fa9bee7948d6",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["8ed5d5d5-92b6-4f25-b7aa-fa9bee7948d6"],
      },
      {
        artId: "b2240e25-e4ff-4992-9455-8a56bdbbcdb8",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["b2240e25-e4ff-4992-9455-8a56bdbbcdb8"],
      },
      {
        artId: "4399e640-6e66-4c0b-b0f5-bb68d26e0e3f",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["4399e640-6e66-4c0b-b0f5-bb68d26e0e3f"],
      },
      {
        artId: "f83303e6-72c1-4305-90be-7e4ef6b480f1",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["f83303e6-72c1-4305-90be-7e4ef6b480f1"],
      },
      {
        artId: "c3dd649e-92ce-4cc1-8c14-63dda16f5fc1",
        category: "full-art",
        reason: "Iconic retail printing with a full-art layout.",
        printingIds: [
          "c3dd649e-92ce-4cc1-8c14-63dda16f5fc1",
          "2a97c490-1fe2-4678-9e65-44f4b122059c",
        ],
      },
      {
        artId: "80efc8c5-c352-4d3a-b713-bfcf593a7f2a",
        category: "stamp",
        reason: "Visible retail prerelease 2026 mark.",
        printingIds: [
          "80efc8c5-c352-4d3a-b713-bfcf593a7f2a",
          "76c9d33b-bb78-40f6-803b-007f45e5de9b",
        ],
      },
      {
        artId: "7bbefaef-9295-4ff2-b58f-69a035b4292a",
        category: "stamp",
        reason: "Visible Edgerunner Open tournament mark.",
        printingIds: ["7bbefaef-9295-4ff2-b58f-69a035b4292a"],
      },
    ],
  },
  "padre-man-of-the-cross": {
    freeArtId: "c7f0583f-2493-4e1f-9967-977bc0c6fa15",
    artworks: [
      {
        artId: "c7f0583f-2493-4e1f-9967-977bc0c6fa15",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "c7f0583f-2493-4e1f-9967-977bc0c6fa15",
          "e1f5dc01-9e96-4102-af3f-07ad31f5db15",
          "dae6ee14-750c-4ccf-b5c5-adba5e5585e8",
        ],
      },
      {
        artId: "abd75b6c-0205-4909-a990-237b4bed70e5",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["abd75b6c-0205-4909-a990-237b4bed70e5"],
      },
      {
        artId: "18c39784-9fb7-4d72-acd4-35eaff669cd6",
        category: "full-art",
        reason: "Iconic retail printing with a full-art layout.",
        printingIds: [
          "18c39784-9fb7-4d72-acd4-35eaff669cd6",
          "6cb43d36-4c6c-414a-9303-af428a0bd771",
        ],
      },
      {
        artId: "c12c4516-264b-4f7a-9d99-de7bc3ebb0fb",
        category: "stamp",
        reason: "Visible retail prerelease 2026 mark.",
        printingIds: [
          "c12c4516-264b-4f7a-9d99-de7bc3ebb0fb",
          "71a05ddb-312c-4976-bdfd-06d9f6feffed",
        ],
      },
      {
        artId: "7538b545-aa2b-4be5-80c5-bbdf53a981b9",
        category: "stamp",
        reason: "Visible Edgerunner Open tournament mark.",
        printingIds: ["7538b545-aa2b-4be5-80c5-bbdf53a981b9"],
      },
    ],
  },
  "panam-palmer-nomad-cavalry": {
    freeArtId: "6e4ee31b-82d1-421c-b658-ba3f79520365",
    artworks: [
      {
        artId: "6e4ee31b-82d1-421c-b658-ba3f79520365",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "6e4ee31b-82d1-421c-b658-ba3f79520365",
          "2cfe57a5-cafe-4611-90fd-c72f33250933",
          "7e20652d-4525-4c71-9fca-7e22156748e4",
        ],
      },
      {
        artId: "20c0d91e-76d5-4904-82e8-53907537aee3",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["20c0d91e-76d5-4904-82e8-53907537aee3"],
      },
      {
        artId: "c7c6c4fa-eb19-43d6-904c-129cf062a8aa",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["c7c6c4fa-eb19-43d6-904c-129cf062a8aa"],
      },
      {
        artId: "4337408e-5b98-4860-88f1-5d8ce63cf136",
        category: "full-art",
        reason: "Iconic retail printing with a full-art layout.",
        printingIds: [
          "4337408e-5b98-4860-88f1-5d8ce63cf136",
          "3837e490-0121-402e-8a5a-6a01a98c1842",
        ],
      },
      {
        artId: "b58d604c-76c5-4928-9406-17f44cc4b187",
        category: "stamp",
        reason: "Visible Edgerunner Open tournament mark.",
        printingIds: ["b58d604c-76c5-4928-9406-17f44cc4b187"],
      },
    ],
  },
  "river-ward-detective-on-the-hunt": {
    freeArtId: "b3895f75-e147-49b0-a6d8-6fb35b356b2e",
    artworks: [
      {
        artId: "b3895f75-e147-49b0-a6d8-6fb35b356b2e",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "b3895f75-e147-49b0-a6d8-6fb35b356b2e",
          "b217ae88-52a6-44b3-b021-964db4534dbd",
          "ca4226eb-715f-4b3b-89a6-07a3208e3a90",
        ],
      },
      {
        artId: "ef33c0b9-0e13-438e-952b-5d834485b0aa",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "ef33c0b9-0e13-438e-952b-5d834485b0aa",
          "63d6bb86-2384-4fc1-bb78-e753adee6dfb",
        ],
      },
      {
        artId: "e59b67b3-a388-4228-94a3-84ee12e68937",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["e59b67b3-a388-4228-94a3-84ee12e68937"],
      },
      {
        artId: "f6e85d48-0d0b-4cfa-9cdf-1b66f8104328",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["f6e85d48-0d0b-4cfa-9cdf-1b66f8104328"],
      },
      {
        artId: "6545a2e6-9de1-419e-964c-a55d07f9e34d",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["6545a2e6-9de1-419e-964c-a55d07f9e34d"],
      },
    ],
  },
  "rogue-amendiares-preem-solo": {
    freeArtId: "2dd7547d-5098-4082-a98b-f39a583a222f",
    artworks: [
      {
        artId: "2dd7547d-5098-4082-a98b-f39a583a222f",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "2dd7547d-5098-4082-a98b-f39a583a222f",
          "dd2f97c2-5ea6-4564-8b39-4f21ad0a7885",
          "d4d4e4b0-0180-4252-bad6-b1aab80f9544",
        ],
      },
      {
        artId: "6b75ec33-da55-46c7-a88c-f0fb89263253",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["6b75ec33-da55-46c7-a88c-f0fb89263253"],
      },
      {
        artId: "254975e9-0381-4a1c-96c7-19186a855e48",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["254975e9-0381-4a1c-96c7-19186a855e48"],
      },
      {
        artId: "cdccc52f-197e-4ba1-8bd9-f40a16ed5f58",
        category: "full-art",
        reason: "Iconic retail printing with a full-art layout.",
        printingIds: [
          "cdccc52f-197e-4ba1-8bd9-f40a16ed5f58",
          "220f1ab0-0791-4ac4-83df-e6cac5b89a66",
        ],
      },
      {
        artId: "ce3dacce-fb10-488c-9001-95fe7f3329a4",
        category: "stamp",
        reason: "Visible retail prerelease 2026 mark.",
        printingIds: [
          "ce3dacce-fb10-488c-9001-95fe7f3329a4",
          "4054ccb4-9fc8-4588-8277-fb7c3dccc279",
        ],
      },
      {
        artId: "9ff9ccd1-4ca5-4da4-8990-9f978d219f80",
        category: "stamp",
        reason: "Visible Edgerunner Open tournament mark.",
        printingIds: ["9ff9ccd1-4ca5-4da4-8990-9f978d219f80"],
      },
    ],
  },
  "royce-psycho-on-the-edge": {
    freeArtId: "3e2e228b-dbfb-484b-b82d-6972ff184aab",
    artworks: [
      {
        artId: "3e2e228b-dbfb-484b-b82d-6972ff184aab",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "3e2e228b-dbfb-484b-b82d-6972ff184aab",
          "0e4966a2-e5cf-4acd-905a-750e9c4cefff",
          "050e927a-f815-4aea-ac32-6d727d2b895a",
        ],
      },
      {
        artId: "181a18f4-f6ba-4b23-bc56-ca43bd7d0843",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "181a18f4-f6ba-4b23-bc56-ca43bd7d0843",
          "e3775ed6-d3c1-47f1-a3f4-835003900d8d",
        ],
      },
      {
        artId: "f712b214-b109-4e69-bc74-4991905024f7",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["f712b214-b109-4e69-bc74-4991905024f7"],
      },
      {
        artId: "cbbe5954-ce33-47aa-83c1-bdda4c7b907f",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["cbbe5954-ce33-47aa-83c1-bdda4c7b907f"],
      },
      {
        artId: "e59f737b-83e1-45f2-a469-8bde0146b967",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["e59f737b-83e1-45f2-a469-8bde0146b967"],
      },
      {
        artId: "c89f2af6-dab2-40fe-a29e-6e98c0322f5d",
        category: "stamp",
        reason: "Visible retail prerelease 2026 mark.",
        printingIds: [
          "c89f2af6-dab2-40fe-a29e-6e98c0322f5d",
          "5f758458-2eb7-4286-8649-15195a3b92a3",
        ],
      },
    ],
  },
  "sasha-yakovleva-won-t-let-you-down": {
    freeArtId: "2647f881-5a7e-4ffb-b231-6574dc531f43",
    artworks: [
      {
        artId: "2647f881-5a7e-4ffb-b231-6574dc531f43",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "2647f881-5a7e-4ffb-b231-6574dc531f43",
          "fa80313c-9aeb-4ae8-ad81-35b3f45fcbfe",
          "f1e5930a-987d-4b9b-b2f6-7e428df3c302",
        ],
      },
      {
        artId: "146d6391-3b35-4e74-b270-cef69d8f2a91",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["146d6391-3b35-4e74-b270-cef69d8f2a91"],
      },
      {
        artId: "307de3c6-6bbd-4e44-8dde-07f4fac45db0",
        category: "full-art",
        reason: "Iconic retail printing with a full-art layout.",
        printingIds: [
          "307de3c6-6bbd-4e44-8dde-07f4fac45db0",
          "e13a5895-c065-40ad-9f33-901e457e3766",
        ],
      },
      {
        artId: "e6de94ff-ecf1-4a9f-9992-96ed71100b95",
        category: "stamp",
        reason: "Visible Edgerunner Open tournament mark.",
        printingIds: ["e6de94ff-ecf1-4a9f-9992-96ed71100b95"],
      },
    ],
  },
  "v-streetkid": {
    freeArtId: "3fc63c58-5954-4744-a5af-047bfc5cb159",
    artworks: [
      {
        artId: "3fc63c58-5954-4744-a5af-047bfc5cb159",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "3fc63c58-5954-4744-a5af-047bfc5cb159",
          "79119e83-b50b-4a79-8a6c-f496d9ed7ef6",
          "1c3de235-c8a3-4d05-8f8a-7e9c12b799b2",
        ],
      },
      {
        artId: "c2d0e2a7-470f-4498-b6d5-5df1e3ecc3ef",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "c2d0e2a7-470f-4498-b6d5-5df1e3ecc3ef",
          "e6dbfd52-85c5-4fd4-a77c-ca829e827d8a",
          "635e8f5e-6ece-44ad-af27-0f36fef34f22",
        ],
      },
      {
        artId: "20debd66-ff1c-42c3-9869-928cba33ccb5",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["20debd66-ff1c-42c3-9869-928cba33ccb5"],
      },
      {
        artId: "ce137eea-c335-4f03-81f0-4717b75d5ce7",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["ce137eea-c335-4f03-81f0-4717b75d5ce7"],
      },
      {
        artId: "0f082a95-b3e2-4563-be0b-88b5d85d6138",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["0f082a95-b3e2-4563-be0b-88b5d85d6138"],
      },
      {
        artId: "248f408c-437b-48df-8410-b7419e2f54d2",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["248f408c-437b-48df-8410-b7419e2f54d2"],
      },
      {
        artId: "ccbdc832-812d-4b93-abd2-c2a5ba1684d2",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["ccbdc832-812d-4b93-abd2-c2a5ba1684d2"],
      },
      {
        artId: "837d354a-a1c8-4df0-b4ac-4db43730187a",
        category: "full-art",
        reason: "Iconic retail printing with a full-art layout.",
        printingIds: [
          "837d354a-a1c8-4df0-b4ac-4db43730187a",
          "eefebbcf-db78-4f26-b4cd-2c9501f5c446",
        ],
      },
      {
        artId: "71f7fbe5-29ee-4432-911a-865db0346b16",
        category: "stamp",
        reason: "Visible Edgerunner Open tournament mark.",
        printingIds: ["71f7fbe5-29ee-4432-911a-865db0346b16"],
      },
      {
        artId: "373eb249-d39a-4705-a15a-8b150c297ee4",
        category: "alternate",
        reason: "PRM01 002 credits Marta Dettlaff and shows the textless V promo treatment.",
        printingIds: ["373eb249-d39a-4705-a15a-8b150c297ee4"],
      },
    ],
  },
  "wakako-okada-peace-and-harmony": {
    freeArtId: "8f7a7d0b-5935-4732-a9ba-76b19467d5a0",
    artworks: [
      {
        artId: "8f7a7d0b-5935-4732-a9ba-76b19467d5a0",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "8f7a7d0b-5935-4732-a9ba-76b19467d5a0",
          "33ee09a3-4591-4302-9052-6dd5130861c6",
          "69380cd8-83e0-4802-bfe1-54e7d214d30d",
        ],
      },
      {
        artId: "16e04a94-086a-4c20-b788-88ac016ec59b",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["16e04a94-086a-4c20-b788-88ac016ec59b"],
      },
      {
        artId: "94a8e8c1-f953-4ca8-b124-99c7350663b4",
        category: "full-art",
        reason: "Iconic retail printing with a full-art layout.",
        printingIds: [
          "94a8e8c1-f953-4ca8-b124-99c7350663b4",
          "d14557b2-488f-4da1-9462-4db24b9f8db1",
        ],
      },
      {
        artId: "ecfd2d86-f9dc-47c4-a4ec-4a1155217dc7",
        category: "stamp",
        reason: "Visible retail prerelease 2026 mark.",
        printingIds: [
          "ecfd2d86-f9dc-47c4-a4ec-4a1155217dc7",
          "bbbd9bd0-71d3-4a39-8e2d-3d3f10aee23a",
        ],
      },
      {
        artId: "ad5146fa-964c-436a-84ab-75bf288dd28a",
        category: "stamp",
        reason: "Visible Edgerunner Open tournament mark.",
        printingIds: ["ad5146fa-964c-436a-84ab-75bf288dd28a"],
      },
    ],
  },
  "dexter-deshawn-one-last-chance": {
    freeArtId: "e2f38541-ecc9-41dc-ae15-164171391bff",
    artworks: [
      {
        artId: "e2f38541-ecc9-41dc-ae15-164171391bff",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "e2f38541-ecc9-41dc-ae15-164171391bff",
          "f9c512f2-a41f-4114-9500-cee3f8d8cc35",
          "daabe14b-dc95-413f-b91a-d3e32937bfd2",
          "e3b8a9e8-5bed-4449-9738-c824db504be7",
        ],
      },
    ],
  },
  "mt0d12-flathead": {
    freeArtId: "5f0d9dac-2547-4ecb-896e-0c603968422a",
    artworks: [
      {
        artId: "5f0d9dac-2547-4ecb-896e-0c603968422a",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "5f0d9dac-2547-4ecb-896e-0c603968422a",
          "d4a627d7-2ea9-4080-9f54-435a7d77fb27",
          "f7742fc7-0abe-45ee-a6ce-22caf159e06d",
          "695a0906-3118-4ca5-a241-4eea0ed6f7cf",
        ],
      },
    ],
  },
  "goro-takemura-losing-his-way": {
    freeArtId: "42e03e7a-923d-4f2b-8d79-191e69873947",
    artworks: [
      {
        artId: "42e03e7a-923d-4f2b-8d79-191e69873947",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "42e03e7a-923d-4f2b-8d79-191e69873947",
          "fb45ca8c-cb8a-4de9-8cf4-04a697c3fdfd",
          "384b716d-fe9c-4a09-86b3-fe9b25928c51",
          "7f136179-5ad1-4990-872c-be989b77d61b",
        ],
      },
    ],
  },
  minotaur: {
    freeArtId: "19587d4f-6d47-44fe-b4da-99743e2742f7",
    artworks: [
      {
        artId: "19587d4f-6d47-44fe-b4da-99743e2742f7",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "19587d4f-6d47-44fe-b4da-99743e2742f7",
          "a8dd2d7b-88b8-4b15-b4dd-e3aa3757bb25",
          "6e023192-0834-4d6f-935a-e5d6d4d6eff0",
          "35c71811-34bb-4bdf-ad1e-eeff6a8030a6",
        ],
      },
      {
        artId: "a4271ab1-4688-4f98-b000-a186aadd7fee",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "a4271ab1-4688-4f98-b000-a186aadd7fee",
          "71cad350-657b-4a55-bd07-aada806def8e",
        ],
      },
      {
        artId: "bd6fe2cf-bfcd-4de2-bc78-ffc215d39603",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "bd6fe2cf-bfcd-4de2-bc78-ffc215d39603",
          "e5207a33-75fe-460c-8476-872cd746c6a6",
        ],
      },
    ],
  },
  "6th-street-recruits": {
    freeArtId: "756f3e53-9ff3-4c01-9f33-bb27a1cd5957",
    artworks: [
      {
        artId: "756f3e53-9ff3-4c01-9f33-bb27a1cd5957",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "756f3e53-9ff3-4c01-9f33-bb27a1cd5957",
          "14e20948-a74b-4a27-a156-d34d8cfb98cc",
          "b605906d-4976-4997-8e8f-cabe675a696a",
        ],
      },
    ],
  },
  "adam-smasher-metal-over-meat": {
    freeArtId: "d23e322f-ad60-431d-b33e-1e8a813248ff",
    artworks: [
      {
        artId: "d23e322f-ad60-431d-b33e-1e8a813248ff",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "d23e322f-ad60-431d-b33e-1e8a813248ff",
          "fdb7a7c3-350e-49ea-8a9e-8477ce6c657a",
          "d1f3d458-0bc4-4576-aa5d-2c1483986dbf",
        ],
      },
      {
        artId: "726b13d2-0d74-42db-a5e9-b8b852224a16",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "726b13d2-0d74-42db-a5e9-b8b852224a16",
          "df2434e1-4942-44fe-ad89-ca7fc2f50966",
        ],
      },
      {
        artId: "59d1ce5c-d616-45d5-9816-576f5f1509f3",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["59d1ce5c-d616-45d5-9816-576f5f1509f3"],
      },
      {
        artId: "2a0fa3c6-f259-49ad-88a2-843713712ccd",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "2a0fa3c6-f259-49ad-88a2-843713712ccd",
          "926893b9-9214-4db7-bf21-f6bfd7b59bdb",
        ],
      },
      {
        artId: "b2d8aa5e-0d41-4c9e-b736-9d61e8153651",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "b2d8aa5e-0d41-4c9e-b736-9d61e8153651",
          "b0d19195-416d-456e-9d6e-e9816aaad0b1",
        ],
      },
    ],
  },
  "alt-cunningham-mother-of-daemons": {
    freeArtId: "e782dd02-a136-4bf8-b04b-328c65b84f19",
    artworks: [
      {
        artId: "e782dd02-a136-4bf8-b04b-328c65b84f19",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "e782dd02-a136-4bf8-b04b-328c65b84f19",
          "3d3e0e55-fa7a-40ba-bf30-0204cca88612",
          "680e6016-aa9e-4a95-b82e-4098aaaddf86",
        ],
      },
      {
        artId: "2e2c4d9d-516d-4fb2-a6ba-bee8dede71d3",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["2e2c4d9d-516d-4fb2-a6ba-bee8dede71d3"],
      },
      {
        artId: "7b20d318-5d0c-41fd-8a50-2b53b944e9bc",
        category: "full-art",
        reason: "Iconic retail printing with a full-art layout.",
        printingIds: [
          "7b20d318-5d0c-41fd-8a50-2b53b944e9bc",
          "3a2a23fa-a0d7-46c6-9a99-a131b0a987ed",
        ],
      },
    ],
  },
  "animals-wrecker": {
    freeArtId: "7514dd38-6e2d-43dd-9715-6b3a32615382",
    artworks: [
      {
        artId: "7514dd38-6e2d-43dd-9715-6b3a32615382",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "7514dd38-6e2d-43dd-9715-6b3a32615382",
          "81364914-7121-43fc-9610-f2f9736866d1",
          "91365547-81e1-47b6-ac32-53adfbd7f353",
        ],
      },
    ],
  },
  "augmented-negotiators": {
    freeArtId: "a195323a-e29e-4c05-8e6c-7f1638c8264c",
    artworks: [
      {
        artId: "a195323a-e29e-4c05-8e6c-7f1638c8264c",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "a195323a-e29e-4c05-8e6c-7f1638c8264c",
          "28973c43-529c-487e-aa05-ac99280d66c3",
          "14a66e56-2567-452d-b4e7-d3d4fde3dec8",
        ],
      },
    ],
  },
  "caliber-totentanz-s-top-dog": {
    freeArtId: "4b5dc479-0db1-46dd-859f-e7dc34d50f03",
    artworks: [
      {
        artId: "4b5dc479-0db1-46dd-859f-e7dc34d50f03",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "4b5dc479-0db1-46dd-859f-e7dc34d50f03",
          "20cd09ad-b0c6-4ffe-9036-04ff24d8fe59",
          "db3842de-7a48-4214-a82e-f2541065fbd9",
        ],
      },
    ],
  },
  "chrome-fang": {
    freeArtId: "40db55a6-0220-4cb9-8854-0e23f7cb91f8",
    artworks: [
      {
        artId: "40db55a6-0220-4cb9-8854-0e23f7cb91f8",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "40db55a6-0220-4cb9-8854-0e23f7cb91f8",
          "d6dd0114-fdd5-452a-b752-3e58a2e137f5",
          "0aab2858-fa5e-42f6-997e-39797fefb669",
          "1e80ecfb-a3f2-421d-ac71-c05547366fb6",
          "a2ba9cce-3b49-4ad8-9ca0-fb8d9265e7a0",
          "8af3ebb8-0007-4d24-acd2-0edc9b0e9a34",
        ],
      },
    ],
  },
  "corpo-security": {
    freeArtId: "80dcc139-d31d-4b89-86ff-cdbdd2664953",
    artworks: [
      {
        artId: "80dcc139-d31d-4b89-86ff-cdbdd2664953",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "80dcc139-d31d-4b89-86ff-cdbdd2664953",
          "19737e35-546d-406f-af5f-2fe6865cdd93",
          "0ce87466-8869-484f-bd4c-5094fdfc6dbc",
          "07cad5ea-45c4-404b-99b8-8f53c280a4fb",
          "c165a5eb-3338-4a80-8fb9-b7e39b412e5b",
          "185e629f-b159-4015-a7eb-b9ffc1835e56",
          "67c0d4ad-a044-4240-8941-4a90c8d5eeef",
        ],
      },
      {
        artId: "6b574386-2893-4236-86a4-68c48222ae9e",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "6b574386-2893-4236-86a4-68c48222ae9e",
          "5f456afc-0bf1-4675-bee5-1d4bfb72034b",
        ],
      },
      {
        artId: "8c0cd775-71b6-43f9-af49-1d41386eb1ee",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "8c0cd775-71b6-43f9-af49-1d41386eb1ee",
          "2ba670a8-030e-494c-aeaf-0503926e6eac",
        ],
      },
    ],
  },
  "delamain-cab": {
    freeArtId: "5b9cdefa-29f4-4a3a-a426-eea46302ef60",
    artworks: [
      {
        artId: "5b9cdefa-29f4-4a3a-a426-eea46302ef60",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "5b9cdefa-29f4-4a3a-a426-eea46302ef60",
          "cddf9659-8ba5-4718-827f-5a6518e7df83",
          "8092ff00-bff0-4a33-98e1-1fa33adabb8d",
          "a6bc4a11-ed78-49dc-999b-68b7fe50aefd",
          "e15c07b6-f563-4825-aad4-6b3068c1ab85",
          "786a7d0a-7c6a-4674-ab25-e4e8a44513ca",
          "66eb5361-11f4-4880-b347-ca849aa28cb8",
        ],
      },
      {
        artId: "e03952c1-9f8c-4ecb-8258-ab753ef9c9a7",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "e03952c1-9f8c-4ecb-8258-ab753ef9c9a7",
          "6728f922-a514-4f15-991b-27ba0e17951f",
        ],
      },
      {
        artId: "1f3e50a4-54ea-4e77-9ef3-0ceeb38d0278",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "1f3e50a4-54ea-4e77-9ef3-0ceeb38d0278",
          "65e81385-8e38-4d8c-b0a7-09226fb72823",
        ],
      },
    ],
  },
  "delamain-rideshare-ai": {
    freeArtId: "c7eba3a0-63cb-4311-988e-d487a7c0841a",
    artworks: [
      {
        artId: "c7eba3a0-63cb-4311-988e-d487a7c0841a",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "c7eba3a0-63cb-4311-988e-d487a7c0841a",
          "32f8d89a-1e4b-46b8-9323-77c297c5b5ae",
          "f4b89dfe-df2f-4240-ab63-a11b633ad050",
        ],
      },
      {
        artId: "6d3d7780-b1e1-4c7a-a085-6de0b94ac9e8",
        category: "stamp",
        reason: "Visible Judge promo mark.",
        printingIds: ["6d3d7780-b1e1-4c7a-a085-6de0b94ac9e8"],
      },
    ],
  },
  "el-sombreron-la-venganza-lenta": {
    freeArtId: "94180516-28a6-4f5c-b79e-de38a95ed47b",
    artworks: [
      {
        artId: "94180516-28a6-4f5c-b79e-de38a95ed47b",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "94180516-28a6-4f5c-b79e-de38a95ed47b",
          "c180e174-f1b6-4b9c-b2c8-db0551ae49d2",
          "f66740f6-c23d-482f-a6fb-91565bd5b3db",
        ],
      },
    ],
  },
  "emergency-atlus": {
    freeArtId: "9c18b6ae-765d-4244-8de4-e382c4767de1",
    artworks: [
      {
        artId: "9c18b6ae-765d-4244-8de4-e382c4767de1",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "9c18b6ae-765d-4244-8de4-e382c4767de1",
          "b4a1d2af-4ee4-4ec4-8a5b-eaec9cb3211a",
          "b00202eb-35e5-4ae7-8079-34b70a143040",
          "0a5892de-42fa-4001-b48a-2c294251dad8",
          "45dd3b11-7bd8-4239-a404-ab0c9b24fcdb",
          "989dd10c-afca-43d3-8388-a58c41771fa6",
          "72903660-69b5-4198-9bfb-cb58e0964a27",
        ],
      },
    ],
  },
  "evelyn-parker-scheming-siren": {
    freeArtId: "7d174619-2183-4058-a89a-082c6b7b5a5c",
    artworks: [
      {
        artId: "7d174619-2183-4058-a89a-082c6b7b5a5c",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "7d174619-2183-4058-a89a-082c6b7b5a5c",
          "c40f0461-c757-4e09-94cc-27ed31f08dd7",
          "4b037f20-0cb8-4dfa-bd34-3a3b8381632b",
          "c7bc2b37-c1a4-43aa-a4c3-5dd60514b098",
          "3757f0f3-32d0-41c2-89dc-515271d2b758",
          "83b6ce06-f1a6-4825-843c-accf94bca797",
          "431eaa98-5000-485a-8ac5-3e0c78213588",
        ],
      },
    ],
  },
  "field-operator": {
    freeArtId: "876dfa5c-6df4-4930-b284-f2c466e6b90c",
    artworks: [
      {
        artId: "876dfa5c-6df4-4930-b284-f2c466e6b90c",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "876dfa5c-6df4-4930-b284-f2c466e6b90c",
          "62d99053-43eb-4eba-9bf4-9d7c298d03ab",
          "377a3054-68e1-4843-8109-70e230592519",
          "34d2a24a-7976-4178-9f9e-b819f15a6a34",
          "45ae40b9-f0f3-4fd9-901a-cd1bed292133",
          "680eb366-940e-4077-8173-b23c85241121",
          "e1064ff5-fa7b-4f06-977a-c288a5480c4b",
        ],
      },
      {
        artId: "398de6dd-f801-45ca-a183-17de617cf973",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["398de6dd-f801-45ca-a183-17de617cf973"],
      },
    ],
  },
  "gilded-maton": {
    freeArtId: "846b55b4-5e12-44b6-a204-53bd8c862888",
    artworks: [
      {
        artId: "846b55b4-5e12-44b6-a204-53bd8c862888",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "846b55b4-5e12-44b6-a204-53bd8c862888",
          "cbbcb49e-6c6f-436c-91cf-e9716f6a30af",
          "a99d8153-9cb4-40f8-9fb3-0b4c6390d836",
        ],
      },
    ],
  },
  "hacked-corpo": {
    freeArtId: "7dc71978-0995-4b93-9ba3-83d1118c3c4b",
    artworks: [
      {
        artId: "7dc71978-0995-4b93-9ba3-83d1118c3c4b",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "7dc71978-0995-4b93-9ba3-83d1118c3c4b",
          "a105464f-997f-4f2b-97dd-3a4f461f0a59",
          "c8ae3ca2-73ce-4b87-afd1-16c4535b352e",
        ],
      },
    ],
  },
  "hanako-arasaka-in-a-gilded-cage": {
    freeArtId: "7386d22f-1065-4043-a6c4-9cee6256fe8a",
    artworks: [
      {
        artId: "7386d22f-1065-4043-a6c4-9cee6256fe8a",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "7386d22f-1065-4043-a6c4-9cee6256fe8a",
          "ab6fab2a-8101-4bc7-8f5d-b55adf09bc4c",
          "3751ba00-e41e-4eb7-81a3-32c3351109c0",
        ],
      },
      {
        artId: "005dfb9e-7bdd-4cc1-ade2-08dd28ed5998",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["005dfb9e-7bdd-4cc1-ade2-08dd28ed5998"],
      },
      {
        artId: "1a13a5a8-c1d4-4d36-88be-7a6e3cb78c90",
        category: "full-art",
        reason: "Iconic retail printing with a full-art layout.",
        printingIds: [
          "1a13a5a8-c1d4-4d36-88be-7a6e3cb78c90",
          "fb1bc28c-21ac-4f41-855d-a0a4c63d5957",
        ],
      },
    ],
  },
  "heywood-ripperdoc": {
    freeArtId: "2fc5ac93-dae5-4af5-a813-77abc0cc8dfd",
    artworks: [
      {
        artId: "2fc5ac93-dae5-4af5-a813-77abc0cc8dfd",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "2fc5ac93-dae5-4af5-a813-77abc0cc8dfd",
          "2a6b5b50-b007-40f4-bbdc-90f6bdc3761a",
          "364ef4ac-8b0c-48b1-8cf2-454477abc452",
          "aebf807a-2fbb-4b60-ae4b-36783314871f",
          "cd054721-da37-4bc4-ba1d-1847b6fc7032",
          "6af18183-f8ab-40c4-8724-8287619c6c5c",
        ],
      },
    ],
  },
  "jacked-in-voodoo-boy": {
    freeArtId: "8e2f2d0c-0e92-4744-a510-a9c7ac371d81",
    artworks: [
      {
        artId: "8e2f2d0c-0e92-4744-a510-a9c7ac371d81",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "8e2f2d0c-0e92-4744-a510-a9c7ac371d81",
          "f18a73a9-fa29-4351-ad96-8e7c1dd0e8a1",
          "8d288aa9-ab90-4d02-9ea0-a7a94b60953d",
        ],
      },
    ],
  },
  "jackie-welles-ride-or-die-choom": {
    freeArtId: "12d44604-ad7b-4e82-b517-9edb0be44427",
    artworks: [
      {
        artId: "12d44604-ad7b-4e82-b517-9edb0be44427",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "12d44604-ad7b-4e82-b517-9edb0be44427",
          "93f68b18-e15c-44be-883b-8db7990646f1",
          "cde99261-b242-4a30-acd3-74081653154a",
        ],
      },
      {
        artId: "5b855c9c-bdf3-4743-9653-d6eb6ce3f6f5",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "5b855c9c-bdf3-4743-9653-d6eb6ce3f6f5",
          "9fd08b9f-ba4c-44b4-9005-f8007ff7b107",
        ],
      },
      {
        artId: "adf78727-f462-424c-8689-0b759794ee3c",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "adf78727-f462-424c-8689-0b759794ee3c",
          "ca3dbf6e-ead5-4948-b704-e325a6297fd7",
        ],
      },
    ],
  },
  "japantown-jonin": {
    freeArtId: "30619097-d9d7-42fe-bf4c-cd4ae822792d",
    artworks: [
      {
        artId: "30619097-d9d7-42fe-bf4c-cd4ae822792d",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "30619097-d9d7-42fe-bf4c-cd4ae822792d",
          "fa9d3c0c-5634-42a1-a665-9173c045fa30",
          "dc8b5417-6698-4470-b865-1d83d478f2c5",
        ],
      },
    ],
  },
  "johnny-silverhand-never-stop-fighting": {
    freeArtId: "14ab188f-2ce3-4790-8823-5a352371ff1f",
    artworks: [
      {
        artId: "14ab188f-2ce3-4790-8823-5a352371ff1f",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "14ab188f-2ce3-4790-8823-5a352371ff1f",
          "975957a0-9c72-4a67-8260-f86c1c70bfb5",
          "5fcbe583-4a7e-4024-b6ad-e52a147d2c52",
        ],
      },
      {
        artId: "7b113940-7325-4304-b07a-61719b47a49c",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["7b113940-7325-4304-b07a-61719b47a49c"],
      },
      {
        artId: "41e87b8f-9d0a-4955-a9ec-d1f2fd49f532",
        category: "full-art",
        reason: "Iconic retail printing with a full-art layout.",
        printingIds: [
          "41e87b8f-9d0a-4955-a9ec-d1f2fd49f532",
          "e1c5b85a-696a-4048-8273-07e907fe05fc",
        ],
      },
    ],
  },
  "judy-alvarez-nothing-to-doubt": {
    freeArtId: "dcfe8370-9abf-4395-b50b-efea505609ba",
    artworks: [
      {
        artId: "dcfe8370-9abf-4395-b50b-efea505609ba",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "dcfe8370-9abf-4395-b50b-efea505609ba",
          "98b18e2d-a955-43c7-880c-6233166c673a",
          "ebae29cb-45b3-4f85-8903-67d98da06b00",
        ],
      },
      {
        artId: "2c0d6f48-0804-4d5f-83c2-f28367ce26d5",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["2c0d6f48-0804-4d5f-83c2-f28367ce26d5"],
      },
      {
        artId: "fe26a4ff-1076-4371-8ab5-3f31d0319a3f",
        category: "full-art",
        reason: "Iconic retail printing with a full-art layout.",
        printingIds: [
          "fe26a4ff-1076-4371-8ab5-3f31d0319a3f",
          "9aceebe8-9977-4b7b-ad1d-7b75af879f1a",
        ],
      },
    ],
  },
  "kerry-eurodyne-the-last-rockerboy": {
    freeArtId: "c26c7db6-f540-4073-ab33-b09335631764",
    artworks: [
      {
        artId: "c26c7db6-f540-4073-ab33-b09335631764",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "c26c7db6-f540-4073-ab33-b09335631764",
          "1a986e5a-fe97-408c-81e9-b675c64bdcf9",
          "eb2fbdc2-c51e-4797-a9c6-c8f6e0a9413d",
        ],
      },
      {
        artId: "d2e8c1c2-6cd4-4d2e-94fa-21b96daaea6b",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "d2e8c1c2-6cd4-4d2e-94fa-21b96daaea6b",
          "e1be086c-78ca-472a-927f-1c145e87646b",
        ],
      },
      {
        artId: "c51e7c71-6305-4330-a107-a197af5eeeb2",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "c51e7c71-6305-4330-a107-a197af5eeeb2",
          "77189cf1-2e1e-44a6-8190-9175789c8c8d",
        ],
      },
    ],
  },
  "la-llorona-ghost-of-the-past": {
    freeArtId: "e3d1d8a0-1d53-4c85-84ca-66439fd3639a",
    artworks: [
      {
        artId: "e3d1d8a0-1d53-4c85-84ca-66439fd3639a",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "e3d1d8a0-1d53-4c85-84ca-66439fd3639a",
          "91e553d4-ac26-4135-bcd9-9fc2661d3e90",
          "522dc1b9-d800-4107-a06a-b4204e02429c",
        ],
      },
    ],
  },
  "lizzy-wizzy-delicate-weapon": {
    freeArtId: "7072a2d2-ec4f-4575-909e-15a107dfef79",
    artworks: [
      {
        artId: "7072a2d2-ec4f-4575-909e-15a107dfef79",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "7072a2d2-ec4f-4575-909e-15a107dfef79",
          "929b5e98-ab82-4e36-bb72-a00a223ded77",
          "a787bd95-41a4-4bff-b4a1-0d3474f21769",
        ],
      },
    ],
  },
  "maelstrom-goons": {
    freeArtId: "e14bdd12-1214-4104-bfdd-ae023c21527c",
    artworks: [
      {
        artId: "e14bdd12-1214-4104-bfdd-ae023c21527c",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "e14bdd12-1214-4104-bfdd-ae023c21527c",
          "42236397-716c-422c-8868-9f33dd33b089",
          "2cfce483-dd05-48b4-a525-ca88c31de39b",
        ],
      },
    ],
  },
  "maelstrom-zealots": {
    freeArtId: "43e5568f-a609-4eff-8502-e81ba9134d2c",
    artworks: [
      {
        artId: "43e5568f-a609-4eff-8502-e81ba9134d2c",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "43e5568f-a609-4eff-8502-e81ba9134d2c",
          "ce3770f6-0fa7-41f4-af5f-eacce5846c98",
          "01f06404-470d-42c1-b6a7-cdaf884f7b04",
        ],
      },
    ],
  },
  "maman-brigitte-spirit-of-death": {
    freeArtId: "8a7131eb-e1dd-46d6-84f6-2de315aee975",
    artworks: [
      {
        artId: "8a7131eb-e1dd-46d6-84f6-2de315aee975",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "8a7131eb-e1dd-46d6-84f6-2de315aee975",
          "220bef49-2e98-4bc6-b023-5bb8f492b29b",
          "678c7411-d629-43b5-924e-fb91eb44a3cf",
        ],
      },
      {
        artId: "a1c75317-6fa9-48f8-b296-cfe6a336f12a",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "a1c75317-6fa9-48f8-b296-cfe6a336f12a",
          "c0a8e28f-7f0c-4631-ad73-2219ab851160",
        ],
      },
      {
        artId: "317331e6-55bd-4c4d-9f50-700601f53db2",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "317331e6-55bd-4c4d-9f50-700601f53db2",
          "5d923604-b3a1-4632-b5df-14dadb95caa5",
        ],
      },
      {
        artId: "5cc2112c-10b6-4491-963d-8b517244aaee",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "5cc2112c-10b6-4491-963d-8b517244aaee",
          "0bb3e3d1-accf-4e8f-9e93-2d4c5c86168e",
        ],
      },
    ],
  },
  "maxtac-av": {
    freeArtId: "f1fa787d-e936-42a8-b42f-14999e722793",
    artworks: [
      {
        artId: "f1fa787d-e936-42a8-b42f-14999e722793",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "f1fa787d-e936-42a8-b42f-14999e722793",
          "27c1bf13-5f6b-4421-aa76-5789a94c9c1b",
          "3b69e0c7-418c-4000-b6f4-f9584bc541e3",
          "5a28466e-e4e1-408d-9d84-2ce48e95d89d",
          "1edaec5e-bf75-4f42-b68c-cc364b878f7f",
          "1684accd-b2bc-4a30-92cb-cc2d6d53429f",
        ],
      },
    ],
  },
  "maxtac-heavy": {
    freeArtId: "060f0c56-cbb7-45fd-a0cd-9c7b9d0f8103",
    artworks: [
      {
        artId: "060f0c56-cbb7-45fd-a0cd-9c7b9d0f8103",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "060f0c56-cbb7-45fd-a0cd-9c7b9d0f8103",
          "0f60c84e-e84f-49a3-b913-0039d8262371",
          "ead2defb-8fe6-4c02-a3dd-c9294c12d0ab",
        ],
      },
    ],
  },
  "maxtac-squadron": {
    freeArtId: "22b276f4-7cf6-4b14-a220-8368a0839287",
    artworks: [
      {
        artId: "22b276f4-7cf6-4b14-a220-8368a0839287",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "22b276f4-7cf6-4b14-a220-8368a0839287",
          "f52caed9-3415-4027-a448-2c38b045553b",
          "d19ac8c6-3520-40cb-80f6-e60066362b7d",
        ],
      },
      {
        artId: "f77b20fd-8792-41bb-a634-06030fd2eb6d",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "f77b20fd-8792-41bb-a634-06030fd2eb6d",
          "c740f0b7-858c-4792-862d-7dd54372cfff",
        ],
      },
      {
        artId: "c89b85cb-aa23-4fa6-b093-aad81bde74a4",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "c89b85cb-aa23-4fa6-b093-aad81bde74a4",
          "627659e9-5298-466f-8cc2-97caaed5ab48",
        ],
      },
      {
        artId: "fb9ce825-c8cd-41a5-83cf-9372c16e4172",
        category: "stamp",
        reason: "Visible Judge promo mark.",
        printingIds: ["fb9ce825-c8cd-41a5-83cf-9372c16e4172"],
      },
    ],
  },
  "maxtac-suppression-team": {
    freeArtId: "47f55164-e5da-494e-9d55-02bd0b7f97c1",
    artworks: [
      {
        artId: "47f55164-e5da-494e-9d55-02bd0b7f97c1",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "47f55164-e5da-494e-9d55-02bd0b7f97c1",
          "03849cd8-c3d8-4741-ae9e-d85cd9bb488d",
          "7cc6e5bb-0147-48b9-a7ca-9f6f924778b8",
        ],
      },
    ],
  },
  "meredith-stout-stone-cold-corpo": {
    freeArtId: "5939771d-bdcc-4b42-aea4-376311189e93",
    artworks: [
      {
        artId: "5939771d-bdcc-4b42-aea4-376311189e93",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "5939771d-bdcc-4b42-aea4-376311189e93",
          "96e76b12-4e53-4e2c-aca3-3fedf6f21e18",
          "7f298e5f-61b5-489e-b24b-de1a3faeca3e",
        ],
      },
    ],
  },
  "misty-olszewski-mender-of-broken-spirits": {
    freeArtId: "17252514-02ba-4d0d-a9cc-3590cee528af",
    artworks: [
      {
        artId: "17252514-02ba-4d0d-a9cc-3590cee528af",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "17252514-02ba-4d0d-a9cc-3590cee528af",
          "e4a8b8fc-fbc7-41ce-9f89-7538690b9c62",
          "6a9cf4ed-b228-448e-a507-d40846a5a987",
        ],
      },
      {
        artId: "17517c74-9e61-423a-9d65-c7f4b56af29a",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["17517c74-9e61-423a-9d65-c7f4b56af29a"],
      },
    ],
  },
  "modded-kusanagi": {
    freeArtId: "50e8101a-3d0e-45ea-9444-22007f7f9cb0",
    artworks: [
      {
        artId: "50e8101a-3d0e-45ea-9444-22007f7f9cb0",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "50e8101a-3d0e-45ea-9444-22007f7f9cb0",
          "ee22b73e-8b14-4225-9c86-428cfada892f",
          "a3e0847f-773d-43a2-a028-a5584794c7bf",
        ],
      },
    ],
  },
  "modded-muramasa": {
    freeArtId: "3bd6767b-ef0c-47dd-9f47-d00112a74111",
    artworks: [
      {
        artId: "3bd6767b-ef0c-47dd-9f47-d00112a74111",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "3bd6767b-ef0c-47dd-9f47-d00112a74111",
          "2b247956-465f-4b39-8091-a95c90bc8b70",
          "ab7ad887-5c90-43d9-aa40-146f0e58be03",
        ],
      },
    ],
  },
  "mox-inciters": {
    freeArtId: "354fd7d3-070d-4767-989c-5b3efbd9f30d",
    artworks: [
      {
        artId: "354fd7d3-070d-4767-989c-5b3efbd9f30d",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "354fd7d3-070d-4767-989c-5b3efbd9f30d",
          "859345fa-c791-49dc-9258-505982b5adea",
          "77c7a915-ac8b-4276-aedf-7524cb5a730d",
        ],
      },
    ],
  },
  "nadia-fighting-through-grief": {
    freeArtId: "4bab255b-763a-4762-b5e2-430316526b8a",
    artworks: [
      {
        artId: "4bab255b-763a-4762-b5e2-430316526b8a",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "4bab255b-763a-4762-b5e2-430316526b8a",
          "8cb7b93c-e281-4d94-a4b0-bb0cb5d0fa16",
          "debdf811-97b9-48f1-9480-c5205aa26802",
        ],
      },
    ],
  },
  octant: {
    freeArtId: "089df0e6-0000-4e6c-b6d3-d9119466b624",
    artworks: [
      {
        artId: "089df0e6-0000-4e6c-b6d3-d9119466b624",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "089df0e6-0000-4e6c-b6d3-d9119466b624",
          "3b8c035e-161d-4a84-bdc8-f76899e8244f",
          "4996d538-78aa-4efc-ab37-3c71c6053341",
        ],
      },
    ],
  },
  "offduty-malfini": {
    freeArtId: "fbefb447-34a3-4d53-9b23-d1bf141f8eec",
    artworks: [
      {
        artId: "fbefb447-34a3-4d53-9b23-d1bf141f8eec",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "fbefb447-34a3-4d53-9b23-d1bf141f8eec",
          "37066158-f899-42c6-abd7-4dcd882a75cd",
          "1043d9b7-5dae-4fc5-852d-ec31daaaa88d",
          "e7ef78a6-72d3-42a4-ba98-14facb194eb9",
          "315e7022-bac3-44c1-84a5-2ee5e4dc8d8c",
          "064e6916-f284-4886-a4d5-380c8c4c81c3",
        ],
      },
    ],
  },
  "pacifica-netrunner": {
    freeArtId: "b43f5006-7388-4189-81ff-343b5428305b",
    artworks: [
      {
        artId: "b43f5006-7388-4189-81ff-343b5428305b",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "b43f5006-7388-4189-81ff-343b5428305b",
          "5131f2e5-fe1b-4a49-b0ba-b85d04c9cd1b",
          "55d01d37-0b84-4114-9c9d-69ffddb81c7a",
        ],
      },
    ],
  },
  "panam-palmer-strength-through-family": {
    freeArtId: "9231f9ff-1ba5-4c4f-bd78-70e0780b58e5",
    artworks: [
      {
        artId: "9231f9ff-1ba5-4c4f-bd78-70e0780b58e5",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "9231f9ff-1ba5-4c4f-bd78-70e0780b58e5",
          "544f8db8-02af-44e5-992e-170f51ffca37",
          "56e9657c-6f2c-4a72-9d8e-8e9e332117b1",
        ],
      },
      {
        artId: "7d71aedf-dbb6-435f-bece-e522834db122",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["7d71aedf-dbb6-435f-bece-e522834db122"],
      },
      {
        artId: "5632d773-b6c8-402d-a162-364767d3d21e",
        category: "full-art",
        reason: "Iconic retail printing with a full-art layout.",
        printingIds: [
          "5632d773-b6c8-402d-a162-364767d3d21e",
          "b073652b-8428-4aeb-9877-22b50a0110bc",
        ],
      },
    ],
  },
  "pepe-najarro-working-doubles": {
    freeArtId: "0de81196-f1d3-4fd0-ae6a-062dae3f3f2c",
    artworks: [
      {
        artId: "0de81196-f1d3-4fd0-ae6a-062dae3f3f2c",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "0de81196-f1d3-4fd0-ae6a-062dae3f3f2c",
          "786d5ce2-bfc0-4648-9c7d-323e939a1d34",
          "6c3a0587-0069-47a8-845f-fab4aba7c36b",
        ],
      },
    ],
  },
  "placide-voodoo-sentinel": {
    freeArtId: "81c55c1f-362e-4ffd-8f9b-4162b298dbd5",
    artworks: [
      {
        artId: "81c55c1f-362e-4ffd-8f9b-4162b298dbd5",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "81c55c1f-362e-4ffd-8f9b-4162b298dbd5",
          "0ff059f8-90c3-47ef-ba3b-cd380f30f14e",
          "80ae60f3-9b22-4c31-8938-1f5ec8764d6f",
        ],
      },
    ],
  },
  "psycho-squad": {
    freeArtId: "d7e0e2e5-6e22-4b45-9e91-50936773e2e1",
    artworks: [
      {
        artId: "d7e0e2e5-6e22-4b45-9e91-50936773e2e1",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "d7e0e2e5-6e22-4b45-9e91-50936773e2e1",
          "61118bbb-c1f6-4b1d-8d46-4f33f0a135b1",
          "b6295362-bd30-4b91-8755-738938cf839b",
          "e2fe4b47-4d66-4989-bab7-16143f7256ac",
          "c45d93f9-bc2d-4e35-9d77-ba62d9d4e4d9",
          "c7fa437c-1b52-45fd-ad94-8c99c206dca0",
          "bc347fa2-8428-44a7-b6e4-2b166b66447c",
        ],
      },
    ],
  },
  "riding-nomad": {
    freeArtId: "1ee3ba07-86b0-4309-be55-4b4698f700b8",
    artworks: [
      {
        artId: "1ee3ba07-86b0-4309-be55-4b4698f700b8",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "1ee3ba07-86b0-4309-be55-4b4698f700b8",
          "29b3036d-306a-485f-af6c-b08fb5b912ac",
          "8353c7ca-7a05-4432-b8fb-bebbb6e56612",
        ],
      },
      {
        artId: "4f69c4bd-5b50-4892-a348-1ca16a81f8d6",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["4f69c4bd-5b50-4892-a348-1ca16a81f8d6"],
      },
    ],
  },
  "rita-wheeler-no-stupid-questions": {
    freeArtId: "5d795b32-9ad8-4c94-abd4-d01e389db389",
    artworks: [
      {
        artId: "5d795b32-9ad8-4c94-abd4-d01e389db389",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "5d795b32-9ad8-4c94-abd4-d01e389db389",
          "6b5606c9-12a2-46d6-b13f-a672c6bd5f07",
          "2f08d5dc-1e5f-4ac7-b476-9e512067bd03",
        ],
      },
    ],
  },
  "rockn-rockerboy": {
    freeArtId: "07aaea5c-5aef-466e-956a-2e68930669c0",
    artworks: [
      {
        artId: "07aaea5c-5aef-466e-956a-2e68930669c0",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "07aaea5c-5aef-466e-956a-2e68930669c0",
          "58cffb40-0914-4c6b-81cf-cdd8b2b83f17",
          "3179bbdd-9e91-49f0-898a-624f2a58f11e",
        ],
      },
    ],
  },
  "rogue-amendiares-queen-of-the-afterlife": {
    freeArtId: "3193a6bd-3e99-4501-9c5c-8d5ea32c779c",
    artworks: [
      {
        artId: "3193a6bd-3e99-4501-9c5c-8d5ea32c779c",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "3193a6bd-3e99-4501-9c5c-8d5ea32c779c",
          "4abedde2-f9db-4451-a2ab-fc7f594ea132",
          "da689d07-a775-4c10-b3ae-5320feb56fea",
        ],
      },
      {
        artId: "807c871c-bebe-4343-9b68-1f89af5ed0da",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["807c871c-bebe-4343-9b68-1f89af5ed0da"],
      },
      {
        artId: "9f251692-ea15-45d9-8fa3-5833453502c6",
        category: "full-art",
        reason: "Iconic retail printing with a full-art layout.",
        printingIds: [
          "9f251692-ea15-45d9-8fa3-5833453502c6",
          "d97bfbb9-99ca-48bb-922a-367c79d2d689",
        ],
      },
    ],
  },
  "royce-don-t-call-me-simon": {
    freeArtId: "b749ce16-1b44-47d8-bce4-4fd373007a5c",
    artworks: [
      {
        artId: "b749ce16-1b44-47d8-bce4-4fd373007a5c",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "b749ce16-1b44-47d8-bce4-4fd373007a5c",
          "a4276d5e-cdf1-42cb-a6c3-8722d8c7c595",
          "bc713843-2985-49b8-bc30-b87660918516",
        ],
      },
      {
        artId: "b3fe1a4f-74da-4882-82a9-14aebd392be4",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["b3fe1a4f-74da-4882-82a9-14aebd392be4"],
      },
    ],
  },
  "ruthless-lowlife": {
    freeArtId: "e1b674d0-4ac7-4523-be19-809308871d49",
    artworks: [
      {
        artId: "e1b674d0-4ac7-4523-be19-809308871d49",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "e1b674d0-4ac7-4523-be19-809308871d49",
          "23cfc17c-3fab-475b-9a1a-838b98e09bb8",
          "c4806b05-6476-4c67-95a5-fc9c4ce2aaa2",
          "9c59c8d2-586a-4845-b969-43be1fd3b388",
          "8473a13d-6ffb-4a56-a4f9-1d41955f2bb3",
          "dadab555-f412-425e-b700-e33fdfaf74e4",
        ],
      },
    ],
  },
  "sandayu-oda-hanako-s-guardian": {
    freeArtId: "f452a0ca-3204-48d5-8565-ec746f27959b",
    artworks: [
      {
        artId: "f452a0ca-3204-48d5-8565-ec746f27959b",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "f452a0ca-3204-48d5-8565-ec746f27959b",
          "28cf40e2-f83a-47f4-9c4d-c0b5157e84e6",
          "5168d0e9-9bca-4791-967a-319030704cb1",
        ],
      },
      {
        artId: "b1db8654-6197-4e80-9555-8917dcba6dc7",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["b1db8654-6197-4e80-9555-8917dcba6dc7"],
      },
      {
        artId: "6ceb8ace-8b73-4b12-ba75-ee867b936e5c",
        category: "full-art",
        reason: "Iconic retail printing with a full-art layout.",
        printingIds: [
          "6ceb8ace-8b73-4b12-ba75-ee867b936e5c",
          "ec17ec9d-88dd-416d-92a5-7eb8c5076603",
        ],
      },
    ],
  },
  "saul-bright-stormrider": {
    freeArtId: "60e476b4-51ab-4b10-8861-a8362b4232d7",
    artworks: [
      {
        artId: "60e476b4-51ab-4b10-8861-a8362b4232d7",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "60e476b4-51ab-4b10-8861-a8362b4232d7",
          "ce429abf-a099-48bf-a158-e32adc73b42e",
          "b6132a1a-4c81-4186-92e7-a7b573b205a8",
        ],
      },
    ],
  },
  "screw-lovelorn-fool": {
    freeArtId: "a7117b0f-74ab-44b5-87fb-de267d0f2164",
    artworks: [
      {
        artId: "a7117b0f-74ab-44b5-87fb-de267d0f2164",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "a7117b0f-74ab-44b5-87fb-de267d0f2164",
          "c614fc55-c071-456f-a5c3-7274e0073b0c",
          "e5eb7010-8f5b-4243-8016-9e46fd19d5b5",
        ],
      },
    ],
  },
  "secondhand-bombus": {
    freeArtId: "fcbb6d58-6666-4bd3-8ff0-64930fb0f422",
    artworks: [
      {
        artId: "fcbb6d58-6666-4bd3-8ff0-64930fb0f422",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "fcbb6d58-6666-4bd3-8ff0-64930fb0f422",
          "6a8e2aae-694a-43ea-8e3a-0482046a90c5",
          "b7d9313c-f2a4-40c0-85ed-81adb7653125",
          "2e2f977d-e0a6-4a21-a6b3-92937eb6e909",
          "62d6b51a-ceaf-498b-8a04-27c3d3e21feb",
          "efa44196-731f-467d-8cbe-fce7a2c06d58",
          "cb03d048-2691-421d-9654-e20ffed0592b",
        ],
      },
      {
        artId: "a78c25bb-94ce-4833-bcc4-be6dce72ecb1",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "a78c25bb-94ce-4833-bcc4-be6dce72ecb1",
          "648a99cd-d25d-4e9e-a45d-14b47ed7f854",
        ],
      },
      {
        artId: "9f7b3df5-721c-410f-8dec-5ce3bc4377c0",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "9f7b3df5-721c-410f-8dec-5ce3bc4377c0",
          "eb96776d-e7ab-4312-85a8-fe2957f22094",
        ],
      },
      {
        artId: "534faf6c-78ff-4256-8c1b-a77438b7f979",
        category: "stamp",
        reason: "Visible Judge promo mark.",
        printingIds: ["534faf6c-78ff-4256-8c1b-a77438b7f979"],
      },
    ],
  },
  "sketchy-ripper": {
    freeArtId: "12f0398c-bcc3-4944-af72-ac2ae9f36761",
    artworks: [
      {
        artId: "12f0398c-bcc3-4944-af72-ac2ae9f36761",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "12f0398c-bcc3-4944-af72-ac2ae9f36761",
          "78b601e2-3dd5-4802-b0e2-5258a4a63363",
          "43e12ad7-f28e-4b1a-8abe-12307b0ace17",
        ],
      },
    ],
  },
  "swordwise-huscle": {
    freeArtId: "1c053198-187e-49ab-a9e0-0661b4c3b337",
    artworks: [
      {
        artId: "1c053198-187e-49ab-a9e0-0661b4c3b337",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "1c053198-187e-49ab-a9e0-0661b4c3b337",
          "1b182145-b318-4b10-85e2-fdbf5afdf3c0",
          "9ecace66-9724-4582-8a45-ae614ffc640f",
          "6c695f7c-8b57-4932-aa4c-d85f0b1d29e3",
          "39ef1f5d-50e0-405c-bd25-6961fd93d2a1",
          "594ab840-0aa4-4ab6-af95-e1825f6474d6",
          "6a6cf4b7-ebca-4ffd-8d9f-14983ab94fe4",
        ],
      },
    ],
  },
  "t-bug-amateur-philosopher": {
    freeArtId: "e2e3d98d-0159-4a79-b543-e37264f23118",
    artworks: [
      {
        artId: "e2e3d98d-0159-4a79-b543-e37264f23118",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "e2e3d98d-0159-4a79-b543-e37264f23118",
          "f3ca6b06-28da-42be-8526-743f22dc56b3",
          "46ddb436-ea2f-4c7f-b9b4-7987835c9cce",
          "646dde1d-a112-4c7b-aecc-f63e130d4df0",
          "230f268b-83a8-4c55-a5ed-864e7017c58f",
          "46d374ee-5bf1-4244-b93a-411869e26dd9",
        ],
      },
    ],
  },
  "trauma-team-operatives": {
    freeArtId: "0d6c1f36-628b-4631-a96d-2000f6fb054e",
    artworks: [
      {
        artId: "0d6c1f36-628b-4631-a96d-2000f6fb054e",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "0d6c1f36-628b-4631-a96d-2000f6fb054e",
          "df879b77-ca97-4e3d-8879-ecd73ceebf21",
          "a0a817f5-eeb0-4e95-bc28-43ec336204d4",
        ],
      },
    ],
  },
  "tyger-s-whisper": {
    freeArtId: "28267ce7-17dc-42c4-b8c4-4235a7f3c3df",
    artworks: [
      {
        artId: "28267ce7-17dc-42c4-b8c4-4235a7f3c3df",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "28267ce7-17dc-42c4-b8c4-4235a7f3c3df",
          "4b7d734b-5cc2-4c57-9bcf-7e3b5a0f1f9f",
          "8e2ad08a-3284-4f33-8b7e-3e48eb4219b4",
        ],
      },
    ],
  },
  "v-roamer-of-the-badlands": {
    freeArtId: "c1747b7d-de5c-43eb-a4ed-b632f1861712",
    artworks: [
      {
        artId: "c1747b7d-de5c-43eb-a4ed-b632f1861712",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "c1747b7d-de5c-43eb-a4ed-b632f1861712",
          "b460b92c-c0fd-43ed-84db-8615032e47f4",
          "bcef1f08-e492-48ef-9411-18608f86512c",
        ],
      },
    ],
  },
  "valentino-guerrera": {
    freeArtId: "67b82386-5cb0-4ae7-b940-ac0d982b773c",
    artworks: [
      {
        artId: "67b82386-5cb0-4ae7-b940-ac0d982b773c",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "67b82386-5cb0-4ae7-b940-ac0d982b773c",
          "8d236321-e94e-41b1-8cb9-c2a533afc112",
          "9d117e43-1d4f-4612-8e7a-34a59e3fe203",
        ],
      },
    ],
  },
  "valentino-street-racer": {
    freeArtId: "dc15db71-3443-4de0-b988-c62601bae5e1",
    artworks: [
      {
        artId: "dc15db71-3443-4de0-b988-c62601bae5e1",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "dc15db71-3443-4de0-b988-c62601bae5e1",
          "c828bc68-23a3-41ef-878b-00b13ccf0cdc",
          "8dac425e-3141-4fad-8f3e-4ef6de2d22c5",
        ],
      },
    ],
  },
  "viktor-vektor-drop-your-illusions": {
    freeArtId: "2285cd3a-7010-4ba4-b23a-ba40aba296f9",
    artworks: [
      {
        artId: "2285cd3a-7010-4ba4-b23a-ba40aba296f9",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "2285cd3a-7010-4ba4-b23a-ba40aba296f9",
          "ade4a2d5-df74-44fe-ab5f-222dc6e2ce27",
          "cd6a4ee0-6bf2-443e-a9d7-5205eabaa68c",
        ],
      },
    ],
  },
  "viktor-vektor-you-might-feel-a-little-pinch": {
    freeArtId: "4eca7fcd-85c1-43d0-8a07-4227312ab0db",
    artworks: [
      {
        artId: "4eca7fcd-85c1-43d0-8a07-4227312ab0db",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "4eca7fcd-85c1-43d0-8a07-4227312ab0db",
          "e3005cf1-4dbc-4f4e-922b-af81d6086015",
          "18a73987-9eb9-4ae7-8902-6a9ebeb263ac",
        ],
      },
    ],
  },
  "westbrook-netrunner": {
    freeArtId: "5801d086-7e87-4645-95e2-68239230098d",
    artworks: [
      {
        artId: "5801d086-7e87-4645-95e2-68239230098d",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "5801d086-7e87-4645-95e2-68239230098d",
          "1e2413a0-aa80-4883-806a-d8e9ed32bbca",
          "bec70f1a-0e3c-41a7-aa06-cf41a233885d",
        ],
      },
    ],
  },
  "wraith-marauders": {
    freeArtId: "0944037e-5b14-4332-b345-7935924c2125",
    artworks: [
      {
        artId: "0944037e-5b14-4332-b345-7935924c2125",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "0944037e-5b14-4332-b345-7935924c2125",
          "89c5ec5e-dcc1-4ce4-970d-28b0226272b1",
          "2a518740-19e5-4436-8259-070cb664b20e",
        ],
      },
      {
        artId: "7757b045-4ccf-432b-b412-c82a44ee3adc",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "7757b045-4ccf-432b-b412-c82a44ee3adc",
          "221a8a1f-77bc-42f4-b044-a3fb09965805",
        ],
      },
      {
        artId: "36d849b2-3d3a-4113-bc69-214a8a91e6d6",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "36d849b2-3d3a-4113-bc69-214a8a91e6d6",
          "20d5d227-d18b-4039-9834-6ad5bc324557",
        ],
      },
    ],
  },
  "yorinobu-arasaka-steel-dragon": {
    freeArtId: "c057ccc4-bb15-4efd-8115-8d223568134b",
    artworks: [
      {
        artId: "c057ccc4-bb15-4efd-8115-8d223568134b",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "c057ccc4-bb15-4efd-8115-8d223568134b",
          "19ef8a11-606b-44f3-b20e-08800c9d6cc2",
          "d475217c-1c16-4145-bea7-6c4089bc2fe7",
        ],
      },
    ],
  },
  "adrenaline-converter": {
    freeArtId: "535df2a9-d2af-463c-85dd-dafe67cab8fb",
    artworks: [
      {
        artId: "535df2a9-d2af-463c-85dd-dafe67cab8fb",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "535df2a9-d2af-463c-85dd-dafe67cab8fb",
          "ccb79cf1-fc2d-4b52-bea5-b427583bfe1b",
          "74de7cb7-9e89-4525-8cd9-c3413579b78c",
        ],
      },
    ],
  },
  "arasaka-emergency-radioport": {
    freeArtId: "d2da65d5-fdaf-44f4-a692-a5672d2c1cca",
    artworks: [
      {
        artId: "d2da65d5-fdaf-44f4-a692-a5672d2c1cca",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "d2da65d5-fdaf-44f4-a692-a5672d2c1cca",
          "7ff6a088-1720-45b6-a3cf-30709415df5e",
          "49c919ef-61d7-47d3-b855-1d4d7c0f783f",
          "be0d995d-84fc-41c3-bed6-1875caf85fc7",
          "5f83de86-7aae-4f82-9372-28b264126a40",
          "d54b768a-bee0-4dd0-be7d-01aa1588183f",
        ],
      },
    ],
  },
  "deadman-transmitter": {
    freeArtId: "32957075-42ff-47e3-8252-e78877ef61f7",
    artworks: [
      {
        artId: "32957075-42ff-47e3-8252-e78877ef61f7",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "32957075-42ff-47e3-8252-e78877ef61f7",
          "60646f9f-d3bd-465f-9ae2-fc16e40d5543",
        ],
      },
      {
        artId: "e53bdb8b-5b1f-4f31-ad74-a43a4925c2d1",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["e53bdb8b-5b1f-4f31-ad74-a43a4925c2d1"],
      },
    ],
  },
  "dying-night-v-s-pistol": {
    freeArtId: "2b1b6268-193f-4b9e-a63c-0cbc200d6db7",
    artworks: [
      {
        artId: "2b1b6268-193f-4b9e-a63c-0cbc200d6db7",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "2b1b6268-193f-4b9e-a63c-0cbc200d6db7",
          "3ceebded-0941-477f-b486-f2cb22ca653d",
          "4bb35017-9842-4178-99a6-34353a3de2d4",
          "1dc3c618-a40a-4717-bf4d-a573915c8ac0",
          "dd423c67-68f4-4da8-884c-cbeb91554c0d",
          "69a2e4bb-12e4-4a06-b9a2-cc9ceff1e22b",
          "a287a673-d258-4d60-bc7a-9093678fe5dd",
        ],
      },
      {
        artId: "70ef0b79-d569-4a62-bdbc-e02c616f8b98",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "70ef0b79-d569-4a62-bdbc-e02c616f8b98",
          "a96d4bb7-b498-4371-9558-e423be933064",
        ],
      },
      {
        artId: "779c63a5-cec1-47b0-a96e-51369a0ba186",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "779c63a5-cec1-47b0-a96e-51369a0ba186",
          "d378d160-5c3b-4e45-b9c0-2f5715f01ba0",
        ],
      },
    ],
  },
  "gorilla-arms": {
    freeArtId: "e1959b9e-d32d-43be-94c3-a595809e0c28",
    artworks: [
      {
        artId: "e1959b9e-d32d-43be-94c3-a595809e0c28",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "e1959b9e-d32d-43be-94c3-a595809e0c28",
          "73b6b3d3-6a7f-44ed-a267-add6ae389b5a",
          "f6a5ea4d-32d6-438d-b14b-83a743d90244",
        ],
      },
      {
        artId: "e6663f3c-5668-4bab-ba3c-6e2b78636f2c",
        category: "stamp",
        reason: "Visible retail prerelease 2026 mark.",
        printingIds: [
          "e6663f3c-5668-4bab-ba3c-6e2b78636f2c",
          "68e56b4e-9c21-4d09-a270-9b3cc355fa30",
        ],
      },
    ],
  },
  "kiroshi-optics": {
    freeArtId: "ec3368a9-79f1-4dfc-9cf7-1cb464ec1c88",
    artworks: [
      {
        artId: "ec3368a9-79f1-4dfc-9cf7-1cb464ec1c88",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "ec3368a9-79f1-4dfc-9cf7-1cb464ec1c88",
          "d35720e4-f307-4732-ae3d-8f47f1351549",
          "aa9b8a2e-ffd6-4435-8bed-c4e64e1c32ac",
          "b18ce43d-3441-4a55-a6a9-34ae8765aa27",
          "57e1d9b6-0f2b-497b-acaf-49c20a68cd19",
          "9804e923-c2fd-4332-a615-8fd4faf66210",
          "ef40fd67-27e4-45b1-b492-7c40aa29aa23",
        ],
      },
    ],
  },
  "mandibular-upgrade": {
    freeArtId: "219b7a29-0f8b-4750-bc46-0f39eec6721b",
    artworks: [
      {
        artId: "219b7a29-0f8b-4750-bc46-0f39eec6721b",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "219b7a29-0f8b-4750-bc46-0f39eec6721b",
          "dc0a7e03-54b6-4334-965f-27a3d469fed6",
          "d13b8b15-8e31-448c-b28b-322bb498d0a7",
          "c3399413-d205-49e7-871a-4f16d7c3ade6",
          "49fc6d6e-8e86-4a05-bcd5-bd8a50edf5dc",
          "d9187cbc-ec7e-4727-9447-e8c7e46e72c0",
          "2f9b1516-302b-4a3f-b23a-aea7d5196066",
        ],
      },
      {
        artId: "d16f9b63-cc98-4b88-981e-258d1940aa04",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "d16f9b63-cc98-4b88-981e-258d1940aa04",
          "aa8dd968-405c-4e82-a6f5-722e1f00c490",
        ],
      },
      {
        artId: "34dd1e1b-5022-4858-91bc-1243ea7f4615",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "34dd1e1b-5022-4858-91bc-1243ea7f4615",
          "4706864a-1946-4f13-a433-65add75ad6ca",
        ],
      },
    ],
  },
  "mantis-blades": {
    freeArtId: "7ffa8ba4-f187-4ba0-a719-fa8ebf45a03b",
    artworks: [
      {
        artId: "7ffa8ba4-f187-4ba0-a719-fa8ebf45a03b",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "7ffa8ba4-f187-4ba0-a719-fa8ebf45a03b",
          "84278f23-7323-47d2-b639-23edd76f87ae",
          "087c30c2-1a7d-423e-b2f3-a7e1e8cfca12",
          "7e3cd1e0-4438-46e7-a327-0d9846778bb3",
          "4ad21be4-1406-4631-bfe7-ad2effde7af2",
          "776e4925-c3fe-4486-889b-47508bfe2281",
          "eb57cfca-7635-451c-8d4e-30d0067acbfe",
        ],
      },
      {
        artId: "2ec85468-7593-4af5-b0d9-aecc1bc82366",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["2ec85468-7593-4af5-b0d9-aecc1bc82366"],
      },
    ],
  },
  "netwatch-netdriver": {
    freeArtId: "07f119d6-8fb2-4b23-9862-818a7e941010",
    artworks: [
      {
        artId: "07f119d6-8fb2-4b23-9862-818a7e941010",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "07f119d6-8fb2-4b23-9862-818a7e941010",
          "e2a34251-d2d9-46e0-9840-ca69a358a6ae",
          "5ab4befe-a812-43ce-b2ff-0f4fea00be96",
        ],
      },
      {
        artId: "f8098004-7b14-4d5a-8398-85c5660e1d8f",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "f8098004-7b14-4d5a-8398-85c5660e1d8f",
          "fc2e2d9b-f9ad-4017-b570-9775285dcaed",
        ],
      },
      {
        artId: "fbe9274d-e4c4-415f-9914-0fbd5985c0b3",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "fbe9274d-e4c4-415f-9914-0fbd5985c0b3",
          "5dea5d8a-4fc5-4598-8e3c-b21d0ef9d85d",
        ],
      },
    ],
  },
  "overwatch-panam-s-gift": {
    freeArtId: "336131d1-3bc8-4b39-b893-5fce9be8ce7f",
    artworks: [
      {
        artId: "336131d1-3bc8-4b39-b893-5fce9be8ce7f",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "336131d1-3bc8-4b39-b893-5fce9be8ce7f",
          "0f825d0d-be91-4f42-9e97-5d87488ee2fc",
          "809a9921-cc08-4fa8-a3b5-9559cdb82a07",
        ],
      },
      {
        artId: "775e7d6b-b9d9-48cf-a34d-00ba2b1c0a43",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["775e7d6b-b9d9-48cf-a34d-00ba2b1c0a43"],
      },
      {
        artId: "768ac843-133b-4c01-b4d9-c1bc9c28470d",
        category: "full-art",
        reason: "Iconic retail printing with a full-art layout.",
        printingIds: [
          "768ac843-133b-4c01-b4d9-c1bc9c28470d",
          "220a69ab-4470-49f6-b0c3-d97036ac549b",
        ],
      },
    ],
  },
  "riot-shield": {
    freeArtId: "ce570725-0de7-438a-a9c8-33074a7180ba",
    artworks: [
      {
        artId: "ce570725-0de7-438a-a9c8-33074a7180ba",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "ce570725-0de7-438a-a9c8-33074a7180ba",
          "fa711a0e-06bb-429b-a43a-89c50fb9d590",
          "2e1a90c8-5ac7-4518-8e07-f30737af150f",
        ],
      },
    ],
  },
  sandevistan: {
    freeArtId: "97de62e2-3fea-4324-8367-87d1f1d674ed",
    artworks: [
      {
        artId: "97de62e2-3fea-4324-8367-87d1f1d674ed",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "97de62e2-3fea-4324-8367-87d1f1d674ed",
          "f0de2baf-27a9-426e-89cf-68abaceec507",
          "a4684963-6c44-4e6e-9466-56d987f86112",
          "e1a14bfa-cd87-4fa9-bfe8-207abb4545c4",
          "82f5644f-094d-454d-a35a-57f61de3bd14",
          "70d8df05-c5fc-4eaf-8e5b-c81ca96d02e3",
        ],
      },
      {
        artId: "a9eb38f2-fe64-47c5-9938-9b6ecb01c913",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "a9eb38f2-fe64-47c5-9938-9b6ecb01c913",
          "6f8d1015-dd5d-49c4-9620-6b3b0c7ee82a",
          "4917aef2-61e8-4208-9ff3-f51903c09494",
          "57e0fbcf-59b2-405a-b35f-30b101e8e9a0",
        ],
      },
      {
        artId: "36d42759-0199-47f0-835b-ee6616842e49",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "36d42759-0199-47f0-835b-ee6616842e49",
          "4e8061a5-646b-46e5-be0d-f74af37259f1",
        ],
      },
    ],
  },
  "satori-sword-of-saburo": {
    freeArtId: "11a8fed4-5401-4cfc-901b-ab9b5b94d0ab",
    artworks: [
      {
        artId: "11a8fed4-5401-4cfc-901b-ab9b5b94d0ab",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "11a8fed4-5401-4cfc-901b-ab9b5b94d0ab",
          "b12e1665-bf29-4b2c-b92d-865cff227a67",
          "0e0e7e20-eaf3-4dea-a177-cb54e01ffec6",
          "e9dba54d-79bf-4f33-bd67-ba026e371c03",
          "3b656cec-684d-440b-9c76-0aa9a4a98b81",
          "27a443ba-ff83-4814-adb2-6607e741c150",
          "7329d165-bd9e-41fd-aaac-38f81a629ec3",
        ],
      },
      {
        artId: "c0a913fe-d3fc-4558-a35f-cfa34d4023c3",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "c0a913fe-d3fc-4558-a35f-cfa34d4023c3",
          "86665027-3400-4183-a246-a4df93b83c83",
        ],
      },
      {
        artId: "922e0824-cef0-4062-bb6f-5e30f4814f40",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "922e0824-cef0-4062-bb6f-5e30f4814f40",
          "b142d928-a4fe-4f0a-84f7-860baf5a787f",
        ],
      },
    ],
  },
  "tetratronic-rippler": {
    freeArtId: "576f82ff-3c4d-4637-aa91-2773de43bbc8",
    artworks: [
      {
        artId: "576f82ff-3c4d-4637-aa91-2773de43bbc8",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "576f82ff-3c4d-4637-aa91-2773de43bbc8",
          "74eb81ab-aa0a-4b09-8cfe-94dddd70f4b1",
          "39747fc8-20a0-4fbb-80d7-2a869b735ac9",
          "7ef4d862-b97f-47be-ba0f-071c8e8354b0",
          "c01e3a18-d793-4ef1-a1c6-82aa935f9f9a",
          "0e3c8bcd-da77-408e-b8c6-7f384d569ac3",
        ],
      },
    ],
  },
  "the-relic-experimental-biochip": {
    freeArtId: "38d14168-c182-4a34-a3b2-1b8380ab6635",
    artworks: [
      {
        artId: "38d14168-c182-4a34-a3b2-1b8380ab6635",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "38d14168-c182-4a34-a3b2-1b8380ab6635",
          "a55809aa-170d-42b4-8768-f0b873fd0dc4",
          "76c60422-074b-45e0-95a9-f64ebe2c86fe",
        ],
      },
      {
        artId: "9a4fafb2-b27b-4b3e-9f57-502040898b0f",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["9a4fafb2-b27b-4b3e-9f57-502040898b0f"],
      },
      {
        artId: "12ff7ae7-9d19-42ec-af5d-45ea0b720d41",
        category: "full-art",
        reason: "Iconic retail printing with a full-art layout.",
        printingIds: [
          "12ff7ae7-9d19-42ec-af5d-45ea0b720d41",
          "115488f8-bdb9-44ed-949d-07fc67b3915f",
        ],
      },
    ],
  },
  "zetatech-berserk": {
    freeArtId: "8b8bcfcd-37c8-4bca-8c25-17a3b3363349",
    artworks: [
      {
        artId: "8b8bcfcd-37c8-4bca-8c25-17a3b3363349",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "8b8bcfcd-37c8-4bca-8c25-17a3b3363349",
          "36735ea2-1489-4e7a-810f-20dab24d503b",
          "03899fa6-4c62-4fb0-9fcb-00bffc0cfdc8",
        ],
      },
    ],
  },
  "zetatech-faceplate": {
    freeArtId: "79cdc9a5-d94d-4df4-9f88-aa02fb0357b3",
    artworks: [
      {
        artId: "79cdc9a5-d94d-4df4-9f88-aa02fb0357b3",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "79cdc9a5-d94d-4df4-9f88-aa02fb0357b3",
          "25077971-70cc-4524-b7cf-cd8258abc28c",
          "26b755e4-b754-48fc-b89b-ba8ce670d43b",
          "e38dee5b-9f4a-4323-a18f-aff42256b158",
          "53d70a2e-2b0d-4459-b4f0-1a6ad278c733",
          "fb1687ac-3b22-4a0e-9f0d-44ef1e001c30",
        ],
      },
    ],
  },
  "afterparty-at-lizzie-s": {
    freeArtId: "d53925ee-df55-4b71-8ca0-13ec3ede2076",
    artworks: [
      {
        artId: "d53925ee-df55-4b71-8ca0-13ec3ede2076",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "d53925ee-df55-4b71-8ca0-13ec3ede2076",
          "5adb7a6a-de7b-4f00-9d5a-2cccfaf4f19d",
          "17db8555-a470-4c5b-9a24-4fac4bf04c4c",
          "a8dcad7d-7b45-427d-8123-3140b30ac612",
          "eb272131-add5-4dda-b426-4166041af144",
          "7e659a32-b06f-49a2-ac4d-cb6e146ac426",
          "c61f50b6-fc6d-4a85-9d06-4d8825593469",
        ],
      },
      {
        artId: "c28c3d15-1e03-465c-a696-cf395a795abc",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["c28c3d15-1e03-465c-a696-cf395a795abc"],
      },
      {
        artId: "08a9b9ec-16b7-407a-90f2-a9536937b879",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["08a9b9ec-16b7-407a-90f2-a9536937b879"],
      },
    ],
  },
  "all-is-lost": {
    freeArtId: "d1a3c0e0-e0e7-418d-afb4-e6e43400c42e",
    artworks: [
      {
        artId: "d1a3c0e0-e0e7-418d-afb4-e6e43400c42e",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "d1a3c0e0-e0e7-418d-afb4-e6e43400c42e",
          "27a2fceb-5c37-4cfa-8efb-1e4618d22401",
          "2a126574-6fa8-4fd4-81c0-7b210acf9140",
        ],
      },
    ],
  },
  "appetite-for-destruction": {
    freeArtId: "f274789d-69f2-4acf-a511-f728c67d1a13",
    artworks: [
      {
        artId: "f274789d-69f2-4acf-a511-f728c67d1a13",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "f274789d-69f2-4acf-a511-f728c67d1a13",
          "d2aed299-7c88-484a-aa8a-e2e2f09bf8a8",
          "cd1dafa4-e995-4035-81c8-cd516c6348dc",
        ],
      },
    ],
  },
  "bonnie-and-clyde": {
    freeArtId: "26d60270-1b43-4af3-a8b7-1c3db9675cfa",
    artworks: [
      {
        artId: "26d60270-1b43-4af3-a8b7-1c3db9675cfa",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "26d60270-1b43-4af3-a8b7-1c3db9675cfa",
          "2ca6ae1f-b10c-439d-a929-cd82c3b1158c",
          "7efd500f-d130-46e0-a3dd-7cf77d34e6c8",
        ],
      },
    ],
  },
  "bootleg-black-sapphire-show": {
    freeArtId: "decc76ed-f5ed-4f02-90d7-e01e2a3975e0",
    artworks: [
      {
        artId: "decc76ed-f5ed-4f02-90d7-e01e2a3975e0",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "decc76ed-f5ed-4f02-90d7-e01e2a3975e0",
          "20c23b0f-187d-41d8-9670-b8e603049b3d",
          "eab0800b-0513-4264-930f-a6adf5e1eede",
        ],
      },
      {
        artId: "f997c534-5208-4c37-8aff-4f6587e606c2",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "f997c534-5208-4c37-8aff-4f6587e606c2",
          "bf92e29e-162b-47b5-a416-f2ba389fc912",
        ],
      },
      {
        artId: "86bc6f96-41d3-4639-b75b-25ae58202b3d",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "86bc6f96-41d3-4639-b75b-25ae58202b3d",
          "e8882cc2-86a2-49d1-aaf9-a7c315842510",
        ],
      },
    ],
  },
  "carnage-at-the-colosseum": {
    freeArtId: "36128749-4cb1-440d-b4de-4fd463cc2f5c",
    artworks: [
      {
        artId: "36128749-4cb1-440d-b4de-4fd463cc2f5c",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "36128749-4cb1-440d-b4de-4fd463cc2f5c",
          "171b21b1-90d0-4d3b-a060-740c413b7bf2",
          "150dad5f-7c0a-4a39-a69b-9f4c118bc28f",
        ],
      },
    ],
  },
  "chrome-reverie": {
    freeArtId: "3f0319b8-e315-4e71-85b7-147a5b8ceba5",
    artworks: [
      {
        artId: "3f0319b8-e315-4e71-85b7-147a5b8ceba5",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "3f0319b8-e315-4e71-85b7-147a5b8ceba5",
          "0be394e3-ce41-4f16-a95b-33ec951bf43c",
          "9106b459-4bfe-43f0-8ec5-6b58d9c227ba",
        ],
      },
    ],
  },
  "corporate-surveillance": {
    freeArtId: "d3dc7194-a545-4588-9702-b094c27ce359",
    artworks: [
      {
        artId: "d3dc7194-a545-4588-9702-b094c27ce359",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "d3dc7194-a545-4588-9702-b094c27ce359",
          "539138ff-af5a-47e3-abf0-cc772eaa8b9e",
          "8a13760d-050c-4a9c-bc44-f6b5796bb9f2",
          "e9d18fa1-0069-4b22-b64e-a75d2e30158a",
          "af658f81-5214-4f56-ba8a-782a4419e366",
          "330a8aab-a7f4-4906-a920-44e8f6e716a7",
          "cc86f2ba-b196-4316-9476-7dd6ef2194d6",
        ],
      },
    ],
  },
  cyberpsychosis: {
    freeArtId: "5aafe80b-7c7d-4060-8677-a2881a21dd72",
    artworks: [
      {
        artId: "5aafe80b-7c7d-4060-8677-a2881a21dd72",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "5aafe80b-7c7d-4060-8677-a2881a21dd72",
          "b3329aae-77de-4c61-b400-114f51bbae5a",
          "aa81e354-4612-4048-a14a-c5d09d4dab00",
        ],
      },
      {
        artId: "88002e9c-429e-4434-8564-e1b22625ce4e",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "88002e9c-429e-4434-8564-e1b22625ce4e",
          "3f8a1c0a-ebb1-46a7-a6d6-4331f0cee098",
        ],
      },
      {
        artId: "968eff55-5775-44c1-b5e0-7b1b9293763e",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "968eff55-5775-44c1-b5e0-7b1b9293763e",
          "c9fbad01-853c-4f3f-a550-45951847a04c",
        ],
      },
    ],
  },
  detonate: {
    freeArtId: "bec995b7-b76b-4605-9c36-3d7697cdd4f5",
    artworks: [
      {
        artId: "bec995b7-b76b-4605-9c36-3d7697cdd4f5",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "bec995b7-b76b-4605-9c36-3d7697cdd4f5",
          "0ecf513b-64fd-4932-a004-b02b43b21e88",
          "28361642-44c6-4cda-8159-138f3f8c9ca4",
        ],
      },
    ],
  },
  "don-t-fear-the-reaper": {
    freeArtId: "e96d3167-5115-4c82-9b35-546cba0aaead",
    artworks: [
      {
        artId: "e96d3167-5115-4c82-9b35-546cba0aaead",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "e96d3167-5115-4c82-9b35-546cba0aaead",
          "1f173d96-9ca1-4298-b479-71f06ee1f558",
          "1a7081e4-9b58-4b8a-85ae-56b5e3cea502",
        ],
      },
      {
        artId: "bd897ed7-a74b-4993-9da5-16f820c3502d",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "bd897ed7-a74b-4993-9da5-16f820c3502d",
          "bb84e7b0-0a5d-41c5-b60c-56d670777fc6",
        ],
      },
      {
        artId: "6121b4c1-b899-4c69-a7d6-674bb6889e29",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "6121b4c1-b899-4c69-a7d6-674bb6889e29",
          "2c63f11a-7ff6-4460-ad2f-a002405dc555",
        ],
      },
    ],
  },
  "floor-it": {
    freeArtId: "91f9d30c-f74d-4be4-8505-52f05d309c92",
    artworks: [
      {
        artId: "91f9d30c-f74d-4be4-8505-52f05d309c92",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "91f9d30c-f74d-4be4-8505-52f05d309c92",
          "859c8d1d-b715-4a9a-b7cc-96ecfe135a00",
          "60255f42-3ddd-4865-9e4a-335963694be1",
          "d8b28345-bcd5-4c52-b51d-3052d8b24874",
          "9d62921e-382e-4e93-85d8-aa628566ccd7",
          "6caf9713-bda8-4f1a-a7b0-af53374b7300",
          "8efe08a5-0691-483d-817c-3aad5b73d28f",
        ],
      },
      {
        artId: "2267884a-40c8-49ff-952b-90ec1b977179",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "2267884a-40c8-49ff-952b-90ec1b977179",
          "d8b393db-c317-4cb0-bec4-2d5327ce3e37",
        ],
      },
      {
        artId: "575138c0-4eae-4d61-abf7-028557a884c8",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "575138c0-4eae-4d61-abf7-028557a884c8",
          "d7682383-70b5-4caa-9822-5a6cd46d02af",
        ],
      },
    ],
  },
  "fool-on-the-hill": {
    freeArtId: "7751b719-978b-44b1-a82f-b2881d3a416e",
    artworks: [
      {
        artId: "7751b719-978b-44b1-a82f-b2881d3a416e",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "7751b719-978b-44b1-a82f-b2881d3a416e",
          "04511c2f-c766-4d1a-9176-66f913789667",
          "6d318bc3-d6dd-4ad7-baa9-5ffb2431343f",
        ],
      },
    ],
  },
  "gunpoint-diplomacy": {
    freeArtId: "efc5dfdd-f393-4bbe-a7bc-ac959ba1e6bc",
    artworks: [
      {
        artId: "efc5dfdd-f393-4bbe-a7bc-ac959ba1e6bc",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "efc5dfdd-f393-4bbe-a7bc-ac959ba1e6bc",
          "e3d061b0-fb02-481d-8afa-f4b5bce4ed39",
          "4b69c5fd-0c32-46f8-9dc5-9b00a7b992db",
        ],
      },
    ],
  },
  "industrial-assembly": {
    freeArtId: "9103b5db-bf95-4385-8941-308cb0353c9a",
    artworks: [
      {
        artId: "9103b5db-bf95-4385-8941-308cb0353c9a",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "9103b5db-bf95-4385-8941-308cb0353c9a",
          "161bfaaf-ec85-4142-8538-f5faf9181267",
          "301b47dd-eab3-4648-aece-bc071b87dcd1",
          "84bdb994-a01d-4e4c-81d9-a970aef4d08c",
          "7f0ad31f-3b16-4c7a-88bb-90dd07e55a9b",
          "7aa164ad-6d15-4177-862d-77c44662eda0",
          "5eacc91e-1b36-473a-a8d9-b1dfbd3eec59",
        ],
      },
      {
        artId: "36728e75-5520-4ba8-a82d-e5d884b18170",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["36728e75-5520-4ba8-a82d-e5d884b18170"],
      },
      {
        artId: "5d10162b-32ad-4391-bc39-8b652142e707",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["5d10162b-32ad-4391-bc39-8b652142e707"],
      },
    ],
  },
  "les-elemens": {
    freeArtId: "14a0b813-d5e3-46e6-a001-aebbd3a95f11",
    artworks: [
      {
        artId: "14a0b813-d5e3-46e6-a001-aebbd3a95f11",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "14a0b813-d5e3-46e6-a001-aebbd3a95f11",
          "7e86c639-5225-4a91-be33-6ab86c9adfe2",
          "98a3a240-4fca-4087-8d15-f2da9432e5a3",
        ],
      },
    ],
  },
  "live-with-the-aftermath": {
    freeArtId: "f931c82e-a382-4f60-808c-5910ac9850be",
    artworks: [
      {
        artId: "f931c82e-a382-4f60-808c-5910ac9850be",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "f931c82e-a382-4f60-808c-5910ac9850be",
          "b2d6aeff-8fa3-4151-9e67-a83188a78197",
          "bb72384e-411d-47ad-899a-f003af202e82",
        ],
      },
    ],
  },
  "memory-relapse": {
    freeArtId: "ef9f2959-de87-4a54-be45-5c9dcc507aba",
    artworks: [
      {
        artId: "ef9f2959-de87-4a54-be45-5c9dcc507aba",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "ef9f2959-de87-4a54-be45-5c9dcc507aba",
          "7a8c2032-e753-43ab-9c3b-adefb4281241",
          "890abc11-bc15-42e3-b44a-b12f91bb2567",
        ],
      },
    ],
  },
  "nocturne-op55-n1": {
    freeArtId: "70c7f11e-e41d-44f2-b5cd-e8568915d6ac",
    artworks: [
      {
        artId: "70c7f11e-e41d-44f2-b5cd-e8568915d6ac",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "70c7f11e-e41d-44f2-b5cd-e8568915d6ac",
          "dfd5d1df-2b47-4ddd-9d6a-35430a892cfc",
          "1563fec7-3eaa-41af-be1f-514f4e86d692",
        ],
      },
    ],
  },
  "over-the-edge": {
    freeArtId: "f1cf4133-45ef-4de5-abfc-757de1613731",
    artworks: [
      {
        artId: "f1cf4133-45ef-4de5-abfc-757de1613731",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "f1cf4133-45ef-4de5-abfc-757de1613731",
          "6213bf57-92d7-4a64-8d80-948ba53b8d80",
          "9e5a152e-6105-44a4-8db0-9cbf6cda2252",
          "de9b7361-6d1c-4a27-bcfb-50ec7a78e518",
          "cf48d5e6-21d2-4d17-a731-5dc9091c6cd1",
          "a0c8883d-7b8b-4b1f-bb6b-8f4c762f3fdd",
          "2c41626a-3fd6-4510-b75b-c42c6edd8f42",
        ],
      },
    ],
  },
  "peace-offering": {
    freeArtId: "8570122a-52aa-4a6b-8d72-4c8848df0f9b",
    artworks: [
      {
        artId: "8570122a-52aa-4a6b-8d72-4c8848df0f9b",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "8570122a-52aa-4a6b-8d72-4c8848df0f9b",
          "2cff513f-6a75-40f0-8e70-e1491d340472",
          "d5185d6b-61df-4c55-a280-116833182077",
        ],
      },
      {
        artId: "98fc95b4-44ec-4de0-bec3-77762792fa0f",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["98fc95b4-44ec-4de0-bec3-77762792fa0f"],
      },
      {
        artId: "af1c8374-41a9-4fd7-8597-c6481705c210",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["af1c8374-41a9-4fd7-8597-c6481705c210"],
      },
    ],
  },
  "pyramid-song": {
    freeArtId: "3b1d0570-bb8e-4ea5-9ec7-c698d9c9f94d",
    artworks: [
      {
        artId: "3b1d0570-bb8e-4ea5-9ec7-c698d9c9f94d",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "3b1d0570-bb8e-4ea5-9ec7-c698d9c9f94d",
          "bab79ef1-57fb-4b24-b50a-e08899699862",
          "8abb91d5-cf0d-4569-ab2d-1cbb0140d537",
        ],
      },
    ],
  },
  "reboot-optics": {
    freeArtId: "fb096d3f-48eb-47c0-a065-81b39691e12f",
    artworks: [
      {
        artId: "fb096d3f-48eb-47c0-a065-81b39691e12f",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "fb096d3f-48eb-47c0-a065-81b39691e12f",
          "06570cd2-25fc-4c5e-86e1-cba8000edc97",
          "270c2b70-35fb-4d47-b1c0-3df11141f880",
          "f393f463-2e62-4d77-aaf4-ed1bafaee8c5",
          "7a8acee6-f460-4d2d-aaa3-3d057ef7c36c",
          "60aec6e7-f512-42f8-9fc8-3258aab51a2b",
          "3558e145-19d6-4273-b4fd-9b0f160a3d8c",
        ],
      },
    ],
  },
  "safety-override": {
    freeArtId: "5d987aa8-baed-45b2-986c-a21e04a53331",
    artworks: [
      {
        artId: "5d987aa8-baed-45b2-986c-a21e04a53331",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "5d987aa8-baed-45b2-986c-a21e04a53331",
          "af696a54-97bf-475b-b721-9a8bb86227a0",
          "cb1f11b1-1b1c-48be-b1da-d1bfc1d4fa64",
        ],
      },
    ],
  },
  "shattered-memories": {
    freeArtId: "3401c7cf-45c5-4fe4-a883-284a9334262d",
    artworks: [
      {
        artId: "3401c7cf-45c5-4fe4-a883-284a9334262d",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "3401c7cf-45c5-4fe4-a883-284a9334262d",
          "80735f9a-6c20-4d24-9138-b3c0d2e6bf46",
          "b03a2e07-73a4-49c4-b4a3-761748a7b09e",
          "4adda471-e0c8-4628-aba1-d1ed11eae0af",
          "7fc9d781-e615-418b-a85e-0a15d1870df0",
          "a393570d-e0a3-4c87-88bb-e3d93d1c041f",
        ],
      },
    ],
  },
  "synapse-burnout": {
    freeArtId: "4277845b-1209-46df-8353-8fd36f56148a",
    artworks: [
      {
        artId: "4277845b-1209-46df-8353-8fd36f56148a",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "4277845b-1209-46df-8353-8fd36f56148a",
          "535cec6e-269d-4c2d-860c-5c8eff999c21",
          "644e32d2-ad34-4daa-82e3-fcb3e9f20af7",
        ],
      },
    ],
  },
  "take-control": {
    freeArtId: "bc1401d4-5b9b-495a-853e-0a22a11f6f4c",
    artworks: [
      {
        artId: "bc1401d4-5b9b-495a-853e-0a22a11f6f4c",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "bc1401d4-5b9b-495a-853e-0a22a11f6f4c",
          "a7a49ccf-4b85-4997-b08c-16e8e80d9aa8",
          "53fef136-7d0c-411f-9da6-df87330c69e1",
        ],
      },
    ],
  },
  "the-heist": {
    freeArtId: "a1e2c25e-fb27-458f-984d-df422f879664",
    artworks: [
      {
        artId: "a1e2c25e-fb27-458f-984d-df422f879664",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "a1e2c25e-fb27-458f-984d-df422f879664",
          "709ec425-eda5-4621-b907-94a507a20351",
          "d7a3f329-78eb-4b27-8350-e6a936ffa275",
        ],
      },
    ],
  },
  "three-mouths-one-desire": {
    freeArtId: "573a88e9-ac01-4402-8e3d-2420dc4ca949",
    artworks: [
      {
        artId: "573a88e9-ac01-4402-8e3d-2420dc4ca949",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "573a88e9-ac01-4402-8e3d-2420dc4ca949",
          "0449bc78-983b-4681-b062-0738de3c487b",
          "3a0ceb31-c854-449e-81a9-addc6afdbb63",
        ],
      },
    ],
  },
  towerfall: {
    freeArtId: "15920617-a06f-4302-9dfb-c85d3470c7eb",
    artworks: [
      {
        artId: "15920617-a06f-4302-9dfb-c85d3470c7eb",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "15920617-a06f-4302-9dfb-c85d3470c7eb",
          "25508f49-7256-47be-bc95-c420c7105c62",
          "7b7ad582-cc40-4d20-899e-2aaec1eddc72",
        ],
      },
      {
        artId: "4d8a1ccb-6d46-45b1-839a-fd3b7fa84b72",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["4d8a1ccb-6d46-45b1-839a-fd3b7fa84b72"],
      },
      {
        artId: "b4ff8d51-99e1-4d6f-b8b7-c98d59283400",
        category: "full-art",
        reason: "Iconic retail printing with a full-art layout.",
        printingIds: [
          "b4ff8d51-99e1-4d6f-b8b7-c98d59283400",
          "106d37fb-6703-4a32-82c4-8966054e58ae",
        ],
      },
    ],
  },
  "trust-no-one": {
    freeArtId: "70a2a18e-05c2-4a49-9236-e33b2c9819a5",
    artworks: [
      {
        artId: "70a2a18e-05c2-4a49-9236-e33b2c9819a5",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "70a2a18e-05c2-4a49-9236-e33b2c9819a5",
          "f9a81013-9c64-4e48-8d1d-cd1b41b72ee0",
          "e4eab126-18da-4bc7-bacc-60a87697410c",
        ],
      },
      {
        artId: "a0d5fd79-b00b-408d-89c5-ff8721da568c",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["a0d5fd79-b00b-408d-89c5-ff8721da568c"],
      },
      {
        artId: "959451ee-79cc-4caa-97bd-cbb3e5f1a70a",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: ["959451ee-79cc-4caa-97bd-cbb3e5f1a70a"],
      },
    ],
  },
  "unlikely-bond": {
    freeArtId: "b21f86a3-cb77-44a3-bf94-4c5e068ac2c8",
    artworks: [
      {
        artId: "b21f86a3-cb77-44a3-bf94-4c5e068ac2c8",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "b21f86a3-cb77-44a3-bf94-4c5e068ac2c8",
          "54575eba-9d21-43fe-b6df-7cd2564dd37b",
          "f0ac0866-ac8a-44cb-b576-26616b1c2aac",
        ],
      },
    ],
  },
  "we-gotta-live-together": {
    freeArtId: "63821536-cdf5-4347-812a-0bf72d727596",
    artworks: [
      {
        artId: "63821536-cdf5-4347-812a-0bf72d727596",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "63821536-cdf5-4347-812a-0bf72d727596",
          "3488c7f7-c797-4c3a-8d49-e5cdcf0e8d74",
          "1c963f25-948c-4e35-83e2-736b5ab1c899",
        ],
      },
      {
        artId: "3a3900be-bbee-4218-8b58-0e5fa445ee46",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "3a3900be-bbee-4218-8b58-0e5fa445ee46",
          "1b15e610-8f48-46f0-8708-5104134e966b",
        ],
      },
      {
        artId: "aea6c98e-6bc5-4912-b7d8-a6558fde5eaf",
        category: "alternate",
        reason: "Visible alternate illustration or treatment; Atelier access is required.",
        printingIds: [
          "aea6c98e-6bc5-4912-b7d8-a6558fde5eaf",
          "c95ba50a-07d9-4c10-a3e5-4dc5f25a30ef",
        ],
      },
    ],
  },
  "wild-in-the-streets": {
    freeArtId: "54f0308f-8fb2-4861-a414-c15ca24426c3",
    artworks: [
      {
        artId: "54f0308f-8fb2-4861-a414-c15ca24426c3",
        category: "standard",
        reason:
          "Same visible illustration and presentation; set and collector metadata are not appearance changes.",
        printingIds: [
          "54f0308f-8fb2-4861-a414-c15ca24426c3",
          "bc78db9f-337e-437e-b247-f1aa798c48d0",
          "825a3235-52e2-4349-a17a-d87700714632",
        ],
      },
    ],
  },
} as const satisfies Readonly<Record<string, CyberpunkCanonicalArtwork>>;
