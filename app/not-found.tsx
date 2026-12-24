import Link from 'next/link'

export default function NaoEncontrado() {
  return <main className="porta"><h1>Página não encontrada</h1><p>O endereço não existe ou seu perfil não tem acesso a ele.</p><p><Link href="/painel">Voltar ao painel</Link></p></main>
}
