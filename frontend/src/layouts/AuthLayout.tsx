import type { ReactNode } from 'react'
import dataPilotLogo from '../assets/datapilot-logo.png'

interface AuthLayoutProps {
  children: ReactNode
  footerText?: string
}

export default function AuthLayout({ children, footerText }: AuthLayoutProps) {
  return (
    <main className="relative flex min-h-screen w-full overflow-x-hidden bg-[#060b16] text-slate-100 selection:bg-blue-500/30">
      {/* Unified full-bleed ambient background */}
      <div className="pointer-events-none fixed inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_65%_75%_at_25%_35%,rgba(29,78,216,0.22),transparent_70%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_50%_60%_at_80%_75%,rgba(37,99,235,0.10),transparent_70%)]" />

        {/* Subtle glowing stars */}
        <div className="absolute left-[7%] top-[24%] h-1.5 w-1.5 rounded-full bg-blue-400 shadow-[0_0_14px_5px_rgba(59,130,246,0.65)]" />
        <div className="absolute left-[40%] top-[35%] h-1 w-1 rounded-full bg-blue-400 shadow-[0_0_12px_4px_rgba(59,130,246,0.7)]" />
        <div className="absolute left-[14%] top-[48%] h-1 w-1 rounded-full bg-blue-300 shadow-[0_0_12px_4px_rgba(59,130,246,0.7)]" />

        {/* Full-width flowing waves */}
        <svg
          className="absolute bottom-0 left-0 h-52 w-full opacity-50"
          viewBox="0 0 1440 220"
          preserveAspectRatio="none"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="fullWaveFade" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#1769dc" stopOpacity="0.85" />
              <stop offset="45%" stopColor="#2385ff" stopOpacity="0.7" />
              <stop offset="80%" stopColor="#1d4ed8" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#1769dc" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M-40 165 C220 75 420 235 720 150 S1180 75 1500 155" stroke="url(#fullWaveFade)" strokeWidth="1.2" />
          <path d="M-40 180 C220 90 420 250 720 165 S1180 90 1500 170" stroke="url(#fullWaveFade)" strokeWidth="1" opacity="0.85" />
          <path d="M-40 195 C220 105 420 265 720 180 S1180 105 1500 185" stroke="url(#fullWaveFade)" strokeWidth="1" opacity="0.7" />
          <path d="M-40 210 C220 120 420 280 720 195 S1180 120 1500 200" stroke="url(#fullWaveFade)" strokeWidth="1" opacity="0.55" />
          <path d="M-40 225 C220 135 420 295 720 210 S1180 135 1500 215" stroke="url(#fullWaveFade)" strokeWidth="1" opacity="0.4" />
        </svg>
      </div>

      {/* Left Brand Column */}
      <section className="relative z-10 hidden w-1/2 flex-col items-center justify-center px-12 pb-14 lg:flex">
        <div className="flex max-w-md flex-col items-center text-center">
          <img
            src={dataPilotLogo}
            alt="DataPilot - Navigating Intelligence"
            className="w-full max-w-[300px] object-contain drop-shadow-[0_0_25px_rgba(37,99,235,0.22)]"
          /></div></section>{/* Right Auth Column */}
          <section className="relative z-10 flex min-h-screen w-full flex-col items-center justify-center px-5 py-4 lg:w-1/2">
        <div className="w-full max-w-[420px]">
          <div className="mb-4 text-center lg:hidden">
            <img
              src={dataPilotLogo}
              alt="DataPilot"
              className="mx-auto w-44 object-contain"
            />
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-blue-400/[0.12] bg-[#111b30]/95 p-6 shadow-[0_25px_80px_rgba(0,0,0,0.35),0_0_35px_rgba(37,99,235,0.06)] ring-1 ring-white/[0.03] backdrop-blur-xl">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-blue-400/40 to-transparent" />
            {children}
          </div>

          {footerText && (
            <p className="mt-3 text-center text-xs text-slate-500">
              {footerText}
            </p>
          )}
        </div>
      </section>
    </main>
  )
}