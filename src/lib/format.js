export const kz = n => new Intl.NumberFormat('pt-AO',{maximumFractionDigits:0}).format(n||0)+' Kz';
export const dt = d => new Date(d).toLocaleDateString('pt-AO',{day:'2-digit',month:'2-digit',year:'numeric'});
