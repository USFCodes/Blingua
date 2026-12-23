const API_URL = (process.env.NEXT_PUBLIC_URL || "").replace(/\/+$/, "");

export async function ownerFetcher(path) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);

  try {
    const res = await fetch(`${API_URL}${path}`, {
      credentials: "include",
      signal: controller.signal,
    });

    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(json?.message || "Falha ao carregar dados do Blingua");
      err.status = res.status;
      throw err;
    }
    return json?.dados ?? json;
  } finally {
    clearTimeout(timeout);
  }
}

export async function ownerSend(path, method, body) {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.success === false) {
    const err = new Error(json?.message || "Falha ao guardar no Blingua");
    err.status = res.status;
    throw err;
  }
  return json?.dados ?? json;
}