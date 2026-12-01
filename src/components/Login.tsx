import PanelAdmin from './PanelAdmin'
import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import PanelAsesor from './PanelAsesor'

function Login() {
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [perfil, setPerfil] = useState<{ id: string; name: string; role: string } | null>(null)
  const [msg, setMsg] = useState('')
  const [loading, setLoading] = useState(false)

  async function entrar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setMsg('')
    const { data, error } = await supabase.auth.signInWithPassword({ email, password: pass })
    if (error || !data.user) {
      setMsg('Correo o contraseña incorrectos.')
      setLoading(false)
      return
    }
    const { data: p, error: err } = await supabase.from('profiles').select('name, role, active').eq('id', data.user.id).single()
    if (err || !p || !p.active || !['admin', 'agent'].includes(p.role)) {
      await supabase.auth.signOut({ scope: 'local' })
      setMsg('Esta cuenta no tiene acceso autorizado.')
      setLoading(false)
      return
    }
    setPerfil({ id: data.user.id, name: p.name, role: p.role })
    setPass('')
    setLoading(false)
  }

  async function recuperar() {
    if (!email.trim()) { setMsg('Primero escribe tu correo electrónico.'); return }
    setLoading(true)
    setMsg('')
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` })
    setMsg(error ? 'No se pudo enviar: ' + error.message : 'Si la cuenta existe, recibirás un correo de recuperación.')
    setLoading(false)
  }

  async function salir() {
    const { error } = await supabase.auth.signOut({ scope: 'local' })
    if (error) { setMsg('No se pudo cerrar la sesión.'); return }
    setPerfil(null)
    setEmail('')
    setPass('')
    setMsg('')
  }

  if (perfil) return (
    <section className="dci-session">
      <div className="dci-session-toolbar"><div><strong>{perfil.name}</strong><span>{perfil.role === 'admin' ? 'Administrador' : 'Asesor'}</span></div><button type="button" onClick={salir}>Cerrar sesión</button></div>
      {msg && <p role="alert">{msg}</p>}
      {perfil.role === 'agent' && <PanelAsesor uid={perfil.id} />}
      {perfil.role === 'admin' && <PanelAdmin />}
    </section>
  )

  return (
    <section className="dci-login-form">
      <form onSubmit={entrar}>
        <div><label htmlFor="dci-email">Correo electrónico</label><input id="dci-email" type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required /></div>
        <div><label htmlFor="dci-pass">Contraseña</label><input id="dci-pass" type="password" autoComplete="current-password" value={pass} onChange={e => setPass(e.target.value)} required /></div>
        <button type="submit" disabled={loading}>{loading ? 'Procesando...' : 'Iniciar sesión'}</button>
      </form>
      <button type="button" className="dci-recover" onClick={recuperar} disabled={loading}>Olvidé mi contraseña</button>
      {msg && <p role="alert">{msg}</p>}
    </section>
  )
}
export default Login
