'use client'

import React, { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Search, Bell, Settings, User, Map, Car, LogOut, ChevronDown, TrendingUp } from 'lucide-react'
import { cn } from '@/lib/utils'
import { createClient } from '@/lib/supabase'
import SettingsDrawer from './SettingsDrawer'
import NotificationDrawer from './NotificationDrawer'

const navItems = [
  { name: 'Market',    href: '/dashboard/market',    icon: Map        },
  { name: 'Inventory', href: '/dashboard/inventory', icon: Car        },
  { name: 'Analytics', href: '/dashboard/analytics', icon: TrendingUp },
]

export default function Navbar() {
  const pathname = usePathname()
  const router = useRouter()
  const supabase = createClient()
  
  const [showDropdown, setShowDropdown] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [showNotifications, setShowNotifications] = useState(false)
  const [userEmail, setUserEmail] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const fetchUser = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (session?.user?.email) {
        setUserEmail(session.user.email)
      }
    }
    fetchUser()

    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [supabase])

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/auth/login')
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (searchQuery) {
      router.push(`/dashboard/inventory?search=${encodeURIComponent(searchQuery)}`)
    }
  }

  if (pathname.startsWith('/auth')) {
    return null;
  }

  return (
    <nav className="fixed top-0 left-0 right-0 z-[200] bg-white/95 backdrop-blur-sm border-b border-slate-200/80 px-4 h-16 flex items-center justify-between shadow-sm shadow-slate-900/[0.03]">
      <div className="flex items-center gap-10">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="w-11 h-11 bg-gradient-to-br from-brand-indigo to-violet-600 rounded-xl flex items-center justify-center text-white font-black text-xl shadow-lg shadow-brand-indigo/30 group-hover:shadow-brand-indigo/50 transition-all duration-300 transform group-hover:-translate-y-0.5">
            CB
          </div>
          <div className="flex flex-col">
            <h1 className="text-2xl font-black text-slate-900 leading-tight tracking-tighter">CloudBerry</h1>
            <p className="text-[9px] text-slate-500 font-black uppercase tracking-[0.2em] -mt-1 opacity-80">Dealership Platform</p>
          </div>
        </Link>

        <div className="hidden md:flex items-center gap-1">
          {navItems.map((item) => {
            const isActive = pathname === item.href
            return (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  "px-4 py-2.5 rounded-xl flex items-center gap-2 text-sm font-bold transition-all duration-200 whitespace-nowrap active:scale-95",
                  isActive
                    ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                )}
              >
                <item.icon className={cn("w-4 h-4", isActive ? "text-white" : "text-slate-400")} />
                {item.name}
              </Link>
            )
          })}
        </div>
      </div>

      <div className="flex items-center gap-4">
        <form onSubmit={handleSearch} className="relative hidden lg:block">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input 
            type="text" 
            placeholder="Search vehicles, VIN, stock..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-full text-sm w-80 focus:outline-none focus:ring-2 focus:ring-brand-indigo/20 transition-all"
          />
        </form>

        <div className="flex items-center gap-2 border-l border-slate-200 pl-4">
          <button
            onClick={() => setShowNotifications(true)}
            className="p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 rounded-xl relative transition-all duration-150 active:scale-90"
          >
            <Bell className="w-5 h-5" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
          </button>
          <button
            onClick={() => setShowSettings(true)}
            className="p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 rounded-xl transition-all duration-150 active:scale-90"
          >
            <Settings className="w-5 h-5" />
          </button>
          
          <div className="relative" ref={dropdownRef}>
            <button 
              onClick={() => setShowDropdown(!showDropdown)}
              className="flex items-center gap-3 ml-2 pl-4 border-l border-slate-200 hover:bg-slate-50 p-2 rounded-xl transition-colors"
            >
              <div className="text-right hidden sm:block">
                <p className="text-sm font-bold text-slate-900">{userEmail ? userEmail.split('@')[0] : 'Admin'}</p>
                <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">{userEmail ? 'Verified' : 'Manager'}</p>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 bg-gradient-to-br from-slate-100 to-slate-200 rounded-xl flex items-center justify-center text-slate-700 border border-slate-300 shadow-sm">
                  <User className="w-5 h-5" />
                </div>
                <ChevronDown className="w-4 h-4 text-slate-400" />
              </div>
            </button>

            {/* Dropdown Menu */}
            {showDropdown && (
              <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-xl shadow-slate-200/50 border border-slate-200 py-2 z-50 animate-in fade-in slide-in-from-top-2">
                <div className="px-4 py-2 border-b border-slate-100 mb-2">
                  <p className="text-xs font-bold text-slate-900 truncate">{userEmail || 'admin@dealership.com'}</p>
                  <p className="text-[10px] text-slate-500 font-medium">Logged in</p>
                </div>
                <button className="w-full text-left px-4 py-2 text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-900 flex items-center gap-2 transition-colors">
                  <Settings className="w-4 h-4" /> Account Settings
                </button>
                <button 
                  onClick={handleLogout}
                  className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2 transition-colors mt-1 border-t border-slate-100 pt-3"
                >
                  <LogOut className="w-4 h-4" /> Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      <SettingsDrawer isOpen={showSettings} onClose={() => setShowSettings(false)} />
      <NotificationDrawer isOpen={showNotifications} onClose={() => setShowNotifications(false)} />
    </nav>
  )
}
