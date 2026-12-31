import { sciFiAssets, sciFiGains } from "@tcg/simulator-presentation/audio/kenney";
import { registerSimulatorSoundAssets } from "@tcg/simulator-presentation/audio/sound-service";

export function registerHubworldAudio() {
  return registerSimulatorSoundAssets(
    {
      "card.destroy": sciFiAssets["card.destroy"],
      "combat.hit": sciFiAssets["combat.hit"],
      "combat.start": sciFiAssets["status.apply"],
      "combat.block": sciFiAssets["damage.prevent"],
      "effect.trigger": sciFiAssets["effect.trigger"],
      "relation.change": sciFiAssets["relation.change"],
    },
    {
      "card.destroy": sciFiGains["card.destroy"],
      "combat.hit": sciFiGains["combat.hit"],
      "combat.block": sciFiGains["damage.prevent"],
      "effect.trigger": sciFiGains["effect.trigger"],
      "relation.change": sciFiGains["relation.change"],
    },
  );
}
