import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'

import { api, type AuthUser } from '../services/api'

interface AuthContextType {
  user: AuthUser | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (email: string, password: string) => Promise<void>
  googleLogin: (credential: string) => Promise<void>
  register: (
    username: string,
    email: string,
    password: string
  ) => Promise<void>
  verifyRegistration: (email: string, otp: string) => Promise<void>
  resendVerification: (email: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const validateSession = async () => {
      const token = localStorage.getItem('datapilot_token')

      if (!token) {
        setIsLoading(false)
        return
      }

      try {
        const currentUser = await api.getCurrentUser()
        setUser(currentUser)
      } catch {
        localStorage.removeItem('datapilot_token')
        setUser(null)
      } finally {
        setIsLoading(false)
      }
    }

    validateSession()
  }, [])

  // Email and password authentication
  const login = async (email: string, password: string) => {
    const response = await api.login(email, password)

    localStorage.setItem('datapilot_token', response.access_token)
    setUser(response.user)
  }

  // Google authentication
  const googleLogin = async (credential: string) => {
    const response = await api.googleLogin(credential)

    localStorage.setItem('datapilot_token', response.access_token)
    setUser(response.user)
  }

  // Step 1: Request email verification
  const register = async (
    username: string,
    email: string,
    password: string
  ) => {
    await api.register(username, email, password)
  }

  // Step 2: Verify OTP and authenticate user
  const verifyRegistration = async (email: string, otp: string) => {
    const response = await api.verifyEmail(email, otp)

    localStorage.setItem('datapilot_token', response.access_token)
    setUser(response.user)
  }

  const resendVerification = async (email: string) => {
    await api.resendVerification(email)
  }

  // Clear the current session
  const logout = () => {
    localStorage.removeItem('datapilot_token')
    setUser(null)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        googleLogin,
        register,
        verifyRegistration,
        resendVerification,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }

  return context
}