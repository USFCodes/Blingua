"use client";

import { useState } from "react";
import {
  LuBatteryFull,
  LuChevronLeft,
  LuCircle,
  LuLock,
  LuMaximize2,
  LuMinimize2,
  LuMonitor,
  LuSmartphone,
  LuSquare,
  LuTablet,
  LuWifi,
} from "react-icons/lu";
import '../../app/styles/emulator.css';


export function SeletorDispositivo({ dispositivo, onChange }) {
  return (
    <div className="lnm-device-switch" role="group" aria-label="Selecionar dispositivo">
      <button type="button" onClick={() => onChange("mobile")} className={`lnm-device-btn ${dispositivo === "mobile" ? "is-active" : ""}`} title="iPhone 15 Pro" >
        <LuSmartphone /> <span>iPhone</span>
      </button>

      <button type="button"
        onClick={() => onChange("tablet")} className={`lnm-device-btn ${dispositivo === "tablet" ? "is-active" : ""}`} title="Samsung Galaxy Tab" >
        <LuTablet /> <span>Galaxy Tab</span>
      </button>

      <button type="button" onClick={() => onChange("desktop")} className={`lnm-device-btn ${dispositivo === "desktop" ? "is-active" : ""}`} title="Desktop com Teclado" >
        <LuMonitor /> <span>Desktop</span>
      </button>
    </div>
  );
}

export default function EmuladorDispositivo({
  dispositivo = "desktop",
  urlSimulada = "app.plataforma.pt/licao",
  children,
}) {
  const [ampliado, setAmpliado] = useState(false);

  return (
    <div className={`lnm-emulator-wrap ${ampliado ? "is-zoomed" : ""}`}>
      <div className="lnm-emu-meta">
        <span className="lnm-emu-model">
          {dispositivo === "mobile" && "iPhone 15 Pro · iOS 18 (390×844)"}
          {dispositivo === "tablet" && "Samsung Galaxy Tab S9 · One UI (800×540)"}
          {dispositivo === "desktop" && "Desktop Workstation · macOS / Web (1120×640)"}
        </span>

        <button
          type="button"
          onClick={() => setAmpliado((z) => !z)}
          className="lnm-emu-zoom-btn"
          title={ampliado ? "Reduzir escala" : "Ampliar visualização"}
        >
          {ampliado ? <LuMinimize2 /> : <LuMaximize2 />}
          <span>{ampliado ? "Compacto" : "Ampliar"}</span>
        </button>
      </div>

      {/* CORPO DO DISPOSITIVO */}
      <div className={`lnm-emulator is-${dispositivo}`}>
        {/* Botões físicos laterais do iPhone */}
        {dispositivo === "mobile" && (
          <>
            <span className="lnm-hw-btn is-mute" aria-hidden="true" />
            <span className="lnm-hw-btn is-vol-up" aria-hidden="true" />
            <span className="lnm-hw-btn is-vol-down" aria-hidden="true" />
            <span className="lnm-hw-btn is-power" aria-hidden="true" />
          </>
        )}

        {/* Botões físicos no topo do Galaxy Tab */}
        {dispositivo === "tablet" && (
          <>
            <span className="lnm-tab-hw is-power" aria-hidden="true" />
            <span className="lnm-tab-hw is-vol" aria-hidden="true" />
          </>
        )}

        {/* STATUS BAR REALISTA */}
        {dispositivo === "mobile" && (
          <div className="lnm-ios-status" aria-hidden="true">
            <span className="lnm-ios-time">9:41</span>
            <span className="lnm-iphone-island">
              <i className="lnm-island-lens" />
            </span>
            <span className="lnm-ios-icons">
              <LuWifi />
              <LuBatteryFull />
            </span>
          </div>
        )}

        {dispositivo === "tablet" && (
          <div className="lnm-tab-status" aria-hidden="true">
            <span className="lnm-tab-left">
              <strong>09:41</strong>
              <small>Galaxy Tab S9</small>
            </span>
            <span className="lnm-tab-camera" />
            <span className="lnm-tab-right">
              <LuWifi />
              <span>100%</span>
              <LuBatteryFull />
            </span>
          </div>
        )}

        {dispositivo === "desktop" && (
          <div className="lnm-desk-browser" aria-hidden="true">
            <div className="lnm-desk-dots">
              <i className="is-close" />
              <i className="is-min" />
              <i className="is-max" />
            </div>
            <div className="lnm-desk-url">
              <LuLock />
              <span>{urlSimulada}</span>
            </div>
            <div className="lnm-desk-spacer" />
          </div>
        )}

        {/* ECRÃ INTERNO ESCALADO */}
        <div className="lnm-emulator-screen">
          <div className="lnm-emulator-inner" data-device={dispositivo}>{children}</div>
        </div>

        {/* BARRA INFERIOR DO SISTEMA */}
        {dispositivo === "mobile" && (
          <div className="lnm-iphone-home" aria-hidden="true">
            <span />
          </div>
        )}

        {dispositivo === "tablet" && (
          <div className="lnm-tab-navbar" aria-hidden="true">
            <LuChevronLeft />
            <LuCircle />
            <LuSquare />
          </div>
        )}
      </div>

      {/* SUPORTE + TECLADO COMPLETO + TRACKPAD NO MODO DESKTOP */}
      {dispositivo === "desktop" && (
        <div className="lnm-desktop-rig" aria-hidden="true">
          <div className="lnm-desk-stand" />
          <div className="lnm-desktop-deck">
            <div className="lnm-kb-row">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "⌫"].map((k) => (
                <span key={k} className={`lnm-key ${k === "⌫" ? "is-wide" : ""}`}>
                  {k}
                </span>
              ))}
            </div>
            <div className="lnm-kb-row">
              {["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"].map((k) => (
                <span key={k} className="lnm-key">
                  {k}
                </span>
              ))}
            </div>
            <div className="lnm-kb-row">
              {["A", "S", "D", "F", "G", "H", "J", "K", "L", "↵"].map((k) => (
                <span key={k} className={`lnm-key ${k === "↵" ? "is-enter" : ""}`}>
                  {k}
                </span>
              ))}
            </div>
            <div className="lnm-kb-row">
              {["⇧", "Z", "X", "C", "V", "B", "N", "M", "⇧"].map((k, i) => (
                <span key={`${k}-${i}`} className={`lnm-key ${k === "⇧" ? "is-wide" : ""}`}>
                  {k}
                </span>
              ))}
            </div>
            <div className="lnm-kb-row">
              <span className="lnm-key">ctrl</span>
              <span className="lnm-key">alt</span>
              <span className="lnm-key is-space">SPACE</span>
              <span className="lnm-key">◀</span>
              <span className="lnm-key">▼</span>
              <span className="lnm-key">▶</span>
            </div>
            <div className="lnm-trackpad" />
          </div>
        </div>
      )}
    </div>
  );
}