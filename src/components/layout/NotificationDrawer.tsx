'use client'

import React from 'react'
import Drawer from '@/components/ui/Drawer'
import { Bell, ShoppingCart, MessageSquare, AlertCircle, CheckCircle2, Clock } from 'lucide-react'
import { cn } from '@/lib/utils'

interface NotificationDrawerProps {
  isOpen: boolean
  onClose: () => void
}

const notifications = [
  {
    id: 1,
    title: 'New Lead: 2022 Honda Accord',
    message: 'John Doe is interested in the Sport trim. Contact within 2 hours.',
    time: '5 mins ago',
    type: 'lead',
    icon: ShoppingCart,
    color: 'text-brand-indigo bg-brand-indigo/10'
  },
  {
    id: 2,
    title: 'Syndication Successful',
    message: 'Your inventory has been updated on Facebook Marketplace.',
    time: '1 hour ago',
    type: 'success',
    icon: CheckCircle2,
    color: 'text-brand-emerald bg-brand-emerald/10'
  },
  {
    id: 3,
    title: 'Price Alert: Market Drop',
    message: 'Average price for Ford F-150 in your area dropped by 3.2%.',
    time: '3 hours ago',
    type: 'alert',
    icon: AlertCircle,
    color: 'text-brand-amber bg-brand-amber/10'
  },
  {
    id: 4,
    title: 'New Message',
    message: 'Sarah from Service sent you a message about the Nissan Altima recon.',
    time: 'Yesterday',
    type: 'message',
    icon: MessageSquare,
    color: 'text-brand-indigo bg-brand-indigo/10'
  }
]

export default function NotificationDrawer({ isOpen, onClose }: NotificationDrawerProps) {
  return (
    <Drawer isOpen={isOpen} onClose={onClose} title="Notifications">
      <div className="space-y-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Recent Updates</span>
          <button className="text-[10px] font-bold text-brand-indigo uppercase hover:underline">Mark all as read</button>
        </div>
        
        {notifications.map((n) => (
          <div key={n.id} className="p-4 rounded-2xl border border-slate-100 hover:bg-slate-50 transition-all cursor-pointer group">
            <div className="flex gap-4">
              <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center shrink-0", n.color)}>
                <n.icon className="w-5 h-5" />
              </div>
              <div className="flex-1 space-y-1">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-slate-900">{n.title}</h4>
                  <span className="text-[10px] font-medium text-slate-400">{n.time}</span>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">{n.message}</p>
              </div>
            </div>
          </div>
        ))}

        <button 
          onClick={onClose}
          className="w-full py-4 bg-slate-50 text-slate-600 rounded-xl font-bold text-sm hover:bg-slate-100 transition-all mt-4"
        >
          View All Notifications
        </button>
      </div>
    </Drawer>
  )
}
