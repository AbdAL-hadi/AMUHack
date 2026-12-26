import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Lang, Local } from './types'

type Translate = { (copy: Local): string; (en: string, ar: string): string }
const Language = createContext<{ lang: Lang; setLang: (language: Lang) => void; t: Translate } | null>(null)

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => localStorage.getItem('qudspath-language') === 'ar' ? 'ar' : 'en')
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
    localStorage.setItem('qudspath-language', lang)
  }, [lang])
  const t = ((copy: Local | string, ar?: string) =>
    typeof copy === 'string' ? (lang === 'ar' ? ar ?? copy : copy) : copy[lang === 'ar' ? 1 : 0]) as Translate
  return <Language.Provider value={{ lang, setLang, t }}>{children}</Language.Provider>
}

export function useLanguage() {
  const context = useContext(Language)
  if (!context) throw new Error('LanguageProvider is required')
  return context
}
