import { tipos, tiposActivos, clasificaciones, aplicaCampo } from './lib/tiposPropiedad'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import Login from './components/Login'
import ResetPassword from './components/ResetPassword'
import FotoPortada from './components/FotoPortada'
import GaleriaFotos from './components/GaleriaFotos'
import FormularioContacto from './components/FormularioContacto'
import AsesorPublico from './components/AsesorPublico'
import { supabase } from './lib/supabase'
import logo from './assets/dci-logo.webp'
import fondo1 from './assets/dci-portada.webp'
import fondo2 from './assets/dci-portada-2.webp'
import fondo3 from './assets/dci-portada-3.webp'
import fondo4 from './assets/dci-portada-4.webp'
import './Catalogo.css'
import './Portal.css'

type Casa = {
  id: string
  property_code: string
  classification: string | null
  condition: string | null
  delivery_stage: string | null
  title: string
  description: string | null
  price: number
  old_price: number | null
  city: string | null
  zone: string | null
  type: string
  operation: string
  featured: boolean
  bedrooms: number | null
  bathrooms: number | null
  parking: number | null
  area_m2: number | null
  map_lat: number | null
  map_lng: number | null
}

const columnas = `id, property_code, classification, condition, delivery_stage, title, description, price, city, zone, type, operation,
          bedrooms, bathrooms, parking, area_m2, featured, old_price, map_lat, map_lng`

type CasaDetalle = Casa & {
  state: string | null
  neighborhood: string | null
  furnishing: string | null
  land_m2: number | null
  construction_m2: number | null
  front_m: number | null
  depth_m: number | null
  half_bathrooms: number | null
  floors: number | null
  floor_number: number | null
  clear_height_m: number | null
  loading_docks: number | null
  equipment: string[] | null
  amenities: string[] | null
}

const columnasDetalle = `${columnas}, state, neighborhood, furnishing, land_m2, construction_m2, front_m, depth_m, half_bathrooms, floors, floor_number, clear_height_m, loading_docks, equipment, amenities`

// Opciones comerciales de DCI. Se complementan con las ubicaciones publicadas.
const estadosMexico = [
  'Aguascalientes', 'Baja California', 'Baja California Sur', 'Campeche',
  'Chiapas', 'Chihuahua', 'Ciudad de México', 'Coahuila de Zaragoza', 'Colima',
  'Durango', 'Estado de México', 'Guanajuato', 'Guerrero', 'Hidalgo', 'Jalisco',
  'Michoacán de Ocampo', 'Morelos', 'Nayarit', 'Nuevo León', 'Oaxaca', 'Puebla',
  'Querétaro', 'Quintana Roo', 'San Luis Potosí', 'Sinaloa', 'Sonora', 'Tabasco',
  'Tamaulipas', 'Tlaxcala', 'Veracruz de Ignacio de la Llave', 'Yucatán', 'Zacatecas'
]
const ciudadesNuevoLeon = [
  'Abasolo', 'Allende', 'Apodaca', 'Benito Juárez', 'Cadereyta', 'Carretera Nacional',
  'Centro MTY', 'China', 'Cienega de Flores', 'Contry', 'Cumbres', 'Escobedo',
  'García', 'Guadalupe', 'Linares', 'Montemorelos', 'Monterrey', 'Pesquería',
  'Salinas Victoria', 'San Jeronimo', 'San Nicolás', 'San Pedro Garza García',
  'Santa Catarina', 'Santiago', 'Sur Mty', 'Valle', 'Valle Oriente', 'Valle Pte'
]
const zonasComerciales = ['Carretera Nacional', 'Centro MTY', 'Contry', 'Cumbres', 'San Jeronimo', 'Sur Mty', 'Valle', 'Valle Oriente', 'Valle Pte']
const aliasEstados: Record<string, string[]> = {
  'Estado de México': ['Edo. de Mexico', 'Edo. de México', 'Estado de Mexico', 'México'],
  'Coahuila de Zaragoza': ['Coahuila'], 'Michoacán de Ocampo': ['Michoacán'],
  'Veracruz de Ignacio de la Llave': ['Veracruz'], 'Nuevo León': ['Nuevo Leon'],
  'Ciudad de México': ['CDMX', 'Distrito Federal', 'Ciudad de Mexico']
}
const aliasCiudades: Record<string, string[]> = {
  'Benito Juárez': ['Juárez', 'Juarez'], 'Cadereyta': ['Cadereyta Jiménez'],
  'Cienega de Flores': ['Ciénega de Flores'], 'Escobedo': ['General Escobedo'],
  'San Nicolás': ['San Nicolás de los Garza', 'San Nicolas'],
  'San Pedro Garza García': ['San Pedro', 'San Pedro Garza Garcia'],
  'San Jeronimo': ['San Jerónimo'], 'Valle Pte': ['Valle Poniente']
}
function nombreCanonico(valor: string, alias: Record<string, string[]>) {
  return Object.entries(alias).find(([nombre, variantes]) => [nombre, ...variantes].includes(valor))?.[0] ?? valor
}
function variantesDe(valor: string, alias: Record<string, string[]>) {
  const nombre = nombreCanonico(valor, alias)
  return [nombre, ...(alias[nombre] ?? [])]
}
function opcionesUbicacion(valores: (string | null | undefined)[]) {
  return [...new Set(valores.filter((v): v is string => Boolean(v?.trim())))].sort((a,b) => a.localeCompare(b, 'es'))
}
type Ubicacion = { state: string | null; city: string | null; zone: string | null; neighborhood: string | null }
function coincideEstado(u: Ubicacion, estado: string) {
  return !estado || (u.state != null && variantesDe(estado, aliasEstados).includes(u.state))
}
function coincideCiudad(u: Ubicacion, ciudad: string) {
  if (!ciudad) return true
  const nombre = nombreCanonico(ciudad, aliasCiudades)
  const valores = variantesDe(nombre, aliasCiudades)
  return valores.includes(u.city ?? '') || (zonasComerciales.includes(nombre) && (valores.includes(u.zone ?? '') || valores.includes(u.neighborhood ?? '')))
}

const filtrosIniciales = {
  estado: '', ciudad: '', zona: '', operacion: '', tipo: '',
  clasificacion: '', condicion: '', entrega: '', precioMin: '', precioMax: '', orden: 'recientes'
}


const condiciones: Record<string, string> = { new: 'Nueva', used: 'Usada' }
const entregas: Record<string, string> = { presale: 'Preventa', immediate: 'Entrega inmediata' }
function opcion(q: URLSearchParams, campo: string, opciones: Record<string, string>) {
  const v = q.get(campo) ?? ''
  return Object.prototype.hasOwnProperty.call(opciones, v) ? v : ''
}
function datosComerciales(casa: Casa) {
  return [casa.classification && clasificaciones[casa.classification], casa.condition && condiciones[casa.condition], casa.delivery_stage && entregas[casa.delivery_stage]].filter(Boolean).join(' / ')
}

function tieneReduccion(casa: Casa): boolean {
  return casa.old_price !== null && casa.old_price > casa.price && casa.price > 0
}

function moneda(valor: number) {
  return valor.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' })
}

// Google Maps URLs: no requieren una clave ni una cuenta de facturacion.
function enlaceMapa(casa: Casa): string | null {
  const lat = casa.map_lat
  const lng = casa.map_lng
  if (lat == null || lng == null || !Number.isFinite(lat) || !Number.isFinite(lng) ||
      lat < -90 || lat > 90 || lng < -180 || lng > 180) return null
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lng}`)}`
}

type Filtros = typeof filtrosIniciales

