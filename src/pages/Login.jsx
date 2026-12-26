import React, { useState } from 'react'
import { supabase } from '../lib/db.js'

export default function Login() {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [modo, setModo] = useState('entrar')
  const [msg, setMsg] = useState(null)
  const enviar = async (e) => {
    e.preventDefault(); setMsg(null)
    const fn = modo === 'entrar' ? supabase.auth.signInWithPassword({ email, password: senha }) : supabase.auth.signUp({ email, password: senha })
    const { error } = await fn
    if (error) setMsg(error.message)
    else if (modo === 'criar') setMsg('Conta criada. Se a confirmação por e-mail estiver ativa no Supabase, confirme e depois entre.')
  }
  return (
    <div className="login">
      <form onSubmit={enviar}>
        <div className="mark"><img src="./icons/mono-dourado.svg" alt="" width="64" height="61" /><span>PYSK</span></div>
        <p className="muted" style={{ textAlign: 'center', marginTop: -8 }}>Maison Pysklevitz · Gestão</p>
        <label className="field"><span>E-mail</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <label className="field"><span>Senha</span><input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} required minLength={6} /></label>
        <button className="primary" type="submit">{modo === 'entrar' ? 'Entrar' : 'Criar conta'}</button>
        <button type="button" className="ghost" onClick={() => setModo(modo === 'entrar' ? 'criar' : 'entrar')}>{modo === 'entrar' ? 'Primeiro acesso? Criar conta' : 'Já tenho conta'}</button>
        {modo === 'entrar' && <button type="button" className="ghost small" onClick={async () => { if (!email) return setMsg('Digite seu e-mail acima e toque de novo em “Esqueci a senha”.'); const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + window.location.pathname }); setMsg(error ? error.message : 'Enviamos um e-mail para você criar uma nova senha.') }}>Esqueci a senha</button>}
        {msg && <p className="note">{msg}</p>}
        <p className="note">Qualquer e-mail funciona (Gmail, Outlook pessoal etc.). Use o e-mail que o administrador cadastrou para você.</p>
      </form>
    </div>
  )
}
