// Página de diagnóstico: abra https://SEU-SITE.vercel.app/api/teste no navegador.
// Mostra exatamente o que a CaosPayment respondeu. APAGUE este arquivo depois de resolver.

const TOKEN = process.env.CAOS_TOKEN || "cpk_test_233113da498b9a58ba63a88d5272df4ac319f6caa8c7bad2";

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  const enviado = { value: 29.9, description: "Teste", payerName: "Joao Silva", payerDocument: "12345678909" };
  const saida = {
    usandoVariavelCAOS_TOKEN: !!process.env.CAOS_TOKEN,
    tokenComecaCom: TOKEN.slice(0, 9) + "...",
    enviado,
  };
  try {
    const r = await fetch("https://caospayment.shop/api/pay/generate", {
      method: "POST",
      headers: { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json" },
      body: JSON.stringify(enviado),
    });
    const txt = await r.text();
    saida.status = r.status;
    try {
      const j = JSON.parse(txt);
      if (j.payment) { delete j.payment.qr_base64; } // resposta menor
      saida.resposta = j;
    } catch (e) {
      saida.resposta = txt.slice(0, 500);
    }
  } catch (e) {
    saida.erroDeConexao = String(e && e.message);
  }
  res.status(200).send(JSON.stringify(saida, null, 2));
};
