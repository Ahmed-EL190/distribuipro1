export const customers=[
{id:'1',name:'Minimercado Kiala',type:'Minimercado',zone:'Maianga',phone:'+244 923 111 000',rep:'João Manuel',creditLimit:500000,balance:85000,active:true},
{id:'2',name:'Loja da Maria',type:'Mercearia',zone:'Talatona',phone:'+244 924 223 000',rep:'Paulo António',creditLimit:300000,balance:120000,active:true},
{id:'3',name:'Merceria Nova',type:'Mercearia',zone:'Benfica',phone:'+244 925 789 012',rep:'Manuel Pedro',creditLimit:200000,balance:42000,active:true},
{id:'4',name:'Supermercado Angola',type:'Supermercado',zone:'Talatona',phone:'+244 927 555 000',rep:'Carlos Miguel',creditLimit:2000000,balance:0,active:true}];
export const products=[
{id:'1',name:'Água 1,5L',code:'AG-15',category:'Água',price:2000,cost:1400,stock:420,minStock:100},
{id:'2',name:'Pepsi 33cl',code:'PS-33',category:'Refrigerantes',price:5000,cost:3600,stock:60,minStock:80},
{id:'3',name:'Sumo Laranja 1L',code:'SM-10',category:'Sumos',price:5000,cost:3500,stock:210,minStock:60},
{id:'4',name:'Maionese 500g',code:'MA-50',category:'Molhos',price:8000,cost:6100,stock:25,minStock:40}];
export const reps=[
{id:'1',name:'João Manuel',phone:'+244 923 123 456',status:'Em Rota',target:3000000,sales:385000},
{id:'2',name:'Paulo António',phone:'+244 924 654 321',status:'Em Rota',target:2500000,sales:290000},
{id:'3',name:'Manuel Pedro',phone:'+244 925 789 012',status:'Em Rota',target:2500000,sales:215000},
{id:'4',name:'Carlos Miguel',phone:'+244 926 111 222',status:'Pausa',target:2000000,sales:180000}];
export const orders=[
{id:'1',number:'#PED-1048',customer:'Minimercado Kiala',rep:'João Manuel',total:85000,payment:'Pago',status:'Entregue'},
{id:'2',number:'#PED-1047',customer:'Loja da Maria',rep:'Paulo António',total:120000,payment:'Parcialmente Pago',status:'Em Trânsito'},
{id:'3',number:'#PED-1046',customer:'Merceria Nova',rep:'Manuel Pedro',total:42000,payment:'Por Pagar',status:'Confirmado'}];
export const week=[{d:'Seg',v:850},{d:'Ter',v:1200},{d:'Qua',v:950},{d:'Qui',v:1550},{d:'Sex',v:1300},{d:'Sáb',v:1800},{d:'Dom',v:1100}];
