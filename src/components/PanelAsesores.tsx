import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import SubirFotoAsesor from './SubirFotoAsesor'
import { Ventana } from './PanelProspectos'
import './PanelProspectos.css'

type Perfil = { agent_id: string; account_name: string; display_name: string; bio: string; whatsapp: string | null; published: boolean }

function TarjetaAsesor({ perfil, alGuardar, cerrar }: { perfil: Perfil; alGuardar: (p: Perfil) => void; cerrar: () => void }) {
  const [nombre, setNombre] = useState(perfil.display_name)
  const [bio, setBio] = useState(perfil.bio)
  const [whatsapp, setWhatsapp] = useState(perfil.whatsapp ?? '')
  const [publicado, setPublicado] = useState(perfil.published)
  const [guardando, setGuardando] = useState(false)
  const [msg, setMsg] = useState('')
  const [error, setError] = useState(false)
  const id = perfil.agent_id
  function salir() {
    if (guardando) return
    if ((nombre !== perfil.display_name || bio !== perfil.bio || whatsapp !== (perfil.whatsapp ?? '') || publicado !== perfil.published) && !window.confirm('¿Cerrar sin guardar los cambios del perfil?')) return
    cerrar()
  }
  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (guardando) return
    setMsg(''); setError(false)
    const limpio = whatsapp.replace(/[+ ()-]/g, '')
    if (nombre.trim().length < 2 || nombre.trim().length > 100) { setError(true); setMsg('El nombre debe tener entre 2 y 100 caracteres.'); return }
    if (limpio && !/^[1-9][0-9]{7,14}$/.test(limpio)) { setError(true); setMsg('Ingresa un número con código de país, sin extensiones.'); return }
    setGuardando(true)
    try {
      const { error } = await supabase.rpc('dci_save_agent_profile', { p_agent_id: id, p_display_name: nombre.trim(), p_bio: bio.trim(), p_whatsapp: limpio || null, p_published: publicado })
      if (error) throw error
      setNombre(nombre.trim()); setBio(bio.trim()); setWhatsapp(limpio)
      alGuardar({ ...perfil, display_name: nombre.trim(), bio: bio.trim(), whatsapp: limpio || null, published: publicado })
      setMsg('Perfil guardado correctamente.')
    } catch (err) { console.error(err); setError(true); setMsg('No se pudo guardar el perfil. Revisa tus permisos o intenta nuevamente.') }
    finally { setGuardando(false) }
  }
  return <Ventana titulo={perfil.account_name} cerrar={salir}>
    <form className="dci-admin-property-form" onSubmit={guardar}>
      <div><label htmlFor={`nombre-${id}`}>Nombre profesional</label><input id={`nombre-${id}`} value={nombre} onChange={e => setNombre(e.target.value)} minLength={2} maxLength={100} required disabled={guardando}/></div>
      <div><label htmlFor={`bio-${id}`}>Descripción profesional</label><textarea id={`bio-${id}`} value={bio} onChange={e => setBio(e.target.value)} rows={4} maxLength={1000} disabled={guardando}/></div>
      <div><label htmlFor={`whatsapp-${id}`}>WhatsApp comercial (con código de país)</label><input id={`whatsapp-${id}`} type="tel" value={whatsapp} onChange={e => setWhatsapp(e.target.value)} placeholder="+52 ..." maxLength={30} disabled={guardando}/><small>Usa únicamente un número autorizado para publicarse.</small></div>
      <div><label className="dci-list-check"><input type="checkbox" checked={publicado} onChange={e => setPublicado(e.target.checked)} disabled={guardando}/> Publicar perfil en el catálogo</label><small>Los datos podrán consultarse públicamente si el asesor tiene una propiedad publicada y elegible.</small></div>
      <button type="submit" disabled={guardando}>{guardando ? 'Guardando...' : 'Guardar perfil'}</button>
      {msg && <p role="status" className={error ? 'dci-crm-alert' : 'dci-crm-success'}>{msg}</p>}
    </form>
    <SubirFotoAsesor asesorId={id}/>
  </Ventana>
}

export default function PanelAsesores() {
  const [perfiles, setPerfiles] = useState<Perfil[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  const [busqueda, setBusqueda] = useState('')
  const [filtro, setFiltro] = useState('')
  const [seleccion, setSeleccion] = useState<string | null>(null)
  useEffect(() => {
    let vigente = true
    async function cargar() {
      try { const { data, error } = await supabase.rpc('dci_list_agent_profiles'); if (error) throw error; if (vigente) setPerfiles((data ?? []) as Perfil[]) }
      catch (err) { console.error(err); if (vigente) setError('No se pudieron cargar los perfiles. Revisa tus permisos o intenta nuevamente.') }
      finally { if (vigente) setCargando(false) }
    }
    void cargar(); return () => { vigente = false }
  }, [version])
  const perfil = perfiles.find(p => p.agent_id === seleccion)
  const visibles = perfiles.filter(p => (!filtro || p.published === (filtro === 'publicado')) && [p.account_name,p.display_name,p.whatsapp].some(v => (v ?? '').toLowerCase().includes(busqueda.trim().toLowerCase())))
  return <section className="dci-admin-inventory dci-crm" aria-busy={cargando}>
    <div className="dci-crm-actions"><button type="button" disabled={cargando || !!seleccion} onClick={() => {setCargando(true); setError(''); setVersion(v => v + 1)}}>Actualizar asesores</button></div>
    {cargando && <p role="status">Cargando asesores...</p>}{error && <p role="alert" className="dci-crm-alert">{error}</p>}
    {!cargando && !error && <>
      <div className="dci-crm-metrics">{[['Asesores', perfiles.length], ['Perfiles publicados', perfiles.filter(p=>p.published).length], ['Sin publicar', perfiles.filter(p=>!p.published).length]].map(([t,n]) => <div className="dci-crm-metric" key={t}><span>{t}</span><strong>{n}</strong></div>)}</div>
      <div className="dci-list-toolbar"><input aria-label="Buscar asesor" placeholder="Buscar asesor" value={busqueda} onChange={e=>setBusqueda(e.target.value)}/><select aria-label="Filtrar publicación" value={filtro} onChange={e=>setFiltro(e.target.value)}><option value="">Todos</option><option value="publicado">Publicado</option><option value="privado">Sin publicar</option></select></div>
      <div className="dci-list-scroll"><table className="dci-list-table"><thead><tr><th>Asesor</th><th>WhatsApp</th><th>Perfil público</th><th>Acciones</th></tr></thead><tbody>{visibles.map(p=><tr key={p.agent_id}><td><strong>{p.display_name || p.account_name}</strong><small>{p.account_name}</small></td><td>{p.whatsapp || 'Sin registrar'}</td><td><span className="dci-list-status">{p.published ? 'Publicado' : 'Sin publicar'}</span></td><td><button type="button" onClick={()=>setSeleccion(p.agent_id)}>Gestionar</button></td></tr>)}</tbody></table>{!visibles.length && <p className="dci-list-empty">No hay asesores que coincidan.</p>}</div>
    </>}
    {perfil && <TarjetaAsesor key={perfil.agent_id} perfil={perfil} cerrar={()=>setSeleccion(null)} alGuardar={nuevo=>setPerfiles(prev=>prev.map(p=>p.agent_id===nuevo.agent_id?nuevo:p))}/>}
  </section>
}