function filtrosDesdeUrl(): Filtros {
  const q = new URLSearchParams(window.location.search)
  const operacion = q.get('operacion')
  const tipo = q.get('tipo') ?? ''
  const orden = q.get('orden')
  return {
    estado: nombreCanonico(q.get('estado') ?? '', aliasEstados), ciudad: nombreCanonico(q.get('ciudad') ?? '', aliasCiudades), zona: q.get('zona') ?? '',
    operacion: operacion === 'venta' ? 'sale' : operacion === 'renta' ? 'rent' : '',
    tipo: Object.prototype.hasOwnProperty.call(tipos, tipo) ? tipo : '',
    clasificacion: opcion(q, 'clasificacion', clasificaciones),
    condicion: operacion === 'renta' ? '' : opcion(q, 'condicion', condiciones),
    entrega: operacion === 'renta' || q.get('condicion') === 'used' ? '' : opcion(q, 'entrega', entregas),
    precioMin: q.get('precioMin') ?? '', precioMax: q.get('precioMax') ?? '',
    orden: orden === 'menor' || orden === 'mayor' ? orden : 'recientes'
  }
}

function urlCatalogo(f: Filtros, ruta = '/catalogo'): string {
  const q = new URLSearchParams()
  for (const [campo, valor] of Object.entries(f)) {
    if (!valor.trim() || (campo === 'orden' && valor === 'recientes')) continue
    q.set(campo, campo === 'operacion' ? (valor === 'sale' ? 'venta' : 'renta') : valor.trim())
  }
  return `${ruta}${q.size ? `?${q.toString()}` : ''}`
}

function sinFiltros(f: Filtros): boolean {
  return Object.keys(filtrosIniciales).every(campo => f[campo as keyof Filtros] === filtrosIniciales[campo as keyof Filtros])
}

function errorPrecios(f: Filtros): string {
  const min = f.precioMin === '' ? null : Number(f.precioMin)
  const max = f.precioMax === '' ? null : Number(f.precioMax)
  if ((min !== null && (!Number.isFinite(min) || min < 0)) ||
      (max !== null && (!Number.isFinite(max) || max <= 0))) return 'Revisa los precios que ingresaste.'
  if (min !== null && max !== null && min > max) return 'El precio mínimo no puede superar al máximo.'
  return ''
}

type OpcionFiltro = { value: string; label: string }
const opcionesTexto = (valores: string[]): OpcionFiltro[] => valores.map(v => ({value: v, label: v}))
const normalizarBusqueda = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

