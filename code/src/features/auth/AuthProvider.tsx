import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  type User,
} from 'firebase/auth'
import { auth } from '@/lib/firebase'
import { createProfile, ensureProfileDefaults, getProfile, listenProfile } from '@/lib/db'
import { signInWithGoogle as googlePopup } from '@/lib/googleSignIn'
import { getShopperPrefs } from '@/lib/prefs'
import { consentRecord } from '@/lib/consent'
import type { AgeGroup, Role, UserProfile } from '@/lib/types'

interface AuthState {
  user: User | null
  profile: UserProfile | null
  loading: boolean
  error: string | null
  /** Creates the auth account and the profile document in one go. Callers must have collected consent. */
  signUp: (email: string, password: string, role: Role, displayName: string, age: SignupAge) => Promise<string>
  signIn: (email: string, password: string) => Promise<void>
  /**
   * Google one-tap. Creates the profile with the given role when the account is new and the
   * person has agreed to the terms; otherwise returns needsProfile so the caller can send
   * them to /onboarding to agree first. Resolves with the user's info so wizards can prefill.
   */
  signInWithGoogle: (role: Role, signup?: SignupAge | null) => Promise<GoogleResult>
  signOut: () => Promise<void>
}

/** What a new account agreed to: given only after the terms box is ticked. */
export interface SignupAge {
  ageGroup: AgeGroup
  guardianEmail?: string | null
}

export interface GoogleResult {
  uid: string
  email: string | null
  displayName: string | null
  isNew: boolean
  existingRole: Role | null
  /** New account, no terms agreed yet: no profile was created. */
  needsProfile: boolean
}

const AuthContext = createContext<AuthState | null>(null)

export function friendlyAuthError(e: unknown): string {
  const code = (e as { code?: string })?.code ?? ''
  const map: Record<string, string> = {
    'auth/invalid-email': 'That email address does not look right.',
    'auth/user-not-found': 'No account with that email.',
    'auth/wrong-password': 'Wrong password.',
    'auth/invalid-credential': 'Wrong email or password.',
    'auth/email-already-in-use': 'An account with that email already exists.',
    'auth/weak-password': 'Password must be at least 6 characters.',
    'auth/network-request-failed': 'Network error. Check your connection.',
    'auth/too-many-requests': 'Too many attempts. Try again in a minute.',
    'auth/popup-closed-by-user': 'The Google window was closed before finishing.',
    'auth/cancelled-popup-request': 'The Google window was closed before finishing.',
    'auth/unauthorized-domain': 'This site is not authorised for Google sign-in yet.',
    'auth/account-exists-with-different-credential': 'That email already has a password login. Use email and password.',
  }
  return map[code] ?? (e instanceof Error ? e.message : 'Something went wrong.')
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [profileReady, setProfileReady] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u)
      setAuthReady(true)
      if (!u) {
        setProfile(null)
        setProfileReady(true)
      } else {
        setProfileReady(false)
      }
    })
  }, [])

  useEffect(() => {
    if (!user) return
    setProfileReady(false)
    void ensureProfileDefaults(user.uid).catch(() => undefined)
    const unsub = listenProfile(
      user.uid,
      (p) => {
        setProfile(p)
        setProfileReady(true)
      },
      (e) => {
        setError(e.message)
        setProfileReady(true)
      },
    )
    return unsub
  }, [user])

  const value = useMemo<AuthState>(
    () => ({
      user,
      profile,
      loading: !authReady || !profileReady,
      error,
      async signUp(email, password, role, displayName, age) {
        const cred = await createUserWithEmailAndPassword(auth, email, password)
        const prefs = role === 'buyer' ? getShopperPrefs() : null
        await createProfile(cred.user.uid, role, displayName, { consent: consentRecord(), ...age, ...(prefs ? { location: prefs.location, interests: prefs.interests } : {}) })
        return cred.user.uid
      },
      async signIn(email, password) {
        await signInWithEmailAndPassword(auth, email, password)
      },
      async signInWithGoogle(role, signup = null) {
        const cred = await googlePopup()
        const u = cred.user
        const existing = await getProfile(u.uid)
        if (existing) return { uid: u.uid, email: u.email, displayName: u.displayName, isNew: false, existingRole: existing.role, needsProfile: false }
        if (!signup) return { uid: u.uid, email: u.email, displayName: u.displayName, isNew: true, existingRole: null, needsProfile: true }
        const prefs = role === 'buyer' ? getShopperPrefs() : null
        await createProfile(u.uid, role, u.displayName ?? u.email?.split('@')[0] ?? 'Shopper', {
          avatarUrl: u.photoURL ?? null,
          consent: consentRecord(),
          ...signup,
          ...(prefs ? { location: prefs.location, interests: prefs.interests } : {}),
        })
        return { uid: u.uid, email: u.email, displayName: u.displayName, isNew: true, existingRole: null, needsProfile: false }
      },
      async signOut() {
        await fbSignOut(auth)
      },
    }),
    [user, profile, authReady, profileReady, error],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

/** Like useAuth but guarantees a signed-in user with a profile (use inside guarded routes). */
export function useSession() {
  const { user, profile } = useAuth()
  if (!user || !profile) throw new Error('useSession used outside an authenticated route')
  return { user, profile }
}
