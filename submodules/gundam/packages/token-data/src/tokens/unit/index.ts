import type { UnitCard } from "@tcg/gundam-types";

import { tGundam001 } from "./001-gundam.ts";
import { tGuncannon002 } from "./002-guncannon.ts";
import { tGuntank003 } from "./003-guntank.ts";
import { tLeo004 } from "./004-leo.ts";
import { tTallgeese005 } from "./005-tallgeese.ts";
import { tCharsZakuIi006 } from "./006-chars-zaku-ii.ts";
import { tZakuIi007 } from "./007-zaku-ii.ts";
import { tAileStrikeGundam008 } from "./008-aile-strike-gundam.ts";
import { tLauncherStrikeGundam009 } from "./009-launcher-strike-gundam.ts";
import { tSwordStrikeGundam010 } from "./010-sword-strike-gundam.ts";
import { tFatum00011 } from "./011-fatum-00.ts";
import { tDaughtress012 } from "./012-daughtress.ts";
import { tHyGogg013 } from "./013-hy-gogg.ts";
import { tAdBalloon014 } from "./014-ad-balloon.ts";
import { tCgsMobileWorker015 } from "./015-cgs-mobile-worker.ts";
import { tGrazeCustom016 } from "./016-graze-custom.ts";
import { tGundamBarbatos4thForm017 } from "./017-gundam-barbatos-4th-form.ts";
import { tGundnode026 } from "./026-gundnode.ts";

import { tGoohn028, st11Goohn028 } from "./028-goohn.ts";
import { tBitFunnel029, st13BitFunnel029 } from "./029-bit-funnel.ts";
import { tGozzo030, gd06Gozzo030 } from "./030-gozzo.ts";
import { tTurnXArms031, gd06TurnXArms031 } from "./031-turn-x-arms.ts";
import { tTurnXLegs032, gd06TurnXLegs032 } from "./032-turn-x-legs.ts";
import { tSazabi033, gd06Sazabi033 } from "./033-sazabi.ts";
import { tNuGundam034, gd06NuGundam034 } from "./034-nu-gundam.ts";
import { tGundamCalibarn035, gd06GundamCalibarn035 } from "./035-gundam-calibarn.ts";
import {
  tGundamAerialRebuild036,
  gd06GundamAerialRebuild036,
} from "./036-gundam-aerial-rebuild.ts";

export {
  tGundam001,
  tGuncannon002,
  tGuntank003,
  tLeo004,
  tTallgeese005,
  tCharsZakuIi006,
  tZakuIi007,
  tAileStrikeGundam008,
  tLauncherStrikeGundam009,
  tSwordStrikeGundam010,
  tFatum00011,
  tDaughtress012,
  tHyGogg013,
  tAdBalloon014,
  tCgsMobileWorker015,
  tGrazeCustom016,
  tGundamBarbatos4thForm017,
  tGundnode026,
  tGoohn028,
  st11Goohn028,
  tBitFunnel029,
  st13BitFunnel029,
  tGozzo030,
  gd06Gozzo030,
  tTurnXArms031,
  gd06TurnXArms031,
  tTurnXLegs032,
  gd06TurnXLegs032,
  tSazabi033,
  gd06Sazabi033,
  tNuGundam034,
  gd06NuGundam034,
  tGundamCalibarn035,
  gd06GundamCalibarn035,
  tGundamAerialRebuild036,
  gd06GundamAerialRebuild036,
};

export const TOKEN_PRINTINGS: Readonly<Partial<Record<string, UnitCard>>> = {
  [tGundam001.cardNumber]: tGundam001,
  [tGuncannon002.cardNumber]: tGuncannon002,
  [tGuntank003.cardNumber]: tGuntank003,
  [tLeo004.cardNumber]: tLeo004,
  [tTallgeese005.cardNumber]: tTallgeese005,
  [tCharsZakuIi006.cardNumber]: tCharsZakuIi006,
  [tZakuIi007.cardNumber]: tZakuIi007,
  [tAileStrikeGundam008.cardNumber]: tAileStrikeGundam008,
  [tLauncherStrikeGundam009.cardNumber]: tLauncherStrikeGundam009,
  [tSwordStrikeGundam010.cardNumber]: tSwordStrikeGundam010,
  [tFatum00011.cardNumber]: tFatum00011,
  [tDaughtress012.cardNumber]: tDaughtress012,
  [tHyGogg013.cardNumber]: tHyGogg013,
  [tAdBalloon014.cardNumber]: tAdBalloon014,
  [tCgsMobileWorker015.cardNumber]: tCgsMobileWorker015,
  [tGrazeCustom016.cardNumber]: tGrazeCustom016,
  [tGundamBarbatos4thForm017.cardNumber]: tGundamBarbatos4thForm017,
  [tGundnode026.cardNumber]: tGundnode026,
  [tGoohn028.cardNumber]: tGoohn028,
  [tBitFunnel029.cardNumber]: tBitFunnel029,
  [tGozzo030.cardNumber]: tGozzo030,
  [tTurnXArms031.cardNumber]: tTurnXArms031,
  [tTurnXLegs032.cardNumber]: tTurnXLegs032,
  [tSazabi033.cardNumber]: tSazabi033,
  [tNuGundam034.cardNumber]: tNuGundam034,
  [tGundamCalibarn035.cardNumber]: tGundamCalibarn035,
  [tGundamAerialRebuild036.cardNumber]: tGundamAerialRebuild036,
};
