// Copiar al portapapeles con un mensaje que dura unos segundos (F17, F18, F27; estado "Copiado" de Figma). El mensaje
// va en una región role="status", así que se anuncia. Si es igual al último, aunque ya se haya borrado, lleva un
// espacio de no separación para que se anuncie de nuevo: VoiceOver calla un mensaje repetido (decisión 114).
// copy(text, doneText): doneText cambia el mensaje de éxito de esa copia ("Color copied: #1877F2"); devuelve si copió.
// failed: el mensaje es el de fallo, que se ve en el color de error y no en el de éxito. clear: lo quita antes de
// tiempo (Escape, en el toast de las muestras).
import { useCallback, useEffect, useRef, useState } from 'react';
import { again } from './components/pairData';

export function useCopy(done: string, failed: string) {
  const [message, setMessage] = useState('');
  const timer = useRef(0);
  const last = useRef('');
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async (text: string, doneText = done) => {
    let ok = true;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      ok = false;
    }
    clearTimeout(timer.current);
    last.current = again(last.current, ok ? doneText : failed);
    setMessage(last.current);
    timer.current = window.setTimeout(() => setMessage(''), 3000);
    return ok;
  };
  const clear = useCallback(() => {
    clearTimeout(timer.current);
    setMessage('');
  }, []);
  return [message, copy, message !== '' && !message.startsWith(done), clear] as const;
}
