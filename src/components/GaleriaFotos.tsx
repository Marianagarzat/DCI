import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type Foto = { url: string; alt: string; path: string }
type Props = { propiedadId: string; integrada?: boolean }

export default function GaleriaFotos({ propiedadId, integrada = false }: Props) {
  return <Galeria key={`${propiedadId}:${integrada}`} propiedadId={propiedadId} integrada={integrada} />
}

function Galeria({ propiedadId, integrada }: Props) {
  const [fotos, setFotos] = useState<Foto[]>([])
  const [actual, setActual] = useState(0)
  const [abierta, setAbierta] = useState(integrada ?? false)
  const [loading, setLoading] = useState(integrada ?? false)
  const [msg, setMsg] = useState('')
  const [intento, setIntento] = useState(0)
  const [fallidas, setFallidas] = useState<string[]>([])

  useEffect(() => {
    if (!abierta) return
    let vigente = true
    async function cargar() {
      setLoading(true); setMsg(''); setFotos([]); setActual(0); setFallidas([])
      try {
        const { data, error } = await supabase.from('property_images')
          .select('path, position, alt_text').eq('property_id', propiedadId)
          .order('position', { ascending: true }).order('path', { ascending: true })
        if (error) throw error
        if (!vigente) return
        if (!data?.length) { setMsg('Esta propiedad todavía no tiene fotografías.'); return }
        const rutas = [...new Set(data.map(f => f.path))]
        const { data: enlaces, error: errorLinks } = await supabase.storage
          .from('property-images').createSignedUrls(rutas, 3600)
        if (errorLinks) throw errorLinks
        if (!vigente) return
        const resultado: Foto[] = []
        for (const [i, ruta] of rutas.entries()) {
          const enlace = enlaces?.find(e => e.path === ruta)
          if (enlace?.signedUrl) resultado.push({ path: ruta, url: enlace.signedUrl, alt: data.find(f => f.path === ruta)?.alt_text || `Fotografía ${i + 1} de la propiedad` })
        }
        setFotos(resultado)
        if (!resultado.length) setMsg('No se pudieron abrir las fotografías.')
        else if (resultado.length < rutas.length) setMsg('Algunas fotografías no están disponibles.')
      } catch (error) {
        console.error(error)
        if (vigente) setMsg('No se pudieron cargar las fotografías. Intenta nuevamente.')
      } finally { if (vigente) setLoading(false) }
    }
    void cargar()
    return () => { vigente = false }
  }, [abierta, propiedadId, intento])

  function mover(paso: number) { setActual(i => (i + paso + fotos.length) % fotos.length) }
  const foto = fotos[actual]
  function fallo(path: string) { setFallidas(prev => prev.includes(path) ? prev : [...prev, path]) }

  return <div className={integrada ? 'dci-gallery-integrated' : 'dci-gallery-private'}>
    {!integrada && <button type="button" onClick={() => setAbierta(v => !v)}>{abierta ? 'Ocultar galería' : 'Ver galería de fotografías'}</button>}
    {abierta && <>
      <div className="dci-gallery-stage" style={integrada ? undefined : { marginTop: 15 }}>
        {foto && !loading && !fallidas.includes(foto.path) ? <img className="dci-gallery-image" src={foto.url} alt={foto.alt} onError={() => fallo(foto.path)} style={integrada ? undefined : { width: '100%', maxWidth: 600, maxHeight: 400, objectFit: 'contain' }} /> : <div className="dci-gallery-empty" role="status">{loading ? 'Cargando fotografías…' : foto ? 'No se pudo mostrar esta fotografía.' : msg || 'Sin fotografías disponibles'}</div>}
        {fotos.length > 1 && <><button type="button" className="dci-gallery-arrow dci-gallery-prev" aria-label="Fotografía anterior" onClick={() => mover(-1)}>‹</button><button type="button" className="dci-gallery-arrow dci-gallery-next" aria-label="Siguiente fotografía" onClick={() => mover(1)}>›</button></>}
      </div>
      {fotos.length > 0 && <><p className="dci-gallery-count" aria-live="polite">Fotografía {actual + 1} de {fotos.length}</p><div className="dci-gallery-thumbs" style={integrada ? undefined : { display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {fotos.map((f, i) => <button type="button" key={f.path} aria-label={`Ver fotografía ${i + 1}`} aria-pressed={i === actual} onClick={() => setActual(i)}>{fallidas.includes(f.path) ? <span>{i + 1}</span> : <img src={f.url} alt="" loading="lazy" onError={() => fallo(f.path)} style={integrada ? undefined : { width: 85, height: 65, objectFit: 'cover' }} />}</button>)}
      </div></>}
      {!loading && msg && fotos.length > 0 && <p role="status">{msg}</p>}
      {!loading && (fallidas.length > 0 || (!fotos.length && msg !== 'Esta propiedad todavía no tiene fotografías.')) && <button type="button" className="dci-gallery-retry" onClick={() => setIntento(v => v + 1)}>Reintentar carga</button>}
    </>}
  </div>
}
