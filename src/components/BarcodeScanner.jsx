import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
// Reads barcodes with the camera (Chrome on Android). Without camera support the code can be typed.
export default function BarcodeScanner({ onCode, onClose }) {
  const video = useRef(null);
  const [err, setErr] = useState(''), [manual, setManual] = useState('');
  useEffect(() => {
    let stream, stop = false, timer;
    (async () => {
      if (!('BarcodeDetector' in window)) { setErr('Este navegador não lê códigos de barras. Use o Chrome no Android, ou escreva o código.'); return; }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        video.current.srcObject = stream; await video.current.play();
        const det = new window.BarcodeDetector();
        const tick = async () => {
          if (stop) return;
          try { const r = await det.detect(video.current); if (r[0]) { onCode(r[0].rawValue); return; } } catch { /* frame not ready */ }
          timer = setTimeout(tick, 300);
        };
        tick();
      } catch { setErr('Não foi possível abrir a câmara. Verifique a permissão do navegador.'); }
    })();
    return () => { stop = true; clearTimeout(timer); stream?.getTracks().forEach(t => t.stop()); };
  }, []);
  return (
    <div className="fixed inset-0 z-[60] bg-black/80 grid place-items-center p-4" onClick={e => e.stopPropagation()}>
      <div className="card w-full max-w-sm p-4 space-y-3">
        <div className="flex justify-between"><h2 className="font-bold text-white">Ler código de barras</h2><button type="button" aria-label="Fechar" onClick={onClose}><X size={18} /></button></div>
        {!err && <video ref={video} playsInline muted className="w-full rounded-lg bg-black aspect-video object-cover" />}
        {err && <p className="text-sm text-amber-300">{err}</p>}
        <div className="flex gap-2"><input className="inp" placeholder="Ou escreva o código" value={manual} onChange={e => setManual(e.target.value)} /><button type="button" className="btn" onClick={() => manual.trim() && onCode(manual.trim())}>OK</button></div>
      </div>
    </div>
  );
}
