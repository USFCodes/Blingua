"use client";

import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import {
  BiCalendar,
  BiCheckCircle,
  BiCoin,
  BiCog,
  BiCreditCard,
  BiGlobe,
  BiPlus,
  BiSave,
} from "react-icons/bi";
import { useUserInfo } from "../../../../components/Zustand";
import { ownerFetcher, ownerSend } from "../../../../components/Fetcher";

const SWR_OPTS = {
  revalidateOnFocus: false,
  revalidateOnReconnect: false,
  refreshInterval: 0,
  shouldRetryOnError: false,
  keepPreviousData: true,
};

const toList = (d) =>
  Array.isArray(d) ? d : Array.isArray(d?.dados) ? d.dados : Array.isArray(d?.data) ? d.data : [];

const formatarData = (v) => {
  if (!v) return "—";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleDateString("pt-PT");
};

export default function OwnerGeralPage() {
  const user = useUserInfo((s) => s.user);
  const isOwner = user?.perfil === "owner";

  // configs.js
  const { data: rawCentral, error: errCentral, mutate: mutCentral } = useSWR(
    isOwner ? "/config/config/central" : null,
    ownerFetcher,
    SWR_OPTS
  );
  const { data: rawAnos, error: errAnos, mutate: mutAnos } = useSWR(
    isOwner ? "/config/anos" : null,
    ownerFetcher,
    SWR_OPTS
  );

  // owner1.js
  const { data: rawPaises, error: errPaises, mutate: mutPaises } = useSWR(
    isOwner ? "/owner1/paises" : null,
    ownerFetcher,
    SWR_OPTS
  );
  const { data: rawMetodos, error: errMetodos, mutate: mutMetodos } = useSWR(
    isOwner ? "/owner1/metodos-pagamento" : null,
    ownerFetcher,
    SWR_OPTS
  );

  const central = rawCentral?.dados ?? rawCentral ?? null;
  const anos = useMemo(() => toList(rawAnos), [rawAnos]);
  const paises = useMemo(() => toList(rawPaises), [rawPaises]);
  const metodos = useMemo(() => toList(rawMetodos), [rawMetodos]);

  const [anoSelecionadoId, setAnoSelecionadoId] = useState("");
  const [anoAtual, setAnoAtual] = useState(new Date().getFullYear());
  const [novoAno, setNovoAno] = useState("");
  const [saldoInicialBills, setSaldoInicialBills] = useState(0);
  const [exigirReferencia, setExigirReferencia] = useState(false);

  const [formPais, setFormPais] = useState({ nome: "", indicativo: "", moeda: "", simbolo: "" });
  const [moedaForm, setMoedaForm] = useState({ pais_id: "", moeda: "", simbolo: "" });
  const [metodoForm, setMetodoForm] = useState({ tipo: "", banco: "", titular: "", numero_conta: "" });

  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (!central) return;
    setAnoSelecionadoId(central.ano_id ? String(central.ano_id) : "");
    setAnoAtual(Number(central.ano_atual) || new Date().getFullYear());
    setSaldoInicialBills(Number(central.saldo_inicial_bills) || 0);
    setExigirReferencia(Boolean(central.exigir_referencia_pagamento));
  }, [central]);

  useEffect(() => {
    const primeiro = paises[0]?.pais_id;
    if (primeiro) setMoedaForm((prev) => ({ ...prev, pais_id: prev.pais_id || primeiro }));
  }, [paises]);

  const ok = (msg) => {
    setErro("");
    setAviso(msg);
    setTimeout(() => setAviso(""), 3200);
  };

  async function guardarAnoESaldo(e) {
    e.preventDefault();
    setSalvando(true);
    setErro("");
    try {
      await ownerSend("/config/config/ano", "PUT", {
        ano_id: anoSelecionadoId || null,
        ano_atual: Number(anoAtual) || new Date().getFullYear(),
      });
      await ownerSend("/config/config/saldo", "PUT", {
        saldo_inicial_bills: Math.max(0, Number(saldoInicialBills) || 0),
        exigir_referencia_pagamento: Boolean(exigirReferencia),
      });
      await Promise.all([mutCentral(), mutAnos()]);
      ok("Ano e saldo inicial (Bills) guardados.");
    } catch (err) {
      setErro(err.message);
    } finally {
      setSalvando(false);
    }
  }

  async function criarAno(e) {
    e.preventDefault();
    const anoLimpo = String(novoAno || "").trim();
    if (!anoLimpo) return;
    setSalvando(true);
    setErro("");
    try {
      const res = await ownerSend("/config/anos", "POST", { ano: anoLimpo, ativo: true });
      const criado = res?.dados;
      setNovoAno("");
      if (criado?.id) {
        setAnoSelecionadoId(String(criado.id));
        setAnoAtual(Number(criado.ano) || Number(anoLimpo));
        await ownerSend("/config/config/ano", "PUT", {
          ano_id: criado.id,
          ano_atual: Number(criado.ano) || Number(anoLimpo),
        });
      }
      await Promise.all([mutAnos(), mutCentral()]);
      ok(`Ano ${anoLimpo} criado e ativado.`);
    } catch (err) {
      setErro(err.message);
    } finally {
      setSalvando(false);
    }
  }

  async function ativarAno(item) {
    setSalvando(true);
    setErro("");
    try {
      await ownerSend(`/config/anos/${item.id}`, "PUT", { ano: item.ano, ativo: true });
      await ownerSend("/config/config/ano", "PUT", {
        ano_id: item.id,
        ano_atual: Number(item.ano) || new Date().getFullYear(),
      });
      await Promise.all([mutAnos(), mutCentral()]);
      ok(`Ano ${item.ano} ativado.`);
    } catch (err) {
      setErro(err.message);
    } finally {
      setSalvando(false);
    }
  }

  async function criarPais(e) {
    e.preventDefault();
    if (!formPais.nome.trim() || !formPais.moeda.trim()) return;
    setSalvando(true);
    setErro("");
    try {
      await ownerSend("/owner1/paises", "POST", {
        nome: formPais.nome.trim(),
        indicativo: formPais.indicativo.trim() || null,
        moeda: formPais.moeda.trim().toUpperCase(),
        simbolo: formPais.simbolo.trim() || formPais.moeda.trim().toUpperCase(),
        ativo: true,
      });
      setFormPais({ nome: "", indicativo: "", moeda: "", simbolo: "" });
      await mutPaises();
      ok("País criado.");
    } catch (err) {
      setErro(err.message);
    } finally {
      setSalvando(false);
    }
  }

  async function alternarPais(pais) {
    setErro("");
    try {
      await ownerSend(`/owner1/paises/${pais.pais_id}`, "PATCH", { ativo: false });
      await mutPaises();
      ok("País desativado.");
    } catch (err) {
      setErro(err.message);
    }
  }

  async function guardarMoedaPais(e) {
    e.preventDefault();
    if (!moedaForm.pais_id || !moedaForm.moeda.trim()) return;
    setSalvando(true);
    setErro("");
    try {
      await ownerSend("/owner1/moedas", "POST", {
        pais_id: moedaForm.pais_id,
        moeda: moedaForm.moeda.trim().toUpperCase(),
        simbolo: moedaForm.simbolo.trim() || moedaForm.moeda.trim().toUpperCase(),
      });
      setMoedaForm((prev) => ({ ...prev, moeda: "", simbolo: "" }));
      await mutPaises();
      ok("Moeda do país atualizada.");
    } catch (err) {
      setErro(err.message);
    } finally {
      setSalvando(false);
    }
  }

  async function criarMetodo(e) {
    e.preventDefault();
    if (!metodoForm.tipo.trim() || !metodoForm.banco.trim() || !metodoForm.titular.trim() || !metodoForm.numero_conta.trim()) {
      return;
    }
    setSalvando(true);
    setErro("");
    try {
      await ownerSend("/owner1/metodos-pagamento", "POST", {
        tipo: metodoForm.tipo.trim(),
        banco: metodoForm.banco.trim(),
        titular: metodoForm.titular.trim(),
        numero_conta: metodoForm.numero_conta.trim(),
        ativo: true,
      });
      setMetodoForm({ tipo: "", banco: "", titular: "", numero_conta: "" });
      await mutMetodos();
      ok("Método de pagamento adicionado.");
    } catch (err) {
      setErro(err.message);
    } finally {
      setSalvando(false);
    }
  }

  const erroAtual =
    erro || errCentral?.message || errAnos?.message || errPaises?.message || errMetodos?.message || "";

  return (
    <div className="ocfg-shell">
      {(aviso || erroAtual) && (
        <p className={erroAtual ? "ocfg-msg-err" : "ocfg-msg-ok"} role={erroAtual ? "alert" : "status"}>
          {!erroAtual && <BiCheckCircle aria-hidden="true" />}
          <span>{erroAtual || aviso}</span>
        </p>
      )}

      {/* Informações do sistema (moeda oficial: Bills) */}
      <section className="ocfg-panel ocfg-shell">
        <div className="ocfg-sec-head">
          <span className="ocfg-eyebrow">GERAL · IDENTIDADE</span>
          <h2><BiCog aria-hidden="true" /> Informações do sistema</h2>
          <p>
            Plataforma: <strong>Blingua</strong> · Moeda oficial: <strong>Bills</strong> · Atualizado por:{" "}
            {central?.atualizado_por_nome || user?.nome || "Owner"} ({formatarData(central?.atualizado_em)})
          </p>
        </div>
      </section>

      {/* Ano letivo e saldo inicial em Bills */}
      <form onSubmit={guardarAnoESaldo} className="ocfg-panel ocfg-shell">
        <div className="ocfg-sec-head">
          <span className="ocfg-eyebrow">GERAL · PARÂMETROS</span>
          <h2><BiCalendar aria-hidden="true" /> Ano letivo e saldo inicial (Bills)</h2>
        </div>

        <div className="ocfg-grid">
          <label className="ocfg-field">
            <span className="ocfg-label">Ano letivo (b_anos)</span>
            <select
              className="ocfg-select"
              value={anoSelecionadoId}
              onChange={(e) => {
                const id = e.target.value;
                setAnoSelecionadoId(id);
                const found = anos.find((a) => String(a.id) === String(id));
                if (found?.ano) setAnoAtual(Number(found.ano));
              }}
            >
              <option value="">Selecionar ano</option>
              {anos.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.ano} {a.ativo ? "(ativo)" : ""}
                </option>
              ))}
            </select>
          </label>

          <label className="ocfg-field">
            <span className="ocfg-label">Ano atual</span>
            <input
              type="number"
              className="ocfg-input"
              value={anoAtual}
              onChange={(e) => setAnoAtual(e.target.value)}
            />
          </label>

          <label className="ocfg-field">
            <span className="ocfg-label">Saldo inicial novas contas (Bills)</span>
            <input
              type="number"
              min={0}
              step="0.01"
              className="ocfg-input"
              value={saldoInicialBills}
              onChange={(e) => setSaldoInicialBills(e.target.value)}
            />
          </label>
        </div>

        <label className="ocfg-check-row">
          <span>Exigir referência nos pagamentos registados</span>
          <input
            type="checkbox"
            checked={exigirReferencia}
            onChange={(e) => setExigirReferencia(e.target.checked)}
          />
        </label>

        <button type="submit" className="ocfg-btn-primary" disabled={salvando}>
          <BiSave aria-hidden="true" />
          <span>{salvando ? "A guardar..." : "Guardar ano e saldo (Bills)"}</span>
        </button>
      </form>

      {/* Criar ano */}
      <section className="ocfg-panel ocfg-shell">
        <div className="ocfg-sec-head">
          <span className="ocfg-eyebrow">ANOS LETIVOS</span>
          <h2>Gerir anos (b_anos)</h2>
        </div>

        <form onSubmit={criarAno} className="ocfg-grid">
          <label className="ocfg-field">
            <span className="ocfg-label">Novo ano</span>
            <input
              type="number"
              className="ocfg-input"
              placeholder="Ex.: 2027"
              value={novoAno}
              onChange={(e) => setNovoAno(e.target.value)}
              required
            />
          </label>
          <div className="ocfg-actions-inline">
            <button type="submit" className="ocfg-btn-primary" disabled={salvando || !novoAno.trim()}>
              <BiPlus aria-hidden="true" /> <span>Criar e ativar</span>
            </button>
          </div>
        </form>

        <div className="ocfg-record-list">
          {anos.map((a) => (
            <div key={a.id} className="ocfg-record-row">
              <div className="ocfg-record-copy">
                <strong>{a.ano}</strong>
                <small>{a.ativo ? "Ativo" : "Inativo"}</small>
              </div>
              {!a.ativo && (
                <button type="button" className="ocfg-btn-ghost" onClick={() => ativarAno(a)} disabled={salvando}>
                  Ativar
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Países (GET + POST + PATCH) */}
      <section className="ocfg-panel ocfg-shell">
        <div className="ocfg-sec-head">
          <span className="ocfg-eyebrow">PAÍSES · B_PAISES</span>
          <h2><BiGlobe aria-hidden="true" /> Países</h2>
        </div>

        <form onSubmit={criarPais} className="ocfg-grid">
          <label className="ocfg-field">
            <span className="ocfg-label">Nome</span>
            <input
              className="ocfg-input"
              value={formPais.nome}
              onChange={(e) => setFormPais({ ...formPais, nome: e.target.value })}
              placeholder="Ex.: Guiné-Bissau"
              required
            />
          </label>
          <label className="ocfg-field">
            <span className="ocfg-label">Indicativo</span>
            <input
              className="ocfg-input"
              value={formPais.indicativo}
              onChange={(e) => setFormPais({ ...formPais, indicativo: e.target.value })}
              placeholder="+245"
            />
          </label>
          <label className="ocfg-field">
            <span className="ocfg-label">Moeda local</span>
            <input
              className="ocfg-input"
              value={formPais.moeda}
              onChange={(e) => setFormPais({ ...formPais, moeda: e.target.value })}
              placeholder="XOF"
              required
            />
          </label>
          <label className="ocfg-field">
            <span className="ocfg-label">Símbolo</span>
            <input
              className="ocfg-input"
              value={formPais.simbolo}
              onChange={(e) => setFormPais({ ...formPais, simbolo: e.target.value })}
              placeholder="CFA"
            />
          </label>
          <div className="ocfg-actions-inline ocfg-span-2">
            <button type="submit" className="ocfg-btn-primary" disabled={salvando}>
              <BiPlus aria-hidden="true" /> <span>Adicionar país</span>
            </button>
          </div>
        </form>

        <div className="ocfg-record-list">
          {paises.map((p) => (
            <div key={p.pais_id} className="ocfg-record-row">
              <div className="ocfg-record-copy">
                <strong>{p.pais_nome} ({p.moeda})</strong>
                <small>
                  Indicativo: {p.indicativo || "—"} · Símbolo: {p.simbolo || "—"} · Alunos: {p.total_alunos ?? 0}
                </small>
              </div>
              <button type="button" className="ocfg-btn-ghost" onClick={() => alternarPais(p)}>
                Desativar
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Moeda local por país (POST /owner1/moedas) */}
      <section className="ocfg-panel ocfg-shell">
        <div className="ocfg-sec-head">
          <span className="ocfg-eyebrow">MOEDAS · B_PAISES</span>
          <h2><BiCoin aria-hidden="true" /> Definir moeda local do país</h2>
        </div>

        <form onSubmit={guardarMoedaPais} className="ocfg-grid">
          <label className="ocfg-field">
            <span className="ocfg-label">País</span>
            <select
              className="ocfg-select"
              value={moedaForm.pais_id}
              onChange={(e) => setMoedaForm({ ...moedaForm, pais_id: e.target.value })}
              required
            >
              <option value="">Selecionar país</option>
              {paises.map((p) => (
                <option key={p.pais_id} value={p.pais_id}>
                  {p.pais_nome} ({p.moeda})
                </option>
              ))}
            </select>
          </label>
          <label className="ocfg-field">
            <span className="ocfg-label">Código da moeda</span>
            <input
              className="ocfg-input"
              value={moedaForm.moeda}
              onChange={(e) => setMoedaForm({ ...moedaForm, moeda: e.target.value })}
              placeholder="AOA"
              required
            />
          </label>
          <label className="ocfg-field">
            <span className="ocfg-label">Símbolo</span>
            <input
              className="ocfg-input"
              value={moedaForm.simbolo}
              onChange={(e) => setMoedaForm({ ...moedaForm, simbolo: e.target.value })}
              placeholder="Kz"
            />
          </label>
          <div className="ocfg-actions-inline">
            <button type="submit" className="ocfg-btn-primary" disabled={salvando}>
              <BiSave aria-hidden="true" /> <span>Guardar moeda</span>
            </button>
          </div>
        </form>
      </section>

      {/* Métodos de pagamento (GET + POST /owner1/metodos-pagamento) */}
      <section className="ocfg-panel ocfg-shell">
        <div className="ocfg-sec-head">
          <span className="ocfg-eyebrow">PAGAMENTOS · SALDO_PAGA_METODOS</span>
          <h2><BiCreditCard aria-hidden="true" /> Métodos de pagamento</h2>
        </div>

        <form onSubmit={criarMetodo} className="ocfg-grid">
          <label className="ocfg-field">
            <span className="ocfg-label">Tipo</span>
            <input
              className="ocfg-input"
              value={metodoForm.tipo}
              onChange={(e) => setMetodoForm({ ...metodoForm, tipo: e.target.value })}
              placeholder="Transferência / Carteira"
              required
            />
          </label>
          <label className="ocfg-field">
            <span className="ocfg-label">Banco</span>
            <input
              className="ocfg-input"
              value={metodoForm.banco}
              onChange={(e) => setMetodoForm({ ...metodoForm, banco: e.target.value })}
              placeholder="Nome do banco"
              required
            />
          </label>
          <label className="ocfg-field">
            <span className="ocfg-label">Titular</span>
            <input
              className="ocfg-input"
              value={metodoForm.titular}
              onChange={(e) => setMetodoForm({ ...metodoForm, titular: e.target.value })}
              placeholder="Titular da conta"
              required
            />
          </label>
          <label className="ocfg-field">
            <span className="ocfg-label">Número da conta</span>
            <input
              className="ocfg-input"
              value={metodoForm.numero_conta}
              onChange={(e) => setMetodoForm({ ...metodoForm, numero_conta: e.target.value })}
              placeholder="IBAN / Conta / Telefone"
              required
            />
          </label>
          <div className="ocfg-actions-inline ocfg-span-2">
            <button type="submit" className="ocfg-btn-primary" disabled={salvando}>
              <BiPlus aria-hidden="true" /> <span>Adicionar método</span>
            </button>
          </div>
        </form>

        <div className="ocfg-record-list">
          {metodos.map((m) => (
            <div key={m.id} className="ocfg-record-row">
              <div className="ocfg-record-copy">
                <strong>{m.tipo} · {m.banco}</strong>
                <small>{m.titular} · {m.numero_conta}</small>
              </div>
              <span className="ocfg-list-count">{m.ativo ? "Ativo" : "Inativo"}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}