'use client';
import { LuArrowRight, LuBookOpen, LuGraduationCap, LuSettings, LuStar, } from "react-icons/lu";
import { Footer } from "./components/Footer";
import { Navbar } from "./components/Navbar";
import Link from "next/link";
import './styles/bhome.css'
import { useLangs } from "./components/Zustand";
import { getText } from "@/utilities/lang";
import { useState } from "react";

const URL = process.env.NEXT_PUBLIC_URL;

export default function Homepage() {
  const nLang = useLangs(e => e.nLang);
  const langChanger = useLangs(e => e.nLangChanger);
  const [langFocus, changeLangFocus] = useState([nLang]);
  async function langFocusChanger() {
    try {
      const res = await fetch(`${URL}/bling/nlinguas`, { credentials: "include" });
      if (!res.ok) return;
      const response = await res.json();
      const dados = Array.isArray(response.dados) ? response.dados : [];
      const codigos = dados.map((d) => (typeof d === "string" ? d : d?.codigo)).filter(Boolean);
      if (codigos.length) changeLangFocus(codigos);
    } catch (e) {
      console.error("Erro ao buscar línguas:", e.message);
    }
  }
  const text = getText(nLang, 'home');

  return (
    <main className="page landing">
      <Navbar nLang={nLang} langFocus={langFocus} langFocusChanger={langFocusChanger} langChanger={langChanger} />

      <section className="poster-stage" id="sobre">
        <div aria-hidden="true" className="poster-blue" />
        <div aria-hidden="true" className="poster-paper" />
        <LuSettings aria-hidden="true" className="decor-gear decor-gear-small" />
        <div aria-hidden="true" className="decor-orbit" />

        <div className="poster-inner">
          <span className="vertical-label">{text.verticalLabel}</span>

          <article className="promo-card">
            <div className="promo-kicker">
              <span className="promo-star"> <LuStar aria-hidden="true" /> </span>
              <span> Bi-Lingua <i /> {text.kicker} </span>
            </div>

            <span className="cap-sticker" aria-hidden="true"> <img src="img (4).png" alt="" /> </span>

            <h1 id="hero-title">{text.heroTitle}</h1>
            <p className="promo-description">{text.heroDescription}</p>
            <Link className="promo-button" href="/alllevels/allmodules">
              {text.ctaModules} <LuArrowRight aria-hidden="true" />
            </Link>
          </article>

          <div className="student-scene">
            <img alt={text.studentAlt} className="student-cutout" src="/jovem.png" />
            <span className="scene-sparkle" aria-hidden="true"> ✦ </span>
          </div>

          <div aria-hidden="true" className="study-sticker">
            <LuBookOpen />
            <span>{text.stickerLang}</span>
            <i />
            <span>Blingua</span>
          </div>
        </div>

        <div className="trust-row" id="vantagens">
          <div className="trust-identity">
            <Link
              aria-label={text.ownerAria}
              className="usf-lockup usf-lockup-compact"
              href="/auth/owner"
            >
              <span className="usf-seal">
                <LuBookOpen aria-hidden="true" />
              </span>
              <span className="usf-wordmark">
                <strong>USF</strong>
                <small>{text.erpLabel}</small>
              </span>
            </Link>
          </div>

          <span className="trust-divider" />

          <div className="trust-message">
            <span className="trust-icon">
              <LuGraduationCap aria-hidden="true" />
            </span>
            <span>
              <strong>{text.trustTitle}</strong>
              <small>{text.trustSubtitle}</small>
            </span>
          </div>

          <Link className="trust-link" href="/alllevels">
            {text.exploreLessons} <LuArrowRight aria-hidden="true" />
          </Link>
        </div>
      </section>

      <Footer nLang={nLang}/>
    </main>
  );
}