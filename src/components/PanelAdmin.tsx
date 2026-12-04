import FichaInterna from './FichaInterna'
import FiltrosInventario, { filtrosVacios, type Filtros } from './FiltrosInventario'
import { tipos, clasificaciones, tiposActivos, tipoClase } from '../lib/tiposPropiedad'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import SubirFotos from './SubirFotos'
import UbicacionPropiedad from './UbicacionPropiedad'
import VideoPropiedad from './VideoPropiedad'
import PanelProspectos from './PanelProspectos'
import PanelAsesores from './PanelAsesores'
import './PanelAdmin.css'
import './GestionPropiedades.css'
import VentanaPropiedad from './VentanaPropiedad'
import DatosPropiedad from './DatosPropiedad'



type Casa = {
  id: string
  property_code: string
  classification: string | null
  condition: string | null
  delivery_stage: string | null
  operation: string
  type: string
  title: string
  price: number
  city: string | null
  zone: string | null
  status: string
  published: boolean
  featured: boolean
  agent_id: string | null
}

type Asesor = {
  id: string
  name: string
}

function PanelAdmin() {
  const [seccion, setSeccion] = useState<'inventario' | 'prospectos' | 'asesores'>('inventario')
  const [detalle, setDetalle] = useState<string | null>(null)
  const [casas, setCasas] = useState<Casa[]>([])
  const [asesores, setAsesores] = useState<Asesor[]>([])

  const [filtros, setFiltros] = useState<Filtros>(filtrosVacios)
  const [pagina, setPagina] = useState(0)
  const [total, setTotal] = useState(0)
  const solicitud = useRef(0)
  const porPagina = 20
  const [filtro, setFiltro] = useState('todos')
  function cambiarPublicacionFiltro(valor: string) { setFiltro(valor); setPagina(0) }
  const [abierta, setAbierta] = useState<string | null>(null)
  const [pestana, setPestana] = useState('publicacion')
  const [guardandoExtra, setGuardandoExtra] = useState(false)
  const [mostrar, setMostrar] = useState(false)
  const [titulo, setTitulo] = useState('')
  const [precio, setPrecio] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [operacion, setOperacion] = useState('sale')
  const [tipo, setTipo] = useState('house')
  const [condicion, setCondicion] = useState('')
  const [entrega, setEntrega] = useState('')
  const [guardandoDatos, setGuardandoDatos] = useState(false)
  const [ciudad, setCiudad] = useState('')
  const [zona, setZona] = useState('')
  const [asesor, setAsesor] = useState('')

  const [loading, setLoading] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [msg, setMsg] = useState('')
  const [elegidos, setElegidos] = useState<Record<string, string>>({})
  const [asignando, setAsignando] = useState<string | null>(null)
  const [publicando, setPublicando] = useState<string | null>(null)
  const [destacando, setDestacando] = useState<string | null>(null)

  // cargar el inventario
  const cargar = useCallback(async () => {
    setLoading(true)
    setMsg('')

    const actual = ++solicitud.current
    let consulta = supabase.from('properties').select(`
        id, property_code, classification, condition, delivery_stage, operation, type, title, price, city, zone,
        status, published, featured, agent_id
      `, { count: 'exact' })
    const texto = filtros.busqueda.trim().replace(/["\\%*_,().]/g, ' ').trim()
    if (texto) consulta = consulta.or(['property_code','title','city','zone','neighborhood','description'].map(k => `${k}.ilike."%${texto}%"`).join(','))
    for (const [k, v] of Object.entries({operation:filtros.operacion,type:filtros.tipo,status:filtros.estatus,classification:filtros.clasificacion,condition:filtros.condicion,delivery_stage:filtros.entrega,furnishing:filtros.amueblado})) {
      if (v) consulta = consulta.eq(k, v)
    }
    for (const [k,v] of Object.entries({city:filtros.ciudad,zone:filtros.zona,state:filtros.estado,neighborhood:filtros.colonia})) {
      if (v.trim()) consulta = consulta.ilike(k, `%${v.trim()}%`)
    }
    if (filtros.recamaras) consulta = filtros.recamaras === '5+' ? consulta.gte('bedrooms',5) : consulta.eq('bedrooms', Number(filtros.recamaras))
    for (const [k,min,max] of [['price',filtros.precioMin,filtros.precioMax],['area_m2',filtros.areaMin,filtros.areaMax],['land_m2',filtros.terrenoMin,filtros.terrenoMax],['construction_m2',filtros.construccionMin,filtros.construccionMax]]) {
      if (min !== '') consulta = consulta.gte(k,Number(min))
      if (max !== '') consulta = consulta.lte(k,Number(max))
    }
    if (filtro === 'publicadas') consulta = consulta.eq('published',true)
    if (filtro === 'borradores') consulta = consulta.eq('published',false)
    if (filtro === 'destacadas') consulta = consulta.eq('featured',true)
    if (filtros.asesor === 'sin-asignar') consulta = consulta.is('agent_id',null)
    else if (filtros.asesor) consulta = consulta.eq('agent_id',filtros.asesor)
    const orden = filtros.orden
    const columna = orden === 'menor' || orden === 'mayor' ? 'price' : orden === 'nombre' ? 'title' : orden === 'modificacion' ? 'updated_at' : 'created_at'
    const { data, error, count } = await consulta.order(columna, { ascending: ['menor','nombre','antiguas'].includes(orden), nullsFirst: false }).order('id').range(pagina * porPagina, (pagina + 1) * porPagina - 1)
    if (actual !== solicitud.current) return
    setTotal(error ? 0 : count ?? 0)
    if (!error && pagina > 0 && (count ?? 0) <= pagina * porPagina) { setPagina(Math.max(0, Math.ceil((count ?? 0)/porPagina)-1)); return }
    if (error) {
      console.error(error)
      setCasas([])
      setMsg('Error al cargar propiedades: ' + error.message)
    } else {
      setCasas(data ?? [])

      if (!data?.length) {
        setMsg('No hay propiedades para mostrar.')
      }
    }

const { data: agentes, error: errorAgentes } = await supabase
  .from('profiles')
  .select('id, name')
  .eq('role', 'agent')
  .eq('active', true)
  .order('name')

if (actual !== solicitud.current) return
if (errorAgentes) {
  console.error(errorAgentes)
  setMsg('Error al cargar asesores: ' + errorAgentes.message)
} else {
  setAsesores(agentes ?? [])
}

    setLoading(false)
  }, [filtros, filtro, pagina])

  useEffect(() => { void cargar(); return () => { solicitud.current += 1 } }, [cargar])

  // abrir formulario y buscar asesores activos
  async function nuevo() {
    setMsg('')

    const { data, error } = await supabase
      .from('profiles')
      .select('id, name')
      .eq('role', 'agent')
      .eq('active', true)
      .order('name')

    if (error) {
      console.error(error)
      setMsg('Error al cargar asesores: ' + error.message)
      return
    }

    setAsesores(data ?? [])
    setMostrar(true)
  }

  // guardar una propiedad nueva
  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()

    const valor = Number(precio)

    if (
      !titulo.trim() ||
      !ciudad.trim() ||
      !tipo.trim() ||
      !Number.isFinite(valor) ||
      valor <= 0
    ) {
      setMsg('Revisa el título, ciudad, tipo y precio.')
      return
    }

    setGuardando(true)
    setMsg('')

    const { data, error } = await supabase
      .from('properties')
      .insert({
        title: titulo.trim(),
        description: descripcion.trim(),
        price: valor,
        operation: operacion,
        type: tipo,
        condition: operacion === 'sale' ? condicion || null : null,
        delivery_stage: operacion === 'sale' && condicion === 'new' ? entrega || null : null,
        city: ciudad.trim(),
        zone: zona.trim(),
        agent_id: asesor || null,
        status: 'available',
        published: false,
        featured: false
      })
      .select('id, title')
      .single()

    if (error) {
      console.error(error)
      setMsg('Error al crear propiedad: ' + error.message)
      setGuardando(false)
      return
    }

    if (!data) {
      setMsg('No se pudo confirmar que se creó la propiedad.')
      setGuardando(false)
      return
    }

    // limpiar el formulario
    setTitulo('')
    setPrecio('')
    setDescripcion('')
    setOperacion('sale')
    setTipo('house')
    setCondicion('')
    setEntrega('')
    setCiudad('')
    setZona('')
    setAsesor('')
    setMostrar(false)

    // actualizar inventario
    await cargar()

    setMsg('Propiedad creada correctamente como borrador.')
    setGuardando(false)
  }

  async function asignar(casa: Casa) {
    const elegido = elegidos[casa.id] ?? casa.agent_id ?? ''

    setAsignando(casa.id)
    setMsg('')

    const { error } = await supabase.rpc('dci_assign_property', {
      p_property_id: casa.id,
      p_agent_id: elegido || null
    })

    if (error) {
      console.error(error)
      setMsg('Error al asignar asesor: ' + error.message)
    } else {
      setCasas((prev) =>
        prev.map((c) =>
          c.id === casa.id
            ? { ...c, agent_id: elegido || null }
            : c
        )
      )

      setMsg('Asesor actualizado correctamente.')
    }

    setAsignando(null)
  }


  // publicar o retirar una propiedad del catalogo publico
  async function cambiarPublicacion(casa: Casa) {
    const accion = casa.published ? 'despublicar' : 'publicar'

    if (!window.confirm(`¿Seguro que deseas ${accion} "${casa.title}"?`)) {
      return
    }

    setPublicando(casa.id)
    setMsg('')

    try {
      const { error } = await supabase.rpc('dci_publish_property', {
        p_property_id: casa.id,
        p_published: !casa.published
      })

      if (error) {
        console.error(error)
        setMsg('Error al cambiar la publicación: ' + error.message)
        return
      }

      setCasas((prev) =>
        prev.map((c) =>
          c.id === casa.id
            ? { ...c, published: !casa.published }
            : c
        )
      )

      setMsg(casa.published
        ? 'Propiedad despublicada correctamente.'
        : 'Propiedad publicada correctamente.')
    } finally {
      setPublicando(null)
    }
  }

  // destacar o retirar una propiedad de la seleccion publica
  async function cambiarDestacada(casa: Casa) {
    if (destacando !== null) return

    const valor = !casa.featured
    setDestacando(casa.id)
    setMsg('')

    try {
      const { error } = await supabase.rpc('dci_feature_property', {
        p_property_id: casa.id,
        p_featured: valor
      })

      if (error) {
        setMsg('Error al actualizar destacados: ' + error.message)
        return
      }

      setCasas((prev) => prev.map((c) =>
        c.id === casa.id ? { ...c, featured: valor } : c
      ))
      setMsg(valor
        ? 'Propiedad destacada correctamente.'
        : 'Propiedad retirada de destacados.')
    } catch (error) {
      console.error(error)
      setMsg('No se pudo confirmar el cambio de destacados. Actualiza el inventario.')
    } finally {
      setDestacando(null)
    }
  }

  async function guardarDatos(e: FormEvent<HTMLFormElement>, casa: Casa) {
    e.preventDefault()
    if (guardandoDatos || casa.operation !== 'sale') return
    setGuardandoDatos(true)
    setMsg('')
    try {
      const { data, error } = await supabase.from('properties').update({
        condition: condicion || null,
        delivery_stage: condicion === 'new' ? entrega || null : null
      }).eq('id', casa.id).select('id, condition, delivery_stage, classification').maybeSingle()
      if (error) throw error
      if (!data) { setMsg('No se modificó la propiedad. Revisa los permisos.'); return }
      setCasas(prev => prev.map(c => c.id === casa.id ? { ...c, ...data } : c))
      setMsg('Clasificación guardada correctamente.')
    } catch (err) {
      console.error(err)
      setMsg('No se pudieron guardar los datos. Revisa los permisos o la conexión.')
    } finally { setGuardandoDatos(false) }
  }

  return (
    <section className="dci-admin">
      <aside className="dci-admin-sidebar">
        <div className="dci-side-heading"><strong>Portal</strong><span>Administrador</span></div>
        <p className="dci-side-label">Gestión</p>

        <nav aria-label="Secciones del panel">
          <button
            type="button"
            aria-pressed={seccion === 'inventario' && filtro !== 'destacadas'}
            onClick={() => { setSeccion('inventario'); cambiarPublicacionFiltro('todos') }}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m3 10 9-7 9 7v11H3z"/><path d="M9 21v-8h6v8"/></svg>
            Inventario
          </button>
          <button
            type="button"
            aria-pressed={seccion === 'prospectos'}
            onClick={() => setSeccion('prospectos')}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 4v3"/></svg>
            Prospectos
          </button>
          <button
            type="button"
            aria-pressed={seccion === 'asesores'}
            onClick={() => setSeccion('asesores')}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="12" cy="9" r="3"/><path d="M6 18a6 6 0 0 1 12 0"/></svg>
            Asesores
          </button>
          <button type="button" aria-pressed={seccion === 'inventario' && filtro === 'destacadas'} onClick={() => { setSeccion('inventario'); cambiarPublicacionFiltro('destacadas') }}>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z"/></svg>
            Destacadas
          </button>
        </nav>
        <a className="dci-admin-catalogo" href="/">Ver sitio web <span aria-hidden="true">↗</span></a>
      </aside>

      <div className="dci-admin-main">
        <header className="dci-admin-header">
          <h2>{seccion === 'inventario' ? 'Inventario de propiedades' : seccion === 'prospectos' ? 'Gestión de prospectos' : 'Gestión de asesores'}</h2>
          <p>{seccion === 'inventario'
            ? 'Administra tus inmuebles, publicaciones y asesores responsables.'
            : seccion === 'prospectos'
              ? 'Consulta y da seguimiento a los contactos de DCI.'
              : 'Configura los perfiles profesionales visibles en el catálogo.'}</p>
        </header>

        <div className="dci-admin-inventory" hidden={seccion !== 'inventario'}>

          <button
            type="button"
            onClick={cargar}
            disabled={loading || destacando !== null}
          >
            {loading ? 'Cargando...' : 'Actualizar inventario'}
          </button>

          <button
            type="button"
            onClick={nuevo}
            style={{ marginLeft: '10px' }}
          >
            + Agregar propiedad
          </button>

          {msg && <p role="status">{msg}</p>}

          {mostrar && (
            <VentanaPropiedad titulo="Agregar propiedad" cerrar={() => setMostrar(false)} bloqueado={guardando}>
            {msg && <p role="status">{msg}</p>}
            <form
              onSubmit={guardar}
              className="dci-admin-property-form dci-property-edit-grid"
            >
              <div className="dci-property-wide"><p>El código se genera automáticamente al guardar.</p></div>

              <div>
                <label htmlFor="nuevo-titulo">Título</label>
                <input
                  id="nuevo-titulo"
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  placeholder="Casa en San Pedro"
                  required
                />
              </div>

              <div>
                <label htmlFor="nuevo-precio">Precio (MXN)</label>
                <input
                  id="nuevo-precio"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={precio}
                  onChange={(e) => setPrecio(e.target.value)}
                  required
                />
              </div>

              <div>
                <label htmlFor="nuevo-operacion">Operación</label>
                <select
                  id="nuevo-operacion"
                  value={operacion}
                  onChange={(e) => { setOperacion(e.target.value); setCondicion(''); setEntrega('') }}
                >
                  <option value="sale">Venta</option>
                  <option value="rent">Renta</option>
                </select>
              </div>

              <div>
                <label htmlFor="nuevo-tipo">Tipo de inmueble</label>
                <select
                  id="nuevo-tipo"
                  value={tipo}
                  onChange={(e) => setTipo(e.target.value)}
                >
                  {tiposActivos.map(t => <option key={t} value={t}>{tipos[t]}</option>)}
                </select>
              </div>

              <div><label>Clasificación automática</label><p>{clasificaciones[tipoClase[tipo]] ?? 'Sin clasificación'}</p></div>
              {operacion === 'sale' && <div><label htmlFor="nuevo-condicion">Condición</label><select id="nuevo-condicion" value={condicion} onChange={e => { setCondicion(e.target.value); setEntrega('') }}><option value="">Sin especificar</option><option value="new">Nueva</option><option value="used">Usada</option></select></div>}
              {operacion === 'sale' && condicion === 'new' && <div><label htmlFor="nuevo-entrega">Etapa de entrega</label><select id="nuevo-entrega" value={entrega} onChange={e => setEntrega(e.target.value)}><option value="">Sin especificar</option><option value="presale">Preventa</option><option value="immediate">Entrega inmediata</option></select></div>}
              <div className="dci-property-wide">
                <label htmlFor="nuevo-descripcion">
                  Descripción
                </label>
                <textarea
                  id="nuevo-descripcion"
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  rows={4}
                  maxLength={5000}
                  placeholder="Describe la propiedad..."
                />
              </div>

              <div>
                <label htmlFor="nuevo-ciudad">Ciudad</label>
                <input
                  id="nuevo-ciudad"
                  value={ciudad}
                  onChange={(e) => setCiudad(e.target.value)}
                  required
                />
              </div>

              <div>
                <label htmlFor="nuevo-zona">Zona o colonia</label>
                <input
                  id="nuevo-zona"
                  value={zona}
                  onChange={(e) => setZona(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="nuevo-asesor">
                  Asesor responsable
                </label>
                <select
                  id="nuevo-asesor"
                  value={asesor}
                  onChange={(e) => setAsesor(e.target.value)}
                >
                  <option value="">Sin asignar</option>

                  {asesores.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>

              <p>
                La propiedad comenzará como borrador
                y no aparecerá en el catálogo público.
              </p>

              <button type="submit" disabled={guardando}>
                {guardando ? 'Guardando...' : 'Guardar propiedad'}
              </button>

              <button
                type="button"
                disabled={guardando}
                onClick={() => setMostrar(false)}
              >
                Cancelar
              </button>
            </form>
            </VentanaPropiedad>
          )}

          <div className="dci-inventory-counts" aria-label="Resumen de propiedades cargadas">
<div><span>Resultados de búsqueda</span><strong>{total}</strong></div>
<div><span>Publicadas en esta página</span><strong>{casas.filter(c => c.published).length}</strong></div>
<div><span>Destacadas en esta página</span><strong>{casas.filter(c => c.featured && c.published).length}</strong></div>
</div>
<FiltrosInventario filtros={filtros} aplicar={v => { setPagina(0); setFiltros(v) }} publicacion={filtro} cambiarPublicacion={cambiarPublicacionFiltro} ocupado={loading} asesores={asesores} />
<div className="dci-list-toolbar"><h3>Propiedades registradas</h3><span>{loading ? 'Cargando…' : `${total} resultados`}</span></div>
<div className="dci-compact-list">
<div className="dci-compact-row dci-compact-head"><span>Propiedad</span><span>Precio</span><span>Publicación</span><span>Asesor</span><span>Acciones</span></div>
{casas.map(casa => (
<article key={casa.id} className="dci-compact-item">
<div className="dci-compact-row">
<div><strong>{casa.title}</strong><small>{casa.property_code} / {tipos[casa.type] ?? casa.type} / {clasificaciones[casa.classification ?? ""] ?? "Sin clasificación"}</small><small>{[casa.city,casa.zone].filter(Boolean).join(', ')}</small></div>
<span>{casa.price.toLocaleString('es-MX',{style:'currency',currency:'MXN'})}</span>
<div><span className="dci-state">{casa.published ? 'Publicada' : 'Borrador'}</span><small>{({available:'Disponible',reserved:'Reservada',sold:'Vendida',rented:'Rentada'} as Record<string,string>)[casa.status] ?? casa.status}{casa.featured ? ' / Destacada' : ''}</small></div>
<span>{asesores.find(a => a.id === casa.agent_id)?.name ?? (casa.agent_id ? 'Asignado' : 'Sin asignar')}</span>
<div className="dci-ficha-row-actions"><button type="button" onClick={() => setDetalle(casa.id)}>Ver detalles</button><button type="button" aria-expanded={abierta === casa.id} onClick={() => { setAbierta(casa.id); setPestana('publicacion'); setCondicion(casa.condition ?? ''); setEntrega(casa.delivery_stage ?? ''); setMsg('') }}>Gestionar</button></div>
</div>
{detalle === casa.id && <FichaInterna propiedadId={casa.id} asesor={asesores.find(a => a.id === casa.agent_id)?.name ?? (casa.agent_id ? 'Asignado' : 'Sin asignar')} cerrar={() => setDetalle(null)} gestionar={() => { setDetalle(null); setAbierta(casa.id); setPestana('publicacion'); setCondicion(casa.condition ?? ''); setEntrega(casa.delivery_stage ?? ''); setMsg('') }} />}
{abierta === casa.id && <VentanaPropiedad titulo={`${casa.property_code} - ${casa.title}`} cerrar={() => { setAbierta(null); void cargar() }} bloqueado={guardandoExtra || guardandoDatos || publicando !== null || destacando !== null || asignando !== null}>
              <div className="dci-property-tabs" aria-label="Secciones de gestión">
                {Object.entries({publicacion:'Publicación', datos:'Clasificación', caracteristicas:'Características', asesor:'Asesor', ubicacion:'Ubicación', fotos:'Fotografías', video:'Video'}).map(([id, nombre]) => <button key={id} type="button" aria-pressed={pestana === id} disabled={guardandoExtra} onClick={() => setPestana(id)}>{nombre}</button>)}
              </div>
              {msg && <p role="status">{msg}</p>}
              <div hidden={pestana !== 'publicacion'} className="dci-property-options">
              <section><h3>Publicación</h3><p>{casa.published ? 'Visible en el catálogo' : 'Borrador'}</p>
              <button
                type="button"
                onClick={() => cambiarPublicacion(casa)}
                disabled={publicando === casa.id}
              >
                {publicando === casa.id
                  ? 'Guardando...'
                  : casa.published
                    ? 'Despublicar propiedad'
                    : 'Publicar propiedad'}
              </button>

              </section><section><h3>Destacada</h3>
                <p>Destacada: {casa.featured ? 'Sí' : 'No'}</p>
                <button
                  type="button"
                  aria-pressed={casa.featured}
                  disabled={destacando !== null || loading || guardando}
                  onClick={() => cambiarDestacada(casa)}
                >
                  {destacando === casa.id
                    ? 'Guardando...'
                    : casa.featured
                      ? 'Quitar de destacados'
                      : '★ Destacar propiedad'}
                </button>
                {!casa.published && casa.featured && (
                  <p>Esta propiedad no será visible mientras sea borrador.</p>
                )}
              </section></div>
              <div hidden={pestana !== 'datos'}>
                <form className="dci-admin-property-form dci-property-edit-grid" onSubmit={e => guardarDatos(e, casa)}>
                  <div><label>Clasificación automática</label><p>{clasificaciones[casa.classification ?? ''] ?? 'Sin clasificación'}</p></div>
                  {casa.operation === 'sale' ? <><div><label htmlFor="gestion-condicion">Condición</label><select id="gestion-condicion" value={condicion} disabled={guardandoDatos} onChange={e => { setCondicion(e.target.value); setEntrega('') }}><option value="">Sin especificar</option><option value="new">Nueva</option><option value="used">Usada</option></select></div>
                  {condicion === 'new' && <div><label htmlFor="gestion-entrega">Etapa de entrega</label><select id="gestion-entrega" value={entrega} disabled={guardandoDatos} onChange={e => setEntrega(e.target.value)}><option value="">Sin especificar</option><option value="presale">Preventa</option><option value="immediate">Entrega inmediata</option></select></div>}
                  <div className="dci-property-wide"><button type="submit" disabled={guardandoDatos}>{guardandoDatos ? 'Guardando...' : 'Guardar clasificación'}</button></div></> : <p>La condición y etapa se configuran para propiedades en venta.</p>}
                </form>
              </div>
              {pestana === 'caracteristicas' && <DatosPropiedad propiedadId={casa.id} tipo={casa.type} incluirBasicos alGuardarEstado={setGuardandoExtra} />}
              <div hidden={pestana !== 'asesor'} className="dci-property-assignment">
                <label htmlFor={`asesor-${casa.id}`}>
                  Asesor responsable
                </label>

                <select
                  id={`asesor-${casa.id}`}
                  value={elegidos[casa.id] ?? casa.agent_id ?? ''}
                  onChange={(e) =>
                    setElegidos((prev) => ({
                      ...prev,
                      [casa.id]: e.target.value
                    }))
                  }
                >
                  <option value="">Sin asignar</option>

                  {asesores.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  disabled={asignando === casa.id}
                  onClick={() => asignar(casa)}
                >
                  {asignando === casa.id
                    ? 'Guardando...'
                    : 'Guardar asignación'}
                </button>
              </div>

              <div hidden={pestana !== 'ubicacion'}><UbicacionPropiedad propiedadId={casa.id} /></div>
              <div hidden={pestana !== 'video'}><VideoPropiedad propiedadId={casa.id} /></div>
              <div hidden={pestana !== 'fotos'}><SubirFotos propiedadId={casa.id} /></div>
            </VentanaPropiedad>}
            </article>
          ))}
</div>
<div className="dci-inv-pages"><button type="button" disabled={loading || pagina === 0} onClick={() => setPagina(p => p - 1)}>Anterior</button><span>Página {pagina + 1} de {Math.max(1, Math.ceil(total / porPagina))}</span><button type="button" disabled={loading || (pagina + 1) * porPagina >= total} onClick={() => setPagina(p => p + 1)}>Siguiente</button></div>

        </div>

        <div hidden={seccion !== 'prospectos'}>
          <PanelProspectos esAdmin={true} />
        </div>

        {seccion === 'asesores' && <PanelAsesores />}
      </div>
    </section>
  )
}

export default PanelAdmin
