
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import PanelProspectos from './PanelProspectos'
import './PanelAdmin.css'
import './GestionPropiedades.css'
import VentanaPropiedad from './VentanaPropiedad'
import DatosPropiedad from './DatosPropiedad'


const clasificaciones: Record<string, string> = {
  vertical: 'Vivienda vertical', horizontal: 'Vivienda horizontal',
  commercial: 'Comercial', land: 'Terreno'
}

type Casa = {
  id: string
  property_code: string
  classification: string | null
  condition: string | null
  delivery_stage: string | null
  operation: string
  type: string
  title: string
  description: string | null
  price: number
  city: string | null
  zone: string | null
  bedrooms: number | null
  bathrooms: number | null
  parking: number | null
  area_m2: number | null
  status: string
  published: boolean
}

function PanelAsesor({ uid }: { uid: string }) {
  const [seccion, setSeccion] = useState<'propiedades' | 'prospectos'>('propiedades')
  const [casas, setCasas] = useState<Casa[]>([])
  const [editando, setEditando] = useState<string | null>(null)
  const [pestana, setPestana] = useState('general')
  const [guardandoExtra, setGuardandoExtra] = useState(false)
  const [busqueda, setBusqueda] = useState('')
  const [filtro, setFiltro] = useState('todos')

  const [titulo, setTitulo] = useState('')
  const [precio, setPrecio] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [ciudad, setCiudad] = useState('')
  const [zona, setZona] = useState('')
  const [habitaciones, setHabitaciones] = useState('')
  const [banos, setBanos] = useState('')
  const [estacionamientos, setEstacionamientos] = useState('')
  const [metros, setMetros] = useState('')
  const [condicion, setCondicion] = useState('')
  const [entrega, setEntrega] = useState('')

  const [loading, setLoading] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [msg, setMsg] = useState('')

  // cargar las propiedades asignadas
  const cargar = useCallback(async () => {
    setLoading(true)
    setMsg('')

    const { data, error } = await supabase
      .from('properties')
      .select(`
        id, property_code, classification, condition, delivery_stage, operation, type, title, description, price,
        city, zone, bedrooms, bathrooms,
        parking, area_m2, status, published
      `)
      .eq('agent_id', uid)
      .order('created_at', { ascending: false })
      .limit(20)

    if (error) {
      console.error(error)
      setMsg('Error al cargar propiedades: ' + error.message)
    } else {
      setCasas(data ?? [])

      if (!data?.length) {
        setMsg('No tienes propiedades asignadas.')
      }
    }

    setLoading(false)
  }, [uid])

  useEffect(() => { void cargar() }, [cargar])

  // abrir el formulario con los datos actuales
  function editar(casa: Casa) {
    setEditando(casa.id)
    setPestana('general')

    setTitulo(casa.title)
    setPrecio(String(casa.price))
    setDescripcion(casa.description ?? '')
    setCiudad(casa.city ?? '')
    setZona(casa.zone ?? '')
    setHabitaciones(String(casa.bedrooms ?? ''))
    setBanos(String(casa.bathrooms ?? ''))
    setEstacionamientos(String(casa.parking ?? ''))
    setMetros(String(casa.area_m2 ?? ''))
    setCondicion(casa.condition ?? '')
    setEntrega(casa.delivery_stage ?? '')

    setMsg('')
  }

  // convertir un campo numerico opcional
  function numero(valor: string) {
    if (valor.trim() === '') {
      return null
    }

    return Number(valor)
  }

  // guardar los cambios
  async function guardar(e: FormEvent<HTMLFormElement>, id: string) {
    e.preventDefault()

    const valor = Number(precio)
    const hab = numero(habitaciones)
    const ban = numero(banos)
    const est = numero(estacionamientos)
    const area = numero(metros)

    if (
      !titulo.trim() ||
      !ciudad.trim() ||
      !Number.isFinite(valor) ||
      valor <= 0
    ) {
      setMsg('Revisa el título, ciudad y precio.')
      return
    }

    const cantidades = [hab, ban, est]

    if (
      cantidades.some(
        (n) => n !== null && (!Number.isInteger(n) || n < 0)
      )
    ) {
      setMsg('Habitaciones, baños y estacionamientos deben ser números enteros positivos o cero.')
      return
    }

    if (
      area !== null &&
      (!Number.isFinite(area) || area <= 0)
    ) {
      setMsg('Los metros cuadrados deben ser mayores que cero.')
      return
    }

    setGuardando(true)
    setMsg('')

    const { data, error } = await supabase
      .from('properties')
      .update({
        title: titulo.trim(),
        price: valor,
        description: descripcion.trim(),
        city: ciudad.trim(),
        zone: zona.trim(),
        bedrooms: hab,
        bathrooms: ban,
        parking: est,
        area_m2: area,
        ...(casas.find(c => c.id === id)?.operation === 'sale' ? { condition: condicion || null, delivery_stage: condicion === 'new' ? entrega || null : null } : {})
      })
      .eq('id', id)
      .eq('agent_id', uid)
      .select(`
        id, title, price, description,
        city, zone, bedrooms, bathrooms,
        parking, area_m2, condition, delivery_stage, classification
      `)
      .maybeSingle()

    if (error) {
      console.error(error)
      setMsg('Error al guardar: ' + error.message)
    } else if (!data) {
      setMsg('No se modificó la propiedad. Revisa tus permisos.')
    } else {
      setCasas((prev) =>
        prev.map((casa) =>
          casa.id === id
            ? { ...casa, ...data }
            : casa
        )
      )

      setEditando(null)
      setMsg('Cambios guardados correctamente.')
    }

    setGuardando(false)
  }

  return (
    <section className="dci-admin">
      <aside className="dci-admin-sidebar">
        <div className="dci-side-heading"><strong>Portal</strong><span>Asesor</span></div>
        <p className="dci-side-label">Gestión</p>

        <nav aria-label="Secciones del panel">
          <button
            type="button"
            aria-pressed={seccion === 'propiedades'}
            onClick={() => setSeccion('propiedades')}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m3 10 9-7 9 7v11H3z"/><path d="M9 21v-8h6v8"/></svg>
            Mis propiedades
          </button>
          <button
            type="button"
            aria-pressed={seccion === 'prospectos'}
            onClick={() => setSeccion('prospectos')}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 4v3"/></svg>
            Mis prospectos
          </button>
        </nav>
        <a className="dci-admin-catalogo" href="/" target="_blank" rel="noopener noreferrer">Ver sitio web <span aria-hidden="true">↗</span></a>
      </aside>

      <div className="dci-admin-main">
        <header className="dci-admin-header">
          <h2>{seccion === 'propiedades' ? 'Mis propiedades' : 'Mis prospectos'}</h2>
          <p>{seccion === 'propiedades'
            ? 'Consulta y edita los inmuebles que tienes asignados.'
            : 'Consulta y da seguimiento a los contactos que tienes asignados.'}</p>
        </header>

        <div className="dci-admin-inventory" hidden={seccion !== 'propiedades'}>
          <button type="button" onClick={cargar} disabled={loading}>
            {loading ? 'Cargando...' : 'Actualizar propiedades'}
          </button>

          {msg && <p role="status">{msg}</p>}

          <div className="dci-inventory-counts">
            <div><span>Asignadas</span><strong>{casas.length}</strong></div>
            <div><span>Publicadas</span><strong>{casas.filter(c => c.published).length}</strong></div>
            <div><span>Borradores</span><strong>{casas.filter(c => !c.published).length}</strong></div>
          </div>
          <div className="dci-list-toolbar"><h3>Mis propiedades</h3><input aria-label="Buscar propiedad" placeholder="Buscar por código, nombre o zona" value={busqueda} onChange={e => setBusqueda(e.target.value)} /><select aria-label="Filtrar publicación" value={filtro} onChange={e => setFiltro(e.target.value)}><option value="todos">Todas</option><option value="publicadas">Publicadas</option><option value="borradores">Borradores</option></select></div>
          <div className="dci-compact-list dci-agent-list">
          <div className="dci-compact-row dci-compact-head"><span>Propiedad</span><span>Precio</span><span>Publicación</span><span>Acciones</span></div>
          {casas.filter(c => [c.property_code,c.title,c.city,c.zone].filter(Boolean).join(' ').toLowerCase().includes(busqueda.toLowerCase()) && (filtro === 'todos' || (filtro === 'publicadas' && c.published) || (filtro === 'borradores' && !c.published))).map(casa => (
            <article key={casa.id} className="dci-compact-item"><div className="dci-compact-row">
              <div><strong>{casa.title}</strong><small>{casa.property_code} / {clasificaciones[casa.classification ?? ""] ?? "Sin clasificación"}</small><small>{[casa.city,casa.zone].filter(Boolean).join(', ')}</small></div>
              <span>{casa.price.toLocaleString('es-MX',{style:'currency',currency:'MXN'})}</span>
              <div><span className="dci-state">{casa.published ? 'Publicada' : 'Borrador'}</span><small>{({available:'Disponible',reserved:'Reservada',sold:'Vendida',rented:'Rentada'} as Record<string,string>)[casa.status] ?? casa.status}</small></div>
              <button type="button" onClick={() => editar(casa)}>Editar</button>
            </div></article>
          ))}
          </div>
          {casas.filter(c => c.id === editando).map(casa => <VentanaPropiedad key={casa.id} titulo={`${casa.property_code} - ${casa.title}`} cerrar={() => setEditando(null)} bloqueado={guardando || guardandoExtra}>
            {msg && <p role="status">{msg}</p>}
                <div className="dci-property-tabs"><button type="button" aria-pressed={pestana === 'general'} disabled={guardando || guardandoExtra} onClick={() => setPestana('general')}>Datos generales</button><button type="button" aria-pressed={pestana === 'extra'} disabled={guardando || guardandoExtra} onClick={() => setPestana('extra')}>Características</button></div>
                {pestana === 'extra' && <DatosPropiedad propiedadId={casa.id} uid={uid} alGuardarEstado={setGuardandoExtra} />}
                <div hidden={pestana !== 'general'}><form className="dci-admin-property-form dci-property-edit-grid" onSubmit={(e) => guardar(e, casa.id)}>
                  

                  <div>
                    <label htmlFor="titulo">Título</label>
                    <input
                      id="titulo"
                      value={titulo}
                      onChange={(e) => setTitulo(e.target.value)}
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="precio">Precio (MXN)</label>
                    <input
                      id="precio"
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={precio}
                      onChange={(e) => setPrecio(e.target.value)}
                      required
                    />
                  </div>

                  <div><label>Clasificación automática</label><p>{clasificaciones[casa.classification ?? ''] ?? 'Sin clasificación'}</p></div>
                  {casa.operation === 'sale' && <div><label htmlFor="condicion">Condición</label><select id="condicion" value={condicion} onChange={e => { setCondicion(e.target.value); setEntrega('') }}><option value="">Sin especificar</option><option value="new">Nueva</option><option value="used">Usada</option></select></div>}
                  {casa.operation === 'sale' && condicion === 'new' && <div><label htmlFor="entrega">Etapa de entrega</label><select id="entrega" value={entrega} onChange={e => setEntrega(e.target.value)}><option value="">Sin especificar</option><option value="presale">Preventa</option><option value="immediate">Entrega inmediata</option></select></div>}
                  <div className="dci-property-wide">
                    <label htmlFor="descripcion">Descripción</label>
                    <textarea
                      id="descripcion"
                      value={descripcion}
                      onChange={(e) => setDescripcion(e.target.value)}
                      rows={5}
                      maxLength={5000}
                    />
                  </div>

                  <div>
                    <label htmlFor="ciudad">Ciudad</label>
                    <input
                      id="ciudad"
                      value={ciudad}
                      onChange={(e) => setCiudad(e.target.value)}
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="zona">Zona</label>
                    <input
                      id="zona"
                      value={zona}
                      onChange={(e) => setZona(e.target.value)}
                    />
                  </div>

                  <div>
                    <label htmlFor="habitaciones">Habitaciones</label>
                    <input
                      id="habitaciones"
                      type="number"
                      min="0"
                      step="1"
                      value={habitaciones}
                      onChange={(e) => setHabitaciones(e.target.value)}
                    />
                  </div>

                  <div>
                    <label htmlFor="banos">Baños</label>
                    <input
                      id="banos"
                      type="number"
                      min="0"
                      step="1"
                      value={banos}
                      onChange={(e) => setBanos(e.target.value)}
                    />
                  </div>

                  <div>
                    <label htmlFor="estacionamientos">
                      Estacionamientos
                    </label>
                    <input
                      id="estacionamientos"
                      type="number"
                      min="0"
                      step="1"
                      value={estacionamientos}
                      onChange={(e) => setEstacionamientos(e.target.value)}
                    />
                  </div>

                  <div>
                    <label htmlFor="metros">Metros cuadrados</label>
                    <input
                      id="metros"
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={metros}
                      onChange={(e) => setMetros(e.target.value)}
                    />
                  </div>

                  <button type="submit" disabled={guardando}>
                    {guardando ? 'Guardando...' : 'Guardar cambios'}
                  </button>

                  <button
                    type="button"
                    disabled={guardando}
                    onClick={() => setEditando(null)}
                  >
                    Cancelar
                  </button>
                </form></div>
          </VentanaPropiedad>)}
        </div>

        <div hidden={seccion !== 'prospectos'}>
          <PanelProspectos esAdmin={false} />
        </div>
      </div>
    </section>
  )
}

export default PanelAsesor