// Menú propio: evita la altura incontrolable del select nativo del navegador.
function SelectorCorto({ id, etiqueta, valor, opciones, cambiar }: {
  id: string; etiqueta: string; valor: string; opciones: OpcionFiltro[]; cambiar: (v: string) => void
}) {
  const [abierto, setAbierto] = useState(false)
  const [busqueda, setBusqueda] = useState('')
  const [arriba, setArriba] = useState(false)
  const raiz = useRef<HTMLDivElement>(null)
  const boton = useRef<HTMLButtonElement>(null)
  const buscar = useRef<HTMLInputElement>(null)
  const lista = useRef<HTMLDivElement>(null)
  const conBusqueda = opciones.length > 7
  const visibles = opciones.filter(o => !busqueda || normalizarBusqueda(o.label).includes(normalizarBusqueda(busqueda)))
  useEffect(() => {
    if (!abierto) return
    if (conBusqueda) buscar.current?.focus()
    else lista.current?.querySelector<HTMLButtonElement>('button')?.focus()
    function fuera(e: PointerEvent) { if (!raiz.current?.contains(e.target as Node)) setAbierto(false) }
    document.addEventListener('pointerdown', fuera)
    return () => document.removeEventListener('pointerdown', fuera)
  }, [abierto, conBusqueda])
  function abrir() {
    if (abierto) { setAbierto(false); return }
    const rect = boton.current?.getBoundingClientRect()
    setArriba(Boolean(rect && window.innerHeight - rect.bottom < 265 && rect.top > 265))
    setBusqueda(''); setAbierto(true)
  }
  return <div className="dci-short-select" ref={raiz}
    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setAbierto(false) }}
    onKeyDown={e => {
      if (e.key === 'Escape' && abierto) { e.preventDefault(); setAbierto(false); boton.current?.focus() }
      if (abierto && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        const botones = Array.from(lista.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])
        if (!botones.length) return
        e.preventDefault()
        const i = botones.indexOf(document.activeElement as HTMLButtonElement)
        botones[i < 0 ? (e.key === 'ArrowDown' ? 0 : botones.length - 1) : (i + (e.key === 'ArrowDown' ? 1 : -1) + botones.length) % botones.length]?.focus()
      }
    }}>
    <label htmlFor={id}>{etiqueta}</label>
    <button id={id} ref={boton} className="dci-short-trigger" type="button" aria-expanded={abierto} aria-controls={`${id}-opciones`} onClick={abrir}>
      <span>{opciones.find(o => o.value === valor)?.label ?? (valor || opciones[0]?.label)}</span><span aria-hidden="true" className="dci-short-chevron" />
    </button>
    {abierto && <div id={`${id}-opciones`} className={`dci-short-menu${arriba ? ' dci-short-up' : ''}`}>
      {conBusqueda && <input ref={buscar} value={busqueda} onChange={e => setBusqueda(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') e.preventDefault() }} aria-label={`Buscar ${etiqueta.toLowerCase()}`} placeholder="Buscar..." autoComplete="off" />}
      <div ref={lista} className="dci-short-options" role="group" aria-label={etiqueta}>
        {visibles.map(o => <button key={o.value} type="button" aria-pressed={o.value === valor} onClick={() => { cambiar(o.value); setAbierto(false); boton.current?.focus() }}>{o.label}{o.value === valor && <span aria-hidden="true">✓</span>}</button>)}
        {!visibles.length && <p role="status">Sin coincidencias</p>}
      </div>
    </div>}
  </div>
}

// Escala por tramos: permite ajustar rentas y ventas sin perder precisión a precios bajos.
function escalaPrecios(operacion: string, min: string, max: string) {
  const valores = [0]
  const tramo = (hasta: number, paso: number) => { for (let v = valores[valores.length - 1] + paso; v <= hasta; v += paso) valores.push(v) }
  tramo(100000, 1000); tramo(250000, 5000); tramo(1000000, 25000)
  if (operacion !== 'rent') { tramo(10000000, 100000); tramo(50000000, 500000); tramo(100000000, 1000000) }
  // Conservar rangos exactos de enlaces previos, aunque estén fuera de la escala usual.
  for (const v of [min, max]) if (v && Number.isFinite(Number(v)) && Number(v) >= 0) valores.push(Number(v))
  return [...new Set(valores)].sort((a,b) => a-b)
}
const tiposPlural: Record<string,string> = {house:'Casas',apartment:'Departamentos',land:'Terrenos',commercial:'Locales comerciales',industrial:'Naves industriales',country_house:'Quintas',warehouse:'Bodegas',office:'Oficinas'}
const precioCorto = (v: number) => v.toLocaleString('es-MX', {style:'currency',currency:'MXN', maximumFractionDigits: 2, minimumFractionDigits: 0})
function RangoPrecio({ operacion, min, max, cambiar }: { operacion: string; min: string; max: string; cambiar: (min: string, max: string) => void }) {
  const valores = escalaPrecios(operacion, min, max)
  const ultimo = valores.length // último punto = sin máximo
  const a = Math.max(0, valores.indexOf(Number(min || 0)))
  const b = max ? Math.max(1, valores.indexOf(Number(max))) : ultimo
  const bajo = Math.min(a, b), alto = Math.max(a, b)
  return <div className="dci-price-range">
    <div className="dci-price-heading"><label>Rango de precios (MXN)</label><output>{min ? precioCorto(Number(min)) : '$0'} – {max ? precioCorto(Number(max)) : 'Sin máximo'}</output></div>
    <div className="dci-price-track">
      <div className="dci-price-line" aria-hidden="true"><span style={{left: `${bajo/ultimo*100}%`, right: `${100-alto/ultimo*100}%`}} /></div>
      <input className="dci-range-min" type="range" min={0} max={ultimo} step={1} value={bajo} aria-label="Precio mínimo" aria-valuetext={min ? precioCorto(Number(min)) : 'Sin mínimo'} onChange={e => { const i = Math.min(Number(e.target.value), alto, ultimo-1); cambiar(i === 0 ? '' : String(valores[i]), max) }} />
      <input className="dci-range-max" type="range" min={0} max={ultimo} step={1} value={alto} aria-label="Precio máximo" aria-valuetext={max ? precioCorto(Number(max)) : 'Sin máximo'} onChange={e => { const i = Math.max(Number(e.target.value), bajo, 1); cambiar(min, i === ultimo ? '' : String(valores[i])) }} />
    </div>
  </div>
}

function Catalogo({ esCatalogo, esDestacadas = false }: { esCatalogo: boolean; esDestacadas?: boolean }) {
  const [casas, setCasas] = useState<Casa[]>([])
  const destacadas = esDestacadas ? casas.slice(0, 6) : []
  const [diapositiva, setDiapositiva] = useState(0)
  const [rebajas, setRebajas] = useState<Casa[]>([])
  const [errorRebajas, setErrorRebajas] = useState(false)
  const [inicio, setInicio] = useState(true)
  const resultadosCompactos = esCatalogo && !esDestacadas
  const [panelFiltro, setPanelFiltro] = useState<'precio' | 'mas' | ''>('')
  const filtroRef = useRef<HTMLFormElement>(null)
  useEffect(() => {
    if (!panelFiltro) return
    function fuera(e: PointerEvent) { if (!filtroRef.current?.contains(e.target as Node)) setPanelFiltro('') }
    function escape(e: KeyboardEvent) { if (e.key === 'Escape') setPanelFiltro('') }
    document.addEventListener('pointerdown', fuera)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('pointerdown', fuera); document.removeEventListener('keydown', escape) }
  }, [panelFiltro])
  const [filtros, setFiltros] = useState<Filtros>(() => esCatalogo ? filtrosDesdeUrl() : filtrosIniciales)
  const [aplicados, setAplicados] = useState<Filtros>(() => esCatalogo ? filtrosDesdeUrl() : filtrosIniciales)
  const [msg, setMsg] = useState('')
  const [loading, setLoading] = useState(esCatalogo)
  const solicitud = useRef(0)

  const [ubicaciones, setUbicaciones] = useState<Ubicacion[]>([])
  const [ubicacionesError, setUbicacionesError] = useState(false)
  const [ubicacionesCarga, setUbicacionesCarga] = useState(true)
  useEffect(() => {
    let vigente = true
    async function cargarUbicaciones() {
      try {
        const filas: Ubicacion[] = []
        for (let desde = 0; ; desde += 500) {
          const { data, error } = await supabase.from('properties').select('state, city, zone, neighborhood')
            .eq('published', true).in('status', ['available', 'reserved']).order('id').range(desde, desde + 499)
          if (!vigente) return
          if (error) throw error
          filas.push(...(data ?? []))
          if (!data || data.length < 500) break
        }
        if (vigente) setUbicaciones(filas)
      } catch (error) { console.error(error); if (vigente) setUbicacionesError(true) }
      finally { if (vigente) setUbicacionesCarga(false) }
    }
    void cargarUbicaciones()
    return () => { vigente = false }
  }, [])
  const estados = opcionesUbicacion([...estadosMexico, ...ubicaciones.map(u => nombreCanonico(u.state ?? '', aliasEstados)), filtros.estado])
  const ubicacionesEstado = ubicaciones.filter(u => coincideEstado(u, filtros.estado))
  const ciudades = opcionesUbicacion([
    ...(!filtros.estado || filtros.estado === 'Nuevo León' ? ciudadesNuevoLeon : []),
    ...ubicacionesEstado.map(u => nombreCanonico(u.city ?? '', aliasCiudades)), filtros.ciudad
  ]).filter(v => !zonasComerciales.includes(v) || v === filtros.ciudad)
  const zonas = opcionesUbicacion([
    ...(!filtros.estado || filtros.estado === 'Nuevo León' ? zonasComerciales : []),
    ...ubicacionesEstado.filter(u => coincideCiudad(u, filtros.ciudad)).flatMap(u => [u.zone, u.neighborhood]),
    filtros.zona
  ]).map(v => nombreCanonico(v, aliasCiudades)).filter((v, i, a) => a.indexOf(v) === i)
  function cambiar(campo: keyof Filtros, valor: string) {
    setFiltros(prev => {
      const next = { ...prev, [campo]: valor }
      if (campo === 'estado') { next.ciudad = ''; next.zona = '' }
      if (campo === 'ciudad') next.zona = ''
      if (campo === 'tipo') next.clasificacion = ''
      if (campo === 'operacion' && valor !== prev.operacion) { next.precioMin = ''; next.precioMax = '' }
      if (campo === 'operacion' && valor === 'rent') { next.condicion = ''; next.entrega = '' }
      if (campo === 'condicion' && valor !== 'new') next.entrega = ''
      if (campo === 'entrega' && valor) next.condicion = 'new'
      return next
    })
  }

  const cargar = useCallback(async (f: typeof filtrosIniciales, mostrarInicio = false) => {
    const min = f.precioMin === '' ? null : Number(f.precioMin)
    const max = f.precioMax === '' ? null : Number(f.precioMax)

    const error = errorPrecios(f)
    if (error) {
      setMsg(error)
      setLoading(false)
      return
    }

    const actual = ++solicitud.current
    setLoading(true)
    setInicio(mostrarInicio)
    setAplicados(f)
    setPanelFiltro('')
    setDiapositiva(0)
    setRebajas([])
    setErrorRebajas(false)
    setMsg('')
    try {
      let consulta = supabase
        .from('properties')
        .select(columnas)
        .eq('published', true)
        .in('status', ['available', 'reserved'])

      if (esDestacadas) consulta = consulta.eq('featured', true)
      if (f.estado.trim()) consulta = consulta.in('state', variantesDe(f.estado, aliasEstados))
      if (f.ciudad.trim()) {
        const nombre = nombreCanonico(f.ciudad, aliasCiudades)
        const valores = variantesDe(nombre, aliasCiudades)
        if (zonasComerciales.includes(nombre)) {
          // Solo nombres de la lista fija: no interpolar entradas libres en .or().
          const lista = valores.map(v => `"${v}"`).join(',')
          consulta = consulta.or(`city.in.(${lista}),zone.in.(${lista}),neighborhood.in.(${lista})`)
        } else {
          consulta = consulta.in('city', valores)
        }
      }
      if (f.zona.trim()) {
        const nombre = nombreCanonico(f.zona, aliasCiudades)
        const valores = variantesDe(nombre, aliasCiudades)
        const lista = valores.map(v => '"' + v.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"').join(',')
        const condicionesZona = [`zone.in.(${lista})`, `neighborhood.in.(${lista})`]
        if (zonasComerciales.includes(nombre) && !f.ciudad) condicionesZona.push(`city.in.(${lista})`)
        consulta = consulta.or(condicionesZona.join(','))
      }
      if (f.operacion) consulta = consulta.eq('operation', f.operacion)
      if (f.tipo) consulta = consulta.eq('type', f.tipo)
      if (f.clasificacion) consulta = consulta.eq('classification', f.clasificacion)
      if (f.condicion) consulta = consulta.eq('condition', f.condicion)
      if (f.entrega) consulta = consulta.eq('delivery_stage', f.entrega)
      if (min !== null) consulta = consulta.gte('price', min)
      if (max !== null) consulta = consulta.lte('price', max)

      if (f.orden === 'menor') consulta = consulta.order('price', { ascending: true })
      else if (f.orden === 'mayor') consulta = consulta.order('price', { ascending: false })
      else consulta = consulta.order('created_at', { ascending: false })

      const [resultado, descuentos] = await Promise.all([
        consulta.limit(50),
        mostrarInicio && !esDestacadas
          ? supabase.from('properties').select(columnas)
              .eq('published', true)
              .in('status', ['available', 'reserved'])
              .not('old_price', 'is', null)
              .order('created_at', { ascending: false })
              .limit(50)
          : Promise.resolve(null)
      ])
      const { data, error } = resultado
      if (actual !== solicitud.current) return
      if (error) throw error
      setCasas(data ?? [])
      if (descuentos?.error) {
        console.error(descuentos.error)
        setErrorRebajas(true)
      } else {
        setRebajas((descuentos?.data ?? []).filter(tieneReduccion).slice(0, 6))
      }
      if (!data?.length) setMsg(esDestacadas ? 'No hay propiedades destacadas con esos filtros.' : 'No encontramos propiedades con esos filtros.')
    } catch (error) {
      if (actual !== solicitud.current) return
      console.error(error)
      setCasas([])
      setMsg('No pudimos cargar las propiedades. Intenta nuevamente.')
    } finally {
      if (actual === solicitud.current) setLoading(false)
    }
  }, [esDestacadas])

  // Inicio no consulta inventario: los resultados viven en /catalogo.
  useEffect(() => {
    if (!esCatalogo) return
    const iniciales = filtrosDesdeUrl()
    void cargar(iniciales, sinFiltros(iniciales))
    return () => { solicitud.current += 1 }
  }, [cargar, esCatalogo])

  function buscar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const error = errorPrecios(filtros)
    if (error) { setMsg(error); return }
    if (!esCatalogo) {
      window.location.assign(urlCatalogo(filtros))
      return
    }
    window.history.replaceState(null, '', urlCatalogo(filtros, esDestacadas ? '/destacadas' : '/catalogo'))
    void cargar(filtros, sinFiltros(filtros))
  }

  function limpiar() {
    setFiltros(filtrosIniciales)
    setPanelFiltro('')
    setMsg('')
    if (esCatalogo) {
      window.history.replaceState(null, '', esDestacadas ? '/destacadas' : '/catalogo')
      void cargar(filtrosIniciales, true)
    }
  }

  function moverCarrusel(paso: number) {
    if (destacadas.length < 2) return
    setDiapositiva(prev => (prev + paso + destacadas.length) % destacadas.length)
  }

  // Reutilizar las tarjetas sin duplicar formularios abiertos.
  function renderCasas(lista: Casa[], grupo: string) {
    return lista.map(casa => {
      const clave = `${grupo}:${casa.id}`
      const anterior = casa.old_price
      const rebaja = anterior !== null && tieneReduccion(casa)
      const ahorro = rebaja ? anterior - casa.price : 0
      const porcentaje = rebaja ? ahorro / anterior * 100 : 0
      return (
              <article key={clave} className="dci-public-card">
                <div className="dci-public-photo">
                  <FotoPortada propiedadId={casa.id} />
                  {casa.featured && <span className="dci-public-featured-tag">★ Destacada</span>}
                </div>
                <div className="dci-public-card-body">
                  <div className="dci-card-top"><span className="dci-card-operation">{casa.operation === 'sale' ? 'En venta' : 'En renta'}</span><p className="dci-public-price">{moneda(casa.price)} <small>MXN</small></p></div>
                  <span className="dci-public-type">{tipos[casa.type] ?? casa.type}</span>{datosComerciales(casa) && <p className="dci-commercial-data">{datosComerciales(casa)}</p>}
                  <h3>{casa.title}</h3>
                  <p className="dci-public-location">{[casa.city, casa.zone].filter(Boolean).join(', ') || 'Ubicación no especificada'}</p>
                  {rebaja && <div className="dci-public-reduction">
                    <span className="dci-public-old-price">Antes: <del>{moneda(anterior)}</del></span>
                    <span className="dci-public-discount">−{porcentaje.toLocaleString('es-MX', { maximumFractionDigits: 2 })}%</span>
                  </div>}

                  {rebaja && <p className="dci-public-savings">Ahorra {moneda(ahorro)} MXN</p>}
                  <div className="dci-public-facts">
                    {casa.bedrooms !== null && <span>{casa.bedrooms} hab.</span>}
                    {casa.bathrooms !== null && <span>{casa.bathrooms} baños</span>}
                    {casa.parking !== null && <span>{casa.parking} estac.</span>}
                    {casa.area_m2 !== null && <span>{casa.area_m2} m²</span>}
                  </div>
                  <a className="dci-public-button dci-public-details-button" href={urlPropiedad(casa.id)}>Ver detalles <span aria-hidden="true">→</span></a>
                </div>

              </article>
      )
    })
  }

  return (
    <main className={`dci-catalogo${resultadosCompactos ? ' dci-resultados-page' : ''}`}>
      <div className={`dci-public-cover${esCatalogo ? ' dci-cover-catalogo' : ' dci-cover-inicio'}`} id="inicio">
        {!resultadosCompactos && <div className="dci-fondos" aria-hidden="true">
          <img className="dci-fondo-base" src={fondo1} alt="" fetchPriority="high" />
          {!esCatalogo && <>
            <img className="dci-fondo dci-fondo-2" src={fondo2} alt="" />
            <img className="dci-fondo dci-fondo-3" src={fondo3} alt="" />
            <img className="dci-fondo dci-fondo-4" src={fondo4} alt="" />
          </>}
        </div>}
        <Navegacion pagina={esDestacadas ? 'destacadas' : esCatalogo ? 'catalogo' : 'inicio'} operacion={filtros.operacion} />

        {!esCatalogo ? <>
        <section className="dci-public-hero" aria-labelledby="titulo-inicio">
          <div className="dci-public-wrap dci-hero-copy">
            <h1 id="titulo-inicio">Encuentra la propiedad ideal<br className="dci-desktop-break" /> para tu próxima etapa</h1>
            <p>Compra, renta y descubre propiedades en Monterrey y sus alrededores,<br className="dci-desktop-break" /> con el respaldo de DCI Distrito Center Inmuebles.</p>
            <a className="dci-public-hero-link" href="/catalogo">Explorar propiedades <span aria-hidden="true">→</span></a>
          </div>
        </section>

        <section id="nosotros" className="dci-public-benefits" aria-label="Servicios de DCI">
          <article className="dci-benefit">
            <svg aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"><path d="M3 11 9 3h14l6 8-13 18L3 11Zm0 0h26M9 3l7 26 7-26M9 11l7-8 7 8" /></svg>
            <h2>Propiedades premium</h2>
            <p>Descubre inmuebles seleccionados en Monterrey y sus alrededores.</p>
          </article>
          <article className="dci-benefit">
            <svg aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="11" cy="9" r="5"/><path d="M2 28v-5a7 7 0 0 1 7-7h4a7 7 0 0 1 7 7v5M22 4a5 5 0 0 1 0 10m2 3a7 7 0 0 1 6 7v4"/></svg>
            <h2>Atención personalizada</h2>
            <p>Te acompañamos en la búsqueda de un inmueble que se adapte a tus necesidades.</p>
          </article>
          <article className="dci-benefit">
            <svg aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M16 3 28 8v9c0 6-7 10-12 13C11 27 4 23 4 17V8l12-5Z"/><path d="m10 16 4 4 8-8"/></svg>
            <h2>Asesoría confiable</h2>
            <p>Cuenta con el apoyo de nuestro equipo durante cada etapa de tu búsqueda.</p>
          </article>
        </section>
        </> : !resultadosCompactos && <section className="dci-public-hero dci-catalogo-hero" aria-labelledby="titulo-catalogo">
          <div className="dci-public-wrap dci-hero-copy">
            
            <h1 id="titulo-catalogo">{esDestacadas ? 'Propiedades destacadas' : filtros.operacion === 'sale' ? 'Propiedades en venta' : filtros.operacion === 'rent' ? 'Propiedades en renta' : 'Propiedades'}</h1>
          </div>
        </section>}

        {resultadosCompactos ? <div className="dci-result-search">
          <form id="buscar" ref={filtroRef} className="dci-public-filter dci-result-filter" onSubmit={buscar}>
            <div className="dci-result-filter-row">
                          <SelectorCorto id="buscar-operacion" etiqueta="Operación" valor={filtros.operacion} cambiar={v => cambiar('operacion',v)} opciones={[{value:'',label:'Venta y renta'},{value:'sale',label:'Venta'},{value:'rent',label:'Renta'}]} />
<SelectorCorto id="buscar-estado" etiqueta="Estado" valor={filtros.estado} cambiar={v => cambiar('estado',v)} opciones={[{value:'',label:'Todos los estados'}, ...opcionesTexto(estados)]} />
            <SelectorCorto id="buscar-ciudad" etiqueta="Ciudad" valor={filtros.ciudad} cambiar={v => cambiar('ciudad',v)} opciones={[{value:'',label:'Todas las ciudades'}, ...opcionesTexto(ciudades)]} />
            <SelectorCorto id="buscar-zona" etiqueta="Zona o colonia" valor={filtros.zona} cambiar={v => cambiar('zona',v)} opciones={[{value:'',label:'Todas las zonas'}, ...opcionesTexto(zonas)]} />
            <SelectorCorto id="buscar-tipo" etiqueta="Tipo de inmueble" valor={filtros.tipo} cambiar={v => cambiar('tipo',v)} opciones={[{value:'',label:'Todos los tipos'}, ...Object.entries(tipos).filter(([v]) => tiposActivos.includes(v) || filtros.tipo === v).map(([value,label]) => ({value,label}))]} />
              <div className="dci-result-price">
                <label htmlFor="precio-resultados">Precio</label>
                <button id="precio-resultados" className="dci-short-trigger" type="button" aria-expanded={panelFiltro === 'precio'} aria-controls="precio-opciones" onClick={() => setPanelFiltro(v => v === 'precio' ? '' : 'precio')}><span>{filtros.precioMin || filtros.precioMax ? `${filtros.precioMin ? precioCorto(Number(filtros.precioMin)) : '$0'} – ${filtros.precioMax ? precioCorto(Number(filtros.precioMax)) : 'Sin máximo'}` : 'Cualquier precio'}</span><span aria-hidden="true" className="dci-short-chevron" /></button>
                {panelFiltro === 'precio' && <div id="precio-opciones" className="dci-result-popover">
                              <RangoPrecio operacion={filtros.operacion} min={filtros.precioMin} max={filtros.precioMax} cambiar={(precioMin,precioMax) => setFiltros(prev => ({...prev,precioMin,precioMax}))} />

                  <div className="dci-result-price-inputs"><label>Mínimo (MXN)<input type="number" min="0" step="any" value={filtros.precioMin} onChange={e => cambiar('precioMin', e.target.value)} placeholder="Sin mínimo" /></label><label>Máximo (MXN)<input type="number" min="0.01" step="any" value={filtros.precioMax} onChange={e => cambiar('precioMax', e.target.value)} placeholder="Sin máximo" /></label></div>
                  <div className="dci-result-popover-actions"><button type="button" onClick={() => setFiltros(p => ({...p, precioMin:'',precioMax:''}))}>Limpiar</button><button className="dci-public-button" type="button" onClick={() => {const error=errorPrecios(filtros); if(error){setMsg(error);return} setMsg('');setPanelFiltro('')}}>Listo</button></div>
                </div>}
              </div>
              <div className="dci-result-more"><label htmlFor="mas-resultados">Opciones</label><button id="mas-resultados" className="dci-short-trigger" type="button" aria-expanded={panelFiltro === 'mas'} aria-controls="mas-opciones" onClick={() => setPanelFiltro(v => v === 'mas' ? '' : 'mas')}><span>Más filtros{filtros.condicion || filtros.entrega ? ' •' : ''}</span><span aria-hidden="true" className="dci-short-chevron" /></button></div>
              <button className="dci-public-button dci-search-button" type="submit" disabled={loading}>{loading ? 'Buscando…' : 'Buscar'}</button>
            </div>
            {panelFiltro === 'mas' && <div id="mas-opciones" className="dci-result-more-fields">
                          {filtros.operacion !== 'rent' && <SelectorCorto id="buscar-condicion" etiqueta="Condición" valor={filtros.condicion} cambiar={v => cambiar('condicion',v)} opciones={[{value:'',label:'Nueva y usada'}, ...Object.entries(condiciones).map(([value,label]) => ({value,label}))]} />}
            {filtros.operacion !== 'rent' && filtros.condicion !== 'used' && <SelectorCorto id="buscar-entrega" etiqueta="Etapa del proyecto" valor={filtros.entrega} cambiar={v => cambiar('entrega',v)} opciones={[{value:'',label:'Todas'}, ...Object.entries(entregas).map(([value,label]) => ({value,label}))]} />}

              {filtros.operacion === 'rent' && <p>Los filtros de condición y entrega están disponibles para venta.</p>}
              <button type="button" className="dci-public-button" onClick={() => setPanelFiltro('')}>Listo</button>
            </div>}
            <div className="dci-result-filter-bottom"><button type="button" className="dci-public-text-button" onClick={limpiar} disabled={loading}>Limpiar filtros</button>{filtros.clasificacion && <button type="button" className="dci-public-text-button" onClick={() => cambiar('clasificacion','')}>{clasificaciones[filtros.clasificacion]} ×</button>}<div className="dci-search-sort"><label htmlFor="buscar-orden">Ordenar por</label><select id="buscar-orden" value={filtros.orden} onChange={e => cambiar('orden',e.target.value)}><option value="recientes">Más recientes</option><option value="menor">Menor precio</option><option value="mayor">Mayor precio</option></select></div></div>
            {ubicacionesError && <p className="dci-location-status" role="status">No se pudieron cargar las ubicaciones del inventario. Puedes utilizar las opciones predefinidas.</p>}
            {msg && errorPrecios(filtros) && <p className="dci-location-status" role="alert">{msg}</p>}
          </form>
        </div> : <>
        <div className="dci-search-wrap">
        <form id="buscar" className="dci-public-filter" onSubmit={buscar}>
          <div className="dci-public-filter-heading">
            <h2>{esDestacadas ? 'Buscar propiedades destacadas' : 'Buscar propiedades'}</h2>
            <button type="button" className="dci-public-text-button" onClick={limpiar} disabled={loading}>Limpiar filtros</button>
          </div>
          <div className="dci-public-fields">
            <SelectorCorto id="buscar-estado" etiqueta="Estado" valor={filtros.estado} cambiar={v => cambiar('estado',v)} opciones={[{value:'',label:'Todos los estados'}, ...opcionesTexto(estados)]} />
            <SelectorCorto id="buscar-ciudad" etiqueta="Ciudad" valor={filtros.ciudad} cambiar={v => cambiar('ciudad',v)} opciones={[{value:'',label:'Todas las ciudades'}, ...opcionesTexto(ciudades)]} />
            <SelectorCorto id="buscar-zona" etiqueta="Zona o colonia" valor={filtros.zona} cambiar={v => cambiar('zona',v)} opciones={[{value:'',label:'Todas las zonas'}, ...opcionesTexto(zonas)]} />
            <SelectorCorto id="buscar-operacion" etiqueta="Operación" valor={filtros.operacion} cambiar={v => cambiar('operacion',v)} opciones={[{value:'',label:'Venta y renta'},{value:'sale',label:'Venta'},{value:'rent',label:'Renta'}]} />
            <SelectorCorto id="buscar-tipo" etiqueta="Tipo de inmueble" valor={filtros.tipo} cambiar={v => cambiar('tipo',v)} opciones={[{value:'',label:'Todos los tipos'}, ...Object.entries(tipos).filter(([v]) => tiposActivos.includes(v) || filtros.tipo === v).map(([value,label]) => ({value,label}))]} />
            {filtros.operacion !== 'rent' && <SelectorCorto id="buscar-condicion" etiqueta="Condición" valor={filtros.condicion} cambiar={v => cambiar('condicion',v)} opciones={[{value:'',label:'Nueva y usada'}, ...Object.entries(condiciones).map(([value,label]) => ({value,label}))]} />}
            {filtros.operacion !== 'rent' && filtros.condicion !== 'used' && <SelectorCorto id="buscar-entrega" etiqueta="Etapa del proyecto" valor={filtros.entrega} cambiar={v => cambiar('entrega',v)} opciones={[{value:'',label:'Todas'}, ...Object.entries(entregas).map(([value,label]) => ({value,label}))]} />}
            <RangoPrecio operacion={filtros.operacion} min={filtros.precioMin} max={filtros.precioMax} cambiar={(precioMin,precioMax) => setFiltros(prev => ({...prev,precioMin,precioMax}))} />
            <button className="dci-public-button dci-search-button" type="submit" disabled={loading}>
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/></svg>
              {loading ? 'Buscando…' : 'Buscar propiedades'}
            </button>
          </div>
          {filtros.clasificacion && <div className="dci-class-active"><button type="button" onClick={() => cambiar('clasificacion','')}>{clasificaciones[filtros.clasificacion]} ×</button></div>}
          <div className="dci-search-sort"><label htmlFor="buscar-orden">Ordenar por</label><select id="buscar-orden" value={filtros.orden} onChange={e => cambiar('orden', e.target.value)}><option value="recientes">Más recientes</option><option value="menor">Menor precio</option><option value="mayor">Mayor precio</option></select></div>
                     {ubicacionesCarga && <p className="dci-location-status" role="status">Cargando ubicaciones del inventario...</p>}
           {ubicacionesError && <p className="dci-location-status" role="status">No se pudieron cargar las ubicaciones del inventario. Puedes utilizar las opciones predefinidas.</p>}
{!esCatalogo && msg && <p className="dci-public-notice dci-home-error" role="alert">{msg}</p>}
        </form>
        </div>
        </>}
      </div>
      {esCatalogo && <div className="dci-public-wrap dci-public-body">
        {!esDestacadas && inicio && <div className="dci-featured-shortcut"><div><h2>Propiedades destacadas</h2></div><a className="dci-public-button" href="/destacadas">Ver destacadas →</a></div>}

        {esDestacadas && !loading && destacadas.length > 0 && (
          <section id="destacadas" className="dci-public-results dci-public-featured" aria-labelledby="titulo-destacadas">
            <div className="dci-public-results-heading">
              <div><h2 id="titulo-destacadas">Propiedades destacadas</h2></div>
            </div>
            {destacadas.length > 0 && (
              <div className="dci-public-carousel" aria-roledescription="carrusel" aria-label="Selección de inmuebles destacados">
                <div className="dci-public-carousel-toolbar">
                  <p role="status" aria-live="polite" aria-atomic="true">
                    Propiedad {diapositiva + 1} de {destacadas.length}
                  </p>
                  {destacadas.length > 1 && <div className="dci-public-carousel-controls">
                    <button type="button" aria-label="Propiedad anterior" onClick={() => moverCarrusel(-1)}>←</button>
                    <button type="button" aria-label="Siguiente propiedad" onClick={() => moverCarrusel(1)}>→</button>
                  </div>}
                </div>
                <div className="dci-public-carousel-slide">
                  {renderCasas(destacadas.slice(diapositiva, diapositiva + 1), 'destacadas')}
                </div>
              </div>
            )}
          </section>
        )}

        {!esDestacadas && inicio && !loading && (rebajas.length > 0 || errorRebajas) && (
          <section id="rebajas" className="dci-public-results dci-public-rebajas" aria-labelledby="titulo-rebajas">
            <div className="dci-public-results-heading">
              <div><h2 id="titulo-rebajas">Bajaron de precio</h2></div>
            </div>
            {errorRebajas && <p className="dci-public-notice" role="status">No pudimos cargar las reducciones de precio.</p>}
            {rebajas.length > 0 && <div className="dci-public-grid">{renderCasas(rebajas, 'rebajas')}</div>}
          </section>
        )}

        <section id="propiedades" className={`dci-public-results${resultadosCompactos && !inicio ? ' dci-result-list' : ''}`} aria-busy={loading}>
          {resultadosCompactos && !inicio && <p className="dci-result-crumb"><a href="/catalogo">Catálogo</a> / {aplicados.operacion === 'sale' ? 'Venta' : aplicados.operacion === 'rent' ? 'Renta' : 'Propiedades'}{aplicados.tipo ? ` / ${tipos[aplicados.tipo] ?? aplicados.tipo}` : ''}</p>}
          <div className="dci-public-results-heading">
            <div><h2>{esDestacadas ? 'Todas las destacadas' : inicio ? 'Lo más nuevo' : `${aplicados.tipo ? tiposPlural[aplicados.tipo] ?? 'Propiedades' : 'Propiedades'}${aplicados.operacion === 'sale' ? ' en venta' : aplicados.operacion === 'rent' ? ' en renta' : ' disponibles'}`}</h2></div>
            {!loading && <span>{inicio && !esDestacadas ? `${Math.min(casas.length, 6)} ${casas.length === 1 ? 'propiedad' : 'propiedades'}` : `${casas.length}${casas.length === 50 ? ' (límite de búsqueda)' : casas.length === 1 ? ' resultado' : ' resultados'}`}</span>}
          </div>
          {loading && <p className="dci-public-notice" role="status">Cargando propiedades…</p>}
          {msg && <p className="dci-public-notice" role="status">{msg}</p>}
          {!loading && <div className="dci-public-grid">
            {renderCasas(inicio && !esDestacadas ? casas.slice(0, 6) : casas, 'catalogo')}
          </div>}
        </section>
        {!esDestacadas && inicio && !loading && casas.length > 6 && (
          <section className="dci-public-results dci-public-more">
            <div className="dci-public-results-heading">
              <div><h2>Más propiedades</h2></div>
              <span>{casas.length === 50 ? 'Mostrando hasta 50 propiedades en total; usa los filtros para afinar.' : `${casas.length - 6} más`}</span>
            </div>
            <div className="dci-public-grid">{renderCasas(casas.slice(6), 'mas')}</div>
          </section>
        )}
      </div>}
      <PiePublico />
    </main>
  )
}


function urlPropiedad(id: string) {
  const q = new URLSearchParams({ volver: window.location.pathname + window.location.search })
  return `/propiedad/${encodeURIComponent(id)}?${q.toString()}`
}

function regresoCatalogo() {
  const valor = new URLSearchParams(window.location.search).get('volver')
  if (!valor) return '/catalogo'
  try {
    const url = new URL(valor, window.location.origin)
    if (url.origin === window.location.origin && ['/catalogo', '/destacadas'].includes(url.pathname)) {
      return url.pathname + url.search
    }
  } catch { /* Ruta incorrecta: volver al catálogo. */ }
  return '/catalogo'
}

const telefonoDCI = '528184994881'
const whatsappDCI = `https://wa.me/${telefonoDCI}`

function Navegacion({ pagina, operacion = '' }: { pagina: 'inicio' | 'catalogo' | 'destacadas' | 'propiedad'; operacion?: string }) {
  const [abierto, setAbierto] = useState('')
  const nav = useRef<HTMLElement>(null)
  useEffect(() => {
    function cerrar(e: PointerEvent) { if (!nav.current?.contains(e.target as Node)) setAbierto('') }
    function escape(e: KeyboardEvent) { if (e.key === 'Escape') setAbierto('') }
    document.addEventListener('pointerdown', cerrar)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('pointerdown', cerrar); document.removeEventListener('keydown', escape) }
  }, [])
  return (
    <header className="dci-public-nav">
      <div className="dci-public-nav-inner">
        <a className="dci-public-brand" href="/" aria-label="DCI Distrito Center Inmuebles, inicio"><img className="dci-brand-image" src={logo} alt="Distrito Center Inmuebles" width="792" height="233" /></a>
        <div className="dci-nav-options"><nav ref={nav} aria-label="Navegación principal">
          <a className={pagina === 'inicio' ? 'dci-nav-active' : ''} href="/">Inicio</a>
          {(['venta', 'renta'] as const).map(op => <div className="dci-menu" key={op}>
            <button type="button" className={pagina === 'catalogo' && operacion === (op === 'venta' ? 'sale' : 'rent') ? 'dci-nav-active' : ''} aria-expanded={abierto === op} aria-controls={`menu-${op}`} onClick={() => setAbierto(v => v === op ? '' : op)}>Propiedades en {op} <span aria-hidden="true">▾</span></button>
            {abierto === op && <div className="dci-dropdown" id={`menu-${op}`}>
              <div><strong>Residencial</strong>{op === 'venta' && <><a href="/catalogo?operacion=venta&clasificacion=vertical">Vivienda vertical</a><a href="/catalogo?operacion=venta&clasificacion=horizontal">Vivienda horizontal</a></>}{['house','apartment','country_house','land'].map(t => <a key={t} href={`/catalogo?operacion=${op}&tipo=${t}`}>{tipos[t]}</a>)}</div>
              <div><strong>Comercial e industrial</strong>{['commercial','industrial','warehouse'].map(t => <a key={t} href={`/catalogo?operacion=${op}&tipo=${t}`}>{tipos[t]}</a>)}</div>
              <a className="dci-dropdown-all" href={`/catalogo?operacion=${op}`}>Ver todas en {op} →</a>
            </div>}
          </div>)}
          <a href="/catalogo" className={pagina === 'catalogo' && !operacion ? 'dci-nav-active' : ''}>Catálogo</a>
          <a href="/destacadas" className={pagina === 'destacadas' ? 'dci-nav-active' : ''}>Destacadas</a>
          <a href="/#nosotros">Nosotros</a>
        </nav>
        <a className="dci-nav-contact" href="#contacto">Contáctanos</a></div>
      </div>
    </header>
  )
}

