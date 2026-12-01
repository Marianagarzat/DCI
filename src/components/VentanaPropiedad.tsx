import { useEffect, useRef, type ReactNode } from 'react'

export default function VentanaPropiedad({ titulo, cerrar, bloqueado = false, children }: { titulo: string; cerrar: () => void; bloqueado?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialogo = ref.current
    if (dialogo && !dialogo.open) dialogo.showModal()
    return () => { if (dialogo?.open) dialogo.close() }
  }, [])
  function solicitarCierre() {
    if (!bloqueado && window.confirm('¿Cerrar la ventana? Los cambios sin guardar se pueden perder.')) cerrar()
  }
  return <dialog ref={ref} className="dci-property-dialog" aria-label={titulo} onCancel={e => { e.preventDefault(); solicitarCierre() }}>
    <header className="dci-property-dialog-head"><h2>{titulo}</h2><button type="button" onClick={solicitarCierre} disabled={bloqueado}>Cerrar</button></header>
    <div className="dci-property-dialog-body">{children}</div>
  </dialog>
}
