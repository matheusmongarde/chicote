// Texto que vem de fora (args da linha de comando, alt de foto do Pexels, texto
// de página medida) entra em Markdown gerado. Sem escape, um `|` quebra a
// tabela e um `<img onerror=...>` vira HTML vivo em quem renderizar o relatório.

/** Escapa um valor para uso dentro de texto/célula de tabela Markdown. */
export function textoMd(valor) {
  return String(valor ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\|/g, "\\|")
    .replace(/\[/g, "&#91;")
    .replace(/\]/g, "&#93;")
    .replace(/\s+/g, " ")
    .trim();
}
