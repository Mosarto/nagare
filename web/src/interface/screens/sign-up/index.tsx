import { Link } from '@tanstack/react-router'
import { AuthPage } from '../../components/ui/auth-page'
import { CredentialsForm } from '../../components/ui/credentials-form'
import { useToast } from '../../components/ui/toast'
import { asFailure } from '../../failure'
import { useDocumentTitle } from '../../hooks/document-title'
import { useLeaveWhenSignedIn, useRegister } from '../../hooks/session'

export default function SignUpScreen() {
  useDocumentTitle('Criar conta', { description: 'Crie uma conta opcional no Nagare.' })
  useLeaveWhenSignedIn()
  const toast = useToast()
  const register = useRegister()
  return (
    <AuthPage
      title="Criar conta"
      intro="Uma conta é opcional. Crie uma somente se quiser que o seu acompanhamento seja sincronizado no futuro."
      footer={
        <>
          Já tem conta? <Link to="/entrar">Entrar</Link>
        </>
      }
    >
      <CredentialsForm
        submitLabel="Criar conta"
        autocompletePassword="new-password"
        pending={register.isPending}
        failure={register.error ? asFailure(register.error) : null}
        onSubmit={(credentials) =>
          register.mutate(credentials, { onSuccess: () => toast('Conta criada. Você já está conectado.') })
        }
      />
    </AuthPage>
  )
}
