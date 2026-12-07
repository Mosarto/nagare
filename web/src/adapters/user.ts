import type { SessionContract, UserContract } from '../contract/in/auth'
import type { CredentialsBody } from '../contract/out/auth'
import type { Credentials, User } from '../models/user'

export const contractToUser = (contract: UserContract): User => ({
  id: contract.id,
  email: contract.email,
  createdAt: contract.createdAt,
})

export const contractToSession = (contract: SessionContract) => ({
  user: contractToUser(contract.user),
  accessToken: contract.accessToken,
  expiresInSec: contract.expiresIn,
})

export const credentialsToBody = ({ email, password }: Credentials): CredentialsBody => ({ email, password })
