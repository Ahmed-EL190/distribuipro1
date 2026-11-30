import { kz, dt } from './format';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const paidOf = o => +(o.paid ?? (o.payment === 'Pago' ? o.total : 0)) || 0;

export function receiptText(o, co) {
  const lines = (o.items || []).map(i => `${i.qty} × ${i.name} — ${kz(i.qty * i.price)}`).join('\n');
  const paid = paidOf(o);
  return [`*${co.name}*`, `Pedido ${o.number}`, `Data: ${o.date ? dt(o.date) : dt(new Date())}`, `Cliente: ${o.customer}`, '------', lines, '------',
    o.discount ? `Desconto: −${kz(o.discount)}` : null, `Total: ${kz(o.total)}`, `Pago: ${kz(paid)}`, o.total - paid > 0 ? `Em dívida: ${kz(o.total - paid)}` : null, 'Obrigado!'].filter(x => x !== null).join('\n');
}
export const whatsappUrl = (o, phone, co) => `https://wa.me/${String(phone || '').replace(/\D/g, '')}?text=${encodeURIComponent(receiptText(o, co))}`;

export function printReceipt(o, co) {
  const paid = paidOf(o);
  const rows = (o.items || []).map(i => `<tr><td>${esc(i.qty)} × ${esc(i.name)}</td><td class="r">${esc(kz(i.qty * i.price))}</td></tr>`).join('');
  const html = `<!doctype html><html lang="pt-AO"><head><meta charset="utf-8"><title>Recibo ${esc(o.number)}</title><style>
    body{font:13px/1.45 Arial,sans-serif;width:72mm;margin:0 auto;padding:8px;color:#000}
    h1{font-size:16px;margin:0;text-align:center} .c{text-align:center} .r{text-align:right} table{width:100%;border-collapse:collapse}
    td{padding:2px 0;vertical-align:top} hr{border:0;border-top:1px dashed #000;margin:8px 0} .b{font-weight:bold;font-size:15px}
    @media print{@page{margin:4mm}}</style></head><body>
    <h1>${esc(co.name)}</h1><div class="c">${co.nif ? 'NIF ' + esc(co.nif) + '<br>' : ''}${esc(co.phone || '')} ${esc(co.address || '')}</div><hr>
    <div><b>Recibo ${esc(o.number)}</b><br>Data: ${esc(o.date ? dt(o.date) : dt(new Date()))}<br>Cliente: ${esc(o.customer)}<br>Vendedor: ${esc(o.rep)}</div><hr>
    <table>${rows || '<tr><td>Sem linhas de produtos</td><td></td></tr>'}</table><hr>
    <table>${o.discount ? `<tr><td>Desconto</td><td class="r">−${esc(kz(o.discount))}</td></tr>` : ''}
    <tr class="b"><td>Total</td><td class="r">${esc(kz(o.total))}</td></tr><tr><td>Pago</td><td class="r">${esc(kz(paid))}</td></tr>
    ${o.total - paid > 0 ? `<tr><td>Em dívida</td><td class="r">${esc(kz(o.total - paid))}</td></tr>` : ''}</table>
    <div>Pagamento: ${esc(o.paymentMethod || '')} (${esc(o.payment || '')})</div><hr>
    <div class="c" style="margin-top:28px">_______________________<br>Assinatura do cliente</div><div class="c" style="margin-top:10px">Obrigado pela preferência!</div>
    </body></html>`;
  const w = window.open('', '_blank');
  if (!w) { alert('O navegador bloqueou a janela. Permita pop-ups para imprimir o recibo.'); return; }
  w.document.write(html); w.document.close(); w.focus(); setTimeout(() => w.print(), 300);
}