function PiePublico() {
  return <footer id="contacto" className="dci-public-footer">
    <div className="dci-public-wrap dci-footer-grid">
      <div className="dci-footer-brand"><img src={logo} alt="DCI Distrito Center Inmuebles" width="792" height="233" /><p>Soluciones inmobiliarias en Monterrey y sus alrededores.</p></div>
      <div className="dci-footer-contact"><h2>Explora</h2><a href="/catalogo?operacion=venta">Propiedades en venta</a><a href="/catalogo?operacion=renta">Propiedades en renta</a><a href="/destacadas">Destacadas</a><a href="/#nosotros">Nosotros</a><a href="/panel">Acceso para asesores y administradores</a></div>
      <div className="dci-footer-contact"><h2>Contáctanos</h2><a href="tel:+528184994881">+52 81 8499 4881</a><a href={whatsappDCI} target="_blank" rel="noopener noreferrer">WhatsApp de DCI ↗</a><a href="mailto:distritocenterinmuebles@gmail.com">distritocenterinmuebles@gmail.com</a><a href="mailto:serviciosinmobiliarioscrdr@gmail.com">serviciosinmobiliarioscrdr@gmail.com</a><span>Facebook: Distrito Center Inmuebles</span><span>Monterrey, Nuevo León</span></div>
      <p className="dci-footer-copy">© {new Date().getFullYear()} Distrito Center Inmuebles. Todos los derechos reservados.</p>
    </div>
  </footer>
}

