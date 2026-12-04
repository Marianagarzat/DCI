import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { tipos, clasificaciones, aplicaCampo } from '../lib/tiposPropiedad'
import GaleriaFotos from './GaleriaFotos'
import './FichaInterna.css'

type Props = { propiedadId: string; uid?: string; asesor?: string; cerrar: () => void; gestionar: () => void }
type Registro = { [key: string]: unknown }
const columnas = 'id,property_code,title,description,type,classification,operation,condition,delivery_stage,price,city,zone,state,neighborhood,status,published,featured,bedrooms,bathrooms,half_bathrooms,parking,floors,floor_number,area_m2,land_m2,construction_m2,front_m,depth_m,clear_height_m,loading_docks,furnishing,equipment,amenities,created_at,updated_at,map_lat,map_lng'
const etiquetas: Record<string,string> = { sale:'Venta',rent:'Renta',new:'Nueva',used:'Usada',presale:'Preventa',immediate:'Entrega inmediata',available:'Disponible',reserved:'Reservada',sold:'Vendida',rented:'Rentada',furnished:'Amueblado',semi_furnished:'Semi amueblado',unfurnished:'Sin amueblar' }
const medidas: [string,string,string][] = [['area_m2','Superficie general','m²'],['land_m2','Terreno','m²'],['construction_m2','Construcción','m²'],['front_m','Frente','m'],['depth_m','Fondo','m'],['clear_height_m','Altura libre','m'],['loading_docks','Andenes de carga','']]
const distribucion: [string,string,string][] = [['bedrooms','Recámaras',''],['bathrooms','Baños',''],['half_bathrooms','Medios baños',''],['parking','Estacionamientos',''],['floors','Plantas',''],['floor_number','Nivel de piso','']]
const texto = (v: unknown) => v == null || v === '' ? 'Sin especificar' : String(v)
const fecha = (v: unknown) => typeof v === 'string' && Number.isFinite(Date.parse(v)) ? new Date(v).toLocaleString('es-MX') : 'Sin registro'
export default function FichaInterna({ propiedadId, uid, asesor, cerrar, gestionar }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null)
  const [registro,setRegistro] = useState<Registro|null>(null)
  const [error,setError] = useState('')
  const [intento,setIntento] = useState(0)
  useEffect(() => { const d = dialogo.current; if (d && !d.open) d.showModal(); return () => { if (d?.open) d.close() } }, [])
  useEffect(() => {
    let vigente = true
    setRegistro(null); setError('')
    async function cargar() {
      try {
        let q = supabase.from('properties').select(columnas).eq('id',propiedadId)
        if (uid !== undefined) q = q.eq('agent_id',uid)
        const {data,error} = await q.maybeSingle()
        if (error || !data) throw error ?? new Error('Propiedad no disponible')
        if (vigente) setRegistro(data as unknown as Registro)
      } catch (err) { console.error(err); if (vigente) setError('No se pudo consultar la propiedad. Revisa los permisos o la conexión.') }
    }
    void cargar(); return () => { vigente = false }
  },[propiedadId,uid,intento])
  function filas(lista: [string,string,string][]) {
    if (!registro) return null
    const visibles = lista.filter(([k]) => aplicaCampo(String(registro.type),k) && registro[k] != null && registro[k] !== '')
    return visibles.length ? <dl>{visibles.map(([k,n,u]) => <div key={k}><dt>{n}</dt><dd>{texto(registro[k])} {u}</dd></div>)}</dl> : <p>Sin datos registrados.</p>
  }
  function lista(v: unknown) { return Array.isArray(v) && v.length ? <ul>{v.filter(x => typeof x === 'string').map((x,i) => <li key={i}>{x}</li>)}</ul> : <p>Sin datos registrados.</p> }
  const lat = Number(registro?.map_lat), lng = Number(registro?.map_lng)
  const mapa = registro?.map_lat != null && registro?.map_lng != null && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat)<=90 && Math.abs(lng)<=180
  return <dialog ref={dialogo} className="dci-ficha-interna" aria-label="Detalles de la propiedad" onCancel={e => {e.preventDefault();cerrar()}}>
    <header className="dci-ficha-head"><h2>Detalles de la propiedad</h2><button type="button" onClick={cerrar}>Cerrar</button></header>
    <div className="dci-ficha-body">
      {error ? <><p role="alert">{error}</p><button type="button" onClick={()=>setIntento(v=>v+1)}>Reintentar</button></> : !registro ? <p role="status">Cargando propiedad…</p> : <>
        <div className="dci-ficha-title"><div><small>{texto(registro.property_code)}</small><h3>{texto(registro.title)}</h3><p>{[etiquetas[String(registro.operation)],tipos[String(registro.type)],clasificaciones[String(registro.classification)],etiquetas[String(registro.condition)],etiquetas[String(registro.delivery_stage)]].filter(Boolean).join(' / ')}</p><strong>{Number(registro.price).toLocaleString('es-MX',{style:'currency',currency:'MXN'})} MXN</strong></div><div><span className="dci-state">{etiquetas[String(registro.status)] ?? texto(registro.status)}</span><p>{registro.published?'Publicada':'Borrador'}{registro.featured?' / Destacada':''}</p></div></div>
        <div className="dci-ficha-grid">
          <div className="dci-ficha-col"><section><h4>Fotografías</h4><GaleriaFotos propiedadId={propiedadId}/></section><section><h4>Asesor responsable</h4><p>{asesor ?? (uid?'Tu cuenta':'Sin asignar')}</p></section><section><h4>Registro</h4><dl><div><dt>Fecha de alta</dt><dd>{fecha(registro.created_at)}</dd></div><div><dt>Última modificación</dt><dd>{fecha(registro.updated_at)}</dd></div></dl></section></div>
          <div className="dci-ficha-col"><section><h4>Ubicación</h4><dl>{([['state','Estado'],['city','Municipio'],['zone','Zona'],['neighborhood','Colonia']]).map(([k,n])=><div key={k}><dt>{n}</dt><dd>{texto(registro[k])}</dd></div>)}</dl>{mapa && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lng}`)}`} target="_blank" rel="noopener noreferrer">Ver ubicación en Google Maps ↗</a>}</section><section><h4>Dimensiones</h4>{filas(medidas)}</section>{registro.type !== 'land' && <section><h4>Distribución</h4>{filas(distribucion)}</section>}</div>
        </div>
        <section><h4>Descripción</h4><p className="dci-ficha-description">{texto(registro.description)}</p></section>
        <div className="dci-ficha-grid"><section><h4>Equipamiento</h4><p>Amueblado: {etiquetas[String(registro.furnishing)] ?? 'Sin especificar'}</p>{lista(registro.equipment)}</section><section><h4>Amenidades</h4>{lista(registro.amenities)}</section></div>
        <div className="dci-ficha-actions"><button type="button" onClick={cerrar}>Cerrar</button><button type="button" onClick={gestionar}>{uid?'Editar propiedad':'Gestionar propiedad'}</button></div>
      </>}
    </div>
  </dialog>
}
