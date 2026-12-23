export function resolverIdiomaPronunciacao(valor) {
  const idioma = String(valor || "").trim().replace(/_/g, "-");
  const normalizado = idioma.toLowerCase();

  if (
    ["en", "eng", "english", "english global", "english (global)"].includes(normalizado)
    || normalizado.startsWith("inglês")
    || normalizado.startsWith("ingles")
  ) {
    return "en";
  }
  if (normalizado.startsWith("português") || normalizado.startsWith("portugues")) {
    return normalizado.includes("brasil") || normalizado.includes("brazil") ? "pt-BR" : "pt-PT";
  }
  if (["pt", "por", "portuguese"].includes(normalizado)) {
    return "pt-PT";
  }
  if (normalizado.startsWith("pt-br")) {
    return "pt-BR";
  }
  if (normalizado.startsWith("pt-")) {
    const [codigoIdioma, ...regiao] = idioma.split("-");
    return `${codigoIdioma.toLowerCase()}-${regiao.join("-").toUpperCase()}`;
  }

  return idioma || "";
}

export function encontrarVozIdioma(idioma, vozes) {
  const codigo = resolverIdiomaPronunciacao(idioma).toLowerCase();
  if (!codigo) return undefined;
  const base = codigo.split("-")[0];
  return vozes.find((voz) => voz.lang?.toLowerCase() === codigo)
    || vozes.find((voz) => voz.lang?.toLowerCase() === base)
    || vozes.find((voz) => voz.lang?.toLowerCase().startsWith(`${base}-`));
}
