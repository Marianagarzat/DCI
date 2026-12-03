import { useEffect, useRef, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import './PanelProspectos.css'

type Estado = 'new' | 'follow_up' | 'appointment' | 'visit' | 'negotiation' | 'sold' | 'lost'

const origenes = {
  website: 'Página web', whatsapp: 'WhatsApp', phone: 'Llamada telefónica',
  instagram: 'Instagram', facebook: 'Facebook', referral: 'Referido',
  in_person: 'En persona', other: 'Otro'
} as const

type Origen = keyof typeof origenes

type Propiedad = {
  title: string
  property_code: string
}

function nombrePropiedad(valor: Propiedad | Propiedad[] | null) {
  const p = Array.isArray(valor) ? valor[0] : valor
  return p ? [p.property_code, p.title].filter(Boolean).join(" - ") : undefined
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
  source: Origen
  notes: string | null
  agent_id: string | null
  created_at: string
  properties: Propiedad | Propiedad[] | null
}

const estados: { valor: Estado; nombre: string }[] = [
  { valor: 'new', nombre: 'Contacto inicial' },
  { valor: 'follow_up', nombre: 'Seguimiento' },
  { valor: 'appointment', nombre: 'Cita' },
  { valor: 'visit', nombre: 'Visita' },
  { valor: 'negotiation', nombre: 'Negociación' },
  { valor: 'sold', nombre: 'Vendido' },
  { valor: 'lost', nombre: 'Descartado / Perdido' }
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
  const [mostrarNuevo, setMostrarNuevo] = useState(false)
  const [seleccion, setSeleccion] = useState<string | null>(null)
  const [busqueda, setBusqueda] = useState('')
  const [filtro, setFiltro] = useState('')
  const visibles = prospectos.filter(p => (!filtro || p.status === filtro) && [p.name, p.email, p.phone, nombrePropiedad(p.properties)].some(v => (v ?? '').toLowerCase().includes(busqueda.trim().toLowerCase())))
  const ocupado = cargando || actualizando !== null || guardandoNotas !== null || asignando !== null
  const pendientes = prospectos.some(p => (borradores[p.id] ?? '').trim() !== (p.notes ?? '') || (elegidos[p.id] ?? '') !== (p.agent_id ?? ''))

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
        source,
        notes,
        agent_id,
        created_at,
        properties(title, property_code)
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
          
      
      <p>
        {esAdmin
          ? 'Personas interesadas en las propiedades de DCI.'
          : 'Contactos que tienes asignados para darles seguimiento.'}
      </p>
        </div>

      <div className="dci-crm-actions">
      <button type="button" disabled={ocupado || mostrarNuevo} onClick={() => {
        if (pendientes && !window.confirm('Hay notas o asignaciones sin guardar. ¿Continuar?')) return
        setMostrarNuevo(true)
        setMensaje('')
      }}>+ Nuevo prospecto</button>
      <button
        className="dci-crm-refresh"
        type="button"
        onClick={() => { if (!pendientes || window.confirm('¿Descartar los cambios sin guardar?')) void cargar() }}
        disabled={ocupado || mostrarNuevo}
      >
        {cargando ? 'Cargando...' : 'Actualizar prospectos'}
      </button>
      </div>
      </header>

      {mostrarNuevo && <Ventana titulo="Nuevo prospecto" cerrar={() => {}} ocultarCerrar><NuevoProspecto esAdmin={esAdmin} onCancelar={() => setMostrarNuevo(false)} onCreado={async () => {
        setMostrarNuevo(false)
        await cargar()
        setMensaje('Prospecto registrado correctamente.')
      }} /></Ventana>}

      {error && <p role="alert" className="dci-crm-alert">{error}</p>}
      {mensaje && <p role="status" className="dci-crm-success">{mensaje}</p>}
      {cargando && <p>Cargando prospectos...</p>}

      {!mostrarNuevo && !cargando && !error && prospectos.length === 0 && (
        <p>No hay prospectos para mostrar.</p>
      )}

      {!mostrarNuevo && !cargando && prospectos.length > 0 && (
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

      {!cargando && <>
        <div className="dci-list-toolbar"><input aria-label="Buscar prospectos" placeholder="Buscar por nombre, contacto o propiedad" value={busqueda} onChange={e => setBusqueda(e.target.value)} /><select aria-label="Filtrar estado" value={filtro} onChange={e => setFiltro(e.target.value)}><option value="">Todos los estados</option>{estados.map(e => <option key={e.valor} value={e.valor}>{e.nombre}</option>)}</select></div>
        <div className="dci-list-scroll"><table className="dci-list-table"><thead><tr><th>Cliente</th><th>Contacto</th><th>Propiedad</th><th>Estado</th>{esAdmin && <th>Asesor</th>}<th>Acciones</th></tr></thead><tbody>
        {visibles.map(p => <tr key={p.id}><td><strong>{p.name}</strong><small>{origenes[p.source] ?? p.source}</small></td><td>{p.phone || p.email || 'Sin contacto'}</td><td>{(nombrePropiedad(p.properties)) ?? 'Sin propiedad visible'}</td><td><span className="dci-list-status">{estados.find(e => e.valor === p.status)?.nombre ?? p.status}</span></td>{esAdmin && <td>{asesores.find(a => a.id === p.agent_id)?.name ?? (p.agent_id ? 'Asesor no disponible' : 'Sin asignar')}</td>}<td><button type="button" disabled={ocupado || mostrarNuevo} onClick={() => {setSeleccion(p.id); setError(''); setMensaje('')}}>Gestionar</button></td></tr>)}
        </tbody></table>{visibles.length === 0 && <p className="dci-list-empty">No hay resultados.</p>}</div>
      </>}
      <div className="dci-crm-grid">

      {!mostrarNuevo && !cargando && prospectos.filter(p => p.id === seleccion).map((p) => {
        const propiedad = nombrePropiedad(p.properties)

        return (
          <Ventana key={p.id} titulo={p.name} cerrar={() => { if (ocupado) return; setSeleccion(null) }}>
          {error && <p role="alert" className="dci-crm-alert">{error}</p>}
          {mensaje && <p role="status" className="dci-crm-success">{mensaje}</p>}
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
            <p><strong>Propiedad:</strong> {propiedad ?? 'Sin propiedad visible'}</p>
            <p><strong>Origen:</strong> {origenes[p.source] ?? p.source}</p>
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
          </article></Ventana>
        )
      })}
      </div>
    </section>
  )
}


type NuevoProps = {
  esAdmin: boolean
  onCancelar: () => void
  onCreado: () => Promise<void>
}

function NuevoProspecto({ esAdmin, onCancelar, onCreado }: NuevoProps) {
  const [nombre, setNombre] = useState('')
  const [correo, setCorreo] = useState('')
  const [telefono, setTelefono] = useState('')
  const [origen, setOrigen] = useState<Exclude<Origen, 'website'>>('whatsapp')
  const [propiedad, setPropiedad] = useState('')
  const [asesor, setAsesor] = useState('')
  const [notas, setNotas] = useState('')
  const [propiedades, setPropiedades] = useState<{ id: string; title: string; property_code: string }[]>([])
  const [agentes, setAgentes] = useState<Asesor[]>([])
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [errorOpciones, setErrorOpciones] = useState('')
  const bloqueo = useRef(false)

  useEffect(() => {
    let vigente = true
    async function cargarOpciones() {
      try {
        const { data: sesion, error: errorSesion } = await supabase.auth.getUser()
        if (errorSesion || !sesion.user) throw new Error('Inicia sesión nuevamente.')

        let consulta = supabase.from('properties').select('id, title, property_code')
        // El catálogo público también es visible para asesores; aquí solo
        // ofrecemos sus inmuebles asignados, tal como exige la función SQL.
        if (!esAdmin) consulta = consulta.eq('agent_id', sesion.user.id)
        const { data, error: errorCasas } = await consulta.order('title').limit(100)
        if (!vigente) return
        if (errorCasas) setErrorOpciones('No se pudieron cargar las propiedades. Puedes registrar sin propiedad.')
        else setPropiedades(data ?? [])

        if (esAdmin) {
          const { data: lista, error: errorAgentes } = await supabase.from('profiles')
            .select('id, name').eq('role', 'agent').eq('active', true).order('name')
          if (!vigente) return
          if (errorAgentes) setErrorOpciones(prev => [prev, 'No se pudieron cargar los asesores. Puedes registrar sin asignar.'].filter(Boolean).join(' '))
          else setAgentes(lista ?? [])
        }
      } catch (err) {
        if (vigente) setErrorOpciones(err instanceof Error ? err.message : 'No se pudieron cargar las opciones.')
      } finally {
        if (vigente) setCargando(false)
      }
    }
    void cargarOpciones()
    return () => { vigente = false }
  }, [esAdmin])

  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (bloqueo.current || cargando) return
    setError('')
    if (nombre.trim().length < 2 || (!correo.trim() && !telefono.trim())) {
      setError('Ingresa el nombre y al menos un correo o teléfono.')
      return
    }
    if (telefono.trim() && !/^\d{8,15}$/.test(telefono.replace(/[^0-9]/g, ''))) {
      setError('El teléfono debe contener entre 8 y 15 dígitos.')
      return
    }
    bloqueo.current = true
    setGuardando(true)
    try {
      const { data, error: errorGuardar } = await supabase.rpc('dci_create_manual_lead', {
        p_name: nombre.trim(),
        p_email: correo.trim() || null,
        p_phone: telefono.trim() || null,
        p_source: origen,
        p_property_id: propiedad || null,
        p_agent_id: esAdmin ? asesor || null : null,
        p_notes: notas.trim()
      })
      if (errorGuardar) throw new Error(errorGuardar.message)
      if (typeof data !== 'string' || !data) throw new Error('No se pudo confirmar el registro. Revisa la lista antes de volver a intentarlo.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error de conexión. Revisa la lista antes de volver a intentarlo.')
      bloqueo.current = false
      setGuardando(false)
      return
    }
    // El servidor confirmó el registro; cerrar el formulario y actualizar la lista.
    await onCreado()
  }

  return (
    <form className="dci-crm-new" onSubmit={guardar}>
      
      <p>Registra un contacto recibido fuera de la página web.</p>
      {errorOpciones && <p role="status" className="dci-crm-alert">{errorOpciones}</p>}
      {error && <p role="alert" className="dci-crm-alert">{error}</p>}
      <fieldset disabled={guardando}>
        <div className="dci-crm-new-fields">
          <label>Nombre completo<input required minLength={2} maxLength={100} value={nombre} onChange={e => setNombre(e.target.value)} autoComplete="off" /></label>
          <label>Correo electrónico<input type="email" maxLength={254} value={correo} onChange={e => setCorreo(e.target.value)} /></label>
          <label>Teléfono<input type="tel" maxLength={30} value={telefono} onChange={e => setTelefono(e.target.value)} /></label>
          <label>Origen del contacto<select value={origen} onChange={e => setOrigen(e.target.value as Exclude<Origen, 'website'>)}>
            {Object.entries(origenes).filter(([valor]) => valor !== 'website').map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
          </select></label>
          <label>Propiedad de interés (opcional)<select value={propiedad} disabled={cargando} onChange={e => setPropiedad(e.target.value)}>
            <option value="">Sin propiedad específica</option>
            {propiedades.map(p => <option key={p.id} value={p.id}>{p.property_code} - {p.title}</option>)}
          </select><small>Hasta 100 propiedades {esAdmin ? 'del inventario' : 'asignadas a ti'}.</small></label>
          {esAdmin ? <label>Asesor responsable<select value={asesor} disabled={cargando} onChange={e => setAsesor(e.target.value)}>
            <option value="">Sin asignar</option>
            {agentes.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select></label> : <p>El prospecto se asignará automáticamente a tu cuenta.</p>}
          <label className="dci-crm-new-wide">Notas iniciales<textarea rows={3} maxLength={2000} value={notas} onChange={e => setNotas(e.target.value)} /><small>{notas.length}/2000 caracteres</small></label>
        </div>
        <p>Ingresa al menos un medio de contacto. Registra únicamente datos que estés autorizado a utilizar.</p>
        <div className="dci-crm-actions">
          <button type="submit" disabled={cargando || guardando}>{guardando ? 'Registrando...' : 'Registrar prospecto'}</button>
          <button type="button" className="dci-crm-refresh" disabled={guardando} onClick={onCancelar}>Cancelar</button>
        </div>
      </fieldset>
    </form>
  )
}

export function Ventana({titulo, cerrar, children, ocultarCerrar = false}: {titulo: string; cerrar: () => void; ocultarCerrar?: boolean; children: import('react').ReactNode}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const dialog = ref.current; dialog?.showModal(); return () => { dialog?.close() } }, [])
  return <dialog ref={ref} className="dci-list-dialog" onCancel={e => {e.preventDefault(); cerrar()}}><div className="dci-list-dialog-head"><h2>{titulo}</h2>{!ocultarCerrar && <button type="button" onClick={cerrar}>Cerrar</button>}</div><div className="dci-list-dialog-body">{children}</div></dialog>
}
