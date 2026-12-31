import { m } from "../../i18n/messages";
import { type ReactNode } from "react";
import { Modal, Tabs } from "@mantine/core";
import { ChevronLeft, Monitor, Settings, Volume2 } from "lucide-react";
import { AnimationSpeedControl, useSimulatorSettings } from "../../simulator/settings";
import { SimulatorVolumeControl } from "../../simulator/participant-actions/SimulatorParticipantActions";
import { useRiftboundPresentation, setRiftboundCardLocale } from "./card-localization";

export function RiftboundSettings({
  theme,
  onThemeChange,
  gameSettings,
  onClose,
  onBack,
}: {
  theme: string;
  onThemeChange: (value: string) => void;
  gameSettings?: ReactNode;
  onClose: () => void;
  onBack: () => void;
}) {
  const { locale, preference, matchLanguage } = useRiftboundPresentation();
  const { settings, setSoundVolume } = useSimulatorSettings();
  return (
    <Modal
      opened
      onClose={onClose}
      centered
      size={600}
      title={m.settings()}
      closeButtonProps={{ "aria-label": m.close_settings() }}
      classNames={{
        content: "riftbound-menu-dialog riftbound-settings-dialog",
        header: "riftbound-menu-heading",
        title: "riftbound-menu-title",
        body: "riftbound-menu-body",
      }}
      overlayProps={{ backgroundOpacity: 0.55, blur: 1 }}
    >
      <button className="riftbound-settings-back" onClick={onBack}>
        <ChevronLeft size={16} />
        {m.match_menu()}
      </button>
      <Tabs defaultValue="general" className="riftbound-settings-tabs">
        <Tabs.List aria-label={m.settings_sections()} grow>
          <Tabs.Tab value="general" leftSection={<Settings size={19} />}>
            {m.general()}
          </Tabs.Tab>
          <Tabs.Tab value="display" leftSection={<Monitor size={19} />}>
            {m.display()}
          </Tabs.Tab>
          <Tabs.Tab value="audio" leftSection={<Volume2 size={19} />}>
            {m.audio()}
          </Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="general">
          <section className="riftbound-setting-section">
            <h3>{m.language()}</h3>
            <label className="riftbound-setting-row">
              <span>{m.card_language()}</span>
              <span>
                <select
                  aria-label={m.card_language()}
                  value={matchLanguage ? locale : preference}
                  disabled={!!matchLanguage}
                  onChange={(event) => setRiftboundCardLocale(event.currentTarget.value)}
                >
                  <option value="">{m.use_account_preference()}</option>
                  <option value="en-US">{m.english()}</option>
                  <option value="pt-BR">{m.portugu_s_brasil()}</option>
                </select>
                <small>
                  {matchLanguage ? m.demo_link() : m.current()}:{" "}
                  {locale === "pt-BR" ? m.portugu_s_brasil() : m.english()}
                </small>
              </span>
            </label>
          </section>
          {gameSettings && (
            <section className="riftbound-setting-section">
              <h3>{m.gameplay()}</h3>
              {gameSettings}
            </section>
          )}
          <a className="riftbound-account-link" href="/dashboard/settings">
            {m.account_settings()}
          </a>
        </Tabs.Panel>
        <Tabs.Panel value="display">
          <section className="riftbound-setting-section">
            <label className="riftbound-setting-row">
              <span>{m.board_controls_theme()}</span>
              <select value={theme} onChange={(event) => onThemeChange(event.currentTarget.value)}>
                <option value="walnut">{m.walnut_and_brass()}</option>
                <option value="crystal">{m.rune_stone_and_crystal()}</option>
                <option value="runeforge">{m.runeforged_brass()}</option>
              </select>
            </label>
          </section>
          <section className="riftbound-setting-section">
            <h3>{m.motion()}</h3>
            <AnimationSpeedControl
              label={m.animation_speed()}
              description={m.animation_speed_help()}
              optionLabels={{ off: m.off(), fast: m.fast(), normal: m.normal(), slow: m.slow() }}
            />
          </section>
        </Tabs.Panel>
        <Tabs.Panel value="audio">
          <section className="riftbound-setting-section">
            <h3>{m.sound()}</h3>
            <SimulatorVolumeControl
              label={m.sound_effects_volume()}
              value={settings.soundVolume}
              onChange={setSoundVolume}
            />
          </section>
        </Tabs.Panel>
      </Tabs>
      <footer className="riftbound-settings-footer">
        <span>{m.changes_save_automatically()}</span>
        <button className="riftbound-settings-done" onClick={onClose}>
          {m.done()}
        </button>
      </footer>
    </Modal>
  );
}
