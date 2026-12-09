// Servidor que gera o Pix. O token da CaosPayment fica SÓ aqui (variável de ambiente), nunca no HTML.
// Vercel: coloque este arquivo em api/pay.js. Se existir a variável CAOS_TOKEN (Settings > Environment Variables), ela é usada no lugar do token de teste abaixo.

// Token de TESTE. Ao ir para produção, crie CAOS_TOKEN na Vercel com o token real e apague esta linha.
const TOKEN = process.env.CAOS_TOKEN || "cpk_test_233113da498b9a58ba63a88d5272df4ac319f6caa8c7bad2";

const PRECO = Number(process.env.PRECO || 29.9);        // mesmo valor do CONFIG.preco do checkout
const PRECO_BUMP = Number(process.env.PRECO_BUMP || 9.9); // mesmo valor do CONFIG.bump.preco
const PRODUTO = process.env.PRODUTO || "Fábrica de low ticket";

function cpfOk(c) {
  c = String(c || "").replace(/\D/g, "");
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  for (let t = 9; t < 11; t++) {
    let s = 0;
    for (let i = 0; i < t; i++) s += c[i] * (t + 1 - i);
    if (+c[t] !== ((s * 10) % 11) % 10) return false;
  }
  return true;
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ success: false, error: "Método não permitido." });

  const { nome, email, tel, cpf, bump } = req.body || {};
  const nomeOk = typeof nome === "string" && nome.trim().split(/\s+/).length >= 2 && nome.length <= 100;
  const emailOk = typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 120;
  if (!nomeOk || !emailOk || !cpfOk(cpf)) {
    return res.status(400).json({ success: false, error: "Confira seus dados e tente novamente." });
  }

  // O valor é calculado aqui no servidor, então ninguém consegue alterar o preço pelo navegador.
  const comBump = bump === true;
  const value = Math.round((PRECO + (comBump ? PRECO_BUMP : 0)) * 100) / 100;
  const description = PRODUTO + (comBump ? " + bônus" : "") + " | " + email.trim();

  try {
    const r = await fetch("https://caospayment.shop/api/pay/generate", {
      method: "POST",
      headers: { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json" },
      body: JSON.stringify({
        value,
        description,
        payerName: nome.trim(),
        payerDocument: String(cpf).replace(/\D/g, ""),
      }),
    });
    const txt = await r.text();
    let j = {};
    try { j = JSON.parse(txt); } catch (e) {}
    if (!r.ok || !j.success || !j.payment) {
      console.error("Gateway recusou:", r.status, txt.slice(0, 500));
      const motivo = j.error || j.message || j.details || txt.slice(0, 150);
      return res.status(502).json({
        success: false,
        error: "Não foi possível gerar o Pix. Tente novamente.",
        detail: ("Gateway " + r.status + ": " + (typeof motivo === "string" ? motivo : JSON.stringify(motivo))).slice(0, 200),
      });
    }
    const p = j.payment;
    // devolve só o necessário (sem taxas)
    return res.status(200).json({
      success: true,
      payment: {
        id: p.id,
        value_reais: p.value_reais,
        status: p.status,
        qr_copy_paste: p.qr_copy_paste,
        qr_base64: p.qr_base64,
        qr_image_url: p.qr_image_url,
      },
    });
  } catch (e) {
    console.error("Erro ao falar com o gateway:", e);
    return res.status(502).json({ success: false, error: "Não foi possível gerar o Pix. Tente novamente.", detail: "Falha de conexão: " + String(e && e.message).slice(0, 150) });
  }
};
