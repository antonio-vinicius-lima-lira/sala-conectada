import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import '@fontsource-variable/figtree'
import { app } from '../lib/config.ts'
import './globals.css'
import './tema.css'

export const metadata: Metadata = { title: { default: app.nome, template: `%s | ${app.nome}` }, description: app.descricao }

export default function Raiz({ children }: { children: ReactNode }) {
  return <html lang="pt-BR"><body>{children}</body></html>
}
