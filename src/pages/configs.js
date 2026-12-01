import { kz } from '../lib/format';
import { customers, products, reps, orders } from '../data/demo';
const types = ['Supermercado','Minimercado','Mercearia','Restaurante','Bar','Hotel','Distribuidor','Outro'];
const money = v => kz(v);
export const configs = {
  clientes: { title: 'Clientes', sub: 'Lista de clientes e pontos de venda', col: 'customers', demo: customers, single: 'Cliente', searchKeys: ['name','zone','phone'], detailBase: '/clientes', toggleActive: true,
    fields: [['name','Nome do cliente'],['type','Tipo','select','customerTypes'],['zone','Bairro / Zona'],['phone','Telefone'],['rep','Vendedor','rep'],['creditLimit','Limite de crédito (Kz)','number'],['address','Morada'],['lat','Latitude (GPS)','number'],['lng','Longitude (GPS)','number']],
    cols: [['name','Cliente'],['type','Tipo'],['zone','Zona'],['phone','Telefone'],['balance','Dívida',money],['active','Estado',v => v === false ? 'Inactivo' : 'Activo','badge']] },
  produtos: { title: 'Produtos', sub: 'Catálogo de produtos e stock', col: 'products', demo: products, single: 'Produto', searchKeys: ['name','code','category'], cardView: true, toggleActive: true, detailBase: '/produtos', card: p => [p.name, kz(p.price), (p.stock ?? 0) + ' un.', +p.stock <= +p.minStock],
    fields: [['image','Foto do produto','image'],['name','Nome do produto'],['code','Código'],['barcode','Código de barras','barcode'],['category','Categoria','select','categories'],['cost','Custo de compra (Kz)','number'],['price','Preço de venda (Kz)','number'],['stock','Stock actual','number'],['minStock','Stock mínimo','number']],
    cols: [['name','Produto'],['code','Código'],['barcode','Código de barras','barcode'],['category','Categoria'],['price','Preço',money],['stock','Stock'],['minStock','Mínimo'],['active','Estado',v => v === false ? 'Inactivo' : 'Activo','badge']] },
  vendedores: { title: 'Vendedores', sub: 'Gerencie a equipa de vendas', col: 'representatives', demo: reps, single: 'Vendedor', searchKeys: ['name','phone'], detailBase: '/vendedores',
    fields: [['name','Nome completo'],['phone','Telefone'],['status','Estado','select',['Activo','Em Rota','Pausa','Inactivo']],['target','Meta mensal (Kz)','number']],
    cols: [['name','Nome'],['phone','Telefone'],['status','Estado',null,'badge'],['sales','Vendas hoje',money],['target','Meta',money]] },
  pedidos: { title: 'Pedidos', sub: 'Acompanhe os pedidos dos clientes', col: 'orders', demo: orders, single: 'Pedido', searchKeys: ['number','customer','rep'],
    fields: [['customer','Cliente'],['rep','Vendedor','rep'],['total','Valor total (Kz)','number'],['payment','Pagamento','select',['Pago','Parcialmente Pago','Por Pagar']],['status','Estado','select',['Novo','Confirmado','Em Preparação','Pronto para Entrega','Em Trânsito','Entregue','Cancelado']]],
    cols: [['number','Nº'],['customer','Cliente'],['rep','Vendedor','rep'],['total','Valor',money],['payment','Pagamento',null,'badge'],['status','Estado',null,'badge']],
    prefill: () => ({ number: '#PED-' + (1049 + Math.floor(Math.random() * 900)) }) },
};
