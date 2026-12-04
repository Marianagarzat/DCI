import { aplicaCampo } from '../lib/tiposPropiedad'
import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import './DatosPropiedad.css'

const dimensiones = [
  ['land_m2', 'Terreno (m²)'], ['construction_m2', 'Construcción (m²)'],
  ['front_m', 'Frente (m)'], ['depth_m', 'Fondo (m)']
] as const
const industriales = [['clear_height_m', 'Altura libre (m)'], ['loading_docks', 'Andenes de carga']] as const
const distribucion = [
  ['half_bathrooms', 'Medios baños'], ['floors', 'Plantas'], ['floor_number', 'Nivel de piso']
] as const
const basicos = [
  ['bedrooms', 'Recámaras'], ['bathrooms', 'Baños'], ['parking', 'Estacionamientos'], ['area_m2', 'Superficie general (m²)']
] as const
const equipos = ['Aire acondicionado', 'Minisplit', 'Calefacción', 'Boiler', 'Cocina equipada', 'Estufa', 'Cisterna', 'Gas', 'Agua', 'Electricidad', 'Tinaco', 'Internet']
const amenidades = ['Alberca', 'Gimnasio', 'Seguridad', 'Jardín', 'Terraza', 'Elevador', 'Balcón', 'Área de juegos', 'Asador', 'Salón de eventos', 'Pet friendly', 'Áreas verdes']

type Props = { propiedadId: string; tipo: string; uid?: string; incluirBasicos?: boolean; alGuardarEstado: (ocupado: boolean) => void }

