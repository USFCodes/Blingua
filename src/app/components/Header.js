"use client";

import { LuRefreshCw } from "react-icons/lu";

export default function HeaderOwner({ cor, titulo, subtitulo, onRefresh, carregando = false, children, }) {
  return (
    <header className={`oph-wrap ${cor}`}>

      <div className="oph-left">
        <span className="oph-accent-bar" aria-hidden="true" />
        <div className="oph-texts">
          <h1 className="oph-title">{titulo}</h1>
          {subtitulo && <p className="oph-sub">{subtitulo}</p>}
        </div>
      </div>

      <div className="oph-actions">
        {children}
        {typeof onRefresh === "function" && (
          <button type="button" onClick={onRefresh} disabled={carregando} className="oph-btn-refresh" title="Atualizar página" >
            <LuRefreshCw className={carregando ? "oph-spin" : ""} />
            <span>{carregando ? "A atualizar..." : "Atualizar"}</span>
          </button>
        )}
      </div>
    </header>
  );
}