type DatoPublico = { campo: keyof CasaDetalle; nombre: string; unidad?: string }
const dimensionesPublicas: DatoPublico[] = [
  { campo: 'land_m2', nombre: 'Terreno', unidad: 'm²' },
  { campo: 'construction_m2', nombre: 'Construcción', unidad: 'm²' },
  { campo: 'front_m', nombre: 'Frente', unidad: 'm' },
  { campo: 'depth_m', nombre: 'Fondo', unidad: 'm' },
  { campo: 'area_m2', nombre: 'Superficie general', unidad: 'm²' },
  { campo: 'clear_height_m', nombre: 'Altura libre', unidad: 'm' },
  { campo: 'loading_docks', nombre: 'Andenes de carga' },
]
const distribucionPublica: DatoPublico[] = [
  { campo: 'bedrooms', nombre: 'Recámaras' }, { campo: 'bathrooms', nombre: 'Baños' },
  { campo: 'half_bathrooms', nombre: 'Medios baños' }, { campo: 'parking', nombre: 'Estacionamientos' },
  { campo: 'floors', nombre: 'Plantas' }, { campo: 'floor_number', nombre: 'Nivel de piso' },
]
function datosVisibles(casa: CasaDetalle, campos: DatoPublico[]) {
  return campos.flatMap(d => {
    const valor = casa[d.campo]
    return aplicaCampo(casa.type, d.campo) && typeof valor === 'number' && Number.isFinite(valor)
      ? [{ ...d, valor: `${valor.toLocaleString('es-MX', { maximumFractionDigits: 3 })}${d.unidad ? ` ${d.unidad}` : ''}` }]
      : []
  })
}
function ubicacionCompleta(casa: CasaDetalle) {
  const vistos = new Set<string>()
  return [casa.neighborhood, casa.zone, casa.city, casa.state].filter(v => {
    if (!v?.trim()) return false
    const clave = v.trim().toLocaleLowerCase('es-MX')
    if (vistos.has(clave)) return false
    vistos.add(clave)
    return true
  }).join(', ')
}
function ResumenPublico({ casa }: { casa: CasaDetalle }) {
  const superficie = casa.type === 'land' ? ['land_m2', 'area_m2'] : ['construction_m2', 'area_m2', 'land_m2']
  const dimension = superficie.map(k => dimensionesPublicas.find(d => d.campo === k)!).find(d => datosVisibles(casa, [d]).length)
  const datos = datosVisibles(casa, [...distribucionPublica.slice(0, 2), distribucionPublica[3], ...(dimension ? [dimension] : []), ...(!dimension ? dimensionesPublicas.filter(d => d.campo === 'clear_height_m') : [])])
  return datos.length ? <div className="dci-property-facts">{datos.map(d => <div key={d.campo}><strong>{d.valor}</strong><span>{d.nombre}</span></div>)}</div> : null
}
function CaracteristicasPublicas({ casa }: { casa: CasaDetalle }) {
  const dimensiones = datosVisibles(casa, dimensionesPublicas)
  const distribucion = datosVisibles(casa, distribucionPublica)
  const amueblado = casa.type !== 'land' ? ({ furnished: 'Amueblado', semi_furnished: 'Semi amueblado', unfurnished: 'Sin amueblar' } as Record<string,string>)[casa.furnishing ?? ''] : undefined
  const equipo = Array.isArray(casa.equipment) ? [...new Set(casa.equipment.filter(v => typeof v === 'string' && v.trim()))] : []
  const amenidades = Array.isArray(casa.amenities) ? [...new Set(casa.amenities.filter(v => typeof v === 'string' && v.trim()))] : []
  if (!dimensiones.length && !distribucion.length && !amueblado && !equipo.length && !amenidades.length) return null
  return <section className="dci-property-panel dci-public-specs" aria-label="Características del inmueble">
    <h2>Características del inmueble</h2>
    <div className="dci-public-spec-grid">
      {[{ titulo: 'Dimensiones', datos: dimensiones }, { titulo: 'Distribución', datos: distribucion }].filter(g => g.datos.length).map(g => <div className="dci-public-spec-group" key={g.titulo}><h3>{g.titulo}</h3><dl>{g.datos.map(d => <div key={d.campo}><dt>{d.nombre}</dt><dd>{d.valor}</dd></div>)}</dl></div>)}
      {(amueblado || equipo.length > 0) && <div className="dci-public-spec-group"><h3>Equipamiento</h3>{amueblado && <p>{amueblado}</p>}{equipo.length > 0 && <ul>{equipo.map(v => <li key={v}>{v}</li>)}</ul>}</div>}
      {amenidades.length > 0 && <div className="dci-public-spec-group"><h3>Amenidades</h3><ul>{amenidades.map(v => <li key={v}>{v}</li>)}</ul></div>}
    </div>
  </section>
}

