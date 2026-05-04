'use client'

import React from 'react'
import Drawer from '@/components/ui/Drawer'
import { User, Bell, Shield, Palette, Globe, Save } from 'lucide-react'

interface SettingsDrawerProps {
  isOpen: boolean
  onClose: () => void
}

export default function SettingsDrawer({ isOpen, onClose }: SettingsDrawerProps) {
  return (
    <Drawer isOpen={isOpen} onClose={onClose} title="Platform Settings">
      <div className="space-y-8">
        <section className="space-y-4">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
            <User className="w-3 h-3" /> Profile Settings
          </h3>
          <div className="space-y-3">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">Display Name</label>
              <input type="text" defaultValue="Admin User" className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-indigo/20" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">Email Notification</label>
              <select className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-indigo/20">
                <option>All Activities</option>
                <option>Only Important</option>
                <option>None</option>
              </select>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
            <Palette className="w-3 h-3" /> Appearance
          </h3>
          <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
            <div>
              <p className="text-sm font-bold text-slate-900">Dark Mode</p>
              <p className="text-[10px] text-slate-500 font-medium">Coming soon to CloudBerry</p>
            </div>
            <div className="w-10 h-5 bg-slate-200 rounded-full relative cursor-not-allowed">
              <div className="absolute left-1 top-1 w-3 h-3 bg-white rounded-full shadow-sm"></div>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
            <Shield className="w-3 h-3" /> Security
          </h3>
          <button className="w-full py-3 px-4 text-left bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-700 hover:bg-slate-50 transition-all">
            Change Password
          </button>
          <button className="w-full py-3 px-4 text-left bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-700 hover:bg-slate-50 transition-all">
            Two-Factor Authentication
          </button>
        </section>

        <button 
          onClick={onClose}
          className="w-full py-4 bg-brand-indigo text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-brand-indigo/90 transition-all shadow-lg shadow-brand-indigo/20 mt-4"
        >
          <Save className="w-5 h-5" />
          Save Changes
        </button>
      </div>
    </Drawer>
  )
}
