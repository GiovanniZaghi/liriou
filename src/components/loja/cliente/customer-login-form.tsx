'use client'

import { Loader2 } from 'lucide-react'
import { useActionState, useState } from 'react'
import { customerLoginAction, type CustomerLoginState } from '@/app/actions/customer'
import { isValidCpf } from '@/lib/checkout'
import { maskCpf } from '@/lib/masks'
import { cn } from '@/lib/utils'
import { btnPrimary } from '../styles'

const input =
  'w-full rounded-xl border bg-white px-4 py-3 text-base text-grafite placeholder:text-cinza/60 focus:outline-none sm:text-sm'

/** Login simples: CPF + e-mail usados na compra (sem senha nem cadastro). */
export function CustomerLoginForm() {
  const [state, action, pending] = useActionState<CustomerLoginState, FormData>(customerLoginAction, {})
  const [cpf, setCpf] = useState('')
  const [email, setEmail] = useState('')
  const [cpfError, setCpfError] = useState('')
  const [seen, setSeen] = useState(state)

  // Login recusado: mantém o que foi digitado
  if (state !== seen) {
    setSeen(state)
    if (state.cpf) setCpf(maskCpf(state.cpf))
    if (state.email) setEmail(state.email)
  }

  const cpfMsg = cpfError || state.fields?.cpf
  const emailMsg = state.fields?.email

  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!isValidCpf(cpf)) {
          e.preventDefault()
          setCpfError('Confira o CPF: ele parece incompleto ou inválido.')
        }
      }}
      noValidate
      className="space-y-4 rounded-3xl border border-borda bg-white p-6 shadow-sm sm:p-8"
    >
      <div>
        <label htmlFor="cli-cpf" className="mb-1 block text-xs font-semibold tracking-wider text-grafite uppercase">
          CPF
        </label>
        <input
          id="cli-cpf"
          name="cpf"
          value={cpf}
          onChange={(e) => {
            setCpf(maskCpf(e.target.value))
            setCpfError('')
          }}
          inputMode="numeric"
          autoComplete="off"
          placeholder="000.000.000-00"
          aria-invalid={Boolean(cpfMsg)}
          aria-describedby={cpfMsg ? 'cli-cpf-erro' : undefined}
          className={cn(input, cpfMsg ? 'border-rubor' : 'border-borda focus:border-salvia')}
        />
        {cpfMsg && (
          <p id="cli-cpf-erro" className="mt-1 text-[12px] text-rubor">
            {cpfMsg}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="cli-email" className="mb-1 block text-xs font-semibold tracking-wider text-grafite uppercase">
          E-mail
        </label>
        <input
          id="cli-email"
          name="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          inputMode="email"
          autoComplete="email"
          placeholder="voce@email.com"
          required
          aria-invalid={Boolean(emailMsg)}
          aria-describedby={emailMsg ? 'cli-email-erro' : undefined}
          className={cn(input, emailMsg ? 'border-rubor' : 'border-borda focus:border-salvia')}
        />
        {emailMsg && (
          <p id="cli-email-erro" className="mt-1 text-[12px] text-rubor">
            {emailMsg}
          </p>
        )}
      </div>

      <p className="text-[12px] leading-relaxed text-cinza">Use o mesmo CPF e e-mail informados na compra.</p>

      {state.error && (
        <p role="alert" className="rounded-xl bg-rubor/8 px-4 py-3 text-[13px] text-rubor">
          {state.error}
        </p>
      )}

      <button type="submit" disabled={pending} className={cn(btnPrimary, 'w-full disabled:opacity-70')}>
        {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
        Entrar
      </button>
    </form>
  )
}