function FichaPropiedad({ id }: { id: string }) {
  const [casa, setCasa] = useState<CasaDetalle | null>(null)
  const [estado, setEstado] = useState<'cargando' | 'listo' | 'ausente' | 'error'>('cargando')
  const [intento, setIntento] = useState(0)
  const regreso = regresoCatalogo()

  useEffect(() => {
    let vigente = true
    setCasa(null)
    setEstado('cargando')
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      setEstado('ausente')
      return
    }
    async function cargar() {
      try {
        const { data, error } = await supabase.from('properties').select(columnasDetalle)
          .eq('id', id).eq('published', true).in('status', ['available', 'reserved']).maybeSingle()
        if (!vigente) return
        if (error) throw error
        setCasa(data ?? null)
        setEstado(data ? 'listo' : 'ausente')
      } catch (error) {
        if (!vigente) return
        console.error('No pudimos cargar la propiedad:', error)
        setEstado('error')
      }
    }
    void cargar()
    return () => { vigente = false }
  }, [id, intento])

  useEffect(() => {
    const anterior = document.title
    document.title = casa ? `${casa.title} | DCI` : 'Propiedad | DCI'
    return () => { document.title = anterior }
  }, [casa])

  const mapa = casa ? enlaceMapa(casa) : null
  const anterior = casa?.old_price ?? null
  const rebaja = !!casa && anterior !== null && tieneReduccion(casa)

  return (
    <main className="dci-catalogo dci-property-page">
      <div className="dci-property-top"><Navegacion pagina="propiedad" /></div>
      <div className="dci-public-wrap dci-property-content">
        <a className="dci-property-back" href={regreso}>← Volver a {regreso.startsWith('/destacadas') ? 'destacadas' : 'catálogo'}</a>
        {estado === 'cargando' && <p className="dci-public-notice" role="status">Cargando propiedad…</p>}
        {estado === 'ausente' && <div className="dci-public-notice"><h1>Propiedad no disponible</h1><p>Este inmueble ya no está publicado o el enlace no es válido.</p><a href="/catalogo">Explorar otras propiedades</a></div>}
        {estado === 'error' && <div className="dci-public-notice" role="alert"><p>No pudimos cargar la propiedad. Intenta nuevamente.</p><button className="dci-public-button" type="button" onClick={() => setIntento(n => n + 1)}>Reintentar</button></div>}
        {estado === 'listo' && casa && <>
          <div className="dci-property-layout">
            <div className="dci-property-main">
              <section className="dci-property-gallery" aria-label="Fotografías de la propiedad">
                <GaleriaFotos key={casa.id} propiedadId={casa.id} integrada />
              </section>
              <section className="dci-property-panel"><h2>Descripción</h2><p className="dci-public-description">{casa.description || 'Esta propiedad aún no tiene descripción.'}</p>
              </section>
              <CaracteristicasPublicas casa={casa} />
              <section className="dci-property-panel dci-property-location"><h2>Ubicación aproximada</h2><p>{ubicacionCompleta(casa) || 'Ubicación publicada por DCI'}</p><p>Confirma el domicilio con tu asesor.</p>{mapa && <a className="dci-public-map-link" href={mapa} target="_blank" rel="noopener noreferrer">Ver ubicación en Google Maps ↗</a>}</section>
            </div>
            <aside className="dci-property-side" aria-label="Contacto inmobiliario">
              <div className="dci-property-panel">          <header className="dci-property-heading">
            <div><span className="dci-card-operation">{casa.operation === 'sale' ? 'En venta' : 'En renta'}</span>
              <h1>{casa.title}</h1><p className="dci-public-type">{tipos[casa.type] ?? casa.type}</p>{datosComerciales(casa) && <p className="dci-commercial-data">{datosComerciales(casa)}</p>}<p>{ubicacionCompleta(casa) || 'Ubicación no especificada'}</p></div>
            <div className="dci-property-price"><span>Precio {casa.operation === 'rent' ? 'de renta' : 'de venta'}</span>
              {rebaja && anterior !== null && <div className="dci-public-reduction"><span className="dci-public-old-price">Antes: <del>{moneda(anterior)}</del></span><span className="dci-public-discount">−{((anterior-casa.price)/anterior*100).toLocaleString('es-MX', { maximumFractionDigits: 2 })}%</span></div>}
              <p className="dci-public-price">{moneda(casa.price)} <small>MXN</small></p></div>
          </header>
                <ResumenPublico casa={casa} />
                <a className="dci-public-button dci-enquire" href="#solicitud">Solicitar información</a><a className="dci-company-wa" href={`${whatsappDCI}?text=${encodeURIComponent(`Hola, me interesa la propiedad ${casa.property_code} - ${casa.title}.`)}`} target="_blank" rel="noopener noreferrer">WhatsApp de la inmobiliaria</a><h2>¿Te interesa esta propiedad?</h2><p>Solicita más información a nuestro equipo.</p>
                <AsesorPublico key={casa.id} propiedadId={casa.id} titulo={casa.title} />
                <div id="solicitud" className="dci-public-contact"><FormularioContacto key={casa.id} propiedadId={casa.id} /></div>
              </div>
            </aside>
          </div>
        </>}
      </div>
      <PiePublico />
    </main>
  )
}

export default function App() {
  const ruta = window.location.pathname.replace(/\/+$/, '') || '/'
  if (ruta === '/reset-password') return <ResetPassword />
  if (ruta === '/panel') return (
    <main className="dci-portal">
      <header className="dci-portal-header">
        <a href="/" className="dci-portal-brand" aria-label="DCI, inicio">
          <img className="dci-portal-brand-image" src={logo} alt="Distrito Center Inmuebles" />
        </a>
        <a className="dci-portal-back" href="/catalogo">← Volver al catálogo</a>
      </header>
      <div className="dci-portal-content">
        <div className="dci-portal-intro">
          <h1>Acceso al portal</h1>
          <p>Gestiona tus propiedades y da seguimiento a tus clientes.</p>
        </div>
        <div className="dci-portal-auth"><Login /></div>
      </div>
      <footer className="dci-portal-footer">Distrito Center Inmuebles</footer>
    </main>
  )
  if (ruta.startsWith('/propiedad/')) return <FichaPropiedad id={ruta.slice('/propiedad/'.length)} />
  if (ruta === '/destacadas') return <Catalogo esCatalogo esDestacadas />
  return <Catalogo esCatalogo={ruta === '/catalogo'} />
}
