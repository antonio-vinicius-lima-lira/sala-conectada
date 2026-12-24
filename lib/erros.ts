export class ErroHttp extends Error {
  status: number
  constructor(status: number, mensagem: string) {
    super(mensagem)
    this.status = status
  }
}
export const naoEncontrado = (oque: string) => new ErroHttp(404, `${oque}: não encontrado`)
export const proibido = () => new ErroHttp(403, 'Seu perfil não tem permissão para isso')
