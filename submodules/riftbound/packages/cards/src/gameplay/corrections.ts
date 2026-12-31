import type { GameplayCard } from "@tcg/riftbound-types";

/** Authored corrections to gallery metadata, verified against official printed cards.
 * Keep the generated reference intact so disagreements remain auditable.
 */
export const gameplayMetadataCorrections: Readonly<
  Record<
    string,
    Partial<Pick<GameplayCard, "tags" | "kind" | "domains" | "cost">> & {
      /** Null removes an incorrectly imported unit Might statistic. */
      might?: number | null;
      sourceUrl: string;
      reason: string;
    }
  >
> = {
  "ven-086-166": {
    tags: ["Gangplank", "Bilgewater", "Pirate"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/news_live/2ab2cc334e066b7c395c9dd2b8e0e57f1f25ca84-1848x1063.jpg",
    reason: "The official errata image includes the Bilgewater and Pirate tags.",
  },
  "ven-181-166": {
    tags: ["Gangplank", "Bilgewater", "Pirate"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/news_live/2ab2cc334e066b7c395c9dd2b8e0e57f1f25ca84-1848x1063.jpg",
    reason: "The official errata image includes the Bilgewater and Pirate tags.",
  },
  "rad-069-167": {
    kind: "gear",
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/5e0646270d27f9fa78f4c3a637695e5cdeb8ee67-744x1039.png",
    reason: "The official printed card is gear, rather than the imported spell type.",
  },
  "rad-018-167": {
    tags: ["Noxus"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/9ddc2759cf8b039bc1ee77e32326c5475cc001e8-744x1039.png",
    reason: "The printed Noxus tag is missing from imported metadata.",
  },
  "rad-020a-167": {
    tags: ["Mordekaiser", "Noxus", "Spirit"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/30e0267246c161d62eebb264cd6f1c07228ae749-744x1039.png?accountingTag=RB",
    reason: "The printed Spirit tag is missing from the imported champion unit.",
  },
  "rad-020-167": {
    tags: ["Mordekaiser", "Noxus", "Spirit"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/66db9510de566ac43157ecdcc96f33b5f553a38d-744x1039.png?accountingTag=RB",
    reason: "The printed Spirit tag is missing from the imported champion unit.",
  },

  "rad-019-167": {
    tags: ["Freljord"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/922ef5a266378fa8ebd7e75bf83435bacd1a75d8-744x1039.png",
    reason: "The printed Freljord tag is missing from the imported unit.",
  },
  "rad-033-167": {
    kind: "spell",
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/b025756992e22af480902e13b01e25acbc747221-744x1039.png",
    reason: "The printed card is a spell rather than gear.",
  },
  "rad-026-167": {
    domains: ["calm"],
    tags: ["Freljord"],
    cost: { energy: 2, power: 0, domains: ["calm"] },
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/8d8688f43e219f7f4b5f5fd17cff204dcebc3bdc-744x1039.png",
    reason: "The printed unit is Calm with the Freljord tag, rather than neutral and untagged.",
  },
  "rad-156-167": {
    domains: ["order"],
    tags: ["Jarvan IV"],
    cost: { energy: 2, power: 1, domains: [] },
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/315b0f7901a83df38b9765f12b1edfdc7de566a3-744x1040.png",
    reason:
      "The printed signature gear has only Order and Jarvan IV, with a universal Power cost and no Device tag.",
  },
  "rad-154-167": {
    domains: ["chaos"],
    cost: { energy: 2, power: 0, domains: ["chaos"] },
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/c34881b6fe2e63f6345845fe95cfe72eb9d4878c-744x1040.png",
    reason: "The printed signature spell has only the Chaos domain, not Body/Chaos.",
  },
  "rad-150-167": {
    might: null,
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/04aaded01b23641e496e39f51882ccfe89715492-744x1040.png",
    reason:
      "The printed +3 is a Might Bonus for Equipment, not the unit Might copied into imported metadata.",
  },
  "rad-146-167": {
    tags: ["Orianna"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/4b11f36bd5ce2b08677959664cda3906a04d234c-744x1040.png",
    reason: "The printed signature gear has only the Orianna tag, not Device.",
  },
  "rad-169-167": {
    tags: ["Ziggs"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/6d18e53ec0d84e5e44294c906321ebac737166b2-744x1039.png",
    reason: "The printed legend has only the Ziggs tag, not Yordle.",
  },
  "rad-141-167": {
    tags: ["Ziggs"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/69899f4d5e05ff0a060b9f38894cd77f9e17d195-744x1039.png",
    reason: "The printed legend has only the Ziggs tag, not Yordle.",
  },
  "rad-136-167": {
    kind: "gear",
    tags: [],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/4f477ccc474cb16e4e9d681b388f0673f77fae5b-744x1039.png",
    reason: "The printed card is gear with no tags, not a Device unit.",
  },
  "rad-137-167": {
    tags: ["Mordekaiser", "Noxus", "Spirit"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/43068166258356908b364566abcfc57123e96caa-744x1039.png",
    reason: "The printed Spirit tag is missing.",
  },
  "rad-137a-167": {
    tags: ["Mordekaiser", "Noxus", "Spirit"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/566ec78530cf839148ca0bfb6e7cd7015bcc79fa-744x1039.png",
    reason: "The printed Spirit tag is missing.",
  },
  "rad-134-167": {
    domains: ["order"],
    cost: { energy: 7, power: 1, domains: ["order"] },
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/0c307d5f4785efc4f0a4c8e486b53735f8cf04aa-744x1039.png",
    reason: "The printed Order domain and Power cost domain are missing.",
  },
  "rad-129-167": {
    tags: ["Noxus", "Trifarian"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/914ced10400826a878ed5cf7294207a4e7b542b1-744x1039.png",
    reason: "The printed Noxus and Trifarian tags are missing.",
  },
  "rad-130-167": {
    kind: "unit",
    tags: ["Demacia"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/eb04c39763de8fb8e56153d1f0e4f799e15dced9-744x1039.png",
    reason: "The printed card is a Demacia unit, not a spell.",
  },
  "rad-131-167": {
    kind: "unit",
    tags: ["Demacia"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/127c2700ee4e2557dfd463ed84c45f4600ad9723-744x1039.png",
    reason: "The printed card is a Demacia unit, not a spell.",
  },
  "rad-125-167": {
    tags: ["The Void"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/4f49bf38f0d3abb71e148783ebec97f446db8166-744x1039.png",
    reason: "The printed The Void tag is missing.",
  },
  "rad-126-167": {
    tags: ["Shadow Isles", "Spirit"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/6d8500ac7efc5382985f566212d88ac8f41c135d-744x1039.png",
    reason: "The printed Shadow Isles tag is missing.",
  },
  "rad-128-167": {
    tags: ["Demacia"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/efa8d58e65b1b1f804d37bb51bb67ea52e0b3205-744x1039.png",
    reason: "The printed Demacia tag is missing.",
  },
  "rad-121-167": {
    domains: ["order"],
    cost: { energy: 3, power: 0, domains: ["order"] },
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/1f246286c658d44dc4e7d51c158b2f822da39825-744x1039.png",
    reason: "The printed domain is Order.",
  },
  "rad-122-167": {
    tags: ["Zaun"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/3413fc46086d559c2a60657e4729f22475bbdec0-744x1039.png",
    reason: "The printed Zaun tag is missing.",
  },
  "rad-123-167": {
    domains: ["order"],
    cost: { energy: 2, power: 1, domains: ["order"] },
    tags: ["Equipment"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/97618bc30e9b65a2e5223e6f94db58d7098d30a6-744x1039.png",
    reason: "Official image restores Order and Equipment.",
  },
  "rad-124-167": {
    kind: "spell",
    domains: ["order"],
    cost: { energy: 3, power: 1, domains: ["order"] },
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/751629a34ee6ba6476ce2f0a821b9f84b5562acd-744x1039.png",
    reason: "The printed card is an Order spell, not a Body gear.",
  },
  "rad-118-167": {
    tags: ["Shurima"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/a168856002994f7ac67150d991e65152e6434ab6-744x1039.png",
    reason: "The printed Shurima tag is missing.",
  },
  "rad-119-167": {
    tags: ["Demacia", "Dog"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/cefd575150527670879748a7212f80a1f4c1c4fc-744x1039.png",
    reason: "The printed Demacia and Dog tags are missing.",
  },
  "rad-120-167": {
    kind: "unit",
    tags: ["Piltover"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/ee50fbf5e902e7109a3d54b417edc440b5a37198-744x1039.png",
    reason: "The printed card is a Piltover unit, not a Device gear.",
  },
  "rad-114-167": {
    tags: ["Riven", "Noxus"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/59c080321a697164c9eeb6f0ad297ff0d0b85808-744x1039.png",
    reason: "The printed Noxus tag is missing.",
  },
  "rad-114a-167": {
    tags: ["Riven", "Noxus"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/91c0933495342ab5c1a86c8809316f736feb0629-744x1039.png",
    reason: "The printed Noxus tag is missing.",
  },
  "rad-115-167": {
    tags: ["Bilgewater"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/60cf9dbb9345d44f0a9a78b60d5fb71411b50d69-744x1039.png",
    reason: "The printed Bilgewater tag is missing.",
  },
  "rad-116-167": {
    tags: [],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/0e80322dac6065e3ee726f5f9a2650a88195a44c-744x1039.png",
    reason: "The printed card has no Device tag.",
  },
  "rad-113-167": {
    tags: ["Bilgewater", "Dragon"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/e805eba9add03fd3e1b1601b15c12a46fd403282-744x1039.png",
    reason: "The printed Bilgewater and Dragon tags are missing.",
  },
  "rad-111-167": {
    tags: [],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/cb2a419b61b6f1e6d138c3c3b07b393a4037237b-744x1039.png",
    reason: "The printed card has no tags.",
  },
  "rad-112-167": {
    tags: ["Ziggs", "Zaun", "Yordle"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/f0c1f1f3b69b31a69f9637ece841b5ee1029cdd3-744x1039.png",
    reason: "The printed tags are Ziggs, Zaun, and Yordle.",
  },
  "rad-112a-167": {
    tags: ["Ziggs", "Zaun", "Yordle"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/080e606b0ae3ac048e3d4e90451ac84767cb2864-744x1039.png",
    reason: "The printed tags are Ziggs, Zaun, and Yordle.",
  },
  "rad-sp3-005": {
    tags: ["Evelynn", "Demon"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/f79b82a0a56c2e4af641beb84762abcd6b058195-744x1039.png",
    reason: "The printed Demon tag is missing.",
  },
  "rad-108-167": {
    kind: "gear",
    tags: [],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/120762e23a599ee14d3f88856fcf707154338fb0-744x1039.png",
    reason: "The printed card is Gear and has no tags.",
  },
  "rad-109-167": {
    tags: ["Evelynn", "Demon"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/8c17158e6153eddb4b56abd8a09cbbd20600b049-744x1039.png",
    reason: "The printed Demon tag is missing.",
  },
  "rad-109a-167": {
    tags: ["Evelynn", "Demon"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/fc73c433c11c858f936a0ee4acf19dd5861d1fee-744x1039.png",
    reason: "The printed Demon tag is missing.",
  },
  "rad-105-167": {
    tags: ["Piltover"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/b7ff5684309bcd346e6b3534e0d1f38ec1a38726-744x1039.png",
    reason: "The printed Piltover tag is missing.",
  },
  "rad-106-167": {
    tags: [],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/e7dcc9ad059b471373f0093453a0ca7537d6aa0f-744x1039.png",
    reason: "The printed card has no Device tag.",
  },
  "rad-107-167": {
    tags: ["Shadow Isles", "Demon"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/d112a706fe957e5cea58ea1e4366ac02e3ba292b-744x1039.png",
    reason: "The printed Shadow Isles and Demon tags are missing.",
  },
  "rad-101-167": {
    kind: "spell",
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/f724f95257abeacee82c774eff64973b56035357-744x1039.png",
    reason: "The printed card is a spell, not a gear.",
  },
  "rad-103-167": {
    tags: ["Zaun"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/756827744317003e4992163ff9bf1dc991682de8-744x1039.png",
    reason: "The printed Zaun tag is missing.",
  },
  "rad-104-167": {
    domains: ["chaos"],
    cost: { energy: 5, power: 1, domains: ["chaos"] },
    tags: ["Shadow Isles", "Cat"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/fc61b244fb3ed01d61617c3c2633a71424604130-744x1039.png",
    reason: "Official image restores the Chaos domain and Shadow Isles/Cat tags.",
  },

  "rad-097-167": {
    kind: "unit",
    tags: ["Bilgewater"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/e666029dcebc507cc80435eee17db435305d1361-744x1039.png",
    reason: "The printed card is a Bilgewater unit, not a spell.",
  },
  "rad-099-167": {
    tags: ["Bilgewater", "Demon"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/20e2752ddf0af274d26a3c25c737ccea2c353e39-744x1039.png",
    reason: "The printed Bilgewater and Demon tags are missing from imported metadata.",
  },
  "rad-093-167": {
    tags: ["Bandle City", "Yordle"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/79ec89753be773e7ea93b2116ea29d21c81fcef9-744x1039.png",
    reason: "The printed tags are Bandle City and Yordle.",
  },
  "rad-094-167": {
    tags: ["Zaun"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/f2590617229f3efc078aa2429f65b85101303200-744x1039.png",
    reason: "The printed tags are missing from imported metadata.",
  },
  "rad-095-167": {
    tags: ["Shadow Isles", "Demon"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/aea67209470e47ec876a11ae9b3eacda00df7be1-744x1039.png",
    reason: "The printed tags are missing from imported metadata.",
  },

  "rad-092-167": {
    tags: ["Mount Targon", "Dragon"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/ad1793554440d8d5017eadc565ca6c787a969de1-744x1039.png",
    reason: "The printed Mount Targon tag is missing from imported metadata.",
  },
  "rad-090-167": {
    tags: ["Evelynn", "Demon"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/26b83de26622fb5163d2fe321ff29e2bf16ac027-744x1039.png",
    reason: "The printed Demon tag is missing from imported metadata.",
  },
  "rad-090a-167": {
    tags: ["Evelynn", "Demon"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/5947488a0f6aa65e69f0612edce1f4b298a04260-744x1039.png",
    reason: "The printed Demon tag is missing from imported metadata.",
  },

  "rad-088-167": {
    tags: ["Freljord"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/91c4670531d7773cae9e7b4bfd5ac4e259602162-744x1039.png",
    reason: "The printed Freljord tag is missing from imported metadata.",
  },
  "rad-089-167": {
    tags: [],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/7d027f4e30df4f7141799709f9fb785835adefed-744x1039.png",
    reason: "The printed card has no Device tag.",
  },
  "rad-087-167": {
    kind: "gear",
    tags: [],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/dba5c879aae5c614198eb8408e0104a1b0618102-744x1039.png",
    reason: "The printed card is gear with no tags, not an imported unit/Device.",
  },
  "rad-083-167": {
    tags: ["Mount Targon"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/bff85727b58017cbd3921fd73e9b363f5a0205e4-744x1039.png",
    reason: "The printed Mount Targon tag is missing from imported metadata.",
  },
  "rad-080-167": {
    tags: ["Shurima"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/775ccea752fb404be2433c4b870c7877e2445a8c-744x1039.png",
    reason: "The printed Shurima tag is missing from imported metadata.",
  },
  "rad-081-167": {
    tags: ["Freljord"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/1799cd4c46fcf0243b4022de2d427b15e67a15ad-744x1039.png",
    reason: "The printed card has the Freljord tag.",
  },
  "rad-075-167": {
    tags: ["Demacia", "Elite", "Bird"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/694a362579d3f2e9805cac0da4814ea911423033-744x1039.png",
    reason: "The printed tags are missing from imported metadata.",
  },
  "rad-076-167": {
    tags: ["Mount Targon"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/c04963c90ab2b338883c980ac947b8c9d80a7427-744x1039.png",
    reason: "The printed tags are missing from imported metadata.",
  },
  "rad-077-167": {
    tags: ["Freljord", "Spirit"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/531b923f3437f497b858bf186b46b4ac88460da6-744x1039.png",
    reason: "The printed tags are missing from imported metadata.",
  },
  "rad-078-167": {
    tags: ["Noxus"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/c479f2fda00506e71a57ac4e8cc297f7f3110a54-744x1039.png",
    reason: "The printed tags are missing from imported metadata.",
  },
  "rad-071-167": {
    domains: ["body"],
    cost: { energy: 1, power: 0, domains: ["body"] },
    tags: ["Equipment"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/9d518a6db3ae174096b09cf80cece2997f685ede-744x1039.png",
    reason: "Correct imported metadata to match the official printed card.",
  },
  "rad-072-167": {
    kind: "unit",
    tags: ["Bandle City", "Yordle"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/6db2839d8702b15ab62413028c0321c75e87801c-744x1039.png",
    reason: "Correct imported metadata to match the official printed card.",
  },
  "rad-073-167": {
    tags: [],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/374248eb65ca1e90a434652073dbbd3a12a11eda-744x1039.png",
    reason: "The printed tags differ from the gallery.",
  },
  "rad-074-167": {
    tags: ["Freljord"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/778e70b353d7f28eae9b54b1a37af3853238ba04-744x1039.png",
    reason: "Correct imported metadata to match the official printed card.",
  },
  "rad-067-167": {
    tags: ["Shurima"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/b846d604eee450a4ab8f457f2738b0596e7b361e-744x1039.png",
    reason: "The printed tag is Shurima.",
  },
  "rad-066-167": {
    tags: ["Freljord", "Spirit"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/7a1f527e5910fbc18f7cb3cddf2aa59b483393f4-744x1039.png",
    reason: "The printed Freljord and Spirit tags are missing from imported metadata.",
  },
  "rad-064-167": {
    kind: "gear",
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/6a028fc372c14dda73864aba3d3e84063f6da98d-744x1039.png",
    reason: "The printed card is gear, not the imported spell type.",
  },
  "rad-062-167": {
    tags: [],
    domains: ["mind"],
    cost: { energy: 5, power: 1, domains: ["mind"] },
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/51f589e5ed0f7316b6cb64ebc93c4ef3e75b7f46-744x1039.png",
    reason: "The printed card is Mind gear with no tags, not Calm/Device.",
  },
  "rad-060-167": {
    tags: ["Ionia", "Dragon"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/b7cd2e475834863bf4e66994118a835ba4377d16-744x1039.png",
    reason: "The printed Ionia tag is missing from imported metadata.",
  },
  "rad-056-167": {
    kind: "spell",
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/ecbb970f955b8e12369921f30ad08cab04e59a3f-744x1039.png",
    reason: "Correct imported metadata to match the official printed card.",
  },
  "rad-057-167": {
    tags: ["Piltover", "Mech"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/9558ced7593f5a26911eb6e1393aae3289842e20-744x1039.png",
    reason: "Correct imported metadata to match the official printed card.",
  },
  "rad-058-167": {
    tags: ["Bilgewater"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/4e3c24c1c315656772d0bfd8d100bc7893e94994-744x1039.png",
    reason: "Correct imported metadata to match the official printed card.",
  },
  "rad-059-167": {
    kind: "spell",
    domains: ["mind"],
    cost: { energy: 9, power: 1, domains: ["mind"] },
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/bea8e402f99b0afb5af1b19c0ee8ea34052e736f-744x1039.png",
    reason: "Correct imported metadata to match the official printed card.",
  },
  "rad-052-167": {
    tags: [],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/d5cc2f85febe2260e51b88bddfeab6ce700c85dd-744x1039.png",
    reason: "Correct imported tags to match the official printed card.",
  },
  "rad-053-167": {
    tags: ["Freljord", "Bird"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/5973b5036060f29e24f8778949bf6f01f360c0a4-744x1039.png",
    reason: "Correct imported tags to match the official printed card.",
  },
  "rad-054-167": {
    tags: ["Bandle City", "Yordle"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/78106b7cea441b13d108e532adc5ce063f448165-744x1039.png",
    reason: "Correct imported tags to match the official printed card.",
  },
  "rad-055-167": {
    tags: ["Piltover", "Mech"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/5d4c22ef863e041887a00d34b2dae1f3ce658326-744x1039.png",
    reason: "The printed Piltover and Mech tags are missing from imported metadata.",
  },
  "rad-050-167": {
    tags: ["Shurima"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/72828b0fe019b2e03069510f781dfa8f5759ac12-744x1039.png",
    reason: "The printed Shurima tag is missing from imported metadata.",
  },
  "rad-049-167": {
    domains: ["mind"],
    tags: ["Zaun"],
    cost: { energy: 4, power: 0, domains: ["mind"] },
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/c8f6b4191874f23b522566f8ebeeb6e5ee18eb7f-744x1039.png",
    reason: "The printed Mind identity and Zaun tag are missing from imported metadata.",
  },
  "rad-047-167": {
    domains: ["mind"],
    cost: { energy: 3, power: 0, domains: ["mind"] },
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/75a3d8fbfd8caeabfd5be38513a6624c61f5230f-744x1039.png",
    reason: "The printed card has Mind identity, not the imported domainless identity.",
  },
  "rad-043-167": {
    tags: ["Riven", "Noxus"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/0c9ac0da1c144f46a1e0c5423f51f9b8f6ba295b-744x1039.png",
    reason: "The printed Noxus tag is missing from gallery metadata.",
  },
  "rad-043a-167": {
    tags: ["Riven", "Noxus"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/9870e0f591e2ca04bea2274209e8df3d4435213b-744x1039.png",
    reason: "The printed Noxus tag is missing from gallery metadata.",
  },
  "rad-046-167": {
    kind: "gear",
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/df1c12e65cc3c63c96fb6c96b2071795f37f30a6-744x1039.png",
    reason: "The printed card is gear, not the imported spell type.",
  },
  "rad-044-167": {
    kind: "gear",
    tags: [],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/0a625c22d828c83302132b0465dceb3ab11a08bc-744x1039.png",
    reason: "The printed card is gear with no Device tag, unlike imported unit/Device metadata.",
  },
  "rad-041-167": {
    domains: ["calm"],
    cost: { energy: 1, power: 2, domains: ["calm"] },
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/b9c1b9441e42639805b715466938ccd26b89892d-744x1039.png",
    reason: "The printed card and its Power requirements are Calm, not domainless.",
  },
  "rad-040-167": {
    tags: ["Shadow Isles", "Spirit"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/0a5f9ab3216462356f6ddf8f172284dca6be21e9-744x1039.png",
    reason: "The printed Shadow Isles/Spirit tags are absent from gallery metadata.",
  },
  "rad-039-167": {
    kind: "gear",
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/d2e562a1b69a42ebd9c8f95a9420750f45aca5dc-744x1039.png",
    reason: "The official printed card is gear, not the imported unit type.",
  },
  "rad-037-167": {
    tags: ["Piltover"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/5081f81341bb02dfd26c970c09651fcf64a18a04-744x1039.png",
    reason: "The printed Piltover tag is missing from gallery metadata.",
  },
  "rad-035-167": {
    kind: "gear",
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/66d4436ef5d7a7a81c60ee9b1b3ebae06162b7d2-744x1039.png",
    reason: "The official printed card is gear, not the imported unit type.",
  },
  "rad-036-167": {
    tags: ["Freljord", "Bird"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/fc59661dfc70a1fdb393d795c90779a2b5661609-744x1039.png",
    reason: "The printed Freljord/Bird tags are absent from gallery metadata.",
  },
  "rad-031-167": {
    tags: ["Bilgewater", "Sentinel"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/8513fbe02a37f957b2a98bcee5badfdc56f41e82-744x1039.png",
    reason: "The printed Bilgewater/Sentinel tags are absent from gallery metadata.",
  },
  "rad-027-167": {
    tags: ["Ixtal", "Bird"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/73fde9189b222313dcf8c2abe79b38082c76961e-744x1039.png",
    reason: "The printed Ixtal and Bird tags are missing from imported metadata.",
  },
  "rad-024-167": {
    tags: [],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/5b819cc232389f3ef1438350d68c7801e181961c-744x1039.png",
    reason: "The printed card has no Device tag.",
  },
  "rad-030-167": {
    tags: ["Shurima"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/776973101613a15a7d0a2fc90587d19098ecc894-744x1039.png",
    reason: "The printed Shurima tag is missing from gallery metadata.",
  },
  "rad-025-167": {
    kind: "spell",
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/120b20ee26d221cea31f510090cef037e74c023f-744x1039.png",
    reason: "The official printed card is a spell, not the imported unit type.",
  },
  "rad-022-167": {
    domains: ["fury"],
    cost: { energy: 4, power: 1, domains: ["fury"] },
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/a05ff95e5bb933664e09656973c72f4d39d8e701-744x1039.png",
    reason: "The official printed card is Fury, not domainless as imported.",
  },
  "rad-023-167": {
    tags: ["Ziggs", "Zaun", "Yordle"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/9df0d347bcfc0593cb724258ee07a1208c620848-744x1039.png",
    reason: "The printed card has Ziggs/Zaun/Yordle tags, not the imported Bandle City/Ziggs tags.",
  },
  "rad-023a-167": {
    tags: ["Ziggs", "Zaun", "Yordle"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/2a3e03a41522fde7f458fae1fdb72c6224cf4202-744x1039.png",
    reason: "The printed card has Ziggs/Zaun/Yordle tags, not the imported Bandle City/Ziggs tags.",
  },
  "rad-001-167": {
    tags: ["Bandle City", "Yordle"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/3dca5e04ff8dff983993f87d5a82a7fd56d7bc9c-744x1039.png",
    reason: "The printed tags include Bandle City and Yordle.",
  },
  "rad-017-167": {
    tags: [],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/0cd07e77e69a53b78486b07dd7610183c953d581-744x1039.png",
    reason: "The printed card has no Device tag.",
  },
  "rad-007-167": {
    kind: "spell",
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/09c0fc35d8f4b72f58a95d1745b99c4133d02513-744x1039.png",
    reason:
      "The official printed image is a spell, not the gear type supplied by gallery metadata.",
  },
  "rad-002-167": {
    tags: [],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/1e2a4e0a8cf533c82e9c3f4d507dd7eb63ece943-744x1039.png",
    reason: "The official printed image has no Device tag; gallery metadata adds one.",
  },
  "rad-014-167": {
    tags: ["Bilgewater"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/02ef2a5c93cf60048bb932a709d3a5b17b93bb1d-744x1039.png",
    reason: "The official printed image includes Bilgewater, omitted by gallery metadata.",
  },
  "ogn-235-298": {
    tags: ["Karma", "Ionia"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/aca8664b334f2fa40cc7bae2811dd4e1b4f06388-744x1039.png",
    reason:
      "The official card image prints Karma / Ionia; gallery JSON incorrectly lists Vi / Ionia.",
  },
  "rad-003-167": {
    tags: ["Bilgewater"],
    domains: ["fury"],
    cost: { energy: 3, power: 0, domains: ["fury"] },
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/b660759a6bcb9c7ca41ea969cf11463259e284c9-744x1039.png",
    reason:
      "The official printed image supplies these traits; gallery metadata disagrees or omits them.",
  },
  "rad-005-167": {
    tags: ["Shadow Isles", "Spirit"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/5453008d27b3bb4f00941cb5a0d9ca52e4eb0245-744x1039.png",
    reason:
      "The official printed image supplies these traits; gallery metadata disagrees or omits them.",
  },
  "rad-006-167": {
    domains: ["fury"],
    cost: { energy: 4, power: 1, domains: ["fury"] },
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/e646f9850571e20eca22e07af5d4dd68813fdd19-744x1039.png",
    reason:
      "The official printed image supplies these traits; gallery metadata disagrees or omits them.",
  },
  "rad-008-167": {
    tags: ["Demacia", "Yordle"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/3adae96f4731752074cf2145507a175dee800411-744x1039.png",
    reason:
      "The official printed image supplies these traits; gallery metadata disagrees or omits them.",
  },
  "rad-009-167": {
    tags: ["Bandle City", "Yordle", "Mech"],
    domains: ["fury"],
    cost: { energy: 6, power: 1, domains: ["fury"] },
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/5be775464c8b897501317c6d32fd60c8b962b5c2-744x1039.png",
    reason:
      "The official printed image supplies these traits; gallery metadata disagrees or omits them.",
  },
  "rad-012-167": {
    kind: "gear",
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/11e2ddea70ec4dd8e562681a1ab1dfbc2b2dca0f-744x1039.png",
    reason: "The card face identifies this as Gear. The gallery still lists it as a Unit.",
  },
  "rad-011-167": {
    tags: ["Piltover", "Mech"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/e95470d5c2fbc9f7f8ab0b1c19f32fd704918c83-744x1039.png",
    reason: "The official printed image includes Piltover and Mech, omitted by gallery metadata.",
  },
  "rad-016-167": {
    kind: "unit",
    tags: ["Shurima"],
    sourceUrl:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/59e551045ca75d932ff76c4820d873d4a2cde9e8-744x1039.png",
    reason: "The printed card is a Unit with the Shurima tag.",
  },
};
