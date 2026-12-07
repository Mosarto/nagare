export interface UserContract {
  id: string
  email: string
  createdAt: number
}

export interface SessionContract {
  user: UserContract
  accessToken: string
  expiresIn: number
}
