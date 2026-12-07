import { Link } from '@tanstack/react-router'
import { AuthPage } from '../../components/ui/auth-page'
import { CredentialsForm } from '../../components/ui/credentials-form'
import { useToast } from '../../components/ui/toast'
import { asFailure } from '../../failure'
import { useDocumentTitle } from '../../hooks/document-title'
import { useLeaveWhenSignedIn, useLogin } from '../../hooks/session'

export default function SignInScreen() {
  useDocumentTitle('Entrar', { description: 'Entre na sua conta do Nagare. Ela é opcional.' })
  useLeaveWhenSignedIn()
  const toast = useToast()
  const login = useLogin()
  return (
    <AuthPage
      title="Entrar"
      note="A recuperação de senha ainda não existe. Os dados de acompanhamento ficam neste aparelho."
      intro="Uma conta é opcional. Entre para que o seu acompanhamento possa ser sincronizado quando esse recurso chegar."
      footer={
        <>
          Ainda não tem conta? <Link to="/criar-conta">Criar conta</Link>
        </>
      }
    >
      <CredentialsForm
        submitLabel="Entrar"
        autocompletePassword="current-password"
        pending={login.isPending}
        failure={login.error ? asFailure(login.error) : null}
        onSubmit={(credentials) => login.mutate(credentials, { onSuccess: () => toast('Você entrou.') })}
      />
    </AuthPage>
  )
}
