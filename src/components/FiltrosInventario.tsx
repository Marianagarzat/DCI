import { useState, type FormEvent } from 'react'
import { tipos, clasificaciones } from '../lib/tiposPropiedad'
import './FiltrosInventario.css'
export const filtrosVacios = { busqueda:'',operacion:'',tipo:'',estatus:'',clasificacion:'',condicion:'',entrega:'',amueblado:'',ciudad:'',zona:'',estado:'',colonia:'',recamaras:'',precioMin:'',precioMax:'',areaMin:'',areaMax:'',terrenoMin:'',terrenoMax:'',construccionMin:'',construccionMax:'',asesor:'',orden:'recientes' }
export type Filtros = typeof filtrosVacios
type Props = { filtros:Filtros; aplicar:(v:Filtros)=>void; publicacion:string; cambiarPublicacion:(v:string)=>void; ocupado:boolean; asesores?: {id:string;name:string}[] }
export default function FiltrosInventario({filtros,aplicar,publicacion,cambiarPublicacion,ocupado,asesores}:Props) {
  const [borrador,setBorrador] = useState(filtros)
  const [mas,setMas] = useState(false)
  const [error,setError] = useState('')
  function cambiar(k:keyof Filtros,v:string) { setBorrador(p=>({...p,[k]:v})) }
  function select(k:keyof Filtros,n:string,op:Record<string,string>,vacio='Todos') { return <label>{n}<select value={borrador[k]} onChange={e=>cambiar(k,e.target.value)}><option value="">{vacio}</option>{Object.entries(op).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></label> }
  function input(k:keyof Filtros,n:string,numero=false) { return <label>{n}<input type={numero?'number':'text'} min={numero?0:undefined} step={numero?'any':undefined} value={borrador[k]} onChange={e=>cambiar(k,e.target.value)} placeholder={numero?'Sin límite':'Cualquiera'}/></label> }
  function buscar(e:FormEvent<HTMLFormElement>) { e.preventDefault(); for(const [a,b] of [[borrador.precioMin,borrador.precioMax],[borrador.areaMin,borrador.areaMax],[borrador.terrenoMin,borrador.terrenoMax],[borrador.construccionMin,borrador.construccionMax]]) { if([a,b].some(v=>v!==''&&(!Number.isFinite(Number(v))||Number(v)<0)) || (a!==''&&b!==''&&Number(a)>Number(b))) { setError('Revisa los rangos mínimos y máximos.');return } } setError(''); aplicar({...borrador,orden:borrador.orden||'recientes'}) }
  return <form className="dci-inv-filter" onSubmit={buscar}>
    <label className="dci-inv-search">Búsqueda general<input value={borrador.busqueda} onChange={e=>cambiar('busqueda',e.target.value)} placeholder="Código, nombre, descripción o ubicación" /></label>
    <div className="dci-inv-grid">
      {select('operacion','Operación',{sale:'Venta',rent:'Renta'})}{select('tipo','Tipo de inmueble',tipos)}{input('ciudad','Municipio')}{input('zona','Zona')}{select('estatus','Estatus',{available:'Disponible',reserved:'Reservada',sold:'Vendida',rented:'Rentada'})}
      {asesores && select('asesor','Asesor',{'sin-asignar':'Sin asignar',...Object.fromEntries(asesores.map(a=>[a.id,a.name]))})}
      <label>Publicación<select value={publicacion} onChange={e=>cambiarPublicacion(e.target.value)}><option value="todos">Todas</option><option value="publicadas">Publicadas</option><option value="borradores">Borradores</option>{asesores&&<option value="destacadas">Destacadas</option>}</select></label>
      {input('precioMin','Precio mínimo (MXN)',true)}{input('precioMax','Precio máximo (MXN)',true)}
    </div>
    <button type="button" className="dci-inv-more" aria-expanded={mas} onClick={()=>setMas(p=>!p)}>{mas?'− Menos filtros':'+ Más filtros'}</button>
    {mas&&<div className="dci-inv-grid">{input('estado','Estado')}{input('colonia','Colonia')}{select('clasificacion','Clasificación',clasificaciones)}{select('condicion','Condición',{new:'Nueva',used:'Usada'})}{select('entrega','Entrega',{presale:'Preventa',immediate:'Entrega inmediata'})}{select('amueblado','Amueblado',{furnished:'Amueblado',semi_furnished:'Semi amueblado',unfurnished:'Sin amueblar'})}{select('recamaras','Recámaras',{'0':'0','1':'1','2':'2','3':'3','4':'4','5+':'5 o más'})}{input('areaMin','Superficie mín. (m²)',true)}{input('areaMax','Superficie máx. (m²)',true)}{input('terrenoMin','Terreno mín. (m²)',true)}{input('terrenoMax','Terreno máx. (m²)',true)}{input('construccionMin','Construcción mín. (m²)',true)}{input('construccionMax','Construcción máx. (m²)',true)}</div>}
    {error&&<p role="alert">{error}</p>}
    <div className="dci-inv-actions">{select('orden','Ordenar por',{recientes:'Más recientes',antiguas:'Más antiguas',modificacion:'Última modificación',menor:'Menor precio',mayor:'Mayor precio',nombre:'Nombre'},'Predeterminado')}<button type="button" disabled={ocupado} onClick={()=>{setBorrador(filtrosVacios);setError('');cambiarPublicacion('todos');aplicar(filtrosVacios)}}>Limpiar filtros</button><button type="submit" disabled={ocupado}>{ocupado?'Cargando…':'Filtrar propiedades'}</button></div>
  </form>
}
