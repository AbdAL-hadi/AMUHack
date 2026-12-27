import { ApiError, requestJson } from './http'
import type { Lang, Profile, Role } from './types'

interface User {
  id:string
  displayName:string
  email:string
  preferredLanguage:Lang
  role:'user' | 'tour_guide' | 'admin'
  guideProfile?:{ verificationStatus:string }
}
interface Credentials { email:string; password:string }
interface Summary { user:User; journeys:{status:string}[] }
interface Account { profile:Profile | null; loading:boolean; error:string }

function toProfile(user:User):Profile {
  const role = user.role === 'tour_guide' ? 'guide' : user.role === 'admin' ? 'admin' : 'tourist'
  return {
    id:user.id, name:user.displayName, email:user.email, language:user.preferredLanguage, role,
    verifiedGuide:role === 'guide' && user.guideProfile?.verificationStatus === 'verified',
  }
}

// The cookie belongs to the server. Local features only need the current in-memory identity.
let account:Account = { profile:null, loading:true, error:'' }
const listeners = new Set<() => void>()
let revision = 0
let writing = false
export const getAccount = () => account
export function subscribeAccount(listener:() => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
function publish(profile:Profile | null,error = '') {
  revision++
  account = { profile, loading:false, error }
  listeners.forEach(listener => listener())
}

export function hasRole(profile:Profile | null, role:Role) {
  return profile?.role === role && (role !== 'guide' || profile.verifiedGuide)
}

const expired = (error:unknown) => error instanceof ApiError && error.status === 401

async function restore() {
  if (writing) return
  const current = ++revision
  try {
    const { data } = await requestJson<{data:User}>('/auth/me')
    if (current === revision) publish(toProfile(data))
  } catch (error) {
    if (current !== revision) return
    if (expired(error)) publish(null,account.profile || account.error === 'expired' ? 'expired' : '')
    else publish(null,'offline')
  }
}

async function change(path:string, body?:object, method:'POST'|'PATCH' = 'POST') {
  if (writing) throw new ApiError(409)
  revision++
  writing = true
  try {
    const result = await requestJson<{data:User} | undefined>(path,method,body)
    publish(result ? toProfile(result.data) : null)
  } catch (error) {
    if (method === 'PATCH' && expired(error)) publish(null,'expired')
    throw error
  } finally {
    writing = false
  }
}

async function profile() {
  const identity = account.profile
  if (!identity) return
  try {
    const { data } = await requestJson<{data:Summary}>('/profile')
    const user = toProfile(data.user)
    if (identity.id !== account.profile?.id) return
    if (identity === account.profile && !writing) publish(user)
    if (identity.id !== user.id) return
    return { id:user.id, saved:data.journeys.length, completed:data.journeys.filter(item => item.status === 'completed').length }
  } catch (error) {
    if (expired(error) && identity === account.profile) publish(null,'expired')
    throw error
  }
}

export const auth = {
  restore, profile,
  signIn:({email,password}:Credentials) => change('/auth/login',{email:email.trim(),password}),
  register:({email,password,name}:Credentials & {name:string}) => change('/auth/register',{email:email.trim(),password,displayName:name.trim()}),
  logout:() => change('/auth/logout'),
  update:(name:string,language:Lang) => change('/profile',{displayName:name.trim(),preferredLanguage:language},'PATCH'),
}