export default function DatosPropiedad({ propiedadId, tipo, uid, incluirBasicos = false, alGuardarEstado }: Props) {
  const [campos, setCampos] = useState<Record<string, string>>({})
  const [equipo, setEquipo] = useState<string[]>([])
  const [amenity, setAmenity] = useState<string[]>([])
  const [cargando, setCargando] = useState(true)
  const [listo, setListo] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [msg, setMsg] = useState('')
  const [intento, setIntento] = useState(0)
  const claves = ['state', 'neighborhood', 'furnishing', ...dimensiones.map(([k]) => k), ...distribucion.map(([k]) => k), ...industriales.map(([k]) => k), ...(incluirBasicos ? basicos.map(([k]) => k) : [])]

  useEffect(() => {
    let vigente = true
    setCargando(true); setListo(false); setMsg('')
    async function cargar() {
      try {
        const columnas = 'state, neighborhood, furnishing, land_m2, construction_m2, front_m, depth_m, half_bathrooms, floors, floor_number, clear_height_m, loading_docks, equipment, amenities' + (incluirBasicos ? ', bedrooms, bathrooms, parking, area_m2' : '')
        let consulta = supabase.from('properties').select(columnas).eq('id', propiedadId)
        if (uid) consulta = consulta.eq('agent_id', uid)
        const { data, error } = await consulta.maybeSingle()
        if (error) throw error
        if (!data) throw new Error('No se encontró la propiedad o no tienes permiso.')
        if (!vigente) return
        const registro = data as unknown as Record<string, unknown>
        const valores: Record<string, string> = {}
        for (const [k, v] of Object.entries(registro)) {
          if (k !== 'equipment' && k !== 'amenities') valores[k] = v == null ? '' : String(v)
        }
        setCampos(valores)
        setEquipo(Array.isArray(registro.equipment) ? registro.equipment.filter((v): v is string => typeof v === 'string') : [])
        setAmenity(Array.isArray(registro.amenities) ? registro.amenities.filter((v): v is string => typeof v === 'string') : [])
        setListo(true)
      } catch (err) {
        if (vigente) { console.error(err); setMsg('No se pudieron cargar los datos. Revisa los permisos o la conexión.') }
      } finally { if (vigente) setCargando(false) }
    }
    void cargar()
    return () => { vigente = false }
  }, [propiedadId, uid, incluirBasicos, intento])

  function cambiar(k: string, v: string) { setCampos(p => ({ ...p, [k]: v })) }
  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!listo || guardando) return
    const payload: Record<string, string | number | string[] | null> = { equipment: equipo, amenities: amenity }
    for (const k of claves) {
      if (!aplicaCampo(tipo, k)) continue
      const v = (campos[k] ?? '').trim()
      if (['state', 'neighborhood', 'furnishing'].includes(k)) { payload[k] = v || null; continue }
      if (!v) { payload[k] = null; continue }
      const n = Number(v)
      const positivo = ['land_m2','construction_m2','front_m','depth_m','floors','area_m2','clear_height_m'].includes(k)
      const entero = ['half_bathrooms','floors','floor_number','bedrooms','parking','loading_docks'].includes(k)
      if (!Number.isFinite(n) || (positivo ? n <= 0 : k !== 'floor_number' && n < 0) || (entero && !Number.isInteger(n))) {
        setMsg('Revisa las cantidades y dimensiones.'); return
      }
      payload[k] = n
    }
    setGuardando(true); alGuardarEstado(true); setMsg('')
    try {
      let consulta = supabase.from('properties').update(payload).eq('id', propiedadId)
      if (uid) consulta = consulta.eq('agent_id', uid)
      const { data, error } = await consulta.select('id').maybeSingle()
      if (error) throw error
      if (!data) throw new Error('No se modificó la propiedad.')
      setMsg('Características guardadas correctamente.')
    } catch (err) { console.error(err); setMsg('No se pudieron guardar las características. Revisa los permisos o la conexión.') }
    finally { setGuardando(false); alGuardarEstado(false) }
  }

  function campo(k: string, nombre: string, numerico = false) {
    const entero = ['half_bathrooms','floors','floor_number','bedrooms','parking','loading_docks'].includes(k)
    const positivo = ['land_m2','construction_m2','front_m','depth_m','floors','area_m2','clear_height_m'].includes(k)
    return <label key={k} className="dci-extra-field">{nombre}<input type={numerico ? 'number' : 'text'} value={campos[k] ?? ''} onChange={e => cambiar(k, e.target.value)} min={numerico && k !== 'floor_number' ? (positivo ? (entero ? 1 : 0.01) : 0) : undefined} step={numerico ? (entero ? '1' : 'any') : undefined} maxLength={numerico ? undefined : 120} placeholder="Sin especificar" /></label>
  }
  function opciones(lista: string[], seleccion: string[], actualizar: (v: string[]) => void) {
    return <div className="dci-extra-checks">{Array.from(new Set([...lista, ...seleccion])).map(v => <label key={v}><input type="checkbox" checked={seleccion.includes(v)} onChange={e => actualizar(e.target.checked ? [...seleccion, v] : seleccion.filter(x => x !== v))} />{v}</label>)}</div>
  }
  if (cargando) return <p role="status">Cargando características…</p>
  if (!listo) return <div><p role="alert">{msg}</p><button type="button" onClick={() => setIntento(v => v + 1)}>Reintentar</button></div>
  return <form className="dci-extra-form" onSubmit={guardar}>
    <fieldset disabled={guardando}><legend>Ubicación complementaria</legend><div className="dci-extra-grid">{campo('state','Estado')}{campo('neighborhood','Colonia')}</div></fieldset>
    <fieldset disabled={guardando}><legend>Dimensiones</legend><div className="dci-extra-grid">{[...dimensiones, ...industriales].filter(([k]) => aplicaCampo(tipo,k)).map(([k,n]) => campo(k,n,true))}{incluirBasicos && campo('area_m2','Superficie general (m²)',true)}</div></fieldset>
    {tipo !== 'land' && <fieldset disabled={guardando}><legend>Distribución</legend><div className="dci-extra-grid">{incluirBasicos && basicos.filter(([k]) => k !== 'area_m2' && aplicaCampo(tipo,k)).map(([k,n]) => campo(k,n,true))}{distribucion.filter(([k]) => aplicaCampo(tipo,k)).map(([k,n]) => campo(k,n,true))}</div></fieldset>}
    <fieldset disabled={guardando}><legend>Equipamiento</legend><label className="dci-extra-field">Amueblado<select value={campos.furnishing ?? ''} onChange={e => cambiar('furnishing',e.target.value)}><option value="">Sin especificar</option><option value="furnished">Amueblado</option><option value="semi_furnished">Semi amueblado</option><option value="unfurnished">Sin amueblar</option></select></label>{opciones(equipos,equipo,setEquipo)}</fieldset>
    <fieldset disabled={guardando}><legend>Amenidades</legend>{opciones(amenidades,amenity,setAmenity)}</fieldset>
    {msg && <p role="status">{msg}</p>}
    <button type="submit" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar características'}</button>
  </form>
}
