"use client";

import { Suspense, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { LuArrowDown, LuArrowLeft, LuArrowRight, LuGraduationCap } from "react-icons/lu";
import "../../styles/modules.css";
import Nav from "@/componentes/geral/Nav";
import { Footer } from "@/componentes/geral/Foot";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

function createJourneyPath(count, firstX = 730, curveHandle = 120) {
  const total = Math.max(count, 1);
  const stepHeight = 300;
  let path = `M 1000 -170 C ${firstX + 120} -65, ${firstX} -65, ${firstX} 150`;

  for (let index = 1; index < total; index += 1) {
    const previousX = index % 2 === 1 ? firstX : 1000 - firstX;
    const currentX = index % 2 === 1 ? 1000 - firstX : firstX;
    const currentY = 150 + index * stepHeight;
    const previousY = currentY - stepHeight;

    path += ` C ${previousX} ${previousY + curveHandle}, ${currentX} ${currentY - curveHandle}, ${currentX} ${currentY}`;
  }

  const lastX = total % 2 === 1 ? firstX : 1000 - firstX;
  const endY = total * stepHeight;
  path += ` C ${lastX} ${endY - 10}, 200 ${endY + 70}, 140 ${endY + 170}`;

  return { path, height: endY };
}

function AllModulesContent() {
  const searchParams = useSearchParams();
  const linguaId = searchParams.get("linguaId") || "";
  const nivelId = searchParams.get("nivelId") || "";
  const levelCodigoParam = searchParams.get("level") || "";

  const [modulos, setModulos] = useState([]);
  const [linguaNome, setLinguaNome] = useState("");
  const [niveisMapa, setNiveisMapa] = useState({});
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  useEffect(() => {
    async function carregarModulos() {
      setCarregando(true);
      setErro("");

      try {
        const urlModulos = nivelId
          ? `${API_URL}/admins/obt-modulo?nivelId=${encodeURIComponent(nivelId)}`
          : `${API_URL}/admins/obt-modulo`;

        const [resLinguas, resNiveis, resModulos] = await Promise.all([
          fetch(`${API_URL}/admins/obt-lingua`, { credentials: "include" }),
          fetch(`${API_URL}/admins/obt-niveis`, { credentials: "include" }),
          fetch(urlModulos, { credentials: "include" }),
        ]);

        const jsonLinguas = await resLinguas.json();
        const jsonNiveis = await resNiveis.json();
        const jsonModulos = await resModulos.json();

        const listaLinguas =
          jsonLinguas.success && Array.isArray(jsonLinguas.data) ? jsonLinguas.data : [];
        const listaNiveis =
          jsonNiveis.success && Array.isArray(jsonNiveis.data) ? jsonNiveis.data : [];
        const listaModulosBruta =
          jsonModulos.success && Array.isArray(jsonModulos.data)
            ? jsonModulos.data
            : jsonModulos.data
            ? [jsonModulos.data]
            : [];

        const mapaNiv = {};
        for (const n of listaNiveis) {
          mapaNiv[n.id] = n;
        }
        setNiveisMapa(mapaNiv);

        let linguaIdEfetiva = linguaId;
        if (!linguaIdEfetiva && nivelId && mapaNiv[nivelId]) {
          linguaIdEfetiva = mapaNiv[nivelId].lingua_id;
        }
        const linguaEncontrada = listaLinguas.find((l) => l.id === linguaIdEfetiva);
        if (linguaEncontrada) {
          setLinguaNome(linguaEncontrada.nome);
        }

        const modulosFiltrados = listaModulosBruta.filter((mod) => {
          if (nivelId) {
            return mod.nivel_id === nivelId;
          }
          if (linguaIdEfetiva) {
            const nivelDoModulo = mapaNiv[mod.nivel_id];
            return nivelDoModulo && nivelDoModulo.lingua_id === linguaIdEfetiva;
          }
          return true;
        });

        setModulos(modulosFiltrados);
      } catch (e) {
        setErro("Erro ao carregar módulos: " + e.message);
      } finally {
        setCarregando(false);
      }
    }

    carregarModulos();
  }, [linguaId, nivelId]);

  const journey = createJourneyPath(modulos.length);
  const wideJourneyPath = createJourneyPath(modulos.length, 800, 90).path;
  const nomeCurso = linguaNome || "Língua";

  return (
    <main className="modules-page">
      <Nav light />

      <section aria-labelledby="modules-title" className="modules-hero">
        <div className="modules-hero-orb modules-hero-orb-one" aria-hidden="true" />
        <div className="modules-hero-orb modules-hero-orb-two" aria-hidden="true" />

        <div className="modules-hero-content">
          <span className="modules-eyebrow"> <LuGraduationCap aria-hidden="true" /> {linguaNome ? `${linguaNome.toUpperCase()} MADE SIMPLE` : "P-ENG · PERCURSO DE ESTUDO"} </span>
          <h1 id="modules-title"> O seu caminho <br /> para {linguaNome ? linguaNome : "a fluência"}. </h1>
          <p> Um passo de cada vez. Aprenda ao seu ritmo, construa confiança e acompanhe o seu progresso. </p>
          <a className="journey-start" href="#percurso"> Ver percurso <LuArrowDown aria-hidden="true" /> </a>
        </div>

        <div aria-label={`${modulos.length} módulos de aprendizagem`} className="modules-hero-count sobre500" >
          <strong>{String(modulos.length).padStart(2, "0")}</strong>
          <span> módulos para <br /> avançar ao seu ritmo </span>
        </div>
      </section>

      <section aria-labelledby="journey-title" className="journey-section" id="percurso">

        {erro && (
          <p style={{ textAlign: "center", color: "#b91c1c", margin: "16px auto" }}>
            {erro}
          </p>
        )}

        {carregando ? (
          <p style={{ textAlign: "center", color: "#68778e", margin: "24px auto" }}>
            A carregar módulos...
          </p>
        ) : modulos.length === 0 ? (
          <p style={{ textAlign: "center", color: "#68778e", margin: "24px auto" }}>
            Ainda não existem módulos registados para {nomeCurso}
            {levelCodigoParam ? ` (${levelCodigoParam})` : ""}.
          </p>
        ) : (
          <ol
            aria-label="Módulos de aprendizagem em sequência"
            className="journey-list"
            style={{ "--journey-height": `${journey.height}px` }}
          >
            <li aria-hidden="true" className="journey-road-item">
              <svg
                className="journey-road"
                preserveAspectRatio="none"
                viewBox={`0 0 1000 ${journey.height}`}
              >
                <defs>
                  <linearGradient id="journey-road-gradient" x1="0" x2="1" y1="0" y2="1">
                    <stop offset="0" stopColor="#5ba8ff" />
                    <stop offset="0.48" stopColor="#2676dc" />
                    <stop offset="1" stopColor="#1557b1" />
                  </linearGradient>
                </defs>
                <g className="journey-road-narrow">
                  <path className="journey-road-shadow" d={journey.path} />
                  <path className="journey-road-edge" d={journey.path} />
                  <path className="journey-road-main" d={journey.path} />
                  <path className="journey-road-shine" d={journey.path} />
                </g>
                <g className="journey-road-wide">
                  <path className="journey-road-shadow" d={wideJourneyPath} />
                  <path className="journey-road-edge" d={wideJourneyPath} />
                  <path className="journey-road-main" d={wideJourneyPath} />
                  <path className="journey-road-shine" d={wideJourneyPath} />
                </g>
              </svg>
            </li>

            {modulos.map((module, index) => {
              const isRoadOnRight = index % 2 === 0;
              const nivelObj = niveisMapa[module.nivel_id];
              const badgeNivel =
                (nivelObj && nivelObj.codigo) || levelCodigoParam || module.codigo || "MÓDULO";

              const listaTopicos = Array.isArray(module.topics)
                ? module.topics
                : String(module.topics || "")
                    .split(",")
                    .map((t) => t.trim())
                    .filter(Boolean);

              const imagemSrc =
                module.imagem && module.imagem.trim() !== ""
                  ? module.imagem.trim()
                  : "/img%20(1).png";

              return (
                <li
                  className={`journey-step${isRoadOnRight ? " road-right" : " road-left"}`}
                  key={module.id || `${module.codigo}-${index}`}
                >
                  <Link
                    aria-label={`Entrar no módulo ${module.titulo}`}
                    className="journey-card"
                    href={`/alllevels/allmodules/classes?moduloId=${encodeURIComponent(
                      module.id || ""
                    )}&nivelId=${encodeURIComponent(
                      module.nivel_id || nivelId
                    )}&linguaId=${encodeURIComponent(linguaId)}`}
                  >
                    <div className="journey-card-topline">
                      <span>{String(module.ordem || index + 1).padStart(2, "0")} / MÓDULO</span>
                      <span className="journey-level">{badgeNivel}</span>
                    </div>
                    <h3>{module.titulo}</h3>
                    <p>{module.descricao}</p>
                    <div className="journey-card-bottom">
                      {module.duracao && (
                        <span className="journey-duration">{module.duracao}</span>
                      )}
                      {listaTopicos.length > 0 && (
                        <span className="journey-topics">
                          {listaTopicos.map((topic, idx) => (
                            <span key={`${topic}-${idx}`}>{topic}</span>
                          ))}
                        </span>
                      )}
                    </div>
                    <span className="journey-card-enter">
                      {module.texto_botao || "Entrar no módulo"}{" "}
                      <LuArrowRight aria-hidden="true" />
                    </span>
                  </Link>

                  <div aria-hidden="true" className="journey-landmark">
                    <Image
                      alt=""
                      className="journey-landmark-image"
                      fill
                      sizes="(max-width: 620px) 30vw, 180px"
                      src={imagemSrc}
                    />
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <section aria-labelledby="modules-cta-title" className="modules-cta">
        <div className="modules-cta-icon" aria-hidden="true">
          <LuGraduationCap />
        </div>
        <span>O PRÓXIMO PASSO É SEU</span>
        <h2 id="modules-cta-title">Vamos começar a sua jornada?</h2>
        <p>
          Escolha uma etapa e comece hoje a construir o seu{" "}
          {linguaNome ? linguaNome : "aprendizado"}.
        </p>
        <Link href="/alllevels">
          <LuArrowLeft aria-hidden="true" /> Voltar aos níveis
        </Link>
      </section>

      <Footer />
    </main>
  );
}

export default function AllModules() {
  return (
    <Suspense fallback={<main className="modules-page" />}>
      <AllModulesContent />
    </Suspense>
  );
}