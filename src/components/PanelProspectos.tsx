import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import './PanelProspectos.css'

type Estado = 'new' | 'contacted' | 'qualified' | 'closed'

type Propiedad = {
  title: string
}

type Asesor = {
  id: string
  name: string
}

type Prospecto = {
  id: string
  name: string
  email: string | null
  phone: string | null
  message: string | null
  status: Estado
  notes: string | null
  agent_id: string | null
  created_at: string
  properties: Propiedad | Propiedad[] | null
}

const estados: { valor: Estado; nombre: string }[] = [
  { valor: 'new', nombre: 'Nuevo' },
  { valor: 'contacted', nombre: 'Contactado' },
  { valor: 'qualified', nombre: 'Calificado' },
  { valor: 'closed', nombre: 'Cerrado' }
]

type Props = {
  esAdmin?: boolean
}

export default function PanelProspectos({ esAdmin = true }: Props) {
  const [prospectos, setProspectos] = useState<Prospecto[]>([])
  const [asesores, setAsesores] = useState<Asesor[]>([])
  const [elegidos, setElegidos] = useState<Record<string, string>>({})
  const [asignando, setAsignando] = useState<string | null>(null)
  const [cargando, setCargando] = useState(true)
  const [actualizando, setActualizando] = useState<string | null>(null)
  const [guardandoNotas, setGuardandoNotas] = useState<string | null>(null)
  const [borradores, setBorradores] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')

  async function cargar() {
    setCargando(true)
    setError('')
    setMensaje('')

    const { data, error: errorConsulta } = await supabase
      .from('leads')
      .select(`
        id,
        name,
        email,
        phone,
        message,
        status,
        notes,
        agent_id,
        created_at,
        properties(title)
      `)
      .order('created_at', { ascending: false })
      .limit(50)

    if (errorConsulta) {
      setError('No se pudieron cargar los prospectos: ' + errorConsulta.message)
    } else {
      const encontrados = (data ?? []) as Prospecto[]
      setProspectos(encontrados)
      setElegidos(Object.fromEntries(
        encontrados.map((p) => [p.id, p.agent_id ?? ''])
      ))
      setBorradores(Object.fromEntries(
        encontrados.map((p) => [p.id, p.notes ?? ''])
      ))
    }

    // Solo el administrador necesita la lista de asesores.
    if (esAdmin) {
      const { data: agentes, error: errorAgentes } = await supabase
        .from('profiles')
        .select('id, name')
        .eq('role', 'agent')
        .eq('active', true)
        .order('name')

      if (errorAgentes) {
        setError('No se pudieron cargar los asesores: ' + errorAgentes.message)
        setAsesores([])
      } else {
        setAsesores(agentes ?? [])
      }
    } else {
      setAsesores([])
    }

    setCargando(false)
  }

  useEffect(() => {
    void cargar()
  }, [])

  async function cambiarEstado(id: string, estado: Estado) {
    setActualizando(id)
    setError('')
    setMensaje('')

    try {
      const { error: errorCambio } = await supabase.rpc(
        'dci_change_lead_status',
        {
          p_lead_id: id,
          p_status: estado
        }
      )

      if (errorCambio) {
        setError('No se pudo cambiar el estado: ' + errorCambio.message)
        return
      }

      setProspectos((anteriores) =>
        anteriores.map((p) =>
          p.id === id ? { ...p, status: estado } : p
        )
      )
      setMensaje('Estado actualizado correctamente.')
    } catch {
      setError('Error de conexión. Intenta otra vez.')
    } finally {
      setActualizando(null)
    }
  }

  async function guardarNotas(id: string) {
    const notas = (borradores[id] ?? '').trim()

    if (notas.length > 2000) {
      setError('Las notas no pueden superar los 2000 caracteres.')
      return
    }

    setGuardandoNotas(id)
    setError('')
    setMensaje('')

    try {
      const { error: errorNotas } = await supabase.rpc(
        'dci_update_lead_notes',
        {
          p_lead_id: id,
          p_notes: notas
        }
      )

      if (errorNotas) {
        setError('No se pudieron guardar las notas: ' + errorNotas.message)
        return
      }

      setProspectos((anteriores) =>
        anteriores.map((p) =>
          p.id === id ? { ...p, notes: notas } : p
        )
      )
      setBorradores((anteriores) => ({ ...anteriores, [id]: notas }))
      setMensaje('Notas guardadas correctamente.')
    } catch {
      setError('Error de conexión al guardar las notas.')
    } finally {
      setGuardandoNotas(null)
    }
  }

  async function asignarProspecto(id: string) {
    if (!esAdmin) return

    const prospecto = prospectos.find((p) => p.id === id)
    if (!prospecto) return

    const elegido = elegidos[id] ?? prospecto.agent_id ?? ''
    if (elegido === (prospecto.agent_id ?? '')) return

    setAsignando(id)
    setError('')
    setMensaje('')

    try {
      const { error: errorAsignacion } = await supabase.rpc(
        'dci_assign_lead',
        {
          p_lead_id: id,
          p_agent_id: elegido || null
        }
      )

      if (errorAsignacion) {
        setError('No se pudo asignar el prospecto: ' + errorAsignacion.message)
        return
      }

      setProspectos((anteriores) =>
        anteriores.map((p) =>
          p.id === id ? { ...p, agent_id: elegido || null } : p
        )
      )
      setMensaje('Asignación actualizada correctamente.')
    } catch {
      setError('Error de conexión al asignar el prospecto.')
    } finally {
      setAsignando(null)
    }
  }

  return (
    <section className="dci-crm">
      <header className="dci-crm-header">
        <div>
          <span className="dci-crm-eyebrow">DCI / CRM</span>
      <h2>{esAdmin ? 'Prospectos' : 'Mis prospectos'}</h2>
      <p>
        {esAdmin
          ? 'Personas interesadas en las propiedades de DCI.'
          : 'Contactos que tienes asignados para darles seguimiento.'}
      </p>
        </div>

      <button
        className="dci-crm-refresh"
        type="button"
        onClick={() => void cargar()}
        disabled={cargando || actualizando !== null || guardandoNotas !== null || asignando !== null}
      >
        {cargando ? 'Cargando...' : 'Actualizar prospectos'}
      </button>
      </header>

      {error && <p role="alert" className="dci-crm-alert">{error}</p>}
      {mensaje && <p role="status" className="dci-crm-success">{mensaje}</p>}
      {cargando && <p>Cargando prospectos...</p>}

      {!cargando && !error && prospectos.length === 0 && (
        <p>No hay prospectos para mostrar.</p>
      )}

      {!cargando && prospectos.length > 0 && (
        <div className="dci-crm-metrics" aria-label="Estados de los prospectos cargados">
          {estados.map((estado) => (
            <div className="dci-crm-metric" key={estado.valor}>
              <span>{estado.nombre}</span>
              <strong>{prospectos.filter((p) => p.status === estado.valor).length}</strong>
            </div>
          ))}
          <small>Resumen de los últimos {prospectos.length} prospectos visibles (máximo 50).</small>
        </div>
      )}

      <div className="dci-crm-grid">
      {!cargando && prospectos.map((p) => {
        const propiedad = Array.isArray(p.properties)
          ? p.properties[0]?.title
          : p.properties?.title

        return (
          <article
            key={p.id}
            className="dci-crm-contact"
          >
            <div className="dci-crm-contact-header">
              <h3>{p.name}</h3>
              <span className={`dci-crm-status dci-crm-status-${p.status}`}>
                {estados.find((estado) => estado.valor === p.status)?.nombre ?? p.status}
              </span>
            </div>

            <div className="dci-crm-field">
              <label htmlFor={`estado-${p.id}`}>
                <strong>Estado: </strong>
              </label>
              <select
                id={`estado-${p.id}`}
                value={p.status}
                disabled={actualizando !== null || guardandoNotas !== null || asignando !== null}
                onChange={(e) => {
                  void cambiarEstado(p.id, e.target.value as Estado)
                }}
              >
                {estados.map((estado) => (
                  <option key={estado.valor} value={estado.valor}>
                    {estado.nombre}
                  </option>
                ))}
              </select>
              {actualizando === p.id && <span> Guardando...</span>}
            </div>

            <div className="dci-crm-details">
            <p><strong>Propiedad:</strong> {propiedad ?? 'Sin información'}</p>
            <p><strong>Correo:</strong> {p.email ?? 'No proporcionado'}</p>
            <p><strong>Teléfono:</strong> {p.phone ?? 'No proporcionado'}</p>
            <p><strong>Mensaje:</strong> {p.message ?? 'Sin mensaje'}</p>
            </div>
            {esAdmin && (
              <div className="dci-crm-field dci-crm-assignment">
                <label htmlFor={`asesor-lead-${p.id}`}>
                  <strong>Asesor responsable</strong>
                </label>
                <br />
                <select
                  id={`asesor-lead-${p.id}`}
                  value={elegidos[p.id] ?? p.agent_id ?? ''}
                  onChange={(e) =>
                    setElegidos((anteriores) => ({
                      ...anteriores,
                      [p.id]: e.target.value
                    }))
                  }
                  disabled={
                    cargando || actualizando !== null ||
                    guardandoNotas !== null || asignando !== null
                  }
                >
                  <option value="">Sin asignar</option>
                  {p.agent_id && !asesores.some((a) => a.id === p.agent_id) && (
                    <option value={p.agent_id}>Asesor no disponible</option>
                  )}
                  {asesores.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
                {' '}
                <button
                  type="button"
                  onClick={() => void asignarProspecto(p.id)}
                  disabled={
                    cargando || actualizando !== null ||
                    guardandoNotas !== null || asignando !== null ||
                    (elegidos[p.id] ?? p.agent_id ?? '') === (p.agent_id ?? '')
                  }
                >
                  {asignando === p.id ? 'Guardando...' : 'Guardar asignación'}
                </button>
              </div>
            )}

            <div className="dci-crm-field dci-crm-notes">
              <label htmlFor={`notas-${p.id}`}>
                <strong>Notas de seguimiento</strong>
              </label>
              <br />
              <textarea
                id={`notas-${p.id}`}
                value={borradores[p.id] ?? ''}
                onChange={(e) =>
                  setBorradores((anteriores) => ({
                    ...anteriores,
                    [p.id]: e.target.value
                  }))
                }
                placeholder="Ej. Contacté al cliente; pendiente confirmar visita."
                rows={3}
                maxLength={2000}
                disabled={guardandoNotas !== null || actualizando !== null || asignando !== null}
              />
              <br />
              <small>{(borradores[p.id] ?? '').length}/2000 caracteres</small>
              <br />
              <button
                type="button"
                disabled={
                  guardandoNotas !== null ||
                  actualizando !== null ||
                  asignando !== null ||
                  (borradores[p.id] ?? '').trim() === (p.notes ?? '')
                }
                onClick={() => void guardarNotas(p.id)}
              >
                {guardandoNotas === p.id ? 'Guardando notas...' : 'Guardar notas'}
              </button>
            </div>

            <small className="dci-crm-date">
              Recibido: {new Date(p.created_at).toLocaleString('es-MX')}
            </small>
          </article>
        )
      })}
      </div>
    </section>
  )
}
