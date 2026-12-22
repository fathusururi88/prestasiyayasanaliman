import React, { useState } from 'react';
import { Award, CheckCircle2, Clock, FileCheck, FileText, X, XCircle } from 'lucide-react';
import { AchievementStatus, FOUNDATION_INFO, LOGO_URL } from '../shared/types';
import { getStatusLabel, getStatusTextClass } from '../lib/format';

export function BrandMark({ light = false, size = 32 }: { light?: boolean; size?: number }) {
  const [imgError, setImgError] = useState(false);

  if (!imgError) {
    return (
      <img
        src={LOGO_URL}
        alt="Logo Yayasan Al-Iman Linahdlatil Ulama"
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`rounded-full object-contain shrink-0 ${light ? 'bg-white p-[1px]' : ''}`}
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-label="Lambang Yayasan Al-Iman"
      className="shrink-0"
    >
      <rect width="40" height="40" rx="8" fill={light ? '#FFFFFF' : '#0F2342'} />
      <path
        d="M20 6L30 11.5V20.5C30 26.8 25.8 31.8 20 34C14.2 31.8 10 26.8 10 20.5V11.5L20 6Z"
        stroke={light ? '#0F2342' : '#C59B27'}
        strokeWidth="2"
      />
      <path
        d="M20 12L22.2 17.5H28L23.3 20.8L25 26.2L20 22.8L15 26.2L16.7 20.8L12 17.5H17.8L20 12Z"
        fill={light ? '#067A5B' : '#0B926D'}
      />
    </svg>
  );
}

/**
 * Unboxed semantic status indicator with icon + text label (zero-pill discipline)
 */
export function StatusText({ status }: { status: AchievementStatus }) {
  const cls = getStatusTextClass(status);
  let Icon = FileText;
  if (status === 'Published' || status === 'Foundation Approved') Icon = CheckCircle2;
  else if (status === 'Unit Verified') Icon = FileCheck;
  else if (status === 'Submitted') Icon = Clock;
  else if (status === 'Rejected') Icon = XCircle;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${cls}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{getStatusLabel(status)}</span>
    </span>
  );
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackTitle,
}: {
  src: string | null | undefined;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#0F2342] via-[#16325C] to-[#067A5B] text-white p-4 text-center ${className}`}
      >
        <Award className="w-8 h-8 text-[#C59B27] mb-2 opacity-90" />
        <span className="text-xs font-medium text-white/85 line-clamp-2 max-w-[200px]">
          {fallbackTitle || 'Dokumentasi Prestasi Al-Iman'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function Modal({
  open,
  title,
  subtitle,
  onClose,
  maxWidth = 'max-w-2xl',
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#081529]/55 backdrop-blur-[1px] no-print"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidth} max-h-[90vh] flex flex-col bg-white border border-slate-200 rounded-xl shadow-xl animate-panel-in overflow-hidden`}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-200 bg-white">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-[#0F2342] truncate">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6">
      <div className="w-11 h-11 rounded-lg bg-slate-100 flex items-center justify-center mb-3 text-slate-500">
        <Award className="w-5 h-5" />
      </div>
      <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
      <p className="text-sm text-slate-500 mt-1 max-w-md">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function PrintLetterhead({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="print-only mb-6 pb-4 border-b-2 border-[#0F2342]">
      <div className="flex items-center gap-4">
        <BrandMark size={48} />
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#067A5B]">
            YAYASAN AL-IMAN LINAHDLATIL ULAMA
          </p>
          <h1 className="text-xl font-bold text-[#0F2342]">{title}</h1>
          {subtitle && <p className="text-xs text-slate-600">{subtitle}</p>}
          <p className="text-[10px] text-slate-500 mt-0.5">
            {FOUNDATION_INFO.address} · Est. {FOUNDATION_INFO.established} · prestasi.yayasanaliman.com
          </p>
        </div>
      </div>
    </div>
  );
}
