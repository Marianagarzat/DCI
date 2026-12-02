import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

type Props = { propiedadId: string }

function obtenerId(valor: string): string | null {
  const texto = valor.trim()

  try {
    const url = new URL(texto)

    if (url.protocol !== 'https:' || url.username || url.password || url.port) {
      return null
    }

    const host = url.hostname.toLowerCase()
    const partes = url.pathname.split('/').filter(Boolean)

    let id: string | null = null

    if (host === 'youtu.be' && partes.length === 1) {
      id = partes[0]
    } else if (['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(host)) {
      if (url.pathname === '/watch') {
        id = url.searchParams.get('v')
      } else if (
        partes.length === 2 &&
        ['shorts', 'embed', 'live'].includes(partes[0])
      ) {
        id = partes[1]
      }
    } else if (
      ['youtube-nocookie.com', 'www.youtube-nocookie.com'].includes(host) &&
      partes.length === 2 &&
      partes[0] === 'embed'
    ) {
      id = partes[1]
    }

    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null
  } catch {
    return null
  }
}

function VideoPropiedad({ propiedadId }: Props) {
  const [abierto, setAbierto] = useState(false)
  const [cargando, setCargando] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [listo, setListo] = useState(false)
  const [enlace, setEnlace] = useState('')
  const [actual, setActual] = useState<string | null>(null)
  const [msg, setMsg] = useState('')

  async function cargar() {
    setAbierto(true)
    setCargando(true)
    setListo(false)
    setMsg('')

    try {
      const { data, error } = await supabase
        .from('properties')
        .select('youtube_id')
        .eq('id', propiedadId)
        .single()

      if (error || !data) {
        throw error ?? new Error('Propiedad no encontrada')
      }

      const id =
        typeof data.youtube_id === 'string' &&
        /^[A-Za-z0-9_-]{11}$/.test(data.youtube_id)
          ? data.youtube_id
          : null

      setActual(id)
      setEnlace(id ? `https://www.youtube.com/watch?v=${id}` : '')
      setListo(true)
    } catch (error) {
      console.error(error)
      setMsg('No se pudo consultar el video. Intenta nuevamente.')
    } finally {
      setCargando(false)
    }
  }

  async function guardar(quitar = false) {
    if (!listo || guardando) return

    const id = quitar ? null : obtenerId(enlace)

    if (!quitar && !id) {
      setMsg('Ingresa un enlace HTTPS válido de YouTube.')
      return
    }

    if (quitar && !window.confirm('¿Quitar el video de esta propiedad?')) {
      return
    }

    setGuardando(true)
    setMsg('')

    try {
      const { error } = await supabase.rpc('dci_set_property_video', {
        p_property_id: propiedadId,
        p_youtube_id: id
      })

      if (error) throw error

      setActual(id)
      setEnlace(id ? `https://www.youtube.com/watch?v=${id}` : '')
      setMsg(quitar ? 'Video eliminado correctamente.' : 'Video guardado correctamente.')
    } catch (error) {
      console.error(error)
      setMsg('No se pudo guardar el video. Revisa tus permisos e intenta nuevamente.')
    } finally {
      setGuardando(false)
    }
  }

  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    void guardar()
  }

  return (
    <section
      style={{
        marginTop: 20,
        padding: 16,
        border: '1px solid #dbe3ed',
        borderRadius: 12,
        background: '#f5f7fa',
        color: '#14243a',
        colorScheme: 'light'
      }}
    >
      <h3 style={{ color: '#14243a', marginTop: 0 }}>Video de la propiedad</h3>

      {!abierto ? (
        <button type="button" onClick={() => void cargar()}>
          Configurar video
        </button>
      ) : (
        <>
          <button
            type="button"
            disabled={cargando || guardando}
            onClick={() => setAbierto(false)}
          >
            Cerrar video
          </button>

          {cargando && <p role="status">Cargando video...</p>}

          {!cargando && !listo && (
            <button type="button" onClick={() => void cargar()}>
              Reintentar
            </button>
          )}

          {listo && (
            <form onSubmit={enviar} style={{ display: 'grid', gap: 12, marginTop: 12 }}>
              <p>
                Agrega un enlace de YouTube autorizado para el catálogo público.
              </p>

              <label htmlFor={`video-${propiedadId}`}>Enlace de YouTube</label>

              <input
                id={`video-${propiedadId}`}
                type="url"
                placeholder="https://www.youtube.com/watch?v=..."
                value={enlace}
                onChange={(e) => setEnlace(e.target.value)}
                disabled={guardando}
                required
                maxLength={2048}
              />

              <button type="submit" disabled={guardando}>
                {guardando ? 'Guardando...' : 'Guardar video'}
              </button>

              {actual && (
                <>
                  <a
                    href={`https://www.youtube.com/watch?v=${actual}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Ver video guardado en YouTube
                  </a>

                  <button
                    type="button"
                    disabled={guardando}
                    onClick={() => void guardar(true)}
                  >
                    Quitar video
                  </button>
                </>
              )}
            </form>
          )}

          {msg && <p role="status">{msg}</p>}
        </>
      )}
    </section>
  )
}

export default VideoPropiedad
export { VideoPropiedad }