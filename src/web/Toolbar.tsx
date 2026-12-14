import { useRef } from "react";
import { openGrammarHelp } from "./browser-utils.js";
import { ExportMenu, type VideoPageSize } from "./ExportMenu.js";
import type { Language, TranslationKey } from "./i18n.js";
import type { ThemeName } from "./theme.js";
import { ToolbarIcon } from "./ToolbarIcon.js";
import type { VideoSettings } from "./video-settings.js";

interface ToolbarProps {
  language: Language;
  theme: ThemeName;
  isPlaying: boolean;
  canPlay: boolean;
  canExportScore: boolean;
  canExportImage: boolean;
  exportingAudio: "wav" | "mp3" | null;
  audioExportDetails: string;
  audioLoadingText?: string;
  exportingVideo: boolean;
  videoPageSize: VideoPageSize;
  t: (key: TranslationKey) => string;
  onToggleLanguage: () => void;
  onToggleTheme: () => void;
  onToggleSettings: () => void;
  showExamples: boolean;
  onToggleExamples: () => void;
  onOpenFile: (file: File) => void;
  onSaveSource: () => void;
  onPlay: () => void;
  onStop: () => void;
  onExportSvg: () => void;
  onExportPng: () => void;
  onExportPdf: () => void;
  onExportMidi: () => void;
  onExportWav: () => void;
  onExportMp3: () => void;
  onExportVideo: (settings: VideoSettings) => void;
}

export function Toolbar({
  language,
  theme,
  isPlaying,
  canPlay,
  canExportScore,
  canExportImage,
  exportingAudio,
  audioExportDetails,
  audioLoadingText,
  exportingVideo,
  videoPageSize,
  t,
  onToggleLanguage,
  onToggleTheme,
  onToggleSettings,
  showExamples,
  onToggleExamples,
  onOpenFile,
  onSaveSource,
  onPlay,
  onStop,
  onExportSvg,
  onExportPng,
  onExportPdf,
  onExportMidi,
  onExportWav,
  onExportMp3,
  onExportVideo,
}: ToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function chooseFile() {
    const input = fileInputRef.current;
    if (!input) {
      return;
    }
    input.value = "";
    input.click();
  }

  return (
    <div className="actions">
      <button type="button" className="icon-button" onClick={onToggleLanguage} aria-label={`${t("language")}: ${language === "en" ? t("english") : t("chinese")}`} title={`${t("language")}: ${language === "en" ? t("english") : t("chinese")}`}>
        <ToolbarIcon name="language" />
      </button>
      <button type="button" className="icon-button" onClick={onToggleTheme} aria-label={`${t("theme")}: ${theme === "light" ? t("light") : t("dark")}`} title={`${t("theme")}: ${theme === "light" ? t("light") : t("dark")}`}>
        <ToolbarIcon name={theme === "light" ? "light" : "dark"} />
      </button>
      <button type="button" className="icon-button" onClick={() => openGrammarHelp(language)} aria-label={t("help")} title={t("help")}>
        <ToolbarIcon name="help" />
      </button>
      <button type="button" className="icon-button" onClick={onToggleSettings} aria-label={t("settings")} title={t("settings")}>
        <ToolbarIcon name="settings" />
      </button>
      <button type="button" className="icon-button" onClick={onToggleExamples} aria-expanded={showExamples} aria-label={t("examples")} title={t("examples")}>
        <ToolbarIcon name="examples" />
      </button>
      <button type="button" className="icon-button" onClick={chooseFile} aria-label={t("open")} title={t("open")}>
        <ToolbarIcon name="open" />
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept=".jpu,text/plain"
        hidden
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          if (file) {
            onOpenFile(file);
          }
        }}
      />
      <button type="button" className="icon-button" onClick={onSaveSource} aria-label={t("save")} title={t("save")}>
        <ToolbarIcon name="save" />
      </button>
      {isPlaying ? (
        <button type="button" className="icon-button playback-button stop-button" onClick={onStop} aria-label={t("stop")} title={t("stop")}>
          <ToolbarIcon name="stop" />
        </button>
      ) : (
        <button type="button" className="icon-button playback-button play-button" onClick={onPlay} disabled={!canPlay} aria-label={t("play")} title={t("play")}>
          <ToolbarIcon name="play" />
        </button>
      )}
      <ExportMenu
        canExportScore={canExportScore}
        canExportImage={canExportImage}
        exportingAudio={exportingAudio}
        audioExportDetails={audioExportDetails}
        audioLoadingText={audioLoadingText}
        exportingVideo={exportingVideo}
        videoPageSize={videoPageSize}
        onExportVideo={onExportVideo}
        t={t}
        onExportSvg={onExportSvg}
        onExportPng={onExportPng}
        onExportPdf={onExportPdf}
        onExportMidi={onExportMidi}
        onExportWav={onExportWav}
        onExportMp3={onExportMp3}
      />
      <a className="icon-button source-link" href="https://github.com/Yaossg/potato-jianpu" target="_blank" rel="noopener noreferrer" aria-label={t("githubSource")} title={t("githubSource")}>
        <ToolbarIcon name="github" />
      </a>
    </div>
  );
}